import * as THREE from "three";
import { createIsland, GRID } from "./island";
import { createWater } from "./water";
import { createStage } from "./stage";
import { TODAYLAND as P } from "./palette";

const stage = createStage({
  background: P.deepTeal,
  // Fit the diorama (diagonal ≈ GRID·√2 wide) with some breathing room.
  fit: GRID * 1.6,
  fitHeight: GRID * 1.05,
  target: [0, -1.5, 0],
  shadowExtent: GRID * 0.75,
  sunColor: P.white,
  sky: P.aqua,
  ground: P.brown,
});
const { scene, camera, canvas, gradient } = stage;

// ---------------------------------------------------------------- world
const island = createIsland(7);
(island.mesh.material as THREE.MeshToonMaterial).gradientMap = gradient;
scene.add(island.mesh);

const water = createWater(island.field, gradient);
scene.add(water.mesh);

// ---------------------------------------------------------------- click ripples
// Turn the click into a ray from the camera, see what it hits first, and if
// that is the water's top surface, drop a ripple there.
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
function waterHit(e: PointerEvent) {
  raycaster.setFromCamera(stage.pointerNdc(e, pointer), camera);
  const hit = raycaster.intersectObjects([island.mesh, water.mesh], false)[0];
  // Sand in front of the water blocks the click; so do the tank's glass sides.
  if (!hit || hit.object !== water.mesh || (hit.face?.normal.y ?? 0) < 0.5) return null;
  return hit.point;
}
canvas.addEventListener("pointerdown", (e) => {
  const p = waterHit(e);
  if (p) water.addRipple(p.x, p.z);
});
canvas.addEventListener("pointermove", (e) => {
  canvas.style.cursor = waterHit(e) ? "pointer" : "default";
});

stage.run((t) => {
  water.uniforms.uTime.value = t;
});
