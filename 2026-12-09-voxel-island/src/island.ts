import * as THREE from "three";
import { fbm, mulberry32 } from "./noise";
import { TODAYLAND as P } from "./palette";

export const GRID = 28; // the diorama is GRID x GRID voxels
export const FLOOR_Y = -4; // bottom of the diorama
export const WATER_LEVEL = 0.55; // y of the water surface
export const MAX_SHORE_DIST = 8; // in voxels, for the foam field

export interface Island {
  mesh: THREE.InstancedMesh;
  /** Top height (integer) of every column, row-major [z * GRID + x]. */
  heights: Int32Array;
  /**
   * RG texture the water shader samples:
   *  R = sea-floor height, G = distance to the nearest dry voxel.
   */
  field: THREE.DataTexture;
}

/** Build the column heights: a noisy blob that sinks off into deep water. */
function generateHeights(seed: number): Int32Array {
  const heights = new Int32Array(GRID * GRID);
  const c = (GRID - 1) / 2;
  for (let z = 0; z < GRID; z++) {
    for (let x = 0; x < GRID; x++) {
      const dx = (x - c) / c;
      const dz = (z - c) / c;
      // Slightly stretched radial falloff so the island isn't a perfect circle.
      const radial = 1 - Math.sqrt(dx * dx * 1.15 + dz * dz * 0.9);
      const n = fbm(x * 0.13, z * 0.13, seed);
      const h = radial * 8 + (n - 0.5) * 7 - 2.6;
      heights[z * GRID + x] = Math.max(FLOOR_Y + 1, Math.min(5, Math.floor(h)));
    }
  }
  return heights;
}

/** Brute-force distance (in voxels) from each cell to the nearest dry cell. */
function shoreDistance(heights: Int32Array): Float32Array {
  const dry: [number, number][] = [];
  for (let z = 0; z < GRID; z++)
    for (let x = 0; x < GRID; x++) if (heights[z * GRID + x]! > WATER_LEVEL) dry.push([x, z]);

  const out = new Float32Array(GRID * GRID);
  for (let z = 0; z < GRID; z++) {
    for (let x = 0; x < GRID; x++) {
      let best = MAX_SHORE_DIST;
      for (const [dx, dz] of dry) best = Math.min(best, Math.hypot(dx - x, dz - z));
      out[z * GRID + x] = best;
    }
  }
  return out;
}

// Sand, from the TodayLand palette. The dunes are the palette's palest warm
// colour, damp sand near the waterline is the tan, submerged sand the brown so
// the water tints it.
const SAND_HIGH = new THREE.Color(P.peach);
const SAND_DRY = new THREE.Color(P.peach);
const SAND_WET = new THREE.Color(P.tan);
const SAND_DEEP = new THREE.Color(P.brown);

function sandColor(y: number, top: number, rand: () => number): THREE.Color {
  let c: THREE.Color;
  if (y >= 4) c = SAND_HIGH.clone();
  else if (y >= 1) c = SAND_DRY.clone();
  else if (y >= -1) c = SAND_WET.clone();
  else c = SAND_DEEP.clone();
  // Per-voxel jitter on the top layer gives the "hand placed" pixel texture.
  if (y === top - 1) c.offsetHSL(0, 0, (rand() - 0.5) * 0.04);
  return c;
}

export function createIsland(seed = 7): Island {
  const heights = generateHeights(seed);
  const rand = mulberry32(seed);

  // Count voxels first so we can size the InstancedMesh exactly.
  let count = 0;
  for (const h of heights) count += h - FLOOR_Y;

  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const material = new THREE.MeshToonMaterial({ color: 0xffffff });
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  const m = new THREE.Matrix4();
  const half = GRID / 2;
  let i = 0;
  for (let z = 0; z < GRID; z++) {
    for (let x = 0; x < GRID; x++) {
      const top = heights[z * GRID + x]!;
      for (let y = FLOOR_Y; y < top; y++) {
        m.makeTranslation(x - half + 0.5, y + 0.5, z - half + 0.5);
        mesh.setMatrixAt(i, m);
        mesh.setColorAt(i, sandColor(y, top, rand));
        i++;
      }
    }
  }

  // Pack the data the water shader needs into a small texture.
  const dist = shoreDistance(heights);
  const data = new Uint8Array(GRID * GRID * 4);
  for (let k = 0; k < GRID * GRID; k++) {
    data[k * 4 + 0] = Math.round(((heights[k]! - FLOOR_Y) / 10) * 255);
    data[k * 4 + 1] = Math.round((dist[k]! / MAX_SHORE_DIST) * 255);
    data[k * 4 + 3] = 255;
  }
  const field = new THREE.DataTexture(data, GRID, GRID, THREE.RGBAFormat);
  field.magFilter = THREE.LinearFilter; // smooth contours between voxel centres
  field.minFilter = THREE.LinearFilter;
  field.needsUpdate = true;

  return { mesh, heights, field };
}
