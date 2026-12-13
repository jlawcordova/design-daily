import * as THREE from "three";
import { SIZE, tiles, fences, tileCenter, type TileKind } from "./map";

/**
 * Builds the diorama: a floating slab of earth, a grid of raised tiles on top,
 * and props (carrots, fences, trees, hay). Everything is boxes, because
 * boxes give flat faces, and flat faces give clean bands under toon lighting.
 */

// ------------------------------------------------------------------ helpers

// A 3-step gradient map turns smooth N·L lighting into three flat bands:
// shadow side, mid side, lit top. This is the "3D lighting, 2D look" trick.
export const gradientMap = (() => {
  const t = new THREE.DataTexture(new Uint8Array([95, 175, 255]), 3, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();

const mats = new Map<string, THREE.MeshToonMaterial>();
export function toon(color: string) {
  let m = mats.get(color);
  if (!m) mats.set(color, (m = new THREE.MeshToonMaterial({ color, gradientMap })));
  return m;
}

export function box(w: number, h: number, d: number, color: string, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), toon(color));
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}

/**
 * Outline ids. The pixel pass draws an outline wherever two neighbouring
 * pixels belong to *different* objects. Every mesh inside one logical thing
 * (a chicken, a fence run) shares an id so its internal seams stay clean.
 * Ids ≥ 128 are "units": they get a solid ink outline for readability.
 */
let nextPropId = 10;
export const newPropId = () => (nextPropId = nextPropId >= 120 ? 10 : nextPropId + 1);
export function tagOutline(obj: THREE.Object3D, id: number) {
  obj.traverse((o) => (o.userData.oid = id));
  return obj;
}

// Tiny deterministic RNG so the farm looks the same on every reload.
let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

// ------------------------------------------------------------------ palette per tile
const TOP: Record<TileKind, string> = {
  grass: "#6fae45",
  dirt: "#b08856",
  soil: "#6a4830",
  water: "#3f86c8",
  tree: "#6fae45",
  hay: "#6fae45",
};

export const TILE_H = 0.22;
export const ID_TERRAIN = 1;
const ID_SLAB = 2;
const ID_WATER = 3;

export function createBoard() {
  const board = new THREE.Group();
  const tileMeshes: THREE.Mesh[] = [];

  // Floating slab: earth, then darker rock underneath. Exactly as wide as the
  // tile grid and straight-sided, so the board reads as one clean cube with
  // no ledge sticking out around the tiles.
  board.add(tagOutline(box(SIZE, 0.95, SIZE, "#7a5432", 0, -0.475), ID_SLAB));
  board.add(tagOutline(box(SIZE, 0.6, SIZE, "#4a3a3a", 0, -1.25), ID_SLAB));

  for (let z = 0; z < SIZE; z++) {
    for (let x = 0; x < SIZE; x++) {
      const kind = tiles[z]![x]!;
      const c = tileCenter(x, z);
      const water = kind === "water";
      // A subtle checkerboard helps the eye count tiles, like a game board.
      const shade = (x + z) % 2 ? 1 : 0.93;
      const color = new THREE.Color(TOP[kind]).multiplyScalar(water ? 1 : shade);
      const h = water ? 0.08 : TILE_H;

      // Nearly full-width blocks: the 0.02 gap leaves a hairline seam that the
      // ink pass turns into a grid line, while edge tiles stay flush with the slab.
      const tile = new THREE.Mesh(
        new THREE.BoxGeometry(0.98, h, 0.98),
        new THREE.MeshToonMaterial({ color, gradientMap }),
      );
      tile.position.set(c.x, h / 2, c.z);
      tile.receiveShadow = true;
      tile.userData.tile = { x, z };
      tagOutline(tile, water ? ID_WATER : ID_TERRAIN);
      board.add(tile);
      tileMeshes.push(tile);

      if (kind === "soil") board.add(carrots(c.x, c.z));
      if (kind === "grass") board.add(tufts(c.x, c.z));
      if (kind === "tree") board.add(tree(c.x, c.z));
      if (kind === "hay") board.add(hay(c.x, c.z));
      if (kind === "water") board.add(lily(c.x, c.z));
    }
  }

  for (const e of fences) board.add(fence(...e));

  return { board, tileMeshes };
}

// ------------------------------------------------------------------ props

function carrots(cx: number, cz: number) {
  // One big carrot per tile: at 32px per tile a single chunky carrot reads
  // far better than a row of tiny ones.
  const g = new THREE.Group();
  g.add(box(0.56, 0.06, 0.56, "#553a28", cx, TILE_H + 0.03, cz)); // soil mound
  const c = new THREE.Group();
  c.position.set(cx, TILE_H + 0.06, cz);
  // Orange shoulder poking out of the ground (the rest is "underground").
  const root = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.11, 0.26, 6), toon("#e0741f"));
  root.position.y = 0.08;
  root.castShadow = true;
  c.add(root);
  // A fan of chunky leaf blades.
  for (let i = 0; i < 5; i++) {
    const leaf = box(0.09, 0.36, 0.09, i % 2 ? "#5a9a3c" : "#7fbf4a");
    leaf.geometry.translate(0, 0.17, 0);
    leaf.position.y = 0.18;
    leaf.rotation.y = (i / 5) * Math.PI * 2 + rand() * 0.4;
    leaf.rotation.z = i === 0 ? 0 : 0.42;
    c.add(leaf);
  }
  g.add(c);
  return tagOutline(g, newPropId());
}

function tufts(cx: number, cz: number) {
  const g = new THREE.Group();
  const n = Math.floor(rand() * 3);
  for (let i = 0; i < n; i++) {
    const x = cx + (rand() - 0.5) * 0.7;
    const z = cz + (rand() - 0.5) * 0.7;
    g.add(box(0.06, 0.08, 0.06, "#a8d86a", x, TILE_H + 0.04, z));
    g.add(box(0.06, 0.05, 0.06, "#a8d86a", x + 0.07, TILE_H + 0.025, z));
  }
  return g; // same id as terrain: tufts are texture, not objects
}

function tree(cx: number, cz: number) {
  const g = new THREE.Group();
  g.add(box(0.18, 0.5, 0.18, "#6b4428", cx, TILE_H + 0.25, cz));
  g.add(box(0.7, 0.4, 0.7, "#3f7a34", cx, TILE_H + 0.65, cz));
  g.add(box(0.48, 0.3, 0.48, "#5a9a3c", cx, TILE_H + 0.98, cz));
  return tagOutline(g, newPropId());
}

function hay(cx: number, cz: number) {
  const g = new THREE.Group();
  g.add(box(0.7, 0.38, 0.5, "#d8b04a", cx, TILE_H + 0.19, cz));
  // Twine bands.
  for (const dx of [-0.18, 0.18]) g.add(box(0.05, 0.4, 0.52, "#8f5e34", cx + dx, TILE_H + 0.19, cz));
  g.rotation.y = 0;
  return tagOutline(g, newPropId());
}

function lily(cx: number, cz: number) {
  if (rand() < 0.5) return new THREE.Group();
  const pad = box(0.2, 0.02, 0.2, "#5a9a3c", cx + (rand() - 0.5) * 0.4, 0.09, cz + (rand() - 0.5) * 0.4);
  return tagOutline(pad, newPropId());
}

/** A fence run on the edge shared by tiles (x1,z1) and (x2,z2). */
function fence(x1: number, z1: number, x2: number, z2: number) {
  const a = tileCenter(x1, z1);
  const b = tileCenter(x2, z2);
  const mx = (a.x + b.x) / 2;
  const mz = (a.z + b.z) / 2;
  const alongX = z1 !== z2; // tiles differ in z => the edge runs along x
  const g = new THREE.Group();
  for (const t of [-0.5, 0.5]) {
    const px = alongX ? mx + t : mx;
    const pz = alongX ? mz : mz + t;
    g.add(box(0.12, 0.5, 0.12, "#6b4428", px, TILE_H + 0.25, pz));
    g.add(box(0.14, 0.04, 0.14, "#8f5e34", px, TILE_H + 0.52, pz)); // post cap
  }
  for (const y of [0.2, 0.38]) {
    g.add(box(alongX ? 1 : 0.05, 0.07, alongX ? 0.05 : 1, "#b5814a", mx, TILE_H + y, mz));
  }
  return tagOutline(g, newPropId());
}
