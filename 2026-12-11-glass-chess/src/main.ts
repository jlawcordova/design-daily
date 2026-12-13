import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { BACKGROUNDS, createBackground, type Background } from "./background.ts";
import { createGlass, STAGES, type Stage } from "./glass.ts";
import { buildPiece, type Piece } from "./pieces.ts";
import { createPipeline } from "./pipeline.ts";
import { mobileDock } from "./mobile.ts";

// ---------------------------------------------------------------------------
// Renderer, camera, orbit
// ---------------------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.NeutralToneMapping; // keeps the paper colour honest
document.getElementById("app")!.appendChild(renderer.domElement);

const camera = new THREE.PerspectiveCamera(28, innerWidth / innerHeight, 0.1, 100);
camera.position.set(0, 0.9, 7.2);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.enablePan = false;
controls.minDistance = 4;
controls.maxDistance = 12;
controls.autoRotate = true;
controls.autoRotateSpeed = 1.4;

// ---------------------------------------------------------------------------
// Render targets: the conveyor belts between passes
// ---------------------------------------------------------------------------
const rtOpts = { type: THREE.HalfFloatType, depthBuffer: true } as const;
const bgRT = new THREE.WebGLRenderTarget(1, 1, rtOpts); // background only
const backRT = new THREE.WebGLRenderTarget(1, 1, rtOpts); // background + glass back faces (alpha = depth)

const bg = createBackground();
const glass = createGlass();

// Pass 1 scene: background copy + back faces.
const copyMat = new THREE.ShaderMaterial({
  uniforms: { tMap: { value: bgRT.texture } },
  depthTest: false,
  depthWrite: false,
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
  fragmentShader: `uniform sampler2D tMap; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(tMap, vUv).rgb, 0.0); }`,
});
// On screen the background must be opaque (alpha 1), or the canvas turns see-through.
const screenMat = copyMat.clone();
screenMat.uniforms.tMap = copyMat.uniforms.tMap!;
screenMat.fragmentShader = copyMat.fragmentShader.replace("0.0); }", "1.0); }");
const makeQuad = (mat = copyMat) => {
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  q.frustumCulled = false;
  q.renderOrder = -1;
  return q;
};
const backScene = new THREE.Scene();
backScene.add(makeQuad());
const backMesh = new THREE.Mesh(new THREE.BufferGeometry(), glass.back);
backScene.add(backMesh);

// Pass 2 scene (what the composer renders): background + front faces.
const scene = new THREE.Scene();
scene.add(makeQuad(screenMat));
const frontMesh = new THREE.Mesh(new THREE.BufferGeometry(), glass.front);
scene.add(frontMesh);

// ---------------------------------------------------------------------------
// Post: bloom on the highlights, then film grain + vignette
// ---------------------------------------------------------------------------
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.5, 0.5, 0.92);
composer.addPass(bloom);
const grain = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uAmount: { value: 0.05 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float uTime, uAmount; varying vec2 vUv;
    float hash(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      float n = hash(vec3(gl_FragCoord.xy, floor(uTime * 24.0))) - 0.5;
      float vig = smoothstep(1.25, 0.35, length(vUv - 0.5) * 1.6);
      c.rgb = c.rgb * mix(1.0, vig, 0.35 * step(0.0001, uAmount)) + n * uAmount * (0.3 + c.rgb);
      gl_FragColor = c;
    }`,
});
composer.addPass(grain);
composer.addPass(new OutputPass());

// ---------------------------------------------------------------------------
// State, controls panel
// ---------------------------------------------------------------------------
const panel = document.getElementById("panel") as HTMLFormElement;
const field = (n: string) => panel.elements.namedItem(n) as HTMLInputElement;
const num = (n: string) => Number(field(n).value);

const state = {
  piece: "queen" as Piece,
  background: "type" as Background,
  stages: Object.fromEntries(STAGES.map((s) => [s, true])) as Record<Stage, boolean>,
};

let geometry: THREE.BufferGeometry | null = null;
function setPiece(p: Piece) {
  state.piece = p;
  geometry?.dispose();
  geometry = buildPiece(p);
  backMesh.geometry = geometry;
  frontMesh.geometry = geometry;
}

function readPanel() {
  const u = glass.uniforms;
  const piece = field("piece").value as Piece;
  if (piece !== state.piece || !geometry) setPiece(piece);
  state.background = field("background").value as Background;
  bg.uniforms.uMode.value = BACKGROUNDS.indexOf(state.background);
  u.uIor.value = num("ior");
  u.uDispersion.value = num("dispersion");
  u.uThickness.value = num("thickness");
  u.uFrost.value = num("frost");
  u.uTint.value.set(field("tint").value);
  u.uAbsorb.value = num("absorb");
  u.uFresnel.value = num("fresnel");
  u.uMetal.value = num("metal");
  u.uFlow.value = num("flow");
  bloom.strength = num("bloom");
  controls.autoRotate = field("autorotate").checked;
  controls.autoRotateSpeed = num("spin");
  for (const s of STAGES) state.stages[s] = panel.querySelector<HTMLInputElement>(`input[name="stage"][value="${s}"]`)!.checked;
  const on = (s: Stage) => (state.stages[s] ? 1 : 0);
  u.uRefractOn.value = on("refraction");
  u.uDispersionOn.value = on("dispersion");
  u.uAbsorbOn.value = on("absorption");
  u.uFresnelOn.value = on("fresnel");
  u.uSpecOn.value = on("specular");
  u.uBackOn.value = on("back");
  u.uFlowOn.value = on("flow");
  bloom.enabled = state.stages.bloom;
  grain.uniforms.uAmount!.value = state.stages.grain ? 0.06 : 0;

  for (const out of panel.querySelectorAll<HTMLOutputElement>("output[data-for]")) {
    const v = num(out.dataset.for!);
    out.textContent = v.toFixed(out.dataset.digits ? Number(out.dataset.digits) : 2);
  }
  refreshGraph();
}

// ---------------------------------------------------------------------------
// Pipeline node graph (left panel)
// ---------------------------------------------------------------------------
const pipelineEl = document.getElementById("pipeline")!;
const pipelineTab = document.getElementById("pipeline-tab")!;
const pipeline = createPipeline(pipelineEl, (stage) => {
  // Muting a node flips the matching stage checkbox, so both panels agree.
  const box = panel.querySelector<HTMLInputElement>(`input[name="stage"][value="${stage}"]`)!;
  box.checked = !box.checked;
  readPanel();
});

function refreshGraph() {
  if (pipelineEl.hidden) return;
  const u = glass.uniforms;
  pipeline.update({
    piece: state.piece,
    background: state.background,
    verts: geometry?.attributes.position!.count ?? 0,
    ior: u.uIor.value,
    dispersion: u.uDispersion.value,
    thickness: u.uThickness.value,
    frost: u.uFrost.value,
    tint: "#" + u.uTint.value.getHexString(),
    absorb: u.uAbsorb.value,
    fresnel: u.uFresnel.value,
    metal: u.uMetal.value,
    flow: u.uFlow.value,
    bloom: bloom.strength,
    stages: state.stages,
  });
}

function togglePipeline(show = pipelineEl.hidden) {
  pipelineEl.hidden = !show;
  pipelineTab.hidden = show;
  refreshGraph();
}
pipelineTab.addEventListener("click", () => togglePipeline(true));

// Small previews of the two render targets for the graph's nodes.
const thumbRT = new THREE.WebGLRenderTarget(128, 80);
const thumbPixels = new Uint8Array(128 * 80 * 4);
const thumbMat = new THREE.ShaderMaterial({
  uniforms: { tMap: { value: null as THREE.Texture | null } },
  depthTest: false,
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
  // Crop the centre (where the piece is) and gamma-encode for display.
  fragmentShader: `uniform sampler2D tMap; varying vec2 vUv;
    void main(){ vec3 c = texture2D(tMap, 0.5 + (vUv - 0.5) * vec2(0.42, 0.6)).rgb;
      gl_FragColor = vec4(pow(c / (c + 0.6) * 1.6, vec3(1.0 / 2.2)), 1.0); }`,
});
const thumbScene = new THREE.Scene();
const thumbQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), thumbMat);
thumbQuad.frustumCulled = false;
thumbScene.add(thumbQuad);
function grabThumb(tex: THREE.Texture) {
  thumbMat.uniforms.tMap!.value = tex;
  renderer.setRenderTarget(thumbRT);
  renderer.render(thumbScene, camera);
  renderer.readRenderTargetPixels(thumbRT, 0, 0, 128, 80, thumbPixels);
  renderer.setRenderTarget(null);
  // WebGL rows are bottom-up; flip into ImageData.
  const img = new ImageData(128, 80);
  for (let y = 0; y < 80; y++) img.data.set(thumbPixels.subarray((79 - y) * 512, (80 - y) * 512), y * 512);
  return img;
}

// ---------------------------------------------------------------------------
// Input
// ---------------------------------------------------------------------------
panel.addEventListener("input", readPanel);
addEventListener("keydown", (e) => {
  if (e.target instanceof HTMLInputElement && e.target.type === "text") return;
  if (e.key === "h" || e.key === "H") panel.hidden = !panel.hidden;
  if (e.key === "p" || e.key === "P") togglePipeline();
  if (e.key === " ") {
    field("autorotate").checked = !field("autorotate").checked;
    readPanel();
    e.preventDefault();
  }
});

function resize() {
  const w = innerWidth;
  const h = innerHeight;
  renderer.setSize(w, h);
  composer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  bgRT.setSize(size.x, size.y);
  backRT.setSize(size.x, size.y);
  glass.uniforms.uRes.value.copy(size);
  bg.uniforms.uAspect.value = w / h;
  // On narrow screens back the camera off so the piece still fits.
  controls.minDistance = w < h ? 6 : 4;
  refreshGraph();
}
addEventListener("resize", resize);

// Query-string overrides, handy for screenshots: ?piece=king&background=stripes&panel=0
const params = new URLSearchParams(location.search);
for (const [name, value] of params) {
  const f = panel.elements.namedItem(name);
  if (f instanceof HTMLInputElement && f.type === "checkbox") f.checked = value !== "0";
  else if (f instanceof HTMLInputElement || f instanceof HTMLSelectElement) f.value = value;
}
for (const s of params.get("mute")?.split(",") ?? []) {
  const box = panel.querySelector<HTMLInputElement>(`input[name="stage"][value="${s}"]`);
  if (box) box.checked = false;
}
if (params.get("panel") === "0") panel.hidden = true;
if (params.has("az")) {
  // Start the orbit at a given azimuth (degrees), for repeatable screenshots.
  const a = THREE.MathUtils.degToRad(Number(params.get("az")));
  const r = Math.hypot(camera.position.x, camera.position.z);
  camera.position.set(Math.sin(a) * r, camera.position.y, Math.cos(a) * r);
}
readPanel();
resize();
togglePipeline(params.get("pipeline") !== "0");
// Phones: graph and controls start closed behind a dock (desktop unchanged).
mobileDock({ panel, pipeline: pipelineEl, togglePipeline, collapse: !params.has("pipeline") && !params.has("panel") });

// ---------------------------------------------------------------------------
// Frame loop
// ---------------------------------------------------------------------------
const clock = new THREE.Clock();
let bgTime = 0;
let lastThumb = -1;
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.1);
  const t = clock.elapsedTime;
  if (state.stages.motion) bgTime += dt * num("speed");
  bg.uniforms.uTime.value = bgTime;
  grain.uniforms.uTime!.value = t;
  glass.uniforms.uTime.value = t;
  controls.update(dt);
  glass.uniforms.uProj.value.copy(camera.projectionMatrix);

  // A slow float and tilt, so the piece moves even with orbit paused.
  const bob = Math.sin(t * 0.8) * 0.05;
  for (const m of [frontMesh, backMesh]) {
    m.position.y = bob;
    m.rotation.z = Math.sin(t * 0.5) * 0.04;
  }

  // 1. Background → bgRT
  renderer.setRenderTarget(bgRT);
  renderer.render(bg.scene, camera);

  // 2. Background + back faces → backRT (alpha carries back-wall depth)
  if (state.stages.back) {
    glass.uniforms.uScene.value = bgRT.texture;
    renderer.setRenderTarget(backRT);
    renderer.render(backScene, camera);
  }

  // 3. Background + front faces → composer → bloom → grain → screen
  glass.uniforms.uScene.value = state.stages.back ? backRT.texture : bgRT.texture;
  renderer.setRenderTarget(null);
  composer.render(dt);

  if (!pipelineEl.hidden && t - lastThumb > 0.4) {
    lastThumb = t;
    pipeline.thumbnails({
      background: grabThumb(bgRT.texture),
      back: state.stages.back ? grabThumb(backRT.texture) : null,
    });
  }
});
