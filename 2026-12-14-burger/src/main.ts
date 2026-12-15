import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { DIM, bottomBunGeometry, pattyGeometry, sauceGeometry, topBunGeometry } from "./shapes.ts";
import { foodMaterial, shared, stages } from "./food.ts";
import { STAGES, createPipeline, type StageId } from "./pipeline.ts";
import { mobileDock } from "./mobile.ts";

const params = new URLSearchParams(location.search);

// ---------------------------------------------------------------------------
// Renderer: transparent canvas over a CSS-white page. The background is then
// exactly #fff (tone mapping never touches it), and the shadow catcher below
// the burger only darkens it.
// ---------------------------------------------------------------------------
const app = document.getElementById("app")!;
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.setClearColor(0xffffff, 0);
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
app.append(renderer.domElement);

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.75;

const camera = new THREE.PerspectiveCamera(28, innerWidth / innerHeight, 0.5, 200);
const target = new THREE.Vector3(0, 2.15, 0);

// ---------------------------------------------------------------------------
// The burger: four parts stacked bottom to top.
// ---------------------------------------------------------------------------
const burger = new THREE.Group();
scene.add(burger);

const pattyY = DIM.botH - 0.02;
const sauceY = pattyY + DIM.pattyT + 0.02;
const topY = sauceY + DIM.sauceT + 0.02;

const parts = {
  bottomBun: new THREE.Mesh(
    bottomBunGeometry(),
    foodMaterial("bottomBun", { cut: DIM.botH, cutDir: 1, h: DIM.botH, gaps: [DIM.botH, DIM.botH] }),
  ),
  patty: new THREE.Mesh(pattyGeometry(), foodMaterial("patty", { cut: 0, cutDir: 1, h: DIM.pattyT, gaps: [0.0, DIM.pattyT] })),
  sauce: new THREE.Mesh(sauceGeometry(), foodMaterial("sauce", { cut: 0, cutDir: 1, h: DIM.sauceT, gaps: [DIM.sauceT, DIM.sauceT] })),
  topBun: new THREE.Mesh(topBunGeometry(), foodMaterial("topBun", { cut: 0, cutDir: -1, h: DIM.topH, gaps: [0, 0] })),
};
const baseY = { bottomBun: 0, patty: pattyY, sauce: sauceY, topBun: topY };
const order = ["bottomBun", "patty", "sauce", "topBun"] as const;
for (const k of order) {
  const m = parts[k];
  m.castShadow = true;
  m.receiveShadow = true;
  m.position.y = baseY[k];
  burger.add(m);
}
// A real burger never sits perfectly: the top is set down a bit off-centre
// and a little tilted, and the patty slid when it was wrapped.
parts.topBun.position.x = 0.06;
parts.topBun.rotation.set(0.012, 0.4, -0.018);
parts.patty.position.set(-0.08, pattyY, 0.05);
parts.patty.rotation.y = 1.1;
parts.sauce.position.x = -0.04;
parts.sauce.rotation.y = -0.3;
burger.rotation.y = -0.5;

// ---------------------------------------------------------------------------
// Light: a big soft key from the upper left, the room environment as fill,
// and a weak back/rim light for the edge glow on the crust.
// ---------------------------------------------------------------------------
const key = new THREE.DirectionalLight(0xfff4e6, 2.3);
key.position.set(-7, 13, 8);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.left = -8;
key.shadow.camera.right = 8;
key.shadow.camera.top = 8;
key.shadow.camera.bottom = -8;
key.shadow.camera.near = 1;
key.shadow.camera.far = 40;
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.025;
key.shadow.radius = 6;
scene.add(key);

const rim = new THREE.DirectionalLight(0xffffff, 0.9);
rim.position.set(6, 6, -9);
scene.add(rim);

// ---------------------------------------------------------------------------
// Ground: invisible except for shadows. Two layers, like a real photo on
// white: the key light's soft cast shadow, plus a tight dark contact shadow
// where the bun touches the table (no light gets in there from any side).
// ---------------------------------------------------------------------------
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2),
  new THREE.ShadowMaterial({ color: 0x3a2a1a, opacity: 0.2 }),
);
ground.receiveShadow = true;
scene.add(ground);

function radialTexture(stops: [number, number][]) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [t, a] of stops) grad.addColorStop(t, `rgba(0,0,0,${a})`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
function shadowDisc(size: number, tex: THREE.Texture, opacity: number, color = 0x2a1c10) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: tex, color, transparent: true, opacity, depthWrite: false, toneMapped: false }),
  );
  m.position.y = 0.01;
  m.renderOrder = -1;
  scene.add(m);
  return m;
}
const contact = shadowDisc(
  DIM.bunR * 2 * 1.08,
  radialTexture([[0, 1], [0.78, 0.95], [0.86, 0.6], [0.93, 0.15], [1, 0]]),
  0.6,
);
const ambientShadow = shadowDisc(
  DIM.bunR * 2 * 1.9,
  radialTexture([[0, 0.9], [0.4, 0.55], [0.6, 0.22], [0.8, 0.06], [1, 0]]),
  0.32,
);

// ---------------------------------------------------------------------------
// Camera framing: keep the whole burger in view in any aspect, a phone held
// upright included.
// ---------------------------------------------------------------------------
function frame() {
  const aspect = innerWidth / innerHeight;
  camera.aspect = aspect;
  const radius = 6.2; // bounding sphere of the burger plus breathing room
  const vfov = THREE.MathUtils.degToRad(camera.fov);
  const hfov = 2 * Math.atan(Math.tan(vfov / 2) * aspect);
  const d = radius / Math.sin(Math.min(vfov, hfov) / 2);
  const dir = camera.position.clone().sub(target);
  if (dir.lengthSq() < 1e-6) dir.set(0, 0.42, 1);
  camera.position.copy(target).add(dir.normalize().multiplyScalar(d));
  camera.updateProjectionMatrix();
  controls.minDistance = d * 0.45;
  controls.maxDistance = d * 1.6;
}

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.copy(target);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.maxPolarAngle = THREE.MathUtils.degToRad(86);
controls.autoRotateSpeed = 0.6;
camera.position.set(0, 0.42, 1).add(target);
frame();

// ---------------------------------------------------------------------------
// Controls panel
// ---------------------------------------------------------------------------
const panel = document.getElementById("panel") as HTMLFormElement;
const field = (name: string) => panel.elements.namedItem(name) as HTMLInputElement;

const stageUniform: Record<StageId, { value: number } | null> = {
  maillard: stages.maillard,
  crumb: stages.crumb,
  meat: stages.meat,
  bump: stages.bump,
  gloss: stages.gloss,
  sss: stages.sss,
  gapAO: stages.gapAO,
  shadow: null,
};

function readPanel() {
  shared.bumpScale.value = +field("bump").value;
  shared.sssStrength.value = +field("sss").value;
  shared.brown.value = +field("brown").value;
  shared.sauceColor.value.set(field("sauce").value);
  shared.explode.value = +field("explode").value;
  scene.environmentIntensity = +field("env").value;
  const az = THREE.MathUtils.degToRad(+field("light").value);
  key.position.set(Math.cos(az) * 10.6, 13, Math.sin(az) * 10.6);
  controls.autoRotate = field("autorotate").checked;

  const on = new Set(
    [...panel.querySelectorAll<HTMLInputElement>('input[name="stage"]')].filter((i) => i.checked).map((i) => i.value),
  );
  for (const s of STAGES) {
    const u = stageUniform[s.id];
    if (u) u.value = on.has(s.id) ? 1 : 0;
  }
  const shadowOn = on.has("shadow");
  key.castShadow = shadowOn;
  ground.visible = contact.visible = ambientShadow.visible = shadowOn;

  // Exploded view: lift the layers apart to show what's in the stack.
  const ex = shared.explode.value;
  order.forEach((k, i) => (parts[k].position.y = baseY[k] + ex * i * 1.6));
  contact.visible &&= ex < 0.02;
  for (const o of panel.querySelectorAll<HTMLOutputElement>("output[data-for]")) {
    const v = +field(o.dataset.for!).value;
    o.textContent = o.dataset.unit === "deg" ? `${Math.round(v)}°` : v.toFixed(2);
  }
  pipeline.update(on);
}

// ?mute=crumb,sss turns stages off from the URL (used for the stage strip).
for (const id of (params.get("mute") ?? "").split(",").filter(Boolean)) {
  const box = panel.querySelector<HTMLInputElement>(`input[name="stage"][value="${id}"]`);
  if (box) box.checked = false;
}
if (params.has("explode")) field("explode").value = params.get("explode")!;
if (params.has("az")) {
  // ?az=deg&el=deg sets a fixed camera angle (for screenshots).
  const az = THREE.MathUtils.degToRad(+params.get("az")!);
  const el = THREE.MathUtils.degToRad(+(params.get("el") ?? 22));
  camera.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).add(target);
  frame();
  if (params.has("zoom")) camera.position.sub(target).multiplyScalar(1 / +params.get("zoom")!).add(target);
}
if (params.get("spin") === "0") field("autorotate").checked = false;

// ---------------------------------------------------------------------------
// Pipeline panel (P) and the phone dock
// ---------------------------------------------------------------------------
const pipelineEl = document.getElementById("pipeline")!;
const pipelineTab = document.getElementById("pipeline-tab")!;
const pipeline = createPipeline(pipelineEl, (id) => {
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
  if (e.key === " ") {
    field("autorotate").checked = !field("autorotate").checked;
    readPanel();
    e.preventDefault();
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

addEventListener("resize", () => {
  renderer.setSize(innerWidth, innerHeight);
  frame();
});

// ?still=1 renders two frames and stops (headless screenshots).
let frames = 0;
renderer.setAnimationLoop(() => {
  controls.update();
  renderer.render(scene, camera);
  if (params.get("still") === "1" && ++frames >= 2) {
    renderer.setAnimationLoop(null);
    document.documentElement.dataset.ready = "1";
  }
});
