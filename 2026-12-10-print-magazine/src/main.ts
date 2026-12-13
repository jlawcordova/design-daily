import { ART } from "./art.ts";
import { createPipeline } from "./pipeline.ts";
import { mobileDock, SMALL } from "./mobile.ts";
import { PLATES, SCREEN_ANGLES, screenPlate, separate, type Plate, type Screen } from "./halftone.ts";

type Press = "cmyk" | "riso";
type RGB = [number, number, number];

/** Ink colours as RGB, for the canvases (CSS uses the same values in style.css). */
const INKS: Record<Press, Record<Plate, RGB>> = {
  cmyk: { c: [0, 159, 227], m: [230, 0, 126], y: [255, 237, 0], k: [29, 29, 27] },
  riso: { c: [0, 120, 191], m: [255, 72, 176], y: [255, 232, 0], k: [61, 85, 136] },
};

/** Which way each plate drifts. Black is the key plate everything registers to. */
const DRIFT: Record<Plate, [number, number]> = {
  c: [0.9, -0.45],
  m: [-0.55, 0.85],
  y: [0.35, 1],
  k: [0, 0],
};

const state = {
  press: "cmyk" as Press,
  screen: "am" as Screen["kind"],
  cell: 4,
  mis: 1.25,
};

const root = document.body;
const stage = document.getElementById("stage")!;
const panel = document.getElementById("panel") as HTMLFormElement;

// ---------------------------------------------------------------------------
// Fit the fixed-size sheet to the window
// ---------------------------------------------------------------------------

/** Under colour removal: offset moves 85% of the shared grey to K; riso has no K. */
const ucr = () => (state.press === "cmyk" ? 0.85 : 0);

let scale = 1;
const small = matchMedia(SMALL);
function fit() {
  // A phone held upright: fit one page (plus its margin) to the width and let
  // the spread scroll sideways, snapping page to page, instead of shrinking
  // the whole sheet to a sliver. Pinch-zoom still works for the fine print.
  const pan = small.matches && innerHeight > innerWidth;
  document.documentElement.toggleAttribute("data-pan", pan);
  scale = pan
    ? Math.min((innerWidth - 16) / 740, (innerHeight - 24) / 1000)
    : Math.min((innerWidth - 24) / 1480, (innerHeight - 24) / 1000);
  document.documentElement.style.setProperty("--s", String(scale));
}

/** Device pixels per CSS pixel for the plate canvases. */
const resolution = () => Math.min(3, Math.max(1.5, devicePixelRatio * scale));

// ---------------------------------------------------------------------------
// Halftoned images
// ---------------------------------------------------------------------------

type Figure = {
  el: HTMLElement;
  art: string;
  canvases: Record<Plate, HTMLCanvasElement>;
  source?: { res: number; data: ImageData };
};

const figures: Figure[] = [...document.querySelectorAll<HTMLElement>("[data-art]")].map((el) => {
  const canvases = {} as Record<Plate, HTMLCanvasElement>;
  for (const p of PLATES) {
    const c = document.createElement("canvas");
    c.className = `ink ink-${p}`;
    el.append(c);
    canvases[p] = c;
  }
  return { el, art: el.dataset.art!, canvases };
});

/** Paint the RGB "original" at the current resolution (cached). */
function source(fig: Figure, res: number): ImageData {
  if (fig.source?.res === res) return fig.source.data;
  const w = fig.el.clientWidth;
  const h = fig.el.clientHeight;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * res);
  canvas.height = Math.round(h * res);
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.scale(res, res);
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, h);
  ART[fig.art]!(ctx, w, h);
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  fig.source = { res, data };
  return data;
}

function renderFigure(fig: Figure) {
  const res = resolution();
  const src = source(fig, res);
  const { width: w, height: h } = src;
  // Riso has no black drum, so no under-colour removal: all three inks
  // carry the darks. Offset gets ~85% UCR.
  const coverage = separate(src.data, ucr());
  const screen: Screen =
    state.screen === "am"
      ? { kind: "am", cell: state.cell }
      : state.screen === "fm"
        ? { kind: "fm", grain: state.cell / 2.5 }
        : { kind: "contone" };

  for (const p of PLATES) {
    const canvas = fig.canvases[p];
    const skip = state.press === "riso" && p === "k";
    canvas.hidden = skip;
    if (skip) continue;
    canvas.width = w;
    canvas.height = h;
    const alpha = screenPlate(coverage[p], w, h, p, screen, res);
    const [r, g, b] = INKS[state.press][p];
    const img = new ImageData(w, h);
    for (let i = 0; i < alpha.length; i++) {
      img.data[i * 4] = r;
      img.data[i * 4 + 1] = g;
      img.data[i * 4 + 2] = b;
      img.data[i * 4 + 3] = alpha[i]!;
    }
    canvas.getContext("2d")!.putImageData(img, 0, 0);
  }
}

let renderToken = 0;
let fontsReady = false;
async function renderAll() {
  if (!fontsReady) return; // the first render happens once fonts are in
  const token = ++renderToken;
  for (const fig of figures) {
    // Yield a frame between images so the controls stay responsive.
    await new Promise(requestAnimationFrame);
    if (token !== renderToken) return;
    renderFigure(fig);
    if (fig.art === "hero") refreshThumbs(fig);
  }
}

// ---------------------------------------------------------------------------
// Multi-ink type: one copy of the text per ink, each on its own "plate"
// ---------------------------------------------------------------------------

for (const el of document.querySelectorAll<HTMLElement>("[data-inks]")) {
  const html = el.innerHTML;
  el.classList.add("ink-type");
  for (const ink of el.dataset.inks!.split(" ")) {
    const copy = document.createElement("span");
    copy.className = `ink-copy ink ink-${ink}`;
    copy.setAttribute("aria-hidden", "true");
    copy.innerHTML = html;
    el.append(copy);
  }
}

// ---------------------------------------------------------------------------
// Printer's marks: registration targets, crop marks, colour bar
// ---------------------------------------------------------------------------

const SVG = "http://www.w3.org/2000/svg";
const marks = document.getElementById("marks")!;

/** "Registration" colour is every plate at 100%, so these show misregistration. */
function registration(x: number, y: number, draw: string, size = 24) {
  for (const p of PLATES) {
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("class", `ink ink-${p}`);
    svg.setAttribute("width", String(size));
    svg.setAttribute("height", String(size));
    svg.setAttribute("viewBox", `${-size / 2} ${-size / 2} ${size} ${size}`);
    svg.style.left = `${x - size / 2}px`;
    svg.style.top = `${y - size / 2}px`;
    svg.innerHTML = draw;
    marks.append(svg);
  }
}

const target = `<g fill="none" stroke="currentColor" stroke-width="0.6">
  <circle r="7"/><circle r="3.5"/><path d="M-12 0H12M0 -12V12"/></g>`;
const trim = { l: 60, t: 60, r: 1420, b: 940 };
registration(740, 30, target);
registration(740, 970, target);
registration(30, 500, target);
registration(1450, 500, target);

// Crop marks: short hairlines just outside each trim corner (and the fold).
const crop = (x: number, y: number, horizontal: boolean) =>
  registration(x, y, `<path d="${horizontal ? "M-10 0H10" : "M0 -10V10"}" stroke="currentColor" stroke-width="0.5"/>`);
for (const [x, y] of [[trim.l, trim.t], [trim.r, trim.t], [trim.l, trim.b], [trim.r, trim.b]] as const) {
  const sx = x === trim.l ? -1 : 1;
  const sy = y === trim.t ? -1 : 1;
  crop(x + sx * 22, y, true);
  crop(x, y + sy * 22, false);
}
crop(740, trim.t - 22, false);
crop(740, trim.b + 22, false);

// Colour bar: solids, two-colour overprints, and 50% tints per plate.
const bar = document.getElementById("colorbar")!;
const solids: Plate[][] = [["c"], ["m"], ["y"], ["k"], ["c", "m"], ["c", "y"], ["m", "y"], ["c", "m", "y"]];
for (const inks of solids) {
  const patch = document.createElement("i");
  patch.className = "patch";
  patch.innerHTML = inks.map((p) => `<b class="ink ink-${p}"></b>`).join("");
  bar.append(patch);
}
for (const p of PLATES) {
  const patch = document.createElement("i");
  patch.className = "patch patch--tint";
  patch.innerHTML = `<b class="ink ink-${p}" style="--angle:${SCREEN_ANGLES[p]}deg"></b>`;
  bar.append(patch);
}

// ---------------------------------------------------------------------------
// Pipeline node graph (left panel)
// ---------------------------------------------------------------------------

const pipelineEl = document.getElementById("pipeline")!;
const pipelineTab = document.getElementById("pipeline-tab")!;

const pipeline = createPipeline(pipelineEl, (what) => {
  // Muting a node flips the matching control, so both panels stay in sync.
  const box =
    what === "grain" || what === "bleed"
      ? (panel.elements.namedItem(what) as HTMLInputElement)
      : panel.querySelector<HTMLInputElement>(`input[name="plate"][value="${what}"]`)!;
  box.checked = !box.checked;
  box.dispatchEvent(new Event("input", { bubbles: true }));
});

const checked = (sel: string) => panel.querySelector<HTMLInputElement>(sel)!.checked;
function refreshGraph() {
  pipeline.update({
    ...state,
    ucr: ucr(),
    plates: Object.fromEntries(PLATES.map((p) => [p, checked(`input[name="plate"][value="${p}"]`)])) as Record<Plate, boolean>,
    grain: checked('input[name="grain"]'),
    bleed: checked('input[name="bleed"]'),
  });
}

function refreshThumbs(fig: Figure) {
  if (pipelineEl.hidden) return;
  pipeline.thumbnails(fig.source?.data, fig.canvases, getComputedStyle(root).getPropertyValue("--paper"));
}

function togglePipeline(show = pipelineEl.hidden) {
  pipelineEl.hidden = !show;
  pipelineTab.hidden = show;
  if (show) {
    refreshGraph();
    const hero = figures.find((f) => f.art === "hero");
    if (hero?.source) refreshThumbs(hero);
  }
}
pipelineTab.addEventListener("click", () => togglePipeline(true));

// ---------------------------------------------------------------------------
// Controls
// ---------------------------------------------------------------------------

function applyMisregistration() {
  // Riso drums register far more loosely than an offset press.
  const amount = state.mis * (state.press === "riso" ? 1.8 : 1);
  for (const p of PLATES) {
    root.style.setProperty(`--mis-${p}-x`, `${DRIFT[p][0] * amount}px`);
    root.style.setProperty(`--mis-${p}-y`, `${DRIFT[p][1] * amount}px`);
  }
  document.getElementById("mis-out")!.textContent = `${state.mis.toFixed(2)} px`;
}

function applyCell() {
  const label = state.screen === "am" ? `${Math.round(96 / state.cell)} lpi` : `${(state.cell / 2.5).toFixed(1)} px grain`;
  document.getElementById("cell-out")!.textContent = state.screen === "contone" ? "n/a" : label;
}

const toggle = (attr: string, on: boolean) => root.toggleAttribute(attr, on);

panel.addEventListener("input", () => queueMicrotask(refreshGraph));
panel.addEventListener("input", (e) => {
  const input = e.target as HTMLInputElement;
  switch (input.name) {
    case "press":
      state.press = input.value as Press;
      root.dataset.press = state.press;
      document.getElementById("slug-press")!.textContent =
        state.press === "cmyk" ? "PROCESS CMYK" : "RISO · BLUE / FL. PINK / YELLOW";
      // Riso is usually printed with a grainy stochastic screen.
      if (state.press === "riso" && state.screen === "am") {
        state.screen = "fm";
        (panel.elements.namedItem("screen") as RadioNodeList).value = "fm";
      }
      applyMisregistration();
      applyCell();
      renderAll();
      break;
    case "screen":
      state.screen = input.value as Screen["kind"];
      applyCell();
      renderAll();
      break;
    case "cell":
      state.cell = Number(input.value);
      applyCell();
      renderAll();
      break;
    case "mis":
      state.mis = Number(input.value);
      applyMisregistration();
      break;
    case "plate":
      toggle(`data-hide-${input.value}`, !input.checked);
      for (const fig of figures) fig.canvases[input.value as Plate].style.display = input.checked ? "" : "none";
      for (const fig of figures) if (fig.art === "hero" && fig.source) refreshThumbs(fig);
      break;
    case "grain":
    case "bleed":
    case "grid":
      toggle(`data-${input.name}`, input.checked);
      break;
  }
});

addEventListener("keydown", (e) => {
  if (e.key === "h" || e.key === "H") panel.hidden = !panel.hidden;
  if (e.key === "p" || e.key === "P") togglePipeline();
  if (e.key === "g" || e.key === "G") {
    const box = panel.elements.namedItem("grid") as HTMLInputElement;
    box.checked = !box.checked;
    toggle("data-grid", box.checked);
  }
});

let resizeTimer = 0;
addEventListener("resize", () => {
  fit();
  refreshGraph();
  clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(renderAll, 250);
});

// Query-string overrides, handy for screenshots: ?press=riso&screen=fm&mis=3&panel=0
const params = new URLSearchParams(location.search);
for (const [name, value] of params) {
  const field = panel.elements.namedItem(name);
  if (field instanceof RadioNodeList) {
    field.value = value;
    [...field].find((n) => (n as HTMLInputElement).checked)?.dispatchEvent(new Event("input", { bubbles: true }));
  } else if (field instanceof HTMLInputElement) {
    if (field.type === "checkbox") field.checked = value !== "0";
    else field.value = value;
    field.dispatchEvent(new Event("input", { bubbles: true }));
  }
}
if (params.get("panel") === "0") panel.hidden = true;
togglePipeline(params.get("pipeline") !== "0");
// Phones: graph and controls start closed behind a dock (desktop unchanged).
mobileDock({ panel, pipeline: pipelineEl, togglePipeline, collapse: !params.has("pipeline") && !params.has("panel") });

fit();
applyMisregistration();
applyCell();
// The hero's knocked-out title is drawn on canvas, so its font must be loaded first.
await document.fonts.load('100px "Anton"');
await document.fonts.ready;
fontsReady = true;
renderAll();
