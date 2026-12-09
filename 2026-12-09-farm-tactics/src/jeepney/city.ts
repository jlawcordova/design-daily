import * as THREE from "three";
import { box, tagOutline, newPropId } from "../board";

/**
 * The street as a floating diorama, like the farm board: a 16×16 slab of
 * ground with a road down the middle. The board itself never moves. The
 * jeepney never moves either. Only the props (lane dashes, trees, lamps,
 * shops, stops) travel from the front edge to the back edge, popping in with
 * a little bounce at the front and dissolving out at the back, so it reads
 * like a stage set being wheeled past.
 */

export const SIZE = 16;
export const CENTER = new THREE.Vector3(-1, 0, 1.5); // board centre (jeep sits in it)
export const Z_FRONT = CENTER.z + SIZE / 2; // props enter here...
export const Z_BACK = CENTER.z - SIZE / 2; // ...and leave here
const X_MIN = CENTER.x - SIZE / 2;
const X_MAX = CENTER.x + SIZE / 2;
const FADE = 1.8; // tiles over which a prop pops in / dissolves out

export const ROAD = 4.2; // half-width of the asphalt
export const WALK = 2.2; // sidewalk width

// ------------------------------------------------------------------ edge fade
/** easeOutBack: overshoots past 1 then settles, the "bounce" in pop-in. */
const easeOutBack = (t: number) => {
  const c = 1.7;
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2);
};

/** Give an object its own materials (with alpha-hash) so it can fade alone. */
export function ownMaterials(obj: THREE.Object3D) {
  obj.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const mat = (m.material as THREE.Material).clone();
    // alphaHash = stochastic, dithered transparency: no sorting, and once
    // it is rendered at low resolution it looks like a pixel-art dissolve.
    mat.alphaHash = true;
    m.material = mat;
  });
}

/**
 * Scale + dissolve an object by how close `z` is to the board's edges.
 * Returns the visibility factor (0 = gone, 1 = fully in).
 */
export function edgeFade(obj: THREE.Object3D, z: number) {
  const s = THREE.MathUtils.clamp(Math.min(Z_FRONT - z, z - Z_BACK) / FADE, 0, 1);
  obj.visible = s > 0.001;
  obj.scale.setScalar(Math.max(easeOutBack(s), 0.001));
  // Fading props skip the ink pass, so no outline lingers around the dissolve.
  obj.userData.noOutline = s < 0.999;
  obj.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.Material | undefined;
    if (m && m.alphaHash) m.opacity = s;
  });
  return s;
}

// ------------------------------------------------------------------ board
type Mover = { obj: THREE.Object3D; offset: number };

export function createCity() {
  const board = new THREE.Group();
  const movers: Mover[] = [];

  // The slab: earth then rock, straight-sided like the farm.
  const slab = new THREE.Group();
  slab.add(box(SIZE, 0.9, SIZE, "#6b4428", CENTER.x, -0.55, CENTER.z));
  slab.add(box(SIZE, 0.6, SIZE, "#454852", CENTER.x, -1.3, CENTER.z));
  board.add(tagOutline(slab, 2));

  // Static ground: asphalt, curbs, sidewalk paving, grass at the edges.
  const ground = new THREE.Group();
  ground.add(box(ROAD * 2, 0.1, SIZE, "#454852", 0, -0.05, CENTER.z));
  for (const side of [-1, 1]) {
    ground.add(box(0.2, 0.26, SIZE, "#e0b030", side * (ROAD + 0.1), 0.03, CENTER.z));
    const wx = side * (ROAD + 0.2 + WALK / 2);
    for (let z = Z_BACK + 0.5; z < Z_FRONT; z += 1) {
      const shade = Math.floor(z - Z_BACK) % 2 ? "#b4b4ba" : "#a8a8b0";
      ground.add(box(WALK - 0.04, 0.2, 0.96, shade, wx, 0, z));
    }
  }
  const farEdge = -(ROAD + 0.2 + WALK);
  ground.add(box(farEdge - X_MIN, 0.14, SIZE, "#5a9a3c", (X_MIN + farEdge) / 2, 0, CENTER.z));
  const nearEdge = ROAD + 0.2 + WALK;
  ground.add(box(X_MAX - nearEdge, 0.14, SIZE, "#5a9a3c", (X_MAX + nearEdge) / 2, 0, CENTER.z));
  ground.traverse((o) => ((o as THREE.Mesh).castShadow = false));
  board.add(tagOutline(ground, 1));

  // Moving props. Spacings divide SIZE so the loop is seamless.
  const add = (obj: THREE.Object3D, offset: number) => {
    ownMaterials(obj);
    board.add(obj);
    movers.push({ obj, offset });
  };
  for (const x of [-3.1, 3.1]) for (let i = 0; i < 4; i++) add(dash(x), i * 4 + (x > 0 ? 2 : 0));
  for (let i = 0; i < 2; i++) {
    add(tree(-(ROAD + 1.3)), i * 8 + 1);
    add(tree(ROAD + 1.5), i * 8 + 5);
    add(lamp(-(ROAD + 0.6)), i * 8 + 5);
    add(lamp(ROAD + 0.6), i * 8 + 1.5);
  }
  const colors = ["#e8a898", "#7ab8e6", "#f8e070", "#2a9a8a", "#c060a0"];
  for (let i = 0; i < 4; i++) add(shop(colors[i]!, 1.4 + (i % 3) * 0.5), i * 4 + 2);

  return {
    board,
    /** Lay every prop out for the distance travelled so far. */
    setDistance(d: number) {
      for (const m of movers) {
        const z = Z_BACK + THREE.MathUtils.euclideanModulo(m.offset - d, SIZE);
        // Snap to 1/8 tile: with this camera that is a 2px-across, 1px-down
        // step, so props slide in clean pixel stairs instead of shimmering.
        m.obj.position.z = Math.round(z * 8) / 8;
        edgeFade(m.obj, m.obj.position.z);
      }
    },
  };
}

// ------------------------------------------------------------------ props
// Each prop is built around its own base point so it scales from the ground.

function dash(x: number) {
  const g = new THREE.Group();
  g.add(box(0.14, 0.02, 1.4, "#d8d6d0", 0, 0.01, 0));
  g.position.x = x;
  return tagOutline(g, 1);
}

function tree(x: number) {
  const g = new THREE.Group();
  g.add(box(0.22, 0.9, 0.22, "#6b4428", 0, 0.55, 0));
  g.add(box(1.1, 0.6, 1.1, "#2f5a2e", 0, 1.2, 0));
  g.add(box(0.8, 0.4, 0.8, "#3f7a34", 0, 1.65, 0));
  g.position.x = x;
  return tagOutline(g, newPropId());
}

function lamp(x: number) {
  const g = new THREE.Group();
  const s = -Math.sign(x);
  g.add(box(0.1, 1.8, 0.1, "#454852", 0, 1.0, 0));
  g.add(box(0.5, 0.08, 0.14, "#454852", s * 0.2, 1.9, 0));
  g.add(box(0.2, 0.08, 0.14, "#f8e070", s * 0.38, 1.85, 0));
  g.position.x = x;
  return tagOutline(g, newPropId());
}

function shop(color: string, h: number) {
  // Low shopfronts on the far grass strip (-x), facing the road.
  const g = new THREE.Group();
  g.add(box(2.0, h, 3.2, color, 0, h / 2, 0));
  g.add(box(0.1, 0.8, 2.0, "#2a5f9e", 1.02, 0.55, 0)); // window
  g.add(box(0.5, 0.12, 3.2, "#b02a30", 1.2, 1.15, 0)); // awning
  g.position.x = -(ROAD + WALK + 0.2 + 1.2);
  return tagOutline(g, newPropId());
}
