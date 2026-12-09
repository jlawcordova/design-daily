import * as THREE from "three";
import { createIsland, GRID } from "./island";
import { createWater } from "./water";
import { PixelPass } from "./pixelPass";

// How many screen pixels one "art" pixel covers. Try ?px=2 or ?px=6.
const PIXEL = Math.max(1, Number(new URLSearchParams(location.search).get("px")) || 4);
document.getElementById("px")!.textContent = `${PIXEL}× pixels`;

const canvas = document.getElementById("scene") as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
renderer.setPixelRatio(1); // we control resolution ourselves
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.BasicShadowMap; // hard, unfiltered shadow edges

const scene = new THREE.Scene();
scene.background = new THREE.Color("#2a3147");

// ---------------------------------------------------------------- lighting
// A 3-texel gradient map turns smooth N·L lighting into 3 flat bands.
const gradient = new THREE.DataTexture(new Uint8Array([90, 170, 255]), 3, 1, THREE.RedFormat);
gradient.minFilter = gradient.magFilter = THREE.NearestFilter;
gradient.needsUpdate = true;

const sun = new THREE.DirectionalLight("#fff3dc", 2.6);
sun.position.set(14, 22, 5);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
const s = sun.shadow.camera;
s.left = s.bottom = -GRID * 0.75;
s.right = s.top = GRID * 0.75;
s.near = 1;
s.far = 80;
sun.shadow.bias = -0.002;
scene.add(sun);
scene.add(new THREE.HemisphereLight("#bfe3ff", "#7a6a55", 1.1));

// ---------------------------------------------------------------- world
const island = createIsland(7);
(island.mesh.material as THREE.MeshToonMaterial).gradientMap = gradient;
scene.add(island.mesh);

const water = createWater(island.field, gradient);
scene.add(water.mesh);

// ---------------------------------------------------------------- camera
// True isometric: look down the (1,1,1) diagonal with no perspective.
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
camera.position.set(50, 50, 50);
camera.lookAt(0, -1.5, 0);

let pass: PixelPass | null = null;

function resize() {
  const w = Math.ceil(innerWidth / PIXEL);
  const h = Math.ceil(innerHeight / PIXEL);
  renderer.setSize(w, h, false);
  canvas.style.width = `${w * PIXEL}px`;
  canvas.style.height = `${h * PIXEL}px`;

  // Fit the diorama (diagonal ≈ GRID·√2 wide) with some breathing room.
  const aspect = w / h;
  const viewH = Math.max(GRID * 1.05, (GRID * 1.6) / aspect);
  camera.top = viewH / 2;
  camera.bottom = -viewH / 2;
  camera.left = (-viewH * aspect) / 2;
  camera.right = (viewH * aspect) / 2;
  camera.updateProjectionMatrix();

  if (pass) pass.setSize(w, h);
  else pass = new PixelPass(w, h);
}
addEventListener("resize", resize);
resize();

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  water.uniforms.uTime.value = clock.getElapsedTime();
  pass!.render(renderer, scene, camera);
});
