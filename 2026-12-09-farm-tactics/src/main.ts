import * as THREE from "three";
import { createBoard, TILE_H } from "./board";
import { Chicken } from "./chicken";
import { reachable, cellKey, tileCenter, SIZE, type Cell } from "./map";
import { PixelPass } from "./pixelPass";

// ------------------------------------------------------------------ sizing
// One tile is drawn TILE_PX art-pixels wide. With the 2:1 dimetric camera
// below, that makes each tile a 32×16 diamond: the classic pixel-art tile.
const TILE_PX = 32;
const params = new URLSearchParams(location.search);
const pixelFor = () =>
  Math.max(1, Number(params.get("px")) || Math.floor(Math.min(innerWidth / 300, innerHeight / 230)));
let PIXEL = pixelFor();

// Pipeline stage, so you can see what each step contributes.
//   1 raw 3D (full res)  2 low-res  3 + ink outlines  4 + palette
let stage = Number(params.get("stage")) || 4;

const canvas = document.getElementById("scene") as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
renderer.setPixelRatio(1); // we control resolution ourselves
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.BasicShadowMap; // hard, unfiltered shadow edges

const scene = new THREE.Scene();
scene.background = new THREE.Color("#232634");

// ------------------------------------------------------------------ lighting
// Key light from the camera's left: tops are brightest, left-facing walls
// get the middle band, right-facing walls the darkest, as in hand-drawn iso.
const sun = new THREE.DirectionalLight("#fff3dc", 2.4);
sun.position.set(6, 12, 8);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
const sc = sun.shadow.camera;
sc.left = sc.bottom = -SIZE * 0.8;
sc.right = sc.top = SIZE * 0.8;
sc.near = 1;
sc.far = 40;
sun.shadow.bias = -0.001;
sun.shadow.normalBias = 0.02;
scene.add(sun);
scene.add(new THREE.HemisphereLight("#d6ecff", "#6a5a48", 1.2));

// ------------------------------------------------------------------ world
const { board, tileMeshes } = createBoard();
scene.add(board);

const chickens = [
  new Chicken({ x: 6, z: 0 }, 0),
  new Chicken({ x: 5, z: 4 }, Math.PI / 2),
  new Chicken({ x: 2, z: 6 }, Math.PI),
  new Chicken({ x: 4, z: 6 }, -Math.PI / 2),
  new Chicken({ x: 2, z: 2 }, 0.0), // already in the carrot patch, naturally
];
for (const c of chickens) scene.add(c.group);

// ------------------------------------------------------------------ camera
// Dimetric "pixel isometric": yaw 45°, pitch 30°. At 30° a square tile
// projects to exactly 2:1, so tile edges become clean 2-across-1-down pixel
// stairs instead of the jagged lines true isometric (35.26°) gives.
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
const pitch = THREE.MathUtils.degToRad(30);
const yaw = THREE.MathUtils.degToRad(45);
const target = new THREE.Vector3(0, -0.35, 0);
camera.position
  .set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
  .multiplyScalar(40)
  .add(target);
camera.lookAt(target);

let pass: PixelPass | null = null;

function resize() {
  PIXEL = pixelFor();
  const px = stage === 1 ? 1 : PIXEL;
  // Even sizes keep the board centre on a pixel boundary.
  const w = Math.ceil(innerWidth / px / 2) * 2;
  const h = Math.ceil(innerHeight / px / 2) * 2;
  renderer.setSize(w, h, false);
  canvas.style.width = `${w * px}px`;
  canvas.style.height = `${h * px}px`;

  // A tile's diagonal is √2 world units, so this many pixels per unit makes
  // that diagonal exactly TILE_PX pixels wide.
  const ppu = (TILE_PX / Math.SQRT2) * (stage === 1 ? PIXEL : 1);
  camera.left = -w / 2 / ppu;
  camera.right = w / 2 / ppu;
  camera.top = h / 2 / ppu;
  camera.bottom = -h / 2 / ppu;
  camera.updateProjectionMatrix();

  if (pass) pass.setSize(w, h);
  else pass = new PixelPass(w, h);
  pass.material.uniforms.uOutlines!.value = stage >= 3 ? 1 : 0;
  pass.material.uniforms.uQuantize!.value = stage >= 4 ? 1 : 0;
  updateCaption();
}
addEventListener("resize", resize);

// ------------------------------------------------------------------ overlays
// Tactics UI lives in the 3D scene (so it sits on the tiles) but is flagged
// noOutline: the ink pass ignores it, it's drawn flat on top.
const overlay = new THREE.Group();
scene.add(overlay);

function flat(color: string, opacity: number) {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
}

const hover = new THREE.Group();
for (const [w, d, x, z] of [
  [0.94, 0.07, 0, -0.435],
  [0.94, 0.07, 0, 0.435],
  [0.07, 0.94, -0.435, 0],
  [0.07, 0.94, 0.435, 0],
] as const) {
  const bar = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), flat("#f8e070", 1));
  bar.position.set(x, 0, z);
  hover.add(bar);
}
hover.userData.noOutline = true;
hover.visible = false;
overlay.add(hover);

const rangeGeo = new THREE.PlaneGeometry(0.86, 0.86).rotateX(-Math.PI / 2);
const rangeMat = flat("#7ab8e6", 0.85);
const rangeTiles = Array.from({ length: SIZE * SIZE }, () => {
  const m = new THREE.Mesh(rangeGeo, rangeMat);
  m.userData.noOutline = true;
  m.visible = false;
  overlay.add(m);
  return m;
});

// A bobbing gem over the selected unit. It *does* get outlined (unit id).
const marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), new THREE.MeshToonMaterial({ color: "#f8e070" }));
marker.userData.oid = 200;
marker.visible = false;
scene.add(marker);

// ------------------------------------------------------------------ interaction
let selected: Chicken | null = null;
let range = new Map<string, Cell[]>();

const occupiedBy = (except?: Chicken) =>
  new Set(chickens.filter((c) => c !== except).map((c) => cellKey(c.dest)));

function select(c: Chicken | null) {
  selected = c;
  range = c ? reachable(c.cell, 3, occupiedBy(c)) : new Map();
  rangeTiles.forEach((m) => (m.visible = false));
  [...range.keys()].forEach((k, i) => {
    const [x, z] = k.split(",").map(Number) as [number, number];
    const p = tileCenter(x, z);
    rangeTiles[i]!.position.set(p.x, TILE_H + 0.005, p.z);
    rangeTiles[i]!.visible = true;
  });
  marker.visible = !!c;
}

const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();

function pick(e: PointerEvent): { chicken?: Chicken; cell?: Cell } {
  const r = canvas.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const hit = raycaster.intersectObjects([...chickens.map((c) => c.group), ...tileMeshes], true)[0];
  if (!hit) return {};
  let o: THREE.Object3D | null = hit.object;
  while (o && !o.userData.chicken && !o.userData.tile) o = o.parent;
  if (o?.userData.chicken) return { chicken: o.userData.chicken, cell: o.userData.chicken.cell };
  const cell = o?.userData.tile as Cell | undefined;
  const chicken = cell && chickens.find((c) => c.cell.x === cell.x && c.cell.z === cell.z);
  return { chicken, cell };
}

canvas.addEventListener("pointermove", (e) => {
  const { cell } = pick(e);
  hover.visible = !!cell;
  if (cell) {
    const p = tileCenter(cell.x, cell.z);
    hover.position.set(p.x, TILE_H + 0.01, p.z);
  }
  canvas.style.cursor = cell ? "pointer" : "default";
});
canvas.addEventListener("pointerleave", () => (hover.visible = false));

canvas.addEventListener("pointerdown", (e) => {
  const { chicken, cell } = pick(e);
  if (chicken && !chicken.moving && chicken !== selected) return select(chicken);
  if (selected && cell && range.has(cellKey(cell))) {
    selected.walk(range.get(cellKey(cell))!.slice(1));
  }
  select(null);
});

// ------------------------------------------------------------------ stages UI
const caption = document.getElementById("stages")!;
const LABELS = ["raw 3D", "low-res", "+ ink", "+ palette"];
function updateCaption() {
  caption.innerHTML = LABELS.map(
    (l, i) => `<button data-stage="${i + 1}" class="${stage === i + 1 ? "on" : ""}">${i + 1} ${l}</button>`,
  ).join("");
  document.getElementById("px")!.textContent = stage === 1 ? "1×" : `${PIXEL}× pixels`;
}
caption.addEventListener("click", (e) => {
  const s = (e.target as HTMLElement).dataset.stage;
  if (s) setStage(Number(s));
});
addEventListener("keydown", (e) => {
  if (e.key >= "1" && e.key <= "4") setStage(Number(e.key));
});
function setStage(s: number) {
  stage = s;
  resize();
}

resize();

// ------------------------------------------------------------------ loop
// Unselected chickens wander a little on their own, like an enemy turn.
let nextWander = 1.5;

const timer = new THREE.Timer();
renderer.setAnimationLoop(() => {
  timer.update();
  const dt = Math.min(timer.getDelta(), 0.05);
  const t = timer.getElapsed();

  if (t > nextWander) {
    nextWander = t + 1 + Math.random() * 1.5;
    const idle = chickens.filter((c) => c !== selected && !c.moving);
    const c = idle[Math.floor(Math.random() * idle.length)];
    if (c) {
      const options = [...reachable(c.cell, 2, occupiedBy(c)).values()];
      const path = options[Math.floor(Math.random() * options.length)];
      if (path) c.walk(path.slice(1));
    }
  }

  for (const c of chickens) c.update(dt, t);

  if (selected) {
    const p = selected.group.position;
    marker.position.set(p.x, p.y + 0.95 + (Math.floor(t * 3) % 2) * 0.05, p.z);
    marker.rotation.y = t * 2;
  }

  if (stage === 1) {
    renderer.setRenderTarget(null);
    renderer.render(scene, camera);
  } else {
    pass!.render(renderer, scene, camera);
  }
});
