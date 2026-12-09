import * as THREE from "three";
import { box, tagOutline, TILE_H } from "./board";
import { tileCenter, type Cell } from "./map";

/**
 * A chicken "unit": a handful of boxes with a chunky silhouette. At 30-ish
 * pixels per tile a unit has maybe 15×15 pixels to read as a chicken, so the
 * shape relies on a few loud features: white body, red comb, orange beak.
 */

const HOP_TIME = 0.22; // seconds per tile
let nextUnitId = 130;

export class Chicken {
  readonly group = new THREE.Group();
  private body = new THREE.Group();
  private head = new THREE.Group();
  cell: Cell;
  private path: Cell[] = [];
  private hopT = 0;
  private from = new THREE.Vector3();
  private peckAt = 0;
  private peckStart = -1;
  private phase = Math.random() * 10;

  constructor(cell: Cell, facing = 0) {
    this.cell = cell;
    const b = this.body;
    b.add(box(0.34, 0.26, 0.4, "#f2f0e6", 0, 0.24, 0)); // body
    b.add(box(0.3, 0.2, 0.14, "#f2f0e6", 0, 0.36, -0.22)); // raised tail
    b.add(box(0.06, 0.16, 0.28, "#c4c2cc", 0.18, 0.25, -0.02)); // wings
    b.add(box(0.06, 0.16, 0.28, "#c4c2cc", -0.18, 0.25, -0.02));
    for (const x of [-0.08, 0.08]) b.add(box(0.05, 0.12, 0.05, "#f4a640", x, 0.06, 0.02)); // legs

    const h = this.head;
    h.position.set(0, 0.36, 0.16);
    h.add(box(0.2, 0.22, 0.2, "#f2f0e6", 0, 0.1, 0.04));
    h.add(box(0.08, 0.1, 0.12, "#d0383a", 0, 0.25, 0.04)); // comb
    h.add(box(0.08, 0.06, 0.08, "#f4a640", 0, 0.1, 0.17)); // beak
    h.add(box(0.05, 0.07, 0.04, "#d0383a", 0, 0.03, 0.15)); // wattle
    for (const x of [-0.101, 0.101]) h.add(box(0.01, 0.05, 0.05, "#14141c", x, 0.13, 0.08)); // eyes
    b.add(h);

    this.group.add(b);
    this.group.rotation.y = facing;
    this.group.userData.chicken = this;
    tagOutline(this.group, nextUnitId++);
    this.snap();
  }

  /** Where this chicken will end up; other units treat that tile as taken. */
  get dest(): Cell {
    return this.path[this.path.length - 1] ?? this.cell;
  }

  get moving() {
    return this.path.length > 0;
  }

  /** Walk along a list of cells, one hop per tile. */
  walk(path: Cell[]) {
    this.path = path;
    this.hopT = 0;
    this.from.copy(this.group.position);
  }

  private snap() {
    const c = tileCenter(this.cell.x, this.cell.z);
    this.group.position.set(c.x, TILE_H, c.z);
  }

  update(dt: number, t: number) {
    if (this.path.length) {
      const next = this.path[0]!;
      const to = tileCenter(next.x, next.z);
      // Face the direction of travel, snapped to the 4 grid directions.
      this.group.rotation.y = Math.atan2(to.x - this.from.x, to.z - this.from.z);
      this.hopT += dt / HOP_TIME;
      const f = Math.min(this.hopT, 1);
      this.group.position.set(
        THREE.MathUtils.lerp(this.from.x, to.x, f),
        TILE_H + Math.sin(f * Math.PI) * 0.22,
        THREE.MathUtils.lerp(this.from.z, to.z, f),
      );
      if (this.hopT >= 1) {
        this.cell = this.path.shift()!;
        this.snap();
        this.from.copy(this.group.position);
        this.hopT = 0;
      }
      this.head.rotation.x = 0;
      return;
    }

    // Idle: a two-frame bob (stepped, not smooth, so it reads like sprite
    // animation) and an occasional peck at the ground.
    const frame = Math.floor((t + this.phase) * 2.5) % 2;
    this.body.position.y = frame * 0.03;
    if (t > this.peckAt) {
      this.peckStart = t;
      this.peckAt = t + 1.5 + Math.random() * 3;
    }
    const pecking = t - this.peckStart < 0.3 ? 1 : 0; // head down for 0.3 s
    this.head.rotation.x = pecking * 0.9;
  }
}
