import * as THREE from "three";
import { Voxels, hash3 } from "./voxels";
import { TODAYLAND as P } from "./palette";

/**
 * Wrecked vehicles, each a little voxel model at ⅓-unit voxels (a sedan is
 * 13 × 6 × 5 voxels ≈ 4.3 × 2 × 1.7 m). Every model is built along +x,
 * centred on the origin with its wheels on y = 0, so placing one is a
 * position, a yaw and (for the flipped ones) a roll.
 */
export const VOX = 1 / 3;

export type Kind = "sedan" | "cab" | "police" | "bus";
export interface Damage {
  /** Burnt out: paint replaced by soot, glass gone. */
  burnt?: boolean;
  /** How much of the paint has rusted, 0..1. */
  rust?: number;
  seed?: number;
}

export function vehicle(kind: Kind, paint: string, toon: (c?: THREE.ColorRepresentation) => THREE.Material, dmg: Damage = {}) {
  const v = new Voxels();
  const seed = dmg.seed ?? 1;
  const L = kind === "bus" ? 34 : 13;
  const W = kind === "bus" ? 8 : 6;
  const bodyH = kind === "bus" ? 9 : 3;

  const skin = (x: number, y: number, z: number, base: string) => {
    if (dmg.burnt) return hash3(x, y, z + seed) > 0.6 ? P.black : hash3(x, y, z) > 0.3 ? P.charcoal : P.brown;
    if ((dmg.rust ?? 0) > hash3(x + seed, y, z) * 1.6) return hash3(x, y, z) > 0.5 ? P.brown : P.darkBrown;
    return base;
  };
  const glass = (x: number, y: number, z: number) =>
    dmg.burnt || hash3(x, y, z + seed * 3) > 0.7 ? P.black : y % 2 ? P.deepTeal : P.navy;

  // Wheels.
  const axles = kind === "bus" ? [4, L - 6] : [2, L - 4];
  for (const ax of axles)
    for (const zz of [0, W - 1]) {
      const flat = dmg.burnt || hash3(ax, zz, seed) > 0.8;
      v.box(ax, 0, zz, ax + 3, flat ? 1 : 2, zz + 1, P.black);
      if (!flat) v.set(ax + 1, 1, zz, P.slate);
    }

  if (kind === "bus") {
    // City bus: pale body, a sky-blue band under the windows, a long row of
    // glass, a destination sign that just shows dashes now.
    v.box(0, 1, 0, L, bodyH, W, (x, y, z) => {
      const side = z === 0 || z === W - 1;
      const end = x === 0 || x === L - 1;
      if ((side || end) && y >= 5 && y <= 7 && x % 4 !== 0) return glass(x, y, z);
      if ((side || end) && y === 4) return skin(x, y, z, P.sky);
      if (end && y < 4 && z > 1 && z < W - 2) return y === 2 ? P.yellow : P.silver;
      if (y === 1) return P.charcoal;
      return skin(x, y, z, paint);
    });
    v.box(L - 1, 8, 2, L, 9, W - 2, (_x, _y, z) => (z % 2 ? P.orange : P.black));
    v.box(6, bodyH, 2, 12, bodyH + 1, W - 2, P.slate); // roof AC unit
    // Survivor's roof camp: a bedroll and a crate.
    v.box(16, bodyH, 1, 22, bodyH + 1, 4, P.teal);
    v.box(24, bodyH, 4, 27, bodyH + 2, 7, P.brown);
  } else {
    // Car body: lower shell, then a narrower cabin with glass all round.
    v.box(0, 1, 0, L, bodyH + 1, W, (x, y, z) => {
      if (y === 1 && (x === 0 || x === L - 1)) return P.silver; // bumpers
      if (x === L - 1 && y === 2 && (z === 1 || z === W - 2)) return dmg.burnt ? P.black : P.white; // headlights
      if (x === 0 && y === 2 && (z === 1 || z === W - 2)) return P.red; // tail lights
      return skin(x, y, z, paint);
    });
    v.box(3, bodyH + 1, 0, L - 4, bodyH + 3, W, (x, y, z) => {
      const roof = y === bodyH + 2;
      const pillar = x === 3 || x === L - 5 || x === 7;
      if (!roof && !pillar) return glass(x, y, z);
      return skin(x, y, z, kind === "police" && !roof ? P.white : paint);
    });
    if (kind === "cab") {
      v.box(6, bodyH + 3, 2, 8, bodyH + 4, W - 2, dmg.burnt ? P.black : P.white); // roof light
      // A thin band along the doors, no checks, no lettering.
      v.box(3, 2, 0, L - 3, 3, W, (x, y, z) => (z === 0 || z === W - 1 ? (dmg.burnt ? null : P.black) : null));
    }
    if (kind === "police") {
      // White doors, navy everywhere else, a dead light bar on the roof.
      v.box(3, 2, 0, L - 3, bodyH + 1, W, (x, y, z) => (z === 0 || z === W - 1 ? skin(x, y, z, P.white) : null));
      v.box(5, bodyH + 3, 1, 9, bodyH + 4, W - 1, (x, y, z) => (z < W / 2 ? P.red : P.blue));
    }
  }

  const mesh = v.build(toon(), VOX, 0.07);
  mesh.position.set((-L / 2) * VOX, 0, (-W / 2) * VOX);
  const g = new THREE.Group();
  g.add(mesh);
  return { group: g, length: L * VOX, width: W * VOX, height: (bodyH + (kind === "bus" ? 2 : 4)) * VOX };
}

/** Mark the cells a car covers (with a small margin) as not walkable. */
export function blockFootprint(walkable: Uint8Array, grid: number, x: number, z: number, yaw: number, length: number, width: number) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  for (let a = -length / 2 - 0.2; a <= length / 2 + 0.2; a += 0.3)
    for (let b = -width / 2 - 0.2; b <= width / 2 + 0.2; b += 0.3) {
      // three.js yaw (rotation.y) maps local +x to (cos, -sin) in xz.
      const wx = Math.floor(x + a * c + b * s);
      const wz = Math.floor(z - a * s + b * c);
      if (wx >= 0 && wz >= 0 && wx < grid && wz < grid) walkable[wz * grid + wx] = 0;
    }
}
