import { createRenderer, type Uniforms } from "./renderer.ts";
import { STAGES, STAGE_BIT, THUMBS, createPipeline, type Stage } from "./pipeline.ts";
import { mobileDock } from "./mobile.ts";
import { SWATCH_FRAG } from "./swatch.glsl.ts";

const canvas = document.getElementById("view") as HTMLCanvasElement;
const main = createRenderer(canvas);
// Flat mode: the flower's surface spread over the whole page (swatch.glsl.ts).
const flat = createRenderer(canvas, SWATCH_FRAG);

// The flower sits around (-0.15, -0.3) in shader units and is ~4 units wide.
const params0 = new URLSearchParams(location.search);
// ?focus=x,y,zoom frames a detail (handy for screenshots)
const focus = params0.get("focus")?.split(",").map(Number);
const CENTER: [number, number] = focus ? [focus[0]!, focus[1]!] : [-0.15, -0.3];
const ZOOM = focus?.[2] ?? 1;
const DEFAULT_LIGHT: [number, number] = [-0.55, 0.62];

const params = new URLSearchParams(location.search);
const frozen = params.has("t") ? Number(params.get("t")) : null;

// ---------------------------------------------------------------------------
// Controls panel
// ---------------------------------------------------------------------------
const panel = document.getElementById("panel") as HTMLFormElement;
const field = (n: string) => panel.elements.namedItem(n) as HTMLInputElement | HTMLSelectElement;
const num = (n: string) => Number(field(n).value);
const stages = Object.fromEntries(STAGES.map((s) => [s, true])) as Record<Stage, boolean>;
const stageBox = (s: Stage) => panel.querySelector<HTMLInputElement>(`input[name="stage"][value="${s}"]`)!;

// URL overrides: any control by name (?density=1.4&view=3), plus ?mute=a,b
for (const [k, v] of params) {
  const f = panel.elements.namedItem(k);
  if (f instanceof HTMLInputElement && f.type === "checkbox") f.checked = v !== "0";
  else if (f instanceof HTMLInputElement || f instanceof HTMLSelectElement) f.value = v;
}
for (const m of (params.get("mute") ?? "").split(",").filter(Boolean)) {
  if ((STAGES as readonly string[]).includes(m)) stageBox(m as Stage).checked = false;
}
if (params.has("clean")) {
  panel.hidden = true;
  document.querySelector<HTMLElement>(".credit")!.hidden = true;
  document.getElementById("pipeline-tab")!.hidden = true;
  document.querySelector<HTMLElement>(".modes")!.hidden = true;
}

function readPanel() {
  document.documentElement.dataset.mode = isFlat() ? "flat" : "flower";
  for (const b of document.querySelectorAll<HTMLButtonElement>(".modes button")) {
    b.setAttribute("aria-pressed", String(b.dataset.mode === field("mode").value));
  }
  for (const s of STAGES) stages[s] = stageBox(s).checked;
  for (const out of panel.querySelectorAll<HTMLOutputElement>("output[data-for]")) {
    out.textContent = num(out.dataset.for!).toFixed(2);
  }
  refreshGraph(true);
}
panel.addEventListener("input", readPanel);

// The mode switch at the top: flips the panel's Mode menu and keeps the URL
// shareable (?mode=flat), so a link opens straight into the ink blot.
for (const b of document.querySelectorAll<HTMLButtonElement>(".modes button")) {
  b.addEventListener("click", () => {
    field("mode").value = b.dataset.mode!;
    const url = new URL(location.href);
    if (b.dataset.mode === "flat") url.searchParams.set("mode", "flat");
    else url.searchParams.delete("mode");
    history.replaceState(null, "", url);
    readPanel();
  });
}

function stageMask() {
  return STAGES.reduce((m, s) => (stages[s] ? m | STAGE_BIT[s] : m), 0);
}

// ---------------------------------------------------------------------------
// Light follows the pointer; drifts in a slow loop when you leave it alone
// ---------------------------------------------------------------------------
let light: [number, number] = params.has("light")
  ? (params.get("light")!.split(",").map(Number) as [number, number])
  : [...DEFAULT_LIGHT];
let target: [number, number] = [...light];
let lastMove = -1e9;

canvas.addEventListener("pointermove", (e) => {
  const r = canvas.getBoundingClientRect();
  // pointer relative to the middle of the screen, as a direction toward it
  const x = (e.clientX - r.left - r.width / 2) / (r.height / 2);
  const y = -(e.clientY - r.top - r.height / 2) / (r.height / 2);
  const len = Math.hypot(x, y) || 1;
  const k = Math.min(1, len) / len;
  target = [x * k * 1.1, y * k * 1.1];
  lastMove = performance.now();
});

// ---------------------------------------------------------------------------
// Framing: keep the whole flower in view on any aspect ratio
// ---------------------------------------------------------------------------
function span() {
  const aspect = canvas.width / canvas.height;
  return Math.max(5.8, 5.0 / aspect) / ZOOM;
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, params.has("dpr") ? Number(params.get("dpr")) : 2);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
}
addEventListener("resize", resize);
resize();

const isFlat = () => field("mode").value === "flat";

function uniforms(time: number): Uniforms {
  const flatMode = isFlat();
  return {
    coverage: num("coverage"),
    fleckSize: num("fleckSize"),
    flecks: num("flecks"),
    soft: num("soft"),
    yellow: num("yellow"),
    mirror: (field("mirror") as HTMLInputElement).checked ? 1 : 0,
    blot: num("blot"),
    time,
    light,
    stages: stageMask(),
    view: flatMode ? (num("view") === 3 ? 3 : 0) : num("view"),
    center: flatMode ? [0, 0] : CENTER,
    // flat: about four pattern units fill the screen's height at scale 1
    span: flatMode ? 4.0 / num("scale") : span(),
    density: num("density"),
    dotSize: num("dotSize"),
    sheen: num("sheen"),
    sparkle: num("sparkle"),
    veins: num("veins"),
    transl: num("transl"),
    ruffle: num("ruffle"),
    grain: num("grain"),
    backdrop: num("backdrop"),
  };
}

// ---------------------------------------------------------------------------
// Pipeline graph + live thumbnails (the same shader in a little canvas)
// ---------------------------------------------------------------------------
const pipelineEl = document.getElementById("pipeline")!;
const pipelineTab = document.getElementById("pipeline-tab")!;
const pipeline = createPipeline(pipelineEl, (stage) => {
  const box = stageBox(stage);
  box.checked = !box.checked;
  readPanel();
});
const thumbGL = document.createElement("canvas");
thumbGL.width = 256;
thumbGL.height = 96;
let thumbs: ReturnType<typeof createRenderer> | null = null;
let lastThumbs = 0;
let fps = 60;

function refreshGraph(force = false) {
  if (pipelineEl.hidden) return;
  const now = performance.now();
  pipeline.update({
    light, fps,
    density: num("density"), dotSize: num("dotSize"), sheen: num("sheen"), sparkle: num("sparkle"),
    veins: num("veins"), transl: num("transl"), ruffle: num("ruffle"), grain: num("grain"),
    backdrop: num("backdrop") === 0 ? "sage" : "paper",
    stages,
  });
  if (!force && now - lastThumbs < 300) return;
  lastThumbs = now;
  thumbs ??= createRenderer(thumbGL);
  const base = uniforms(now / 1000);
  for (const t of THUMBS) {
    thumbs.draw({ ...base, view: t.view, center: t.center, span: t.span, grain: 0 });
    const c = pipeline.thumbCanvas(t.name);
    c.getContext("2d")!.drawImage(thumbGL, 0, 0, c.width, c.height);
  }
}

function togglePipeline(show = pipelineEl.hidden) {
  pipelineEl.hidden = !show;
  pipelineTab.hidden = show || params.has("clean");
  refreshGraph(true);
}
pipelineTab.addEventListener("click", () => togglePipeline(true));
if (params.has("graph")) togglePipeline(true);
// Phones: graph and controls start closed behind a dock (desktop unchanged).
if (!params.has("clean")) {
  mobileDock({ panel, pipeline: pipelineEl, togglePipeline, collapse: !params.has("graph") && !params.has("panel") });
}

addEventListener("keydown", (e) => {
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) {
    if (e.target.type !== "range" && e.target.type !== "checkbox") return;
  }
  if (e.key === "h" || e.key === "H") panel.hidden = !panel.hidden;
  if (e.key === "p" || e.key === "P") togglePipeline();
});

// ---------------------------------------------------------------------------
// Loop
// ---------------------------------------------------------------------------
readPanel();
let prev = performance.now();
function frame(now: number) {
  const dt = Math.min(0.1, (now - prev) / 1000);
  prev = now;
  fps += (1 / Math.max(dt, 1e-3) - fps) * 0.05;
  const t = frozen ?? now / 1000;

  if (frozen === null) {
    if (field("drift") instanceof HTMLInputElement && (field("drift") as HTMLInputElement).checked && now - lastMove > 2500) {
      const a = 2.3 + 0.5 * Math.sin(t * 0.21);
      target = [Math.cos(a) * 0.85, Math.sin(a) * 0.85];
    }
    const k = 1 - Math.exp(-dt * 4);
    light = [light[0] + (target[0] - light[0]) * k, light[1] + (target[1] - light[1]) * k];
  }

  (isFlat() ? flat : main).draw(uniforms(t));
  refreshGraph();
  if (frozen === null) requestAnimationFrame(frame);
  else document.body.dataset.ready = "1";
}
requestAnimationFrame(frame);
