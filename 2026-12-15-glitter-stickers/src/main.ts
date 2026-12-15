import { HEART, RAINBOW, SHOOTING_STAR, SPARKLE, STAR, UNICORN, bake, type Art, type Baked } from "./art.ts";
import { geometry, program, texture } from "./gl.ts";
import { buildHeadline } from "./headline.ts";
import { mobileDock } from "./mobile.ts";
import { STAGES, createPipeline, stageMask, type StageId } from "./pipeline.ts";
import { FULL_VERT, GLITTER_FRAG, STICKER_FRAG, STICKER_VERT } from "./shaders.glsl.ts";

const params = new URLSearchParams(location.search);
const canvas = document.getElementById("page") as HTMLCanvasElement;
const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, preserveDrawingBuffer: params.has("still") })!;
if (!gl) document.body.classList.add("no-gl");

const glitter = program(gl, FULL_VERT, GLITTER_FRAG);
const stickerProg = program(gl, STICKER_VERT, STICKER_FRAG);
const tri = geometry(gl, [-1, -1, 3, -1, -1, 3]);
const quad = geometry(gl, [-0.5, -0.5, 0.5, -0.5, -0.5, 0.5, -0.5, 0.5, 0.5, -0.5, 0.5, 0.5]);

// ---------------------------------------------------------------------------
// Stickers and where they're stuck. Positions are fractions of the page; size
// is the art's width as a fraction of the page's short-ish side. A phone held
// upright gets its own arrangement around the headline.
// ---------------------------------------------------------------------------
type Spot = { x: number; y: number; size: number; rot: number };
type Def = { id: string; art: Art; seed: number; wide: Spot; tall: Spot };

const SILVER_GLITTER_STAR = STAR(2, 1);
const HOLO_STAR = STAR(0, 0.95);
const GOLD_STAR = STAR(3, 0.3, "#ffd27a");
const PINK_STAR = STAR(1, 0.8, "#ffc4e4");

const DEFS: Def[] = [
  { id: "rainbow-small", art: RAINBOW, seed: 0.3, wide: { x: 0.12, y: 0.84, size: 0.26, rot: -12 }, tall: { x: 0.22, y: 0.67, size: 0.4, rot: -10 } },
  { id: "sparkle-a", art: SPARKLE, seed: 0.1, wide: { x: 0.6, y: 0.11, size: 0.085, rot: 8 }, tall: { x: 0.9, y: 0.59, size: 0.12, rot: 8 } },
  { id: "sparkle-b", art: SPARKLE, seed: 0.6, wide: { x: 0.955, y: 0.45, size: 0.065, rot: -6 }, tall: { x: 0.85, y: 0.415, size: 0.11, rot: -6 } },
  { id: "star-pink", art: PINK_STAR, seed: 0.2, wide: { x: 0.05, y: 0.55, size: 0.1, rot: -18 }, tall: { x: 0.1, y: 0.39, size: 0.15, rot: -18 } },
  { id: "star-gold", art: GOLD_STAR, seed: 0.4, wide: { x: 0.6, y: 0.88, size: 0.12, rot: 16 }, tall: { x: 0.14, y: 0.9, size: 0.18, rot: 16 } },
  { id: "heart", art: HEART, seed: 0.8, wide: { x: 0.37, y: 0.86, size: 0.14, rot: -12 }, tall: { x: 0.5, y: 0.93, size: 0.19, rot: -10 } },
  { id: "star-glitter", art: SILVER_GLITTER_STAR, seed: 0.5, wide: { x: 0.37, y: 0.13, size: 0.14, rot: 12 }, tall: { x: 0.5, y: 0.79, size: 0.2, rot: 12 } },
  { id: "shooting-star", art: SHOOTING_STAR, seed: 0.7, wide: { x: 0.86, y: 0.84, size: 0.28, rot: -14 }, tall: { x: 0.73, y: 0.69, size: 0.44, rot: -14 } },
  { id: "star-holo", art: HOLO_STAR, seed: 0.9, wide: { x: 0.9, y: 0.56, size: 0.16, rot: -9 }, tall: { x: 0.86, y: 0.87, size: 0.24, rot: -9 } },
  { id: "rainbow", art: RAINBOW, seed: 0.15, wide: { x: 0.8, y: 0.2, size: 0.4, rot: 8 }, tall: { x: 0.74, y: 0.29, size: 0.5, rot: 8 } },
  { id: "unicorn", art: UNICORN, seed: 0.35, wide: { x: 0.15, y: 0.3, size: 0.31, rot: -9 }, tall: { x: 0.29, y: 0.22, size: 0.5, rot: -7 } },
];

type Sticker = {
  def: Def;
  baked: Baked;
  texA: WebGLTexture;
  texB: WebGLTexture;
  x: number;
  y: number;
  w: number; // quad size, CSS px
  h: number;
  rot: number;
  moved: boolean; // dragged by hand: keep its spot across resizes
  lift: number;
  tilt: [number, number];
};

let W = innerWidth, H = innerHeight, dpr = 1;
const tall = () => W / H < 0.85;
const unit = () => (tall() ? W : Math.min(W, H * 1.35));

const bakeCache = new Map<Art, { baked: Baked; texA: WebGLTexture; texB: WebGLTexture }>();
function bakeFor(art: Art) {
  let b = bakeCache.get(art);
  if (!b) {
    // texture resolution: enough for the biggest it can be on screen at dpr 2
    const baked = bake(art, art === UNICORN || art === RAINBOW || art === SHOOTING_STAR ? 900 : 520);
    b = { baked, texA: texture(gl, baked.a), texB: texture(gl, { data: baked.b, w: baked.w, h: baked.h }) };
    bakeCache.set(art, b);
  }
  return b;
}

const stickers: Sticker[] = DEFS.map((def) => {
  const b = bakeFor(def.art);
  return { def, ...b, x: 0, y: 0, w: 0, h: 0, rot: 0, moved: false, lift: 0, tilt: [0, 0] };
});

function layout() {
  const u = unit();
  for (const s of stickers) {
    const spot = tall() ? s.def.tall : s.def.wide;
    const k = (spot.size * u) / s.def.art.w; // CSS px per design unit
    s.w = s.baked.boxW * k;
    s.h = s.baked.boxH * k;
    s.rot = (spot.rot * Math.PI) / 180;
    if (!s.moved) {
      s.x = spot.x * W;
      s.y = spot.y * H;
    }
  }
}

function resize() {
  W = innerWidth;
  H = innerHeight;
  dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  layout();
}

// ---------------------------------------------------------------------------
// Input: pointer = the lamp. On a phone, a finger drags the lamp and the
// phone's tilt moves the viewer; with no input at all the lamp drifts on its
// own so the page never goes still.
// ---------------------------------------------------------------------------
const pointer = { x: W * 0.62, y: H * 0.38, active: false, last: -1e9 };
const lamp = { x: pointer.x, y: pointer.y };
const tilt = { x: 0, y: 0, has: false };
let hovered: Sticker | null = null;
let drag: { s: Sticker; dx: number; dy: number; id: number } | null = null;

function toLocal(s: Sticker, x: number, y: number) {
  const c = Math.cos(-s.rot), sn = Math.sin(-s.rot);
  const dx = x - s.x, dy = y - s.y;
  return { u: (c * dx - sn * dy) / s.w + 0.5, v: (sn * dx + c * dy) / s.h + 0.5 };
}
function hitTest(x: number, y: number) {
  for (let i = stickers.length - 1; i >= 0; i--) {
    const s = stickers[i]!;
    const { u, v } = toLocal(s, x, y);
    if (u < 0 || v < 0 || u >= 1 || v >= 1) continue;
    const m = s.baked.hit;
    if (m.data[Math.floor(v * m.h) * m.w + Math.floor(u * m.w)]) return s;
  }
  return null;
}

const isUi = (e: Event) => (e.target as HTMLElement).closest(".panel, .pipeline, .pipeline-tab, .dock");
addEventListener("pointermove", (e) => {
  if (isUi(e) && !drag) return;
  pointer.x = e.clientX;
  pointer.y = e.clientY;
  pointer.active = true;
  pointer.last = performance.now();
  if (drag && e.pointerId === drag.id) {
    drag.s.x = e.clientX - drag.dx;
    drag.s.y = e.clientY - drag.dy;
    drag.s.moved = true;
  }
});
canvas.addEventListener("pointerdown", (e) => {
  pointer.x = e.clientX;
  pointer.y = e.clientY;
  pointer.active = true;
  pointer.last = performance.now();
  if (e.pointerType !== "mouse") requestTilt();
  const s = hitTest(e.clientX, e.clientY);
  if (!s) return;
  // peel it off and bring it to the top
  stickers.splice(stickers.indexOf(s), 1);
  stickers.push(s);
  drag = { s, dx: e.clientX - s.x, dy: e.clientY - s.y, id: e.pointerId };
  canvas.setPointerCapture(e.pointerId);
});
const endDrag = (e: PointerEvent) => {
  if (drag && e.pointerId === drag.id) drag = null;
  if (e.pointerType !== "mouse") pointer.active = false;
};
canvas.addEventListener("pointerup", endDrag);
canvas.addEventListener("pointercancel", endDrag);
document.documentElement.addEventListener("pointerleave", () => (pointer.active = false));

// Phone tilt. iOS asks for permission, and only from inside a tap.
let tiltAsked = false;
function requestTilt() {
  if (tiltAsked) return;
  tiltAsked = true;
  const DOE = (window as unknown as { DeviceOrientationEvent?: { requestPermission?: () => Promise<string> } }).DeviceOrientationEvent;
  if (DOE?.requestPermission) DOE.requestPermission().then((r) => r === "granted" && listenTilt()).catch(() => {});
}
let tilt0: { b: number; g: number } | null = null;
function listenTilt() {
  addEventListener("deviceorientation", (e) => {
    if (e.beta == null || e.gamma == null) return;
    // relative to how the phone was held when we started listening
    tilt0 ??= { b: e.beta, g: e.gamma };
    tilt.x = Math.max(-1, Math.min(1, (e.gamma - tilt0.g) / 25));
    tilt.y = Math.max(-1, Math.min(1, (e.beta - tilt0.b) / 25));
    tilt.has = true;
  });
}
if (!(window as unknown as { DeviceOrientationEvent?: { requestPermission?: unknown } }).DeviceOrientationEvent?.requestPermission) listenTilt();

// ---------------------------------------------------------------------------
// Controls
// ---------------------------------------------------------------------------
const panel = document.getElementById("panel") as HTMLFormElement;
const field = (n: string) => panel.elements.namedItem(n) as HTMLInputElement;
const state = { density: 1, size: 1, holo: 1, height: 1, lampZ: 240, stages: 0 };

function readPanel() {
  state.density = +field("density").value;
  state.size = +field("size").value;
  state.holo = +field("holo").value;
  state.height = +field("puff").value;
  state.lampZ = +field("lamp").value;
  const on = new Set([...panel.querySelectorAll<HTMLInputElement>('input[name="stage"]')].filter((i) => i.checked).map((i) => i.value));
  state.stages = stageMask(on);
  for (const o of panel.querySelectorAll<HTMLOutputElement>("output[data-for]")) {
    const v = +field(o.dataset.for!).value;
    o.textContent = o.dataset.unit === "px" ? `${Math.round(v)}px` : v.toFixed(2);
  }
  pipeline.update(on);
}

for (const id of (params.get("mute") ?? "").split(",").filter(Boolean)) {
  const box = panel.querySelector<HTMLInputElement>(`input[name="stage"][value="${id}"]`);
  if (box) box.checked = false;
}
for (const k of ["density", "size", "holo", "puff", "lamp"]) if (params.has(k)) field(k).value = params.get(k)!;

const pipelineEl = document.getElementById("pipeline")!;
const pipelineTab = document.getElementById("pipeline-tab")!;
const pipeline = createPipeline(pipelineEl, (id: StageId) => {
  const box = panel.querySelector<HTMLInputElement>(`input[name="stage"][value="${id}"]`)!;
  box.checked = !box.checked;
  readPanel();
});
function togglePipeline(show = pipelineEl.hidden) {
  pipelineEl.hidden = !show;
  pipelineTab.hidden = show;
}
pipelineTab.addEventListener("click", () => togglePipeline(true));
panel.addEventListener("input", readPanel);
addEventListener("keydown", (e) => {
  if ((e.target as HTMLElement).closest("input, select")) return;
  if (e.key === "h" || e.key === "H") panel.hidden = !panel.hidden;
  if (e.key === "p" || e.key === "P") togglePipeline();
  if (e.key === "r" || e.key === "R") {
    for (const s of stickers) s.moved = false;
    layout();
  }
});
if (params.get("ui") === "0") {
  panel.hidden = true;
  pipelineEl.hidden = true;
  pipelineTab.hidden = true;
  document.querySelector<HTMLElement>(".credit")!.hidden = true;
} else {
  togglePipeline(params.get("pipeline") === "1");
  mobileDock({ panel, pipeline: pipelineEl, togglePipeline, collapse: !params.has("panel") });
}
readPanel();
void STAGES;

buildHeadline(document.getElementById("headline")!, ["TOTALLY", "SPARKLY", "4 ever & ever"]);

// ---------------------------------------------------------------------------
// Frame
// ---------------------------------------------------------------------------
// ?light=x,y pins the lamp (fractions of the page) for screenshots.
const pinned = params.get("light")?.split(",").map(Number);
const start = performance.now();

function frame(now: number) {
  const t = (now - start) / 1000;
  const idle = !pointer.active || now - pointer.last > 4000;

  // where the lamp wants to be
  let tx = pointer.x, ty = pointer.y;
  if (pinned) {
    tx = pinned[0]! * W;
    ty = pinned[1]! * H;
  } else if (tilt.has && !pointer.active) {
    tx = W * (0.5 + tilt.x * 0.45);
    ty = H * (0.45 + tilt.y * 0.4);
  } else if (idle) {
    tx = W * (0.5 + 0.38 * Math.sin(t * 0.23) * Math.cos(t * 0.07));
    ty = H * (0.45 + 0.32 * Math.sin(t * 0.17 + 1.3));
  }
  const ease = pinned ? 1 : idle ? 0.02 : 0.35;
  lamp.x += (tx - lamp.x) * ease;
  lamp.y += (ty - lamp.y) * ease;

  // the viewer leans with the lamp (and with the phone's tilt), so the half
  // vector changes everywhere and far-off glitter twinkles too
  const ex = W / 2 + (lamp.x - W / 2) * 0.12 + tilt.x * W * 0.25;
  const ey = H / 2 + (lamp.y - H / 2) * 0.12 + tilt.y * H * 0.25;
  const ez = Math.max(W, H) * 1.4;
  const envX = ((lamp.x - W / 2) / W) * 0.9 + tilt.x * 0.5;
  const envY = ((lamp.y - H / 2) / H) * 0.9 + tilt.y * 0.5;

  // hover: the sticker under the pointer lifts and leans towards it
  hovered = pointer.active && !pinned ? (drag?.s ?? hitTest(pointer.x, pointer.y)) : null;
  for (const s of stickers) {
    const target = s === hovered ? 1 : 0;
    s.lift += (target - s.lift) * 0.18;
    let tx2 = 0, ty2 = 0;
    if (s === hovered) {
      tx2 = ((pointer.x - s.x) / s.w) * -0.35;
      ty2 = ((pointer.y - s.y) / s.h) * -0.35;
    }
    s.tilt[0] += (tx2 - s.tilt[0]) * 0.15;
    s.tilt[1] += (ty2 - s.tilt[1]) * 0.15;
  }

  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.disable(gl.BLEND);

  const common = (p: typeof glitter) => {
    p.f2("uView", W, H);
    p.f1("uDpr", dpr);
    p.f3("uLight", lamp.x, lamp.y, state.lampZ);
    p.f3("uEye", ex, ey, ez);
    p.f2("uEnvShift", envX, envY);
    p.i1("uStages", state.stages);
    p.f1("uTime", t);
  };

  glitter.use();
  common(glitter);
  glitter.f1("uDensity", state.density);
  glitter.f1("uSize", state.size);
  gl.bindVertexArray(tri.vao);
  gl.drawArrays(gl.TRIANGLES, 0, tri.count);

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  stickerProg.use();
  common(stickerProg);
  stickerProg.i1("uA", 0);
  stickerProg.i1("uB", 1);
  gl.bindVertexArray(quad.vao);
  const shadowOn = (state.stages & 128) !== 0;
  for (const s of stickers) {
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, s.texA);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, s.texB);
    const scale = 1 + s.lift * 0.04;
    stickerProg.f2("uCenter", s.x, s.y);
    stickerProg.f2("uSize", s.w, s.h);
    stickerProg.f1("uRot", s.rot);
    stickerProg.f1("uScale", scale);
    stickerProg.f2("uTexel", 1 / s.baked.w, 1 / s.baked.h);

    if (shadowOn) {
      // the shadow falls away from the lamp, further when lifted
      const dx = s.x - lamp.x, dy = s.y - lamp.y;
      const d = Math.hypot(dx, dy) || 1;
      const reach = 2 + s.lift * 9 + Math.min(d / 260, 1) * 2;
      stickerProg.f2("uOffset", (dx / d) * reach, (dy / d) * reach + 1.5);
      stickerProg.i1("uShadow", 1);
      stickerProg.f1("uShadowAmt", 0.2 - s.lift * 0.05);
      gl.drawArrays(gl.TRIANGLES, 0, quad.count);
    }
    stickerProg.f2("uOffset", 0, 0);
    stickerProg.i1("uShadow", 0);
    stickerProg.f1("uLift", s.lift);
    stickerProg.f2("uTilt", s.tilt[0], s.tilt[1]);
    stickerProg.i1("uPattern", s.def.art.pattern);
    stickerProg.f1("uHolo", s.def.art.holo * state.holo);
    stickerProg.f1("uSeed", s.def.seed);
    stickerProg.f1("uHeight", s.def.art.height * state.height * (s.w / s.baked.boxW / 2.2));
    gl.drawArrays(gl.TRIANGLES, 0, quad.count);
  }

  canvas.style.cursor = drag ? "grabbing" : hovered ? "grab" : "default";
  if (params.has("still")) {
    document.documentElement.dataset.ready = "1";
    return;
  }
  requestAnimationFrame(frame);
}

addEventListener("resize", resize);
resize();
document.fonts.ready.then(() => requestAnimationFrame(frame));
