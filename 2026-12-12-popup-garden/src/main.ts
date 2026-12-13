import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { CARD_T, createBook, type Book } from "./book.ts";
import { PAGE_W } from "./content.ts";
import { GARDEN } from "./garden.ts";
import { ROBOT } from "./robot.ts";
import { solveVFold } from "./folds.ts";
import { fibreCanvas, paperMaterial, paperUniforms } from "./paper.ts";
import { STAGES, createPipeline, type Stage } from "./pipeline.ts";
import { mobileDock } from "./mobile.ts";

// Fonts first: the page art is painted into canvases once, so the serif has
// to be ready before the first stroke (falls back to Georgia offline).
await Promise.race([
  Promise.all(["400", "600", "700", "800"].map((w) => document.fonts.load(`${w} 40px Fraunces`))),
  new Promise((r) => setTimeout(r, 2500)),
]).catch(() => {});

// ---------------------------------------------------------------------------
// Renderer, camera, orbit
// ---------------------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.getElementById("app")!.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color("#d8cbb2");

const camera = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.05, 50);
camera.position.set(0, 2.75, 2.55);

// ---------------------------------------------------------------------------
// Book, table, light
// ---------------------------------------------------------------------------
// Two books on one table. Only the active one is interactive; switching
// slides one off and the other on (see "Shelf" below).
const books: Record<string, Book> = { garden: createBook(GARDEN), robot: createBook(ROBOT) };
for (const b of Object.values(books)) scene.add(b.root);
let book = books.garden!;

const table = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), paperMaterial({ color: "#d6c7ab", roughness: 1 }));
table.rotation.x = -Math.PI / 2;
table.position.y = -0.026;
table.receiveShadow = true;
scene.add(table);

const hemi = new THREE.HemisphereLight("#fff6e8", "#b9a685", 1.25);
scene.add(hemi);
const sun = new THREE.DirectionalLight("#fff1dc", 2.6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = sun.shadow.camera.bottom = -1.7;
sun.shadow.camera.right = sun.shadow.camera.top = 1.7;
sun.shadow.camera.near = 0.5;
sun.shadow.camera.far = 12;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.006;
sun.shadow.radius = 3;
scene.add(sun, sun.target);

// ---------------------------------------------------------------------------
// Post: ambient occlusion in the creases, then a soft vignette + film grain
// ---------------------------------------------------------------------------
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const gtao = new GTAOPass(scene, camera, innerWidth, innerHeight);
gtao.blendIntensity = 0.9;
composer.addPass(gtao);
const vignette = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uAmount: { value: 1 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float uTime, uAmount; varying vec2 vUv;
    float hash(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      float n = hash(vec3(gl_FragCoord.xy, floor(uTime * 24.0))) - 0.5;
      float vig = smoothstep(1.3, 0.35, length((vUv - 0.5) * vec2(1.0, 0.8)) * 1.7);
      c.rgb = mix(c.rgb, c.rgb * vig, 0.45 * uAmount) + n * 0.035 * uAmount;
      gl_FragColor = c;
    }`,
});
composer.addPass(vignette);
composer.addPass(new OutputPass());

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0.08, 0.08);
controls.enableDamping = true;
controls.enablePan = false;
controls.minDistance = 1.4;
controls.maxDistance = 7;
controls.maxPolarAngle = 1.35;

// ---------------------------------------------------------------------------
// Page turning
// ---------------------------------------------------------------------------
// Every leaf has a turn fraction t (0 = lying on the right, 1 = on the left).
// Turning tweens it; dragging writes it directly.
type Tween = { from: number; to: number; start: number; dur: number };
let tweens: (Tween | null)[] = book.leaves.map(() => null);
let now = 0;
let spread = 0; // number of leaves turned: 0 = closed (front), leaves.length = closed (back)
let drag: { leaf: number; x0: number; t0: number; moved: boolean; px: number } | null = null;
let driver = "tween";

function turnTime() {
  return num("turn");
}

function goTo(s: number) {
  s = THREE.MathUtils.clamp(s, 0, book.leaves.length);
  const changing = book.leaves.map((l, i) => (i < s ? 1 : 0) !== (tweens[i]?.to ?? Math.round(l.t)));
  let delay = 0;
  const order = s > spread ? [...book.leaves.keys()] : [...book.leaves.keys()].reverse();
  for (const i of order) {
    if (!changing[i]) continue;
    const to = i < s ? 1 : 0;
    tweens[i] = { from: book.leaves[i]!.t, to, start: now + delay, dur: turnTime() * Math.abs(to - book.leaves[i]!.t) + 0.05 };
    delay += turnTime() * 0.35;
  }
  spread = s;
  driver = "tween";
  updateDots();
}

const smooth = (x: number) => x * x * (3 - 2 * x);
function stepTweens() {
  tweens.forEach((tw, i) => {
    if (!tw || drag?.leaf === i) return;
    const k = THREE.MathUtils.clamp((now - tw.start) / tw.dur, 0, 1);
    // The leaf's own angle is already eased in book.ts, so a linear-ish
    // tween here reads as a hand lifting and laying down the page.
    book.leaves[i]!.t = THREE.MathUtils.lerp(tw.from, tw.to, smooth(k) * 0.3 + k * 0.7);
    if (k >= 1) tweens[i] = null;
  });
}

// Pointer: grab a page to turn it, anywhere else orbits.
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
function pageHit(e: PointerEvent) {
  if (sliding) return null;
  ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  return ray.intersectObjects(book.leaves.map((l) => l.group), true)[0] ?? null;
}
function halfWidthPx() {
  const a = new THREE.Vector3(book.root.position.x, 0, 0).project(camera);
  const b = new THREE.Vector3(book.root.position.x + PAGE_W, 0, 0).project(camera);
  return Math.max(60, Math.abs(b.x - a.x) * innerWidth * 0.5);
}

renderer.domElement.addEventListener("pointerdown", (e) => {
  const hit = e.button === 0 ? pageHit(e) : null;
  if (!hit) return;
  const right = hit.point.x > book.root.position.x;
  const leaf = right ? spread : spread - 1;
  if (leaf < 0 || leaf >= book.leaves.length) return;
  controls.enabled = false;
  tweens[leaf] = null;
  drag = { leaf, x0: e.clientX, t0: book.leaves[leaf]!.t, moved: false, px: halfWidthPx() };
  driver = "drag";
  renderer.domElement.setPointerCapture(e.pointerId);
}, { capture: true }); // capture: runs before OrbitControls' own listener
renderer.domElement.addEventListener("pointermove", (e) => {
  if (!drag) return;
  const dx = drag.x0 - e.clientX;
  if (Math.abs(dx) > 5) drag.moved = true;
  book.leaves[drag.leaf]!.t = THREE.MathUtils.clamp(drag.t0 + dx / (2 * drag.px), 0, 1);
});
const release = () => {
  if (!drag) return;
  const l = book.leaves[drag.leaf]!;
  const to = drag.moved ? (l.t > 0.5 ? 1 : 0) : drag.t0 < 0.5 ? 1 : 0;
  tweens[drag.leaf] = { from: l.t, to, start: now, dur: turnTime() * Math.abs(to - l.t) + 0.05 };
  spread = to ? drag.leaf + 1 : drag.leaf;
  drag = null;
  controls.enabled = true;
  updateDots();
};
renderer.domElement.addEventListener("pointerup", release);
renderer.domElement.addEventListener("pointercancel", release);

// Turner bar
const dots = document.getElementById("dots")!;
function buildDots() {
  const labels = ["Cover", ...book.content.spreads.map((s) => s.title), "Back"];
  dots.innerHTML = labels.map((l, i) => `<i data-s="${i}" title="${l}"></i>`).join("");
  updateDots();
}
dots.addEventListener("click", (e) => {
  const s = (e.target as HTMLElement).dataset.s;
  if (s) goTo(Number(s));
});
function updateDots() {
  dots.querySelectorAll("i").forEach((d, i) => d.classList.toggle("on", i === spread));
}
document.getElementById("prev")!.addEventListener("click", () => goTo(spread - 1));
document.getElementById("next")!.addEventListener("click", () => goTo(spread + 1));

// ---------------------------------------------------------------------------
// Shelf: switch books
// ---------------------------------------------------------------------------
// Each book keeps its own place (which spread is open) while it's away.
const places: Record<string, { spread: number; tweens: (Tween | null)[] }> = {};
const shelf = document.getElementById("shelf")!;
shelf.innerHTML = Object.entries(books)
  .map(([id, b]) => `<button type="button" data-book="${id}">${b.content.title}</button>`)
  .join("");
let sliding: { out: Book; in: Book; k: number } | null = null;
const SLIDE = 3.4; // how far a book travels off the table
function switchBook(id: string, instant = false) {
  const next = books[id];
  if (!next || next === book || sliding) return;
  places[book.content.id] = { spread, tweens };
  const out = book;
  book = next;
  const saved = places[id];
  spread = saved?.spread ?? 0;
  tweens = saved?.tweens ?? book.leaves.map(() => null);
  drag = null;
  controls.enabled = true;
  book.root.visible = true;
  // Each book asks for its own paper: the robot book is toothier.
  if (book.content.grain) {
    field("tone").value = String(book.content.grain.tone);
    field("relief").value = String(book.content.grain.relief);
    readPanel();
  }
  if (instant) {
    out.root.visible = false;
    out.state.shift = 0;
    book.state.shift = 0;
  } else {
    sliding = { out, in: book, k: 0 };
    book.state.shift = -SLIDE;
  }
  buildDots();
  markShelf();
  lastArt = -1;
}
function stepSlide(dt: number) {
  if (!sliding) return;
  sliding.k = Math.min(1, sliding.k + dt / 1.1);
  const e = sliding.k * sliding.k * (3 - 2 * sliding.k);
  sliding.out.state.shift = SLIDE * e;
  sliding.in.state.shift = -SLIDE * (1 - e);
  if (sliding.k >= 1) {
    sliding.out.root.visible = false;
    sliding.out.state.shift = 0;
    sliding = null;
  }
}
function markShelf() {
  shelf.querySelectorAll<HTMLButtonElement>("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.book === book.content.id)));
}
shelf.addEventListener("click", (e) => {
  const id = (e.target as HTMLElement).closest<HTMLButtonElement>("button")?.dataset.book;
  if (id) switchBook(id);
});
books.robot!.root.visible = false;
markShelf();

// ---------------------------------------------------------------------------
// Controls panel
// ---------------------------------------------------------------------------
const panel = document.getElementById("panel") as HTMLFormElement;
const field = (n: string) => panel.elements.namedItem(n) as HTMLInputElement;
function num(n: string) {
  return Number(field(n).value);
}
const stages = Object.fromEntries(STAGES.map((s) => [s, true])) as Record<Stage, boolean>;

function placeSun() {
  const az = THREE.MathUtils.degToRad(num("az"));
  const el = THREE.MathUtils.degToRad(num("el"));
  sun.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).multiplyScalar(5);
}

function readPanel() {
  for (const s of STAGES) stages[s] = panel.querySelector<HTMLInputElement>(`input[name="stage"][value="${s}"]`)!.checked;
  book.state.kinematics = stages.kinematics;
  book.state.cardScale = stages.edges ? num("thick") : 0.06;
  paperUniforms.uPrint.value = stages.print ? 1 : 0;
  paperUniforms.uGrainScale.value = num("gscale");
  paperUniforms.uTone.value = stages.grain ? num("tone") : 0;
  paperUniforms.uRelief.value = stages.grain ? num("relief") : 0;
  if (renderer.shadowMap.enabled !== stages.shadows) {
    // Shadow maps are compiled into the shaders, so the programs must rebuild.
    renderer.shadowMap.enabled = sun.castShadow = stages.shadows;
    scene.traverse((o) => {
      if ((o as THREE.Mesh).material) for (const m of [(o as THREE.Mesh).material].flat()) m.needsUpdate = true;
    });
  }
  gtao.enabled = stages.ao;
  gtao.updateGtaoMaterial({ radius: num("ao"), distanceExponent: 1.4, thickness: 1, scale: 1 });
  vignette.uniforms.uAmount!.value = stages.vignette ? 1 : 0;
  placeSun();
  for (const out of panel.querySelectorAll<HTMLOutputElement>("output[data-for]")) {
    const v = num(out.dataset.for!);
    out.textContent = v.toFixed(out.dataset.digits ? Number(out.dataset.digits) : 2);
  }
  refreshGraph();
}
panel.addEventListener("input", readPanel);

// ---------------------------------------------------------------------------
// Pipeline graph
// ---------------------------------------------------------------------------
const pipelineEl = document.getElementById("pipeline")!;
const pipelineTab = document.getElementById("pipeline-tab")!;
const pipeline = createPipeline(pipelineEl, (stage) => {
  const box = panel.querySelector<HTMLInputElement>(`input[name="stage"][value="${stage}"]`)!;
  box.checked = !box.checked;
  readPanel();
});

function counts() {
  let tris = 0, halves = 0;
  for (const r of book.rigs) for (const p of r.parts) {
    halves++;
    tris += p.mesh.geometry.attributes.position!.count / 3;
  }
  return { tris, halves };
}

/** The spread most in view: the one with the widest opening angle. */
function focus() {
  let k = 0;
  book.state.phis.forEach((p, i) => p > book.state.phis[k]! && (k = i));
  return k;
}

function refreshGraph() {
  if (pipelineEl.hidden) return;
  const k = focus();
  const phi = book.state.phis[k]!;
  const def = book.content.spreads[k]!;
  const { tris, halves } = counts();
  const hero = def.pieces.find((p) => p.hero) ?? def.pieces.find((p) => p.mount.kind === "vfold")!;
  const v = hero.mount.kind === "vfold" ? hero.mount.v : null;
  const moving = book.leaves.findIndex((l) => l.t > 0.001 && l.t < 0.999);
  pipeline.update({
    spread: phi > 0.05 ? `${k + 1} · ${def.title}` : spread === 0 ? "cover" : "back",
    leaf: moving >= 0 ? `#${moving} ${book.leaves[moving]!.t.toFixed(2)}` : "at rest",
    mode: auto ? "auto-flip" : driver,
    phi,
    bed: def.bed ? { d: def.bed.d, h: def.bed.h, lift: def.bed.h } : null,
    vfold: v ? { name: hero.name, alpha: v.alpha, beta: v.beta, psi: solveVFold(stages.kinematics ? phi : Math.PI, v).psi } : null,
    pieces: halves,
    tris,
    thickness: CARD_T * book.state.cardScale,
    grainScale: num("gscale"),
    tone: paperUniforms.uTone.value,
    relief: paperUniforms.uRelief.value,
    azimuth: num("az"),
    elevation: num("el"),
    aoRadius: num("ao"),
    stages,
  });
}
let lastArt = -1;
function refreshThumbs() {
  const k = focus();
  if (k === lastArt) return;
  lastArt = k;
  pipeline.thumbnails(book.spreadCanvases[k]!, fibreCanvas);
}

function togglePipeline(show = pipelineEl.hidden) {
  pipelineEl.hidden = !show;
  pipelineTab.hidden = show;
  lastArt = -1;
  refreshGraph();
}
pipelineTab.addEventListener("click", () => togglePipeline(true));

// ---------------------------------------------------------------------------
// Keys, auto-flip, resize, URL overrides
// ---------------------------------------------------------------------------
let auto = false;
let autoNext = 0;
let autoDir = 1;
addEventListener("keydown", (e) => {
  if (e.key === "h" || e.key === "H") panel.hidden = !panel.hidden;
  if (e.key === "p" || e.key === "P") togglePipeline();
  if (e.key === "ArrowRight") goTo(spread + 1);
  if (e.key === "ArrowLeft") goTo(spread - 1);
  if (e.key === " ") {
    field("auto").checked = !field("auto").checked;
    e.preventDefault();
    panel.dispatchEvent(new Event("input"));
  }
});
panel.addEventListener("input", () => {
  auto = field("auto").checked;
  autoNext = now + 0.4;
});

function resize() {
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  // Keep the open book in frame on tall screens.
  camera.fov = camera.aspect < 1 ? 30 / Math.max(0.55, camera.aspect) : 30;
  camera.updateProjectionMatrix();
  refreshGraph();
}
addEventListener("resize", resize);

// ?spread=2&turn=0.4 parks a leaf mid-turn, handy for screenshots.
const params = new URLSearchParams(location.search);
for (const [name, value] of params) {
  const f = panel.elements.namedItem(name);
  if (f instanceof HTMLInputElement && f.type === "checkbox") f.checked = value !== "0";
  else if (f instanceof HTMLInputElement) f.value = value;
}
for (const s of params.get("mute")?.split(",") ?? []) {
  const box = panel.querySelector<HTMLInputElement>(`input[name="stage"][value="${s}"]`);
  if (box) box.checked = false;
}
if (params.get("panel") === "0") panel.hidden = true;
if (params.get("ui") === "0") {
  panel.hidden = true;
  document.querySelector<HTMLElement>(".turner")!.hidden = true;
  shelf.hidden = true;
  document.querySelector<HTMLElement>(".credit")!.hidden = true;
}
if (params.get("book") === "robot") switchBook("robot", true);
const start = Number(params.get("spread") ?? 1);
spread = start;
book.leaves.forEach((l, i) => (l.t = i < start ? 1 : 0));
if (params.has("turn") && start < book.leaves.length) book.leaves[start]!.t = Number(params.get("turn"));
if (params.has("cam")) {
  const [x, y, z] = params.get("cam")!.split(",").map(Number);
  camera.position.set(x!, y!, z!);
}
if (params.has("target")) {
  const [x, y, z] = params.get("target")!.split(",").map(Number);
  controls.target.set(x!, y!, z!);
}
auto = field("auto").checked;
buildDots();
readPanel();
resize();
togglePipeline(params.get("pipeline") !== "0" && params.get("ui") !== "0");
pipelineTab.hidden = !pipelineEl.hidden || params.get("ui") === "0";
// Phones: graph and controls start closed behind a dock (desktop unchanged).
if (params.get("ui") !== "0") {
  mobileDock({ panel, pipeline: pipelineEl, togglePipeline, collapse: !params.has("pipeline") && !params.has("panel") });
}

// ---------------------------------------------------------------------------
// Frame loop
// ---------------------------------------------------------------------------
const timer = new THREE.Timer();
let lastGraph = 0;
renderer.setAnimationLoop((time) => {
  timer.update(time);
  const dt = Math.min(timer.getDelta(), 0.1);
  now += dt;
  if (auto && !drag && now > autoNext && tweens.every((t) => !t)) {
    if (spread + autoDir > book.leaves.length - 1 || spread + autoDir < 1) autoDir = -autoDir;
    goTo(spread + autoDir);
    autoNext = now + turnTime() + 2.2;
  }
  stepTweens();
  stepSlide(dt);
  for (const b of Object.values(books)) if (b.root.visible) b.update();
  controls.update(dt);
  vignette.uniforms.uTime!.value = now;
  composer.render(dt);
  if (!pipelineEl.hidden && now - lastGraph > 0.1) {
    lastGraph = now;
    refreshGraph();
    refreshThumbs();
  }
});
