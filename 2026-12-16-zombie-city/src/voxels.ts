import * as THREE from "three";
import { ink } from "./mode";

/**
 * A sparse voxel grid you paint into, then bake into one InstancedMesh.
 *
 * Coordinates are integer cells. `build()` drops every voxel whose six
 * neighbours are all filled (nobody can ever see it), so a solid 40×40×8
 * base costs about as much as its outer shell.
 */
export type Paint = THREE.ColorRepresentation | ((x: number, y: number, z: number) => THREE.ColorRepresentation | null);

const key = (x: number, y: number, z: number) => `${x},${y},${z}`;

export class Voxels {
  readonly cells = new Map<string, number>();

  set(x: number, y: number, z: number, c: THREE.ColorRepresentation) {
    this.cells.set(key(x, y, z), ink(c).getHex());
  }
  get(x: number, y: number, z: number) {
    return this.cells.get(key(x, y, z));
  }
  has(x: number, y: number, z: number) {
    return this.cells.has(key(x, y, z));
  }
  del(x: number, y: number, z: number) {
    this.cells.delete(key(x, y, z));
  }

  /** Fill [x0, x1) × [y0, y1) × [z0, z1). A function paint can return null to skip a cell. */
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, paint: Paint) {
    for (let y = y0; y < y1; y++)
      for (let z = z0; z < z1; z++)
        for (let x = x0; x < x1; x++) {
          const c = typeof paint === "function" ? paint(x, y, z) : paint;
          if (c !== null) this.set(x, y, z, c);
        }
  }

  /** Remove every cell in the box. */
  carve(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) {
    for (let y = y0; y < y1; y++)
      for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) this.del(x, y, z);
  }

  /** The highest filled y in a column, or -Infinity. */
  top(x: number, z: number, from = 64, to = -16) {
    for (let y = from; y >= to; y--) if (this.has(x, y, z)) return y;
    return -Infinity;
  }

  /**
   * Bake to an InstancedMesh. `size` is the edge of one voxel in world units;
   * `jitter` nudges each voxel's lightness by a stable hash, the way a pixel
   * artist breaks up a flat fill.
   */
  build(material: THREE.Material, size = 1, jitter = 0.06): THREE.InstancedMesh {
    const visible: [number, number, number, number][] = [];
    for (const [k, c] of this.cells) {
      const [x, y, z] = k.split(",").map(Number) as [number, number, number];
      const hidden =
        this.has(x + 1, y, z) && this.has(x - 1, y, z) &&
        this.has(x, y + 1, z) && this.has(x, y - 1, z) &&
        this.has(x, y, z + 1) && this.has(x, y, z - 1);
      if (!hidden) visible.push([x, y, z, c]);
    }

    const geo = new THREE.BoxGeometry(size, size, size);
    const mesh = new THREE.InstancedMesh(geo, material, Math.max(1, visible.length));
    mesh.count = visible.length;
    const m = new THREE.Matrix4();
    const col = new THREE.Color();
    const hsl = { h: 0, s: 0, l: 0 };
    visible.forEach(([x, y, z, c], i) => {
      m.makeTranslation((x + 0.5) * size, (y + 0.5) * size, (z + 0.5) * size);
      mesh.setMatrixAt(i, m);
      col.setHex(c);
      if (jitter > 0 && c !== 0xff0000) { // never jitter noir's pure red
        col.getHSL(hsl);
        col.setHSL(hsl.h, hsl.s, THREE.MathUtils.clamp(hsl.l + (hash3(x, y, z) - 0.5) * jitter, 0, 1));
      }
      mesh.setColorAt(i, col);
    });
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
}

/** Stable 0..1 hash of an integer cell. */
export function hash3(x: number, y: number, z: number) {
  let h = (x * 374761393 + y * 668265263 + z * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
