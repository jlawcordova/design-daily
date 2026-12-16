import * as THREE from "three";
import { Voxels, hash3 } from "./voxels";
import { fbm, valueNoise } from "./noise";
import { TODAYLAND as P } from "./palette";
import { MONO, BLOOD } from "./mode";

/**
 * The city block, painted voxel by voxel.
 *
 * Grid: 40 × 40 cells of 1 world unit (≈ 1 m). Two streets cross in the
 * middle (an avenue running along z, a cross street along x), which leaves
 * four corner lots. The camera looks from +x +y +z, so the lot at (0, 0) is
 * the *back* of the diorama and gets the tallest building; the front lot is a
 * low, overgrown park so it never hides the street.
 *
 * Three builders:
 *   big   — 1-unit voxels: base, buildings, rubble
 *   fine  — ½-unit voxels: curbs, fire escapes, railings, lamps, trees
 *   glow  — ½-unit unlit voxels: the few lights still on
 */
export const GRID = 40;
export const DEPTH = 8; // base slab thickness
export const ROAD = { a: 16, b: 24 }; // road lanes, both streets
export const STREET = { a: 14, b: 26 }; // road + sidewalks
export const TUNNEL = { z0: 17, z1: 23, y0: -7, y1: -2 };

const inStreetBand = (v: number) => v >= STREET.a && v < STREET.b;
const inRoad = (v: number) => v >= ROAD.a && v < ROAD.b;

type Toon = (c?: THREE.ColorRepresentation) => THREE.Material;

export interface City {
  group: THREE.Group;
  /** 1 = a walker can stand here. Row-major [z * GRID + x]. */
  walkable: Uint8Array;
  /** Ground height a walker stands on, per cell. */
  ground: Float32Array;
  lights: THREE.Vector3[];
}

export function buildCity(toon: (c?: THREE.ColorRepresentation) => THREE.Material): City {
  const big = new Voxels();
  const fine = new Voxels();
  const glow = new Voxels();
  const walkable = new Uint8Array(GRID * GRID);
  const ground = new Float32Array(GRID * GRID);
  const lights: THREE.Vector3[] = [];

  // ================================================================ base slab
  for (let z = 0; z < GRID; z++)
    for (let x = 0; x < GRID; x++) {
      const road = inRoad(x) || inRoad(z);
      const walk = !road && (inStreetBand(x) || inStreetBand(z));
      for (let y = -DEPTH; y < 0; y++) {
        let c: string;
        if (y === -1) {
          if (road) {
            // Asphalt, with cracks where two noise fields cross zero, and
            // weeds growing in the widest cracks.
            const n = valueNoise(x * 0.35, z * 0.35, 3);
            const crack = Math.abs(fbm(x * 0.18, z * 0.18, 11) - 0.5) < 0.025;
            c = crack ? (n > 0.55 ? P.teal : P.black) : hash3(x, 0, z) > 0.93 ? P.slate : P.charcoal;
          } else if (walk) c = P.slate;
          else c = P.darkBrown;
        } else if (y === -2) c = road ? P.slate : P.darkBrown;
        else if (y > -5) c = hash3(x, y, z) > 0.85 ? P.darkBrown : P.brown;
        else c = hash3(x, y, z) > 0.7 ? P.slate : P.charcoal;
        big.set(x, y, z, c);
      }
      ground[z * GRID + x] = walk ? 0.5 : 0;
      walkable[z * GRID + x] = road || walk ? 1 : 0;
    }

  // Subway tunnel under the cross street, cut open where the slab ends so
  // the front face shows a cross-section, the way a diorama cutaway does.
  big.carve(0, TUNNEL.y0, TUNNEL.z0, GRID, TUNNEL.y1, TUNNEL.z1);
  for (let x = 0; x < GRID; x++) {
    for (let y = TUNNEL.y0; y < TUNNEL.y1; y++) {
      // Tiled walls: white tiles, one wine mosaic band.
      const tile = y === -5 ? P.wine : (x + y) % 2 ? P.white : P.silver;
      big.set(x, y, TUNNEL.z0 - 1, tile);
    }
    big.set(x, TUNNEL.y0 - 1, TUNNEL.z0 + 1, P.slate);
    // Rails on ties.
    if (x % 2 === 0) fine.box(x * 2, (TUNNEL.y0) * 2, (TUNNEL.z0 + 1) * 2, x * 2 + 1, TUNNEL.y0 * 2 + 1, (TUNNEL.z1 - 1) * 2, P.brown);
  }
  fine.box(0, TUNNEL.y0 * 2 + 1, (TUNNEL.z0 + 2) * 2, GRID * 2, TUNNEL.y0 * 2 + 2, (TUNNEL.z0 + 2) * 2 + 1, P.silver);
  fine.box(0, TUNNEL.y0 * 2 + 1, (TUNNEL.z1 - 2) * 2, GRID * 2, TUNNEL.y0 * 2 + 2, (TUNNEL.z1 - 2) * 2 + 1, P.silver);
  // An abandoned subway car, half out of the cut.
  {
    const x0 = 46, x1 = 78, y0 = TUNNEL.y0 * 2 + 2, z0 = TUNNEL.z0 * 2 + 1, z1 = TUNNEL.z1 * 2 - 1;
    fine.box(x0, y0, z0, x1, y0 + 7, z1, (x, y, z) => {
      const win = y >= y0 + 3 && y <= y0 + 5 && (z === z0 || z === z1 - 1 || x === x1 - 1) && x % 5 !== 0;
      if (win) return hash3(x, y, z) > 0.4 ? P.deepTeal : P.black;
      if (y === y0 + 2) return P.navy;
      return y === y0 ? P.charcoal : P.silver;
    });
    for (let z = z0 + 2; z < z1 - 1; z += 3) glow.set(x1, y0 + 4, z, P.aqua);
    lights.push(new THREE.Vector3(31, TUNNEL.y0 + 2.5, 20));
  }
  // Ceiling lamp, still flickering on emergency power.
  glow.box(70, TUNNEL.y1 * 2 - 1, 39, 74, TUNNEL.y1 * 2, 40, P.yellow);

  // ================================================================ curbs + sidewalks (½ units)
  for (let z = 0; z < GRID; z++)
    for (let x = 0; x < GRID; x++) {
      const road = inRoad(x) || inRoad(z);
      const walk = !road && (inStreetBand(x) || inStreetBand(z));
      if (!walk) continue;
      for (let i = 0; i < 2; i++)
        for (let j = 0; j < 2; j++) {
          const fx = x * 2 + i, fz = z * 2 + j;
          const curb = (inRoad(x + 1) && i === 1 && !inRoad(x)) || (inRoad(x - 1) && i === 0 && !inRoad(x)) ||
            (inRoad(z + 1) && j === 1 && !inRoad(z)) || (inRoad(z - 1) && j === 0 && !inRoad(z));
          const joint = fx % 4 === 0 || fz % 4 === 0;
          const c = curb ? P.white : joint ? (hash3(fx, 7, fz) > 0.8 ? P.teal : P.slate) : P.silver;
          fine.set(fx, 0, fz, c);
        }
    }

  // ================================================================ lot A: the ruined tower (back)
  tower(big, fine, 1, 1, 13, 13, 33);

  // ================================================================ lot B: brownstones (right)
  brownstone(big, fine, glow, 26, 0, 31, 12, 11, P.brown, P.white, true);
  brownstone(big, fine, glow, 31, 0, 36, 12, 15, P.wine, P.peach, false);
  brownstone(big, fine, glow, 36, 0, 40, 12, 9, P.tan, P.white, false);
  const shapes = new THREE.Group(); // black-and-white styles: round things are really round
  waterTower(fine, shapes, toon, 33 * 2, 15 * 2, 4 * 2);
  waterTower(fine, shapes, toon, 27 * 2, 11 * 2, 5 * 2);
  // lit window: somebody is still up there
  glow.box(68, 14, 24, 70, 18, 25, P.yellow);
  lights.push(new THREE.Vector3(33.5, 8.5, 12.8));

  // ================================================================ lot C: brick block, half collapsed (left)
  brick(big, fine, 0, 26, 13, 40, 13);
  // ================================================================ lot D: overgrown park (front)
  park(big, fine, glow, lights, walkable, ground, shapes, toon);

  // Rubble spilling from the collapsed corner onto the avenue sidewalk.
  rubble(big, 9, 33, 7, 3.5);
  rubble(big, 13, 9, 5, 2.5);
  rubble(big, 23, 4, 2, 1.2);
  for (let z = 0; z < GRID; z++)
    for (let x = 0; x < GRID; x++) {
      if (!walkable[z * GRID + x]) continue;
      const t = big.top(x, z, 6, 0);
      if (t >= 1) walkable[z * GRID + x] = 0;
      else if (t === 0) ground[z * GRID + x] = 1;
    }

  // ================================================================ street furniture
  streetLamp(fine, glow, lights, 14, 14, 1, 1, false);
  streetLamp(fine, glow, lights, 14, 25, 1, -1, true);
  streetLamp(fine, glow, lights, 25, 6, -1, 0, false);
  streetLamp(fine, glow, lights, 6, 25, 0, -1, true);
  trafficLight(fine, 25, 14);
  hydrant(fine, 14 * 2 + 1, 30 * 2);
  hydrant(fine, 25 * 2, 9 * 2);
  dumpster(fine, 27 * 2, 14 * 2 + 1);
  trashCan(fine, 15 * 2, 12 * 2);
  trashCan(fine, 24 * 2 + 1, 33 * 2);
  barricade(fine, 17 * 2, 27 * 2, 16);
  for (const [x, z] of [[27, 14], [28, 14], [29, 14], [27, 15], [28, 15], [29, 15], [15, 12], [24, 33], [25, 9], [14, 30]] as const)
    walkable[z * GRID + x] = 0;
  for (let x = 17; x < 25; x++) if (x !== 20) walkable[27 * GRID + x] = 0;

  // Faded street paint: dashed centre lines, broken crosswalks.
  const paint = new Voxels();
  for (let i = 0; i < GRID * 4; i++) {
    const v = i / 4;
    const dash = Math.floor(v) % 3 !== 0;
    if (dash && !inRoad(Math.floor(v)) && hash3(i, 1, 1) > 0.15) {
      paint.set(79, 0, i, P.yellow);
      paint.set(i, 0, 79, P.yellow);
    }
  }
  for (const [ax, az, horiz] of [[ROAD.a, STREET.a, true], [ROAD.a, STREET.b - 2, true], [STREET.a, ROAD.a, false], [STREET.b - 2, ROAD.a, false]] as const)
    for (let k = 0; k < (ROAD.b - ROAD.a) * 4; k += 3)
      for (let w = 0; w < 7; w++) {
        const a = ax * 4 + k, b = az * 4 + w;
        const [px, pz] = horiz ? [a, b] : [b, a];
        if (fbm(px * 0.1, pz * 0.1, 5) > 0.42) paint.set(px, 0, pz, P.white);
        if (fbm(px * 0.1, pz * 0.1, 5) > 0.42) paint.set(px + (horiz ? 1 : 0), 0, pz + (horiz ? 0 : 1), P.white);
      }

  // ================================================================ bake
  const group = new THREE.Group();
  group.add(big.build(toon(), 1, 0.05));
  group.add(fine.build(toon(), 0.5, 0.05));
  const decal = paint.build(toon(), 0.25, 0.04);
  decal.scale.y = 0.15;
  decal.receiveShadow = true;
  decal.castShadow = false;
  group.add(decal);
  const g = glow.build(new THREE.MeshBasicMaterial({ color: 0xffffff }), 0.5, 0);
  g.castShadow = false;
  group.add(g, shapes);
  blood(group, toon);
  return { group, walkable, ground, lights };
}

// ---------------------------------------------------------------------------- buildings

/** A glass-and-concrete tower, its crown blown off, a blast hole in one face. */
function tower(big: Voxels, fine: Voxels, x0: number, z0: number, x1: number, z1: number, h: number) {
  const roofAt = (x: number, z: number) =>
    Math.floor(h - 2 - fbm(x * 0.25, z * 0.25, 21) * 14 + (x + z < 10 ? 4 : 0));
  // A blast hole through the +x face and the +z corner.
  const hole = (x: number, y: number, z: number) => {
    const dx = (x - x1) / 3, dy = (y - 17) / 5, dz = (z - 6) / 3.5;
    const a = dx * dx + dy * dy + dz * dz + (valueNoise(y * 0.7, z * 0.7, 4) - 0.5) * 0.9 < 1;
    const ex = (x - x1) / 3.5, ey = (y - 9) / 4, ez = (z - z1) / 4;
    const b = ex * ex + ey * ey + ez * ez + (valueNoise(x * 0.7, y * 0.7, 9) - 0.5) * 0.9 < 1;
    return a || b;
  };
  for (let z = z0; z < z1; z++)
    for (let x = x0; x < x1; x++) {
      const top = roofAt(x, z);
      const edge = x === x0 || x === x1 - 1 || z === z0 || z === z1 - 1;
      for (let y = 0; y <= top; y++) {
        if (hole(x, y, z)) continue;
        const floor = y % 3 === 0;
        if (edge) {
          const along = x === x1 - 1 || x === x0 ? z : x;
          const corner = (x === x0 || x === x1 - 1) && (z === z0 || z === z1 - 1);
          let c: string;
          if (y < 3) c = along % 3 === 0 || corner ? P.charcoal : y === 0 ? P.charcoal : P.black; // dark lobby
          else if (corner || along % 3 === 0) c = P.slate; // mullions
          else if (floor) c = P.silver; // spandrels
          else {
            // Glass: whole panes still mirror the dusk sky, smashed ones show the dark inside.
            const k = hash3(x, y, z), j = hash3(x, y + 1, z);
            c = k > 0.62 ? P.black : j > 0.75 ? P.sky : j > 0.4 ? P.blue : P.deepTeal;
          }
          big.set(x, y, z, c);
        } else if (floor) big.set(x, y, z, y === top ? P.slate : P.charcoal); // floor slabs show through holes
        else if (y === top) big.set(x, y, z, P.slate);
      }
      // Weeds on the roof edges.
      if (hash3(x, 99, z) > 0.8 && !hole(x, top, z)) big.set(x, top + 1, z, hash3(x, 98, z) > 0.5 ? P.teal : P.green);
    }
  // Rebar sticking out of the broken top and the blast holes.
  for (let i = 0; i < 70; i++) {
    const x = x0 + Math.floor(hash3(i, 1, 7) * (x1 - x0));
    const z = z0 + Math.floor(hash3(i, 2, 7) * (z1 - z0));
    const t = roofAt(x, z);
    if (hash3(i, 3, 7) > 0.5) fine.box(x * 2, (t + 1) * 2, z * 2, x * 2 + 1, (t + 1) * 2 + 2 + Math.floor(hash3(i, 4, 7) * 3), z * 2 + 1, P.brown);
  }
  for (let y = 12; y < 24; y += 3) for (let z = 3; z < 10; z += 2) fine.box(x1 * 2 - 2, y * 2, z * 2, x1 * 2 + 1, y * 2 + 1, z * 2 + 1, P.brown);
  // Vines climbing the shaded face from the ground.
  vines(big, (y, a) => [x0 + a, y, z1], x1 - x0, 14, 31);
  vines(big, (y, a) => [x1, y, z0 + a], z1 - z0, 9, 32);
}

/** A New York brownstone: stoop, tall windows with pale lintels, cornice, fire escape. */
function brownstone(big: Voxels, fine: Voxels, glow: Voxels, x0: number, z0: number, x1: number, z1: number, h: number, wall: string, trim: string, escape: boolean) {
  for (let y = 0; y < h; y++)
    for (let z = z0; z < z1; z++)
      for (let x = x0; x < x1; x++) {
        const front = z === z1 - 1;
        let c: string = wall;
        if (front) {
          const col = (x - x0) % 2;
          const fl = y % 3;
          if (y >= 3 && col === 1 && fl !== 0) c = hash3(x, y, z) > 0.4 ? P.black : P.deepTeal;
          if (y >= 3 && col === 1 && fl === 0) c = trim; // lintel
          if (y < 3) c = (x - x0) === 1 && y < 2 ? P.darkBrown : (x - x0) > 1 && y >= 1 ? (hash3(x, y, 0) > 0.3 ? P.tan : P.black) : wall; // door + boarded shop windows
        }
        big.set(x, y, z, c);
      }
  // Cornice.
  fine.box(x0 * 2, h * 2, z0 * 2, x1 * 2, h * 2 + 1, z1 * 2 + 1, P.darkBrown);
  fine.box(x0 * 2, h * 2 - 1, z1 * 2, x1 * 2, h * 2, z1 * 2 + 1, trim);
  // Stoop: stairs up to the door.
  const dx = (x0 + 1) * 2;
  for (let s = 0; s < 3; s++) fine.box(dx - 1, 1, z1 * 2 + s, dx + 3, 1 + 3 - s, z1 * 2 + s + 1, P.silver);
  // Torn awning over the shop.
  fine.box((x0 + 2) * 2, 5, z1 * 2, x1 * 2 - 1, 6, z1 * 2 + 2, (x) => (x % 2 ? P.red : P.wine));
  fine.carve((x0 + 2) * 2 + 3, 5, z1 * 2 + 1, (x0 + 2) * 2 + 5, 6, z1 * 2 + 2);
  if (escape) {
    // Fire escape: a landing every floor, a ladder zig-zagging between them.
    for (let y = 3; y < h; y += 3) {
      fine.box(x0 * 2 + 1, y * 2, z1 * 2, x1 * 2 - 1, y * 2 + 1, z1 * 2 + 2, P.charcoal);
      const flip = (y / 3) % 2;
      for (let k = 0; k < 5; k++) fine.set(x0 * 2 + 2 + (flip ? k : 4 - k), y * 2 + 1 + k, z1 * 2, P.slate);
    }
  }
  vines(big, (y, a) => [x0 + a, y, z1], x1 - x0, 5, 40 + x0);
}

function waterTower(fine: Voxels, shapes: THREE.Group, toon: Toon, cx: number, y0: number, cz: number) {
  // Legs.
  for (const [ox, oz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) fine.box(cx + ox, y0, cz + oz, cx + ox + 1, y0 + 4, cz + oz + 1, P.black);
  if (MONO) {
    // A real cylinder and cone: banded by the toon ramp like an ink drawing.
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 3.5, 12), toon(P.tan));
    barrel.position.set(cx / 2 + 0.25, y0 / 2 + 2 + 1.75, cz / 2 + 0.25);
    const hoop = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.05, 0.25, 12), toon(P.black));
    hoop.position.copy(barrel.position).setY(barrel.position.y - 0.6);
    const hoop2 = hoop.clone();
    hoop2.position.y += 1.3;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.2, 1.6, 12), toon(P.charcoal));
    roof.position.copy(barrel.position).setY(barrel.position.y + 2.55);
    for (const m of [barrel, hoop, hoop2, roof]) {
      m.castShadow = m.receiveShadow = true;
      shapes.add(m);
    }
    return;
  }
  // Barrel: a voxelised cylinder of wooden staves, hoops every 3 rows.
  for (let y = y0 + 4; y < y0 + 11; y++)
    for (let z = -4; z <= 4; z++)
      for (let x = -4; x <= 4; x++) {
        const r = Math.hypot(x, z);
        if (r > 3.9) continue;
        const shell = r > 2.9;
        if (!shell && y !== y0 + 4) continue;
        fine.set(cx + x, y, cz + z, (y - y0) % 3 === 0 ? P.charcoal : (x + z) % 2 ? P.brown : P.tan);
      }
  // Conical roof.
  for (let k = 0; k < 3; k++)
    for (let z = -4; z <= 4; z++)
      for (let x = -4; x <= 4; x++) if (Math.hypot(x, z) < 3.9 - k * 1.4) fine.set(cx + x, y0 + 11 + k, cz + z, P.charcoal);
}

/** Red-brick walk-up whose front corner has come down. */
function brick(big: Voxels, fine: Voxels, x0: number, z0: number, x1: number, z1: number, h: number) {
  for (let z = z0; z < z1; z++)
    for (let x = x0; x < x1; x++) {
      // The collapse: near the front corner the roofline drops to a jagged stub.
      const fx = (x - (x1 - 6)) / 6, fz = (z - (z1 - 7)) / 7;
      const collapse = Math.max(0, Math.min(1, Math.max(fx, fz) * 1.6 - 0.2 + Math.min(fx, fz)));
      const top = Math.floor(h - collapse * (h - 2) * (0.7 + fbm(x * 0.4, z * 0.4, 13) * 0.6));
      const edge = x === x0 || x === x1 - 1 || z === z0 || z === z1 - 1;
      for (let y = 0; y < top; y++) {
        // Hollow inside: wooden floors every 4 rows, a tar roof where it still stands.
        // Where the corner came down, the floors end in ragged edges, so you
        // look into the rooms like a doll's house.
        if (!edge) {
          const roof = y === h - 1 && top === h;
          if (!roof && y % 4 !== 0) continue;
          if (!roof && y > 0 && hash3(x, y, z) > 0.9 - collapse) continue;
          big.set(x, y, z, roof ? (hash3(x, y, z) > 0.8 ? P.charcoal : P.slate) : hash3(x, 1, z) > 0.5 ? P.tan : P.brown);
          continue;
        }
        let c: string = y % 2 === 0 ? P.red : hash3(x, y, z) > 0.5 ? P.red : P.wine; // brick courses
        const face = x === x1 - 1 ? z : x;
        if (edge && y >= 4 && y % 4 !== 0 && y % 4 !== 3 && face % 3 === 1) c = hash3(x, y, z) > 0.3 ? P.black : P.deepTeal; // windows
        if (edge && y < 4 && x === x1 - 1) c = y === 3 ? P.teal : face % 4 === 0 ? P.red : P.silver; // roll-down gates
        big.set(x, y, z, c);
      }
    }
  // Fire escape on the avenue face.
  for (let y = 4; y < 12; y += 4) {
    const zz = (z0 + 2) * 2;
    fine.box(x1 * 2, y * 2, zz, x1 * 2 + 3, y * 2 + 1, zz + 8, (x, _, z) => (x === x1 * 2 + 2 || z % 2 === 0 ? P.black : null));
    fine.box(x1 * 2 + 2, y * 2 + 1, zz, x1 * 2 + 3, y * 2 + 3, zz + 8, (_, yy, z) => (yy === y * 2 + 2 || z % 3 === 0 ? P.black : null));
  }
  // One floor of the escape has torn off and hangs from a single bolt.
  for (let k = 0; k < 8; k++) fine.set(x1 * 2 + 1, 16 - Math.floor(k * 0.6), (z0 + 2) * 2 + 9 + k, P.charcoal);
  vines(big, (y, a) => [x1, y, z0 + a], 8, 8, 51);
  // Rooftop billboard frame with a weathered blank panel.
  const bx = 2 * 2, bz = (z0 + 3) * 2;
  fine.box(bx, h * 2, bz + 2, bx + 1, h * 2 + 6, bz + 3, P.black);
  fine.box(bx + 12, h * 2, bz + 2, bx + 13, h * 2 + 6, bz + 3, P.black);
  fine.box(bx - 1, h * 2 + 6, bz + 3, bx + 14, h * 2 + 13, bz + 4, (x, y) =>
    hash3(x, y, 3) > 0.85 ? null : y > h * 2 + 10 ? P.orange : y > h * 2 + 8 ? P.yellow : x < bx + 5 ? P.blush : P.white);
}

/** An overgrown park in the front lot: dead lawn, trees, benches, a subway entrance. */
function park(big: Voxels, fine: Voxels, glow: Voxels, lights: THREE.Vector3[], walkable: Uint8Array, ground: Float32Array, shapes: THREE.Group, toon: Toon) {
  const x0 = STREET.b, z0 = STREET.b;
  for (let z = z0; z < GRID; z++)
    for (let x = x0; x < GRID; x++) {
      const n = fbm(x * 0.2, z * 0.2, 17);
      big.set(x, -1, z, n > 0.55 ? P.teal : n > 0.4 ? P.green : P.tan);
      if (n > 0.6 && hash3(x, 5, z) > 0.4) fine.set(x * 2 + (hash3(x, 6, z) > 0.5 ? 1 : 0), 0, z * 2, P.green);
      walkable[z * GRID + x] = 1;
    }
  // Low iron fence along both sidewalks, a gap at the corner.
  for (let k = x0 * 2; k < GRID * 2; k++) {
    if (k < x0 * 2 + 6) continue;
    if (k % 2 === 0) {
      fine.box(k, 0, z0 * 2, k + 1, 3, z0 * 2 + 1, P.black);
      fine.box(x0 * 2, 0, k, x0 * 2 + 1, 3, k + 1, P.black);
    }
    fine.set(k, 2, z0 * 2, P.black);
    fine.set(x0 * 2, 2, k, P.black);
  }
  for (let k = x0 + 3; k < GRID; k++) {
    walkable[z0 * GRID + k] = 0;
    walkable[k * GRID + x0] = 0;
  }
  // Trees: a trunk and a lumpy blob crown.
  for (const [tx, tz, r] of [[33, 30, 4.5], [37, 36, 3.6], [29, 37, 3.2]] as const) {
    fine.box(tx * 2, 0, tz * 2, tx * 2 + 2, 8, tz * 2 + 2, P.darkBrown);
    const cy = 10 + r;
    if (MONO) {
      // A crown of overlapping toon spheres instead of a voxel blob.
      for (let k = 0; k < 7; k++) {
        const a = hash3(tx, k, tz) * Math.PI * 2, rr = (k ? 0.45 : 0) * r * 0.5;
        const ball = sphere(toon, k < 3 ? P.deepTeal : P.teal, r * (k ? 0.24 : 0.32));
        ball.position.set(tx + 0.5 + Math.cos(a) * rr, (cy + (k ? hash3(k, tx, 1) * r * 0.8 - r * 0.2 : 0)) / 2, tz + 0.5 + Math.sin(a) * rr);
        shapes.add(ball);
      }
      walkable[tz * GRID + tx] = 0;
      continue;
    }
    for (let y = -r; y <= r; y++)
      for (let z = -r * 1.4; z <= r * 1.4; z++)
        for (let x = -r * 1.4; x <= r * 1.4; x++) {
          const d = Math.hypot(x / 1.3, y, z / 1.3) + (valueNoise((tx * 2 + x) * 0.5, (tz * 2 + z) * 0.5 + y, 8) - 0.5) * 2.2;
          if (d > r) continue;
          const px = Math.round(tx * 2 + 1 + x), py = Math.round(cy + y), pz = Math.round(tz * 2 + 1 + z);
          fine.set(px, py, pz, y > r * 0.3 ? P.green : hash3(px, py, pz) > 0.6 ? P.teal : P.deepTeal);
        }
    walkable[tz * GRID + tx] = 0;
  }
  // Benches.
  for (const [bx, bz] of [[31, 34], [36, 29]] as const) {
    fine.box(bx * 2, 1, bz * 2, bx * 2 + 5, 2, bz * 2 + 2, P.brown);
    fine.box(bx * 2, 2, bz * 2 + 1, bx * 2 + 5, 4, bz * 2 + 2, P.tan);
    fine.box(bx * 2, 0, bz * 2, bx * 2 + 1, 1, bz * 2 + 2, P.black);
    fine.box(bx * 2 + 4, 0, bz * 2, bx * 2 + 5, 1, bz * 2 + 2, P.black);
    walkable[bz * GRID + bx] = walkable[bz * GRID + bx + 1] = walkable[bz * GRID + bx + 2] = 0;
  }
  // Subway entrance: railings round a stair well, two green globe lamps.
  const sx = 28, sz = 28;
  big.carve(sx, -4, sz, sx + 2, 0, sz + 4);
  for (let s = 0; s < 4; s++) big.box(sx, -1 - s, sz + s, sx + 2, -s, sz + s + 1, P.slate);
  big.box(sx, -5, sz, sx + 2, -4, sz + 4, P.black);
  fine.box(sx * 2 - 1, 0, sz * 2 - 1, sx * 2 + 5, 3, sz * 2 + 9, (x, y, z) => {
    const ring = x === sx * 2 - 1 || x === sx * 2 + 4 || z === sz * 2 + 8;
    if (!ring) return null;
    return y === 2 || (x + z) % 2 === 0 ? P.teal : null;
  });
  fine.box(sx * 2 - 1, 3, sz * 2 + 8, sx * 2, 6, sz * 2 + 9, P.teal);
  fine.box(sx * 2 + 4, 3, sz * 2 + 8, sx * 2 + 5, 6, sz * 2 + 9, P.teal);
  glow.set(sx * 2 - 1, 6, sz * 2 + 8, P.mint);
  glow.set(sx * 2 + 4, 6, sz * 2 + 8, P.mint);
  lights.push(new THREE.Vector3(sx + 1, 3.5, sz + 4.5));
  for (let z = sz - 1; z < sz + 5; z++) for (let x = sx - 1; x < sx + 3; x++) walkable[z * GRID + x] = 0;
  void ground;
}

// ---------------------------------------------------------------------------- props

function rubble(big: Voxels, cx: number, cz: number, r: number, h: number) {
  for (let z = Math.floor(cz - r); z <= cz + r; z++)
    for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      if (x < 0 || z < 0 || x >= GRID || z >= GRID) continue;
      const d = Math.hypot(x - cx, z - cz) / r;
      const top = Math.floor((1 - d) * h + (valueNoise(x * 0.8, z * 0.8, 77) - 0.5) * 2);
      for (let y = 0; y < top; y++) {
        const k = hash3(x, y, z);
        big.set(x, y, z, k > 0.75 ? P.red : k > 0.5 ? P.slate : k > 0.2 ? P.silver : P.charcoal);
      }
    }
}

/** Vines: random walkers creeping up a wall face, branching sideways. */
function vines(big: Voxels, at: (y: number, a: number) => [number, number, number], width: number, maxH: number, seed: number) {
  for (let a = 0; a < width; a++) {
    const hgt = Math.floor(fbm(a * 0.3, seed, seed) * maxH * 1.6 - maxH * 0.3);
    for (let y = 0; y < hgt; y++) {
      const [x, yy, z] = at(y, a);
      if (hash3(x + seed, yy, z) > 0.75) continue;
      if (big.has(x, yy, z)) big.set(x, yy, z, hash3(x, yy, z + 1) > 0.5 ? P.teal : P.green);
    }
  }
}

function streetLamp(fine: Voxels, glow: Voxels, lights: THREE.Vector3[], x: number, z: number, dx: number, dz: number, on: boolean) {
  const px = x * 2 + (dx < 0 ? 1 : 0), pz = z * 2 + (dz < 0 ? 1 : 0);
  fine.box(px, 1, pz, px + 1, 14, pz + 1, P.slate);
  for (let k = 1; k <= 3; k++) fine.set(px + dx * k, 14, pz + dz * k, P.slate);
  const hx = px + dx * 3, hz = pz + dz * 3;
  if (on) {
    glow.set(hx, 13, hz, P.yellow);
    lights.push(new THREE.Vector3(hx / 2 + 0.25, 6, hz / 2 + 0.25));
  } else fine.set(hx, 13, hz, P.slate);
}

function trafficLight(fine: Voxels, x: number, z: number) {
  // Pole bent over at the top: hit by something heavy.
  const px = x * 2 + 1, pz = z * 2;
  fine.box(px, 1, pz, px + 1, 10, pz + 1, P.slate);
  for (let k = 0; k < 6; k++) fine.set(px - k, 10 + Math.floor(k * 0.4), pz + k, P.slate);
  fine.box(px - 7, 7, pz + 5, px - 5, 11, pz + 7, P.black);
  fine.set(px - 5, 10, pz + 6, P.wine);
  fine.set(px - 5, 9, pz + 6, P.darkBrown);
  fine.set(px - 5, 8, pz + 6, P.deepTeal);
}

function hydrant(fine: Voxels, x: number, z: number) {
  fine.box(x, 1, z, x + 1, 3, z + 1, P.red);
  fine.set(x, 3, z, P.wine);
}

function dumpster(fine: Voxels, x: number, z: number) {
  fine.box(x, 1, z, x + 6, 4, z + 3, (xx, y) => (y === 3 ? P.black : xx % 2 ? P.teal : P.deepTeal));
  fine.box(x + 1, 4, z, x + 3, 5, z + 1, P.tan); // trash bag spilling over
}

function trashCan(fine: Voxels, x: number, z: number) {
  fine.box(x, 1, z, x + 1, 3, z + 1, P.slate);
  fine.set(x + 1, 1, z, P.white);
}

/** A survivors' barricade across the avenue: sandbags, a plank and a tyre. */
function barricade(fine: Voxels, x: number, z: number, len: number) {
  for (let k = 0; k < len; k++) {
    fine.box(x + k, 0, z, x + k + 1, 2 + (hash3(k, 0, 3) > 0.6 ? 1 : 0), z + 2, (_, y) => (y % 2 ? P.tan : P.peach));
  }
  fine.box(x + 3, 3, z, x + 12, 4, z + 1, P.brown);
  fine.carve(x + 6, 0, z, x + 9, 3, z + 2); // the gap they never closed
}

// ---------------------------------------------------------------------------- shapes + blood

export function sphere(toon: Toon, color: string, r: number) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), toon(color));
  m.castShadow = m.receiveShadow = true;
  return m;
}

/**
 * Blood on the street: flat pools, a drag trail, hand
 * prints along the bus. In colour mode it is dark wine and you barely notice
 * it; in noir it is the only colour in the frame.
 */
function blood(group: THREE.Group, toon: Toon) {
  const mat = toon(BLOOD);
  const add = (x: number, z: number, r: number, sx = 1) => {
    const m = new THREE.Mesh(MONO ? new THREE.CircleGeometry(r, 10) : new THREE.PlaneGeometry(r * 1.6, r * 1.6), mat);
    m.rotation.x = -Math.PI / 2;
    m.scale.x = sx;
    m.position.set(x, 0.02 + r * 0.001, z);
    m.receiveShadow = true;
    group.add(m);
  };
  // Pools under the bus doors and by the barricade.
  add(21.5, 23.6, 1.1, 1.4);
  add(23, 23, 0.5);
  add(19.5, 28.4, 0.8);
  add(13, 22, 0.6, 1.3);
  // A drag trail from the flipped car towards the barricade gap.
  for (let k = 0; k < 9; k++) add(11.5 + k * 1.1, 21 + k * 0.75, 0.22 + (k % 3) * 0.08, 1.6);
  // Spatter on the tower's lobby sidewalk.
  for (let k = 0; k < 6; k++) add(14.4 + hash3(k, 2, 2) * 1.2, 6 + hash3(k, 3, 3) * 4, 0.12 + hash3(k, 4, 4) * 0.2);
}
