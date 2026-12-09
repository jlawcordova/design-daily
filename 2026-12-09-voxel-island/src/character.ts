import * as THREE from "three";
import { createStage } from "./stage";
import { mulberry32 } from "./noise";

/**
 * /character: an alchemist's corner on a stone plinth, remade from a pixel-art
 * reference. No physics, just boxes placed in 3D and drawn with the same
 * pixel stage as the island (toon bands, hard shadows, outline pass).
 */

// Colours picked from the reference image.
const C = {
  mint: "#a8dccf",
  gridLine: "#bfe7dd",
  sandLine: "#d8bd98",
  tile: "#efe3cb",
  stone: "#e2d3b5",
  mortar: "#c9b693",
  wood: "#b98a5c",
  darkWood: "#5b3a24",
  shelf: "#6e462b",
  shelfBack: "#3b2617",
  glass: "#cfe6e4",
  potion: "#76cbd2",
  gold: "#d6a541",
  purple: "#9c80d2",
  hat: "#c75b6b",
  skin: "#ebc39d",
  beard: "#f4f0e6",
  robe: "#8dbca9",
  boots: "#4a2c28",
  eye: "#3a2a2a",
  red: "#b5404f",
  iron: "#4b525b",
  ironLight: "#69717b",
  pages: "#f2e9da",
  teal: "#6cc2bf",
  darkTeal: "#3d6f79",
  blue: "#4f7fa3",
  yellow: "#f2c94c",
};

const stage = createStage({
  background: C.mint,
  // Same framing as the island page (GRID 28 * 1.6 wide, * 1.05 tall), so one
  // world unit is the same number of art pixels on both pages.
  fit: 28 * 1.6,
  fitHeight: 28 * 1.05,
  target: [0, 1.5, 0],
  shadowExtent: 14,
  sunColor: "#fff6e8",
  sunPosition: [10, 24, 14],
  sky: "#ffffff",
  ground: C.mint,
});
const { scene, toon } = stage;

// ---------------------------------------------------------------- helpers
const unitBox = new THREE.BoxGeometry(1, 1, 1);
const materials = new Map<string, THREE.Material>();
const mat = (c: string) => {
  if (!materials.has(c)) materials.set(c, toon(c));
  return materials.get(c)!;
};

/** A box from its min corner (x, y, z) and size (w, h, d). */
function box(
  parent: THREE.Object3D,
  color: string,
  x: number, y: number, z: number,
  w: number, h: number, d: number,
) {
  const m = new THREE.Mesh(unitBox, mat(color));
  m.scale.set(w, h, d);
  m.position.set(x + w / 2, y + h / 2, z + d / 2);
  m.castShadow = m.receiveShadow = true;
  parent.add(m);
  return m;
}

// ---------------------------------------------------------------- ground
// The mint floor with its faint iso grid and the sandy ripple lines under the
// plinth, painted once into a canvas texture (8 texels per world unit).
function groundTexture(size: number) {
  const ppu = 8;
  const cv = document.createElement("canvas");
  cv.width = cv.height = size * ppu;
  const g = cv.getContext("2d")!;
  g.fillStyle = C.mint;
  g.fillRect(0, 0, cv.width, cv.height);
  g.fillStyle = C.gridLine;
  for (let i = 0; i <= size; i += 4) {
    g.fillRect(i * ppu, 0, 2, cv.height);
    g.fillRect(0, i * ppu, cv.width, 2);
  }
  // World (x, z) -> canvas pixel. The plane is centred on the origin.
  const px = (x: number, z: number) => [(x + size / 2) * ppu, (z + size / 2) * ppu] as const;
  // Ripple lines run along screen-horizontal, i.e. constant x + z, fanning
  // out in front of the plinth and getting shorter as they go.
  g.fillStyle = C.sandLine;
  const rand = mulberry32(3);
  for (let k = 0; k < 9; k++) {
    const c = 14 + k * 1.15; // x + z of this line
    const half = 15 - k * 1.5; // half length along x - z
    let u = -half;
    while (u < half) {
      const len = 2 + rand() * 7;
      const end = Math.min(half, u + len);
      for (let t = u; t < end; t += 0.5 / ppu) {
        const [cx, cy] = px((c + t) / 2, (c - t) / 2);
        g.fillRect(Math.floor(cx), Math.floor(cy), 1, 1);
      }
      u = end + 0.6 + rand() * 1.2; // a little gap between dashes
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const GROUND = 96;
const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(GROUND, GROUND).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ map: groundTexture(GROUND) }),
);
scene.add(ground);

// ---------------------------------------------------------------- plinth
// 16 x 5 x 16: two courses of bricks, then a layer of staggered floor tiles.
// Each brick/tile is its own box with a small gap, over a darker mortar core,
// so the gaps read as grout lines.
const S = 16, HALF = S / 2, TOP = 5, GAP = 0.3; // ~1 art pixel at island scale
const plinth = new THREE.Group();
scene.add(plinth);
box(plinth, C.mortar, -HALF + 0.3, 0, -HALF + 0.3, S - 0.6, TOP - 0.15, S - 0.6);

for (let course = 0; course < 2; course++) {
  const y = course * 2;
  const offset = course % 2 ? 2 : 0;
  for (let u = -HALF - offset; u < HALF; u += 4) {
    const a = Math.max(u, -HALF) + GAP / 2;
    const b = Math.min(u + 4, HALF) - GAP / 2;
    if (b <= a) continue;
    // +x face, -x face (run along z) and +z, -z faces (run along x)
    box(plinth, C.stone, HALF - 0.4, y + GAP / 2, a, 0.4, 2 - GAP, b - a);
    box(plinth, C.stone, -HALF, y + GAP / 2, a, 0.4, 2 - GAP, b - a);
    box(plinth, C.stone, a, y + GAP / 2, HALF - 0.4, b - a, 2 - GAP, 0.4);
    box(plinth, C.stone, a, y + GAP / 2, -HALF, b - a, 2 - GAP, 0.4);
  }
}
// Floor tiles: rows 4 deep along z, staggered by half a tile along x.
for (let row = 0; row < 4; row++) {
  const z = -HALF + row * 4;
  const offset = row % 2 ? 2 : 0;
  for (let u = -HALF - offset; u < HALF; u += 4) {
    const a = Math.max(u, -HALF) + GAP / 2;
    const b = Math.min(u + 4, HALF) - GAP / 2;
    if (b <= a) continue;
    box(plinth, C.tile, a, 4 + GAP / 2, z + GAP / 2, b - a, 1 - GAP / 2, 4 - GAP);
  }
}

// ---------------------------------------------------------------- props
const props = new THREE.Group();
props.position.y = TOP;
scene.add(props);

// Table with a flask on a stand, a small flask and a purple bottle.
{
  const x0 = -7, z0 = -3.5, w = 5.5, d = 2.8, h = 3;
  box(props, C.wood, x0, h - 0.4, z0, w, 0.4, d);
  for (const [lx, lz] of [[0, 0], [w - 0.4, 0], [0, d - 0.4], [w - 0.4, d - 0.4]] as const)
    box(props, C.darkWood, x0 + lx, 0, z0 + lz, 0.4, h - 0.4, 0.4);
  const top = h;
  // stand: gold pole + arm holding the round flask
  box(props, C.gold, x0 + 1.2, top, z0 + 0.6, 1.6, 0.4, 1.6);
  box(props, C.gold, x0 + 3.0, top, z0 + 0.8, 0.3, 3.6, 0.3);
  box(props, C.gold, x0 + 2.2, top + 3.3, z0 + 0.8, 0.9, 0.3, 0.3);
  // round flask: two crossed boxes for a chunky circle, liquid in the bottom
  box(props, C.glass, x0 + 1.0, top + 1.6, z0 + 0.6, 2.0, 1.3, 1.6);
  box(props, C.glass, x0 + 1.2, top + 1.4, z0 + 0.4, 1.6, 1.7, 2.0);
  box(props, C.potion, x0 + 1.05, top + 0.4, z0 + 0.65, 1.9, 1.3, 1.5);
  box(props, C.potion, x0 + 1.25, top + 0.4, z0 + 0.45, 1.5, 1.3, 1.9);
  box(props, C.glass, x0 + 1.8, top + 2.9, z0 + 1.2, 0.4, 0.8, 0.4);
  // small flask at the front edge
  box(props, C.potion, x0 + 2.5, top, z0 + 1.9, 0.8, 0.5, 0.8);
  box(props, C.glass, x0 + 2.6, top + 0.5, z0 + 2.0, 0.6, 0.3, 0.6);
  box(props, C.glass, x0 + 2.75, top + 0.8, z0 + 2.15, 0.3, 0.5, 0.3);
  // purple bottle
  box(props, C.purple, x0 + 4.0, top, z0 + 0.9, 1.1, 1.7, 1.1);
  box(props, C.wood, x0 + 4.35, top + 1.7, z0 + 1.25, 0.4, 0.4, 0.4);
}

// Bookshelf against the back-right wall, open towards +z.
{
  const x0 = -1.2, z0 = -HALF + 0.3, w = 4.6, d = 1.6, h = 7.2;
  const rand = mulberry32(11);
  box(props, C.shelfBack, x0, 0, z0, w, h, 0.3);
  box(props, C.shelf, x0, 0, z0, 0.35, h, d);
  box(props, C.shelf, x0 + w - 0.35, 0, z0, 0.35, h, d);
  box(props, C.shelf, x0, h - 0.45, z0, w, 0.45, d + 0.15);
  box(props, C.shelf, x0, 0, z0, w, 0.45, d);
  const shelves = [0.45, 2.6, 4.75];
  for (const sy of shelves.slice(1)) box(props, C.shelf, x0, sy - 0.25, z0, w, 0.25, d);
  const bookColors = [C.red, C.teal, C.blue, C.darkTeal, C.glass, C.hat];
  for (const sy of shelves) {
    let x = x0 + 0.45;
    while (x < x0 + w - 0.8) {
      if (rand() < 0.18) {
        // a little bottle instead of a book
        box(props, C.glass, x, sy, z0 + 0.6, 0.5, 0.9, 0.5);
        box(props, C.glass, x + 0.15, sy + 0.9, z0 + 0.75, 0.2, 0.3, 0.2);
        x += 0.65;
        continue;
      }
      const bw = 0.3 + rand() * 0.25;
      const bh = 1.1 + rand() * 0.7;
      box(props, bookColors[Math.floor(rand() * bookColors.length)]!, x, sy, z0 + 0.35, bw, bh, 1.0);
      x += bw + 0.03;
    }
  }
}

// A stack of four books near the right edge.
{
  const x0 = 3.8, z0 = -4.6;
  const layers: [string, number, number, number][] = [
    // colour, inset x, inset z, height
    [C.red, 0, 0, 0.7],
    [C.darkTeal, 0.2, 0.15, 0.55],
    [C.teal, 0.05, 0.3, 0.55],
    [C.purple, 0.25, 0.2, 0.6],
  ];
  let y = 0;
  for (const [color, ix, iz, bh] of layers) {
    box(props, color, x0 + ix, y, z0 + iz, 3.2, bh, 2.4);
    // page edges on the visible long side
    box(props, C.pages, x0 + ix + 0.15, y + 0.12, z0 + iz + 2.4, 2.9, bh - 0.24, 0.08);
    y += bh;
  }
  box(props, C.yellow, x0 + 1.45, y, z0 + 1.0, 0.6, 0.08, 0.6); // emblem on the cover
}

// Cauldron in the left corner: an octagon from two crossed boxes.
{
  const cx = -5.2, cz = 4.6;
  box(props, C.red, cx - 1.7, 0, cz - 1.7, 3.4, 0.35, 3.4);
  box(props, C.iron, cx - 1.5, 0.35, cz - 1.0, 3.0, 2.2, 2.0);
  box(props, C.iron, cx - 1.0, 0.35, cz - 1.5, 2.0, 2.2, 3.0);
  box(props, C.ironLight, cx - 1.4, 2.55, cz - 0.9, 2.8, 0.35, 1.8);
  box(props, C.ironLight, cx - 0.9, 2.55, cz - 1.4, 1.8, 0.35, 2.8);
  box(props, C.potion, cx - 1.1, 2.6, cz - 0.7, 2.2, 0.35, 1.4);
  box(props, C.potion, cx - 0.7, 2.6, cz - 1.1, 1.4, 0.35, 2.2);
}

// Small red potion by the alchemist's feet.
box(props, C.red, 1.6, 0, 2.2, 0.9, 0.8, 0.9);
box(props, C.pages, 1.85, 0.8, 2.45, 0.4, 0.35, 0.4);

// ---------------------------------------------------------------- the alchemist
// Facing +z (towards the lower-left of the screen), like the reference.
const alchemist = new THREE.Group();
alchemist.position.set(-1.1, TOP, -0.6);
scene.add(alchemist);
{
  const g = alchemist;
  box(g, C.boots, 0.15, 0, 0.5, 0.8, 0.5, 1.0);
  box(g, C.boots, 1.35, 0, 0.5, 0.8, 0.5, 1.0);
  box(g, C.robe, 0, 0.5, 0.2, 2.3, 2.0, 2.0); // robe
  box(g, C.robe, -0.35, 1.0, 0.6, 0.35, 1.3, 1.0); // arms
  box(g, C.robe, 2.3, 1.0, 0.6, 0.35, 1.3, 1.0);
  box(g, C.skin, -0.35, 0.8, 0.8, 0.35, 0.3, 0.6); // hands
  box(g, C.skin, 2.3, 0.8, 0.8, 0.35, 0.3, 0.6);
  box(g, C.skin, 0.05, 2.5, 0.25, 2.2, 1.6, 1.9); // head
  box(g, C.beard, 0.2, 1.6, 2.15, 1.9, 1.5, 0.15); // beard over the robe
  box(g, C.beard, 0.2, 2.5, 2.15, 1.9, 0.6, 0.15); // beard on the face
  box(g, C.beard, 0.05, 2.5, 1.6, 0.2, 0.9, 0.6); // sideburns
  box(g, C.beard, 2.05, 2.5, 1.6, 0.2, 0.9, 0.6);
  box(g, C.eye, 0.6, 3.35, 2.15, 0.3, 0.3, 0.06);
  box(g, C.eye, 1.4, 3.35, 2.15, 0.3, 0.3, 0.06);
  box(g, C.hat, -0.1, 3.9, 0.1, 2.5, 1.5, 2.25); // hat
}

// ---------------------------------------------------------------- idle loop
// A two-frame idle bob, like a sprite animation: no tweening, the alchemist
// just snaps between two heights.
stage.run((t) => {
  alchemist.position.y = TOP + (Math.floor(t * 2) % 2) * 0.15;
});
