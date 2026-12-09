import * as THREE from "three";
import { box, tagOutline } from "../board";

/**
 * A blocky person, about 1.1 tiles tall. Same idea as the chickens: few
 * parts, loud colours, and stepped (two-frame) animation so motion reads
 * like sprite frames.
 *
 * Legs have a hip and a knee joint so the same model can stand, walk and
 * sit on a bench with its shins hanging down.
 */

export type Look = {
  shirt: string;
  pants: string;
  skin: string;
  hair: string;
  longHair?: boolean;
  cap?: string;
};

const SHIRTS = ["#e0741f", "#7a4a9e", "#c060a0", "#2a9a8a", "#3f86c8", "#ecebe4", "#5a9a3c", "#e04a44"];
const PANTS = ["#1d3d6b", "#2e3038", "#454852", "#6b4428", "#8a8c96"];
const SKINS = ["#8a5636", "#b67a50", "#dba57a", "#f0c49a"];
const HAIRS = ["#1b1720", "#1b1720", "#5a3424", "#8a8c96"];

const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]!;
export const randomLook = (): Look => ({
  shirt: pick(SHIRTS),
  pants: pick(PANTS),
  skin: pick(SKINS),
  hair: pick(HAIRS),
  longHair: Math.random() < 0.4,
  cap: Math.random() < 0.2 ? pick(["#b02a30", "#2a5f9e", "#ecebe4"]) : undefined,
});

const HIP = 0.44;
const SEG = 0.22; // thigh and shin length

let nextUnitId = 140;

export class Person {
  readonly group = new THREE.Group();
  private body = new THREE.Group();
  private hips: THREE.Group[] = [];
  private knees: THREE.Group[] = [];
  private arms: THREE.Group[] = [];

  /** Cells to walk through, and where we are on the current step. */
  private path: THREE.Vector3[] = [];
  private from = new THREE.Vector3();
  private stepT = 0;
  speed = 4; // tiles per second
  seated = false;
  onArrive?: () => void;

  constructor(look: Look) {
    const b = this.body;
    // Legs: hip pivot -> thigh -> knee pivot -> shin.
    for (const side of [-1, 1]) {
      const hip = new THREE.Group();
      hip.position.set(side * 0.08, HIP, 0);
      hip.add(box(0.13, SEG, 0.15, look.pants, 0, -SEG / 2, 0));
      const knee = new THREE.Group();
      knee.position.y = -SEG;
      knee.add(box(0.12, SEG, 0.14, look.pants, 0, -SEG / 2 + 0.01, 0));
      knee.add(box(0.13, 0.05, 0.18, "#2e3038", 0, -SEG + 0.02, 0.02)); // shoe
      hip.add(knee);
      this.hips.push(hip);
      this.knees.push(knee);
      b.add(hip);
    }
    b.add(box(0.34, 0.36, 0.2, look.shirt, 0, HIP + 0.18, 0)); // torso
    for (const side of [-1, 1]) {
      const arm = new THREE.Group();
      arm.position.set(side * 0.22, HIP + 0.34, 0);
      arm.add(box(0.1, 0.14, 0.13, look.shirt, 0, -0.06, 0)); // sleeve
      arm.add(box(0.08, 0.2, 0.1, look.skin, 0, -0.22, 0)); // forearm
      this.arms.push(arm);
      b.add(arm);
    }
    // Head and hair.
    const hy = HIP + 0.5;
    b.add(box(0.26, 0.26, 0.24, look.skin, 0, hy, 0));
    b.add(box(0.28, 0.08, 0.26, look.hair, 0, hy + 0.15, -0.01));
    b.add(box(0.28, look.longHair ? 0.36 : 0.18, 0.07, look.hair, 0, hy + (look.longHair ? -0.04 : 0.05), -0.12));
    for (const x of [-0.06, 0.06]) b.add(box(0.04, 0.05, 0.02, "#14141c", x, hy + 0.02, 0.121)); // eyes
    if (look.cap) {
      b.add(box(0.3, 0.08, 0.28, look.cap, 0, hy + 0.18, 0));
      b.add(box(0.26, 0.03, 0.14, look.cap, 0, hy + 0.14, 0.18)); // brim
    }

    this.group.add(b);
    tagOutline(this.group, nextUnitId++);
    if (nextUnitId > 250) nextUnitId = 140;
  }

  get moving() {
    return this.path.length > 0;
  }

  setPosition(p: THREE.Vector3) {
    this.group.position.copy(p);
    this.from.copy(p);
  }

  /** Walk through a list of world positions (tile centres). */
  walk(points: THREE.Vector3[], onArrive?: () => void) {
    this.stand();
    this.path = points.slice();
    this.from.copy(this.group.position);
    this.stepT = 0;
    this.onArrive = onArrive;
    if (!points.length) onArrive?.();
  }

  sit(seat: THREE.Vector3, facing: number) {
    this.path = [];
    this.seated = true;
    this.group.position.copy(seat);
    this.from.copy(seat);
    this.group.rotation.y = facing;
    this.hips.forEach((h) => (h.rotation.x = -Math.PI / 2));
    this.knees.forEach((k) => (k.rotation.x = Math.PI / 2));
    this.arms.forEach((a) => (a.rotation.x = -0.5));
  }

  stand() {
    this.seated = false;
    this.hips.forEach((h) => (h.rotation.x = 0));
    this.knees.forEach((k) => (k.rotation.x = 0));
    this.arms.forEach((a) => (a.rotation.x = 0));
  }

  /** Raise one arm (asking to get off / handing over money). */
  wave(on: boolean) {
    this.arms[1]!.rotation.x = on ? -2.8 : this.seated ? -0.5 : 0;
  }

  update(dt: number, t: number) {
    if (!this.path.length) {
      // Idle: stepped breathing bob when standing.
      this.body.position.y = this.seated ? 0 : (Math.floor(t * 2 + this.group.id) % 2) * 0.015;
      return;
    }
    const to = this.path[0]!;
    const dx = to.x - this.from.x;
    const dz = to.z - this.from.z;
    if (Math.abs(dx) + Math.abs(dz) > 0.01) this.group.rotation.y = Math.atan2(dx, dz);
    this.stepT += dt * this.speed;
    const f = Math.min(this.stepT, 1);
    this.group.position.lerpVectors(this.from, to, f);

    // Two-frame walk cycle: legs and arms swing in opposite pairs.
    const frame = Math.floor(f * 2) % 2 ? 1 : -1;
    this.hips[0]!.rotation.x = 0.45 * frame;
    this.hips[1]!.rotation.x = -0.45 * frame;
    this.arms[0]!.rotation.x = -0.35 * frame;
    this.arms[1]!.rotation.x = 0.35 * frame;
    this.body.position.y = 0.02;

    if (this.stepT >= 1) {
      this.from.copy(to);
      this.path.shift();
      this.stepT = 0;
      if (!this.path.length) {
        this.stand();
        this.body.position.y = 0;
        const cb = this.onArrive;
        this.onArrive = undefined;
        cb?.();
      }
    }
  }
}
