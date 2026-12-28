import { CARDS } from "./cards/index.ts";
import { fullScreen, program, target, texture, type Target } from "./gl.ts";
import { CARD, FONT, drawCard, type Card } from "./kit.ts";
import { SMALL, mobileDock } from "./mobile.ts";
import { MUTABLE, createPipeline, type Shot } from "./pipeline.ts";
import { PRESS_FRAG, SCENE_FRAG, SPREAD_FRAG, STAGE_BITS, STOCK_FRAG, VERT, VERT_RT } from "./shaders.glsl.ts";
import { drawTable } from "./table.ts";

const params = new URLSearchParams(location.search);
const still = params.has("still");
const calm = still || matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const canvas = $<HTMLCanvasElement>("stage");
const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, preserveDrawingBuffer: still })!;
if (!gl) {
  document.body.classList.add("no-gl");
  throw new Error("WebGL2 is not available");
}

const draw = fullScreen(gl);
const stockProg = program(gl, VERT_RT, STOCK_FRAG);
const spreadProg = program(gl, VERT_RT, SPREAD_FRAG);
const pressProg = program(gl, VERT_RT, PRESS_FRAG);
const sceneProg = program(gl, VERT, SCENE_FRAG);

// ---------------------------------------------------------------------------
// Controls
// ---------------------------------------------------------------------------
const panel = $<HTMLFormElement>("panel");
const field = (n: string) => panel.elements.namedItem(n) as HTMLInputElement;
const SLIDERS = ["pitch", "register", "spread", "grain", "wear"] as const;
const PLATES = ["c", "m", "y", "k"] as const;
const set = { pitch: 5, register: 1, spread: 1, grain: 1, wear: 1 };
const on = new Set(MUTABLE);
for (const id of (params.get("mute") ?? "").split(",").filter(Boolean)) on.delete(id);
for (const k of SLIDERS) if (params.has(k)) field(k).value = params.get(k)!;
const plateBoxes = [...panel.querySelectorAll<HTMLInputElement>('input[name="plate"]')];
if (params.has("plates")) for (const b of plateBoxes) b.checked = params.get("plates")!.includes(b.value);

let dirty = { spread: true, press: true, thumbs: true };

const stageBits = () => Object.entries(STAGE_BITS).reduce((m, [id, bit]) => (on.has(id) ? m | bit : m), 0);

/** Which plates are switched on, as a 0/1 mask in C, M, Y, K order. */
function plateMask(): number[] {
  return PLATES.map((p) => (plateBoxes.find((b) => b.value === p)!.checked && on.has(p === "k" ? "key" : "flats") ? 1 : 0));
}

function readPanel() {
  for (const k of SLIDERS) {
    const v = +field(k).value;
    if (k === "spread" && v !== set.spread) dirty.spread = true;
    set[k] = v;
    panel.querySelector(`output[data-for="${k}"]`)!.textContent = v.toFixed(k === "pitch" ? 1 : 2);
  }
  dirty.press = dirty.thumbs = true;
  pipeline.update(on);
}

const pipelineEl = $("pipeline"), pipelineTab = $("pipeline-tab");
const pipeline = createPipeline(pipelineEl, (id) => {
  if (!on.delete(id)) on.add(id);
  readPanel();
});
function togglePipeline(show = pipelineEl.hidden) {
  pipelineEl.hidden = !show;
  pipelineTab.hidden = show;
}

const loupeBtn = $("loupe");
const lens = { on: params.has("loupe"), x: 0, y: 0, show: 0 };
function toggleLoupe(v = !lens.on) {
  lens.on = v;
  loupeBtn.setAttribute("aria-pressed", String(v));
  document.body.classList.toggle("has-loupe", v);
}

pipelineTab.addEventListener("click", () => togglePipeline(true));
panel.addEventListener("input", readPanel);
$("reprint").addEventListener("click", () => startPrint());
loupeBtn.addEventListener("click", () => toggleLoupe());
addEventListener("keydown", (e) => {
  if ((e.target as HTMLElement).closest("input") || e.metaKey || e.ctrlKey || e.altKey) return;
  const key = e.key.toLowerCase();
  if (key === "h") {
    panel.hidden = !panel.hidden;
    resize();
  }
  if (key === "p") togglePipeline();
  if (key === "l") toggleLoupe();
  if (key === "r") startPrint();
  if (key === "f") flipCard();
  const step = key === "arrowright" ? 1 : key === "arrowleft" ? -1 : 0;
  if (step) showCard(CARDS[(CARDS.indexOf(card) + step + CARDS.length) % CARDS.length]!);
});

// ---------------------------------------------------------------------------
// The artwork: two canvases -> one CMYK texture
// ---------------------------------------------------------------------------
const small = Math.min(screen.width, screen.height) < 600;
const ART = small ? 2 : 2.4; // texels per card unit
const aw = Math.round(CARD.w * ART), ah = Math.round(CARD.h * ART);

function bakeArt(c: Card) {
  const make = () => {
    const c = document.createElement("canvas");
    c.width = aw;
    c.height = ah;
    const x = c.getContext("2d", { willReadFrequently: true })!;
    x.scale(aw / CARD.w, ah / CARD.h);
    return x;
  };
  const key = make(), flats = make();
  drawCard(c, key, flats);
  const k = key.getImageData(0, 0, aw, ah).data, f = flats.getImageData(0, 0, aw, ah).data;
  const cmyk = new Uint8Array(f.buffer.slice(0));
  for (let i = 3; i < cmyk.length; i += 4) cmyk[i] = k[i]!; // black goes in alpha
  return texture(gl, { data: cmyk, w: aw, h: ah });
}

// Each card is drawn the first time somebody looks at it, then kept.
let card = CARDS.find((c) => c.id === params.get("card")) ?? CARDS[0]!;
let art: WebGLTexture;
const baked = new Map<string, WebGLTexture>();
const tabs = $("cards");
for (const c of CARDS) {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = c.name;
  b.addEventListener("click", () => showCard(c));
  tabs.append(b);
}
const flipBtn = document.createElement("button");
flipBtn.type = "button";
flipBtn.className = "flip";
flipBtn.textContent = "Flip";
flipBtn.addEventListener("click", () => flipCard());
tabs.append(flipBtn);

// The back is the same press run with no ink: bare board, its own wear. It's
// mirrored, so the crease goes through the card and comes out at the same corner.
const flip = { back: params.get("side") === "back", angle: 0 };
flip.angle = flip.back ? Math.PI : 0;
function flipCard(back = !flip.back) {
  flip.back = back;
  if (calm) flip.angle = back ? Math.PI : 0;
  flipBtn.setAttribute("aria-pressed", String(back));
  canvas.setAttribute("aria-label", back ? "The back of the card: blank, worn cream board" : card.alt);
}

function showCard(c: Card) {
  card = c;
  if (!baked.has(c.id)) baked.set(c.id, bakeArt(c));
  art = baked.get(c.id)!;
  CARDS.forEach((x, i) => tabs.children[i]!.setAttribute("aria-pressed", String(x === c)));
  const tab = tabs.children[CARDS.indexOf(c)] as HTMLElement;
  tabs.scrollLeft = tab.offsetLeft - (tabs.clientWidth - tab.offsetWidth) / 2; // on a phone the row scrolls
  dirty.spread = dirty.press = dirty.thumbs = true;
  startPrint();
}

// ---------------------------------------------------------------------------
// Off-screen passes
// ---------------------------------------------------------------------------
gl.disable(gl.BLEND);
const stock = target(gl, 1024, 1024, "repeat");
stock.bind();
stockProg.use();
draw();
stock.done();

const spreadA = target(gl, aw, ah), spreadB = target(gl, aw, ah);
let sheet: Target; // the printed card
let blank: Target; // and its back
const lensRT = target(gl, 440, 440);

// Card by card: a loaded brush bleeds more than a pen does.
const creep = () => set.spread * (card.creep ?? 1);
function runSpread() {
  spreadProg.use();
  // blur radius in card units grows with the slider
  const r = 0.42 * Math.max(0.4, creep());
  spreadA.bind();
  spreadProg.tex("uSrc", 0, art);
  spreadProg.f2("uStep", r / CARD.w, 0);
  draw();
  spreadA.done();
  spreadB.bind();
  spreadProg.tex("uSrc", 0, spreadA.tex);
  spreadProg.f2("uStep", 0, r / CARD.h);
  draw();
  spreadB.done();
}

function press(t: { bind: () => void }, crop: Rect, unitsPerPx: number, stages: number, inked: number[]) {
  t.bind();
  pressProg.use();
  pressProg.tex("uFlats", 0, art);
  pressProg.tex("uSpread", 1, spreadB.tex);
  pressProg.tex("uStock", 2, stock.tex);
  pressProg.f4("uCrop", ...crop);
  pressProg.f1("uPx", unitsPerPx);
  pressProg.i1("uStages", stages);
  pressProg.f4("uInked", inked[0]!, inked[1]!, inked[2]!, inked[3]!);
  pressProg.f1("uPitch", set.pitch);
  pressProg.f1("uRegister", set.register);
  pressProg.f1("uSpreadAmt", creep());
  pressProg.f1("uGrain", set.grain * (card.grain ?? 1));
  pressProg.f1("uSoft", card.soft ?? 0.42);
  pressProg.f1("uBlack", card.black ?? 1);
  pressProg.f1("uWear", set.wear);
  draw();
}

type Rect = [x: number, y: number, w: number, h: number];
const FULL: Rect = [0, 0, CARD.w, CARD.h];
const NO_INK = [0, 0, 0, 0];
/** The same spot seen from behind. */
const mirror = ([x, y, w, h]: Rect): Rect => [CARD.w - x, y, -w, h];

let thumbRT: Target | null = null;
function shoot(shot: Shot, w: number, h: number) {
  if (thumbRT?.w !== w || thumbRT.h !== h) {
    thumbRT?.free();
    thumbRT = target(gl, w, h);
  }
  const [x, y, cw] = typeof shot.crop === "string" ? card.crops[shot.crop] : shot.crop;
  press(thumbRT, [x, y, cw, (cw * h) / w], cw / w, shot.stages, shot.inked.map((v) => v * 1.01));
  const px = new Uint8ClampedArray(w * h * 4);
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  for (let i = 3; i < px.length; i += 4) px[i] = 255; // alpha held the height
  return px;
}

/** ?cutout: just the card, flat, on a transparent page, 1500 x 2000. */
function cutout() {
  runSpread();
  const w = 1500, h = 2000, t = target(gl, w, h);
  press(t, flip.back ? mirror(FULL) : FULL, CARD.w / w, stageBits(), flip.back ? NO_INK : plateMask().map((v) => v * 1.01));
  const px = new Uint8ClampedArray(w * h * 4);
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
  t.done();
  for (let i = 3; i < px.length; i += 4) px[i] = 255;
  const out = document.createElement("canvas");
  out.width = w;
  out.height = h;
  out.className = "cutout";
  const c = out.getContext("2d")!;
  c.putImageData(new ImageData(px, w, h), 0, 0);
  c.globalCompositeOperation = "destination-in";
  c.beginPath();
  c.roundRect(0, 0, w, h, (26 * w) / CARD.w);
  c.fill();
  document.body.replaceChildren(out);
}

// ---------------------------------------------------------------------------
// Printing, one plate at a time, in press order: yellow, magenta, cyan, black
// ---------------------------------------------------------------------------
const ORDER = [2, 1, 0, 3]; // indices into C, M, Y, K
const RUN = 0.62, GAP = 0.5; // seconds one plate takes, seconds between starts
let printStart = -1e9;
function startPrint() {
  flipCard(false);
  printStart = calm ? -1e9 : performance.now() / 1000 + 0.15;
  dirty.press = true;
}
// ?at=0.9 freezes the print run at that second, for screenshots.
const frozen = params.has("at") ? +params.get("at")! : null;
function printed(now: number) {
  const t = frozen ?? now - printStart;
  const v = [1, 1, 1, 1];
  ORDER.forEach((plate, i) => {
    const s = Math.max(0, Math.min(1, (t - i * GAP) / RUN));
    v[plate] = s * s * (3 - 2 * s) * 1.01;
  });
  return { v, busy: frozen === null && t < 3 * GAP + RUN };
}

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------
let W = 0, H = 0, dpr = 1, cx = 0, cy = 0, scale = 1;
let table: WebGLTexture | null = null;
function resize() {
  W = innerWidth;
  H = innerHeight;
  dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  // leave a strip at the bottom for the card switcher
  const strip = tabs.hidden ? 0 : 44;
  scale = Math.min(((H - strip) * 0.88) / CARD.h, (W * 0.84) / CARD.w);
  cx = W / 2;
  cy = (H - strip) / 2;
  // on a narrow window, slide the card out from under the controls
  if (!panel.hidden && !matchMedia(SMALL).matches) {
    const half = (CARD.w * scale) / 2 + 24;
    cx = Math.max(half, Math.min(cx, W - panel.offsetWidth - 14 - half));
  }
  tabs.style.left = `${cx}px`;
  if (table) gl.deleteTexture(table);
  table = texture(gl, drawTable(W, H, dpr, cx, cy, scale));
  // print a bit larger than it's shown, so the dots survive the tilt
  const sw = Math.round(Math.max(900, Math.min(small ? 1500 : 2100, CARD.w * scale * dpr * 1.6)));
  if (sheet?.w !== sw) {
    sheet?.free();
    blank?.free();
    sheet = target(gl, sw, Math.round((sw * CARD.h) / CARD.w));
    blank = target(gl, sheet.w, sheet.h);
  }
  dirty.press = true;
}

// ---------------------------------------------------------------------------
// Pointer and phone tilt
// ---------------------------------------------------------------------------
const pointer = { x: 0, y: 0, active: false };
const isUi = (e: Event) => (e.target as HTMLElement).closest?.(".panel, .pipeline, .pipeline-tab, .dock, .cards");
addEventListener("pointermove", (e) => {
  if (isUi(e)) return;
  Object.assign(pointer, { x: e.clientX, y: e.clientY, active: true });
});
let down = { x: 0, y: 0, t: 0 };
canvas.addEventListener("pointerdown", (e) => {
  Object.assign(pointer, { x: e.clientX, y: e.clientY, active: true });
  down = { x: e.clientX, y: e.clientY, t: performance.now() };
  if (e.pointerType !== "mouse") askTilt();
});
canvas.addEventListener("pointerup", (e) => {
  const still = Math.hypot(e.clientX - down.x, e.clientY - down.y) < 8 && performance.now() - down.t < 400;
  const inCard = Math.abs(e.clientX - cx) < (CARD.w * scale) / 2 && Math.abs(e.clientY - cy) < (CARD.h * scale) / 2;
  if (still && inCard && !lens.on) flip.back ? flipCard(false) : startPrint();
  if (e.pointerType !== "mouse" && !lens.on) pointer.active = false;
});
document.documentElement.addEventListener("pointerleave", () => (pointer.active = false));

const tilt = { x: 0, y: 0 };
type Orient = { requestPermission?: () => Promise<string> };
const DOE = (window as unknown as { DeviceOrientationEvent?: Orient }).DeviceOrientationEvent;
let rest: { b: number; g: number } | null = null;
function listenTilt() {
  addEventListener("deviceorientation", (e) => {
    if (e.beta == null || e.gamma == null) return;
    rest ??= { b: e.beta, g: e.gamma };
    tilt.x = Math.max(-1, Math.min(1, (e.gamma - rest.g) / 25));
    tilt.y = Math.max(-1, Math.min(1, (e.beta - rest.b) / 25));
  });
}
let asked = false;
function askTilt() {
  if (asked) return;
  asked = true;
  DOE?.requestPermission?.().then((r) => r === "granted" && listenTilt()).catch(() => {});
}
if (!DOE?.requestPermission) listenTilt();

// ---------------------------------------------------------------------------
// Frame
// ---------------------------------------------------------------------------
const REST = (-3.2 * Math.PI) / 180; // cards never land straight
const pose = { rx: 0, ry: 0, lift: 0 };

/** Columns are the card's x axis, y axis and normal, in the table's space. */
function rotation(rx: number, ry: number, rz: number) {
  const [a, b, c, d, e, f] = [Math.cos(rx), Math.sin(rx), Math.cos(ry), Math.sin(ry), Math.cos(rz), Math.sin(rz)];
  const mul = ([x, y, z]: number[]) => {
    [x, y] = [e * x! - f * y!, f * x! + e * y!]; // z, in the card's own plane
    [y, z] = [a * y - b * z!, b * y + a * z!]; // x
    [x, z] = [c * x + d * z, -d * x + c * z]; // y
    return [x, y, z];
  };
  return [...mul([1, 0, 0]), ...mul([0, 1, 0]), ...mul([0, 0, 1])];
}

/** The same ray against the card's plane as the scene shader: page -> card. */
function toCard(px: number, py: number, m: number[]) {
  const D = 2600, sx = (px - cx) / scale, sy = (py - cy) / scale;
  const n = m.slice(6), r = [sx, sy, -D];
  const t = -(D * n[2]!) / (r[0]! * n[0]! + r[1]! * n[1]! + r[2]! * n[2]!);
  const h = [r[0]! * t, r[1]! * t, D + r[2]! * t];
  const dot = (o: number) => h[0]! * m[o]! + h[1]! * m[o + 1]! + h[2]! * m[o + 2]!;
  return [dot(0) + CARD.w / 2, dot(3) + CARD.h / 2] as const;
}

const pin = params.get("loupe")?.split(",").map(Number);
const pinTilt = params.get("tilt")?.split(",").map(Number); // ?tilt=0.2,-0.1
const ZOOM = 4.2;
let thumbsAt = 0;

function frame(ms: number) {
  const now = ms / 1000;
  const bits = stageBits();
  if (dirty.spread) {
    runSpread();
    dirty.spread = false;
  }
  const p = printed(performance.now() / 1000);
  const mask = plateMask();
  const inked = p.v.map((v, i) => v * mask[i]!);
  if (dirty.press || p.busy) {
    press(sheet, FULL, CARD.w / sheet.w, bits, inked);
    sheet.done();
    if (dirty.press) {
      press(blank, mirror(FULL), CARD.w / sheet.w, bits, NO_INK);
      blank.done();
    }
    dirty.press = p.busy; // one more pass after the last plate lands
  }
  if (dirty.thumbs && !pipelineEl.hidden && now > thumbsAt) {
    pipeline.render(shoot);
    dirty.thumbs = false;
    thumbsAt = now + 0.25;
  }

  // The card faces the pointer; with nobody there it just breathes.
  let ry = tilt.x * 0.3, rx = -tilt.y * 0.3;
  if (pointer.active) {
    ry += Math.max(-1, Math.min(1, (pointer.x - cx) / (CARD.w * scale))) * 0.26;
    rx += Math.max(-1, Math.min(1, (pointer.y - cy) / (CARD.h * scale))) * -0.26;
  } else if (!calm) {
    ry += Math.sin(now * 0.7) * 0.05;
    rx += Math.sin(now * 0.53 + 1) * 0.04;
  }
  if (calm) (rx = 0), (ry = 0);
  if (pinTilt) [ry, rx] = pinTilt as [number, number];
  if (lens.on) (rx *= 0.25), (ry *= 0.25);
  const ease = still ? 1 : 0.09;
  pose.rx += (rx - pose.rx) * ease;
  pose.ry += (ry - pose.ry) * ease;
  pose.lift += ((pointer.active && !calm && !lens.on ? 1 : 0) - pose.lift) * ease;
  const to = flip.back ? Math.PI : 0;
  flip.angle += Math.sign(to - flip.angle) * Math.min(Math.abs(to - flip.angle), Math.max(0.012, Math.abs(to - flip.angle) * 0.11));
  const over = Math.sin(flip.angle), turned = pose.ry + flip.angle; // over: 1 when it stands on its edge
  const m = rotation(pose.rx, turned, REST);
  // Past the edge we see the other face. Turn its axes round to match, and the
  // shader never has to know which side it's drawing.
  const behind = m[8]! < 0;
  if (behind) for (const i of [0, 1, 2, 6, 7, 8]) m[i] = -m[i]!;

  // loupe: print the bit of card under the glass again, much larger
  if (pin) (lens.x = cx + (pin[0]! - 0.5) * CARD.w * scale), (lens.y = cy + (pin[1]! - 0.5) * CARD.h * scale);
  else if (pointer.active || lens.show < 0.02) (lens.x = pointer.active ? pointer.x : cx), (lens.y = pointer.active ? pointer.y : cy);
  lens.show += ((lens.on ? 1 : 0) - lens.show) * (still ? 1 : 0.2);
  const radius = Math.min(130, W * 0.3);
  if (lens.show > 0.01) {
    const [ux, uy] = toCard(lens.x, lens.y, m);
    const span = (2 * radius) / (scale * ZOOM);
    const under: Rect = [ux - span / 2, uy - span / 2, span, span];
    press(lensRT, behind ? mirror(under) : under, span / lensRT.w, bits, behind ? NO_INK : inked);
    lensRT.done();
  }

  gl.viewport(0, 0, canvas.width, canvas.height);
  sceneProg.use();
  sceneProg.tex("uCard", 0, (behind ? blank : sheet).tex);
  sceneProg.tex("uTable", 1, table!);
  sceneProg.tex("uLoupe", 2, lensRT.tex);
  sceneProg.f2("uView", W, H);
  sceneProg.f2("uCenter", cx, cy);
  sceneProg.f1("uScale", scale);
  sceneProg.m3("uRot", m);
  sceneProg.f1("uSpin", behind ? -REST : REST);
  sceneProg.f1("uTurn", Math.max(0.06, Math.abs(Math.cos(turned))));
  sceneProg.f3("uLight", -0.34, -0.46, 1);
  sceneProg.f1("uLiftH", pose.lift + over * 1.4);
  sceneProg.i1("uStages", bits);
  sceneProg.f4("uLens", lens.x, lens.y, radius, lens.show);
  sceneProg.f1("uZoom", ZOOM);
  draw();
  if (!still) requestAnimationFrame(frame);
  else document.documentElement.dataset.ready = "1";
}

// ---------------------------------------------------------------------------
if (params.get("ui") === "0") {
  panel.hidden = pipelineEl.hidden = pipelineTab.hidden = tabs.hidden = true;
  document.querySelector<HTMLElement>(".credit")!.hidden = true;
} else {
  togglePipeline(params.get("pipeline") === "1");
  mobileDock({ panel, pipeline: pipelineEl, togglePipeline, collapse: !params.has("panel") });
}
if (lens.on) toggleLoupe(true);
readPanel();
// The lettering is drawn into the plates, so its typeface has to be in first.
await document.fonts.load(FONT).catch(() => {});
resize();
addEventListener("resize", resize);
const startBack = flip.back;
showCard(card);
if (startBack) flipCard(true);
if (params.has("cutout")) cutout();
requestAnimationFrame(frame);
