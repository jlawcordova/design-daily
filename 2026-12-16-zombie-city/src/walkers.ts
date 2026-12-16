import * as THREE from "three";
import { mulberry32 } from "./noise";
import { TODAYLAND as P } from "./palette";
import { GRID } from "./city";
import { MONO, BLOOD } from "./mode";

/**
 * The walkers (and one survivor), rigged like a sprite sheet.
 *
 * Each figure is a handful of boxes hung on pivots: hips → legs, hips →
 * torso → head + arms. Nothing is skinned and nothing is smooth: the walk
 * cycle is **4 frames**, chosen by `floor(distance walked × rate) mod 4`,
 * so the feet plant instead of sliding and the motion has the stepped
 * rhythm of a pixel-art sprite.
 */
type Toon = (c?: THREE.ColorRepresentation) => THREE.Material;
const UNIT = new THREE.BoxGeometry(1, 1, 1);
// The black-and-white styles trade some boxes for round shapes: unit sphere and capsule,
// scaled per part exactly like the box.
const BALL = new THREE.SphereGeometry(0.5, 12, 8);
const CAPSULE = new THREE.CapsuleGeometry(0.5, 1, 4, 8);
type Shape = "box" | "ball" | "capsule";

function part(toon: Toon, color: string, w: number, h: number, d: number, x = 0, y = 0, z = 0, shape: Shape = "box") {
  const geo = !MONO || shape === "box" ? UNIT : shape === "ball" ? BALL : CAPSULE;
  const m = new THREE.Mesh(geo, toon(color));
  if (geo === CAPSULE) h /= 2; // a unit capsule is 2 tall
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
const pivot = (x = 0, y = 0, z = 0) => {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  return g;
};

type Gait = "shamble" | "drag" | "crawl";
interface Rig {
  root: THREE.Group;
  body: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  legL: THREE.Group;
  legR: THREE.Group;
}

const SKINS = [P.silver, P.mint, P.silver, P.blush, P.mint] as const;
const SHIRTS = [P.teal, P.wine, P.navy, P.slate, P.tan, P.brown, P.blue, P.white, P.magenta, P.orange] as const;
const PANTS = [P.navy, P.charcoal, P.darkBrown, P.slate, P.blue] as const;

/** Build a figure. Facing is +x; feet on y = 0. */
function rig(toon: Toon, look: { skin: string; shirt: string; pants: string; hair: string; blood: boolean; bald: boolean }, rand: () => number): Rig {
  const root = pivot();
  const body = pivot(0, 0.82, 0); // hips
  root.add(body);
  const legL = pivot(0, 0, -0.14);
  const legR = pivot(0, 0, 0.14);
  legL.add(part(toon, look.pants, 0.24, 0.82, 0.22, 0, -0.41, 0, "capsule"));
  legR.add(part(toon, look.pants, 0.24, 0.82, 0.22, 0, -0.41, 0, "capsule"));
  legL.add(part(toon, P.black, 0.32, 0.1, 0.24, 0.05, -0.79, 0));
  legR.add(part(toon, P.black, 0.32, 0.1, 0.24, 0.05, -0.79, 0));
  body.add(legL, legR);

  const torso = pivot();
  body.add(torso);
  torso.add(part(toon, look.shirt, 0.32, 0.62, 0.56, 0, 0.31, 0));
  // Torn hem: a strip of skin showing, and a blood stain.
  torso.add(part(toon, look.skin, 0.34, 0.08, 0.2, 0, 0.04, -0.12 + rand() * 0.24));
  if (look.blood) torso.add(part(toon, BLOOD, 0.34, 0.2, 0.16, 0, 0.42 - rand() * 0.2, rand() * 0.3 - 0.15));

  const head = pivot(0.02, 0.62, 0);
  torso.add(head);
  head.add(part(toon, look.skin, 0.44, 0.46, 0.44, 0, 0.21, 0, "ball"));
  if (!look.bald)
    head.add(MONO ? part(toon, look.hair, 0.47, 0.36, 0.47, -0.03, 0.31, 0, "ball") : part(toon, look.hair, 0.42, 0.12, 0.42, -0.02, 0.43, 0));
  if (!look.bald) head.add(part(toon, look.hair, 0.1, 0.3, 0.42, -0.17, 0.3, 0));
  // Face: two hollow eyes, a slack dark mouth.
  head.add(part(toon, P.black, 0.05, 0.08, 0.08, 0.21, 0.26, -0.09));
  head.add(part(toon, P.black, 0.05, 0.08, 0.08, 0.21, 0.26, 0.09));
  head.add(part(toon, look.blood ? BLOOD : P.wine, 0.04, 0.06, 0.16, 0.2, 0.1, 0));

  const armL = pivot(0, 0.56, -0.36);
  const armR = pivot(0, 0.56, 0.36);
  armL.add(part(toon, look.shirt, 0.18, 0.3, 0.16, 0, -0.12, 0));
  armR.add(part(toon, look.shirt, 0.18, 0.3, 0.16, 0, -0.12, 0));
  armL.add(part(toon, look.skin, 0.16, 0.34, 0.14, 0, -0.42, 0, "capsule"));
  armR.add(part(toon, look.skin, 0.16, 0.34, 0.14, 0, -0.42, 0, "capsule"));
  if (look.blood) armR.add(part(toon, BLOOD, 0.17, 0.12, 0.15, 0, -0.56, 0)); // bloody hands
  torso.add(armL, armR);
  return { root, body, torso, head, armL, armR, legL, legR };
}

export interface Walker {
  rig: Rig;
  gait: Gait;
  pos: THREE.Vector2;
  heading: number;
  speed: number;
  phase: number;
  tilt: number;
  wander: THREE.Vector2;
  reach: number;
  frame: number;
}

export interface Lure {
  pos: THREE.Vector2;
  until: number;
}

export function createWalkers(
  toon: Toon,
  walkable: Uint8Array,
  ground: Float32Array,
  count: number,
  seed: number,
  avoid: (x: number, z: number) => boolean,
) {
  const rand = mulberry32(seed);
  const group = new THREE.Group();
  const walkers: Walker[] = [];
  const free = (x: number, z: number) => {
    const ix = Math.floor(x), iz = Math.floor(z);
    return ix >= 0 && iz >= 0 && ix < GRID && iz < GRID && walkable[iz * GRID + ix] === 1;
  };
  const randomCell = () => {
    for (let i = 0; i < 500; i++) {
      const x = 1 + rand() * (GRID - 2), z = 1 + rand() * (GRID - 2);
      if (free(x, z) && free(x + 0.5, z) && free(x - 0.5, z) && free(x, z + 0.5) && free(x, z - 0.5) && !avoid(x, z))
        return new THREE.Vector2(x, z);
    }
    return new THREE.Vector2(20, 2);
  };

  for (let i = 0; i < count; i++) {
    const pick = <T,>(a: readonly T[]) => a[Math.floor(rand() * a.length)]!;
    const gait: Gait = i % 9 === 4 ? "crawl" : i % 4 === 1 ? "drag" : "shamble";
    const look = {
      skin: pick(SKINS),
      shirt: pick(SHIRTS),
      pants: pick(PANTS),
      hair: pick([P.black, P.darkBrown, P.brown, P.charcoal, P.yellow]),
      blood: rand() > 0.3,
      bald: rand() > 0.7,
    };
    const r = rig(toon, look, rand);
    r.root.scale.setScalar(1.3); // chunky, toy-like proportions read better at this pixel size
    group.add(r.root);
    const w: Walker = {
      rig: r,
      gait,
      pos: randomCell(),
      heading: rand() * Math.PI * 2,
      speed: gait === "crawl" ? 0.22 : gait === "drag" ? 0.32 : 0.42 + rand() * 0.18,
      phase: rand() * 4,
      tilt: (rand() - 0.5) * 0.6,
      wander: randomCell(),
      reach: 0,
      frame: -1,
    };
    walkers.push(w);
    if (gait === "crawl") {
      // Crawlers: legs gone below the knee, torso flat, pulling with the arms.
      r.legL.scale.y = r.legR.scale.y = 0.45;
      r.body.position.y = 0.22;
      r.body.rotation.z = -1.45;
    }
  }

  const toLure = new THREE.Vector2();
  const tmp = new THREE.Vector2();

  /**
   * Steering, per walker per frame:
   *   1. pick a goal: an active lure (flare), else the survivor if close
   *      enough to smell, else a slowly re-rolled wander point;
   *   2. turn towards it at a capped rate, plus a lazy sway;
   *   3. push away from neighbours;
   *   4. step, and if the next cell is blocked try sliding on one axis,
   *      else turn around: no path-finding, just bumping, like a walker.
   */
  function update(t: number, dt: number, lure: Lure | null, prey: THREE.Vector2, preyRadius: number) {
    for (const w of walkers) {
      let goal = w.wander;
      let hunting = false;
      if (lure && t < lure.until && w.pos.distanceTo(lure.pos) < 26) {
        goal = lure.pos;
        hunting = true;
      } else if (w.pos.distanceTo(prey) < 13) {
        goal = prey;
        hunting = true;
      }
      if (!hunting && w.pos.distanceTo(w.wander) < 1.5) w.wander = randomCell();

      toLure.copy(goal).sub(w.pos);
      const dist = toLure.length();
      const stopAt = goal === prey ? preyRadius : 1.2;
      const want = Math.atan2(-toLure.y, toLure.x) + Math.sin(t * 0.7 + w.phase * 3) * 0.5;
      let dh = ((want - w.heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      w.heading += THREE.MathUtils.clamp(dh, -1.2 * dt, 1.2 * dt);

      // Separation: shove off anyone closer than 0.9.
      tmp.set(0, 0);
      for (const o of walkers) {
        if (o === w) continue;
        const d = w.pos.distanceTo(o.pos);
        if (d < 0.9 && d > 0.001) tmp.add(w.pos.clone().sub(o.pos).multiplyScalar((0.9 - d) / d));
      }

      const moving = dist > stopAt;
      w.reach = THREE.MathUtils.lerp(w.reach, hunting && dist < stopAt + 1.5 ? 1 : 0, dt * 2);
      if (moving) {
        const step = w.speed * dt * (hunting ? 1.25 : 1);
        const nx = w.pos.x + Math.cos(w.heading) * step + tmp.x * dt;
        const nz = w.pos.y - Math.sin(w.heading) * step + tmp.y * dt;
        if (free(nx, nz)) w.pos.set(nx, nz);
        else if (free(nx, w.pos.y)) w.pos.x = nx;
        else if (free(w.pos.x, nz)) w.pos.y = nz;
        else w.heading += Math.PI * (0.5 + Math.random() * 0.5);
        w.phase += step * 2.2;
      } else if (free(w.pos.x + tmp.x * dt, w.pos.y + tmp.y * dt)) w.pos.addScaledVector(tmp, dt);

      pose(w, t, moving, ground);
    }
  }

  return { group, walkers, update };
}

/** Snap a walker's limbs to one of 4 frames. */
function pose(w: Walker, t: number, moving: boolean, ground: Float32Array) {
  const r = w.rig;
  const ix = THREE.MathUtils.clamp(Math.floor(w.pos.x), 0, GRID - 1);
  const iz = THREE.MathUtils.clamp(Math.floor(w.pos.y), 0, GRID - 1);
  r.root.position.set(w.pos.x, ground[iz * GRID + ix]!, w.pos.y);
  // Heading snaps to 16 directions: sprite games only have so many facings.
  r.root.rotation.y = Math.round(w.heading / (Math.PI / 8)) * (Math.PI / 8);

  const frame = moving ? Math.floor(w.phase) % 4 : Math.floor(t * 1.5 + w.tilt * 10) % 2 ? 1 : 3;
  const swing = [0.42, 0, -0.42, 0][frame]!;
  const bob = frame % 2 ? -0.05 : 0;
  // Arms: zombie-forward, lifted to grab when close to food.
  const armUp = 1.35 + w.reach * 1.0;
  const flail = w.reach > 0.5 ? (Math.floor(t * 4) % 2 ? 0.25 : -0.25) : 0;

  if (w.gait === "crawl") {
    r.armL.rotation.z = 2.5 + (frame < 2 ? 0.35 : -0.2);
    r.armR.rotation.z = 2.5 + (frame < 2 ? -0.2 : 0.35);
    r.head.rotation.z = 1.2;
    r.legL.rotation.z = 0.1;
    r.legR.rotation.z = -0.1;
    return;
  }
  r.body.position.y = 0.82 + bob;
  r.legL.rotation.z = swing;
  r.legR.rotation.z = w.gait === "drag" ? -0.3 + (frame === 2 ? 0.15 : 0) : -swing; // dragged leg trails behind
  r.torso.rotation.z = -0.28 - w.reach * 0.1; // hunched forward
  r.torso.rotation.x = w.tilt * 0.4 + (frame === 1 ? 0.06 : frame === 3 ? -0.06 : 0);
  r.head.rotation.x = w.tilt;
  r.head.rotation.z = -0.15 + w.reach * 0.6; // look up at the survivor
  r.armL.rotation.z = armUp + flail + (frame === 0 ? 0.1 : 0);
  r.armR.rotation.z = w.gait === "drag" && w.reach < 0.5 ? 0.1 : armUp - flail + (frame === 2 ? 0.1 : 0); // one limp arm
  r.armL.rotation.x = -0.1;
  r.armR.rotation.x = 0.1;
}

/** The survivor on the bus roof: beanie, backpack, a bat, and nerves. */
export function createSurvivor(toon: Toon) {
  const rand = mulberry32(99);
  const r = rig(toon, { skin: P.peach, shirt: P.red, pants: P.navy, hair: P.darkBrown, blood: false, bald: true }, rand);
  // Beanie with a fold, a backpack, a scarf.
  r.head.add(part(toon, P.orange, 0.44, 0.16, 0.44, -0.01, 0.42, 0));
  r.head.add(part(toon, P.yellow, 0.46, 0.06, 0.46, -0.01, 0.34, 0));
  r.torso.add(part(toon, P.teal, 0.24, 0.46, 0.44, -0.26, 0.34, 0));
  r.torso.add(part(toon, P.brown, 0.1, 0.1, 0.44, -0.18, 0.5, 0));
  r.torso.add(part(toon, P.yellow, 0.36, 0.1, 0.6, 0.02, 0.62, 0));
  // Replace the zombie face with a living one.
  r.head.children.slice(1, 4).forEach((c) => ((c as THREE.Mesh).material = toon(P.black)));
  (r.head.children[3] as THREE.Mesh).material = toon(P.brown);
  // Bat in the right hand.
  const bat = pivot(0, -0.56, 0);
  bat.add(part(toon, P.tan, 0.1, 0.9, 0.1, 0, -0.4, 0));
  bat.add(part(toon, BLOOD, 0.14, 0.18, 0.14, 0, -0.8, 0));
  r.armR.add(bat);

  let swingT = -10;
  let throwT = -10;
  function update(t: number, faceTo: THREE.Vector2 | null, from: THREE.Vector3, threat: number) {
    if (faceTo) {
      const want = Math.atan2(-(faceTo.y - from.z), faceTo.x - from.x);
      r.root.rotation.y = Math.round(want / (Math.PI / 8)) * (Math.PI / 8);
    }
    if (threat > 0.5 && t - swingT > 2.2) swingT = t;
    const s = t - swingT; // 0..0.6: wind up, swing, recover, in 3 frames
    const thr = t - throwT;
    const frame = Math.floor(t * 2) % 2;
    r.body.position.y = 0.82 + (frame ? -0.03 : 0);
    r.legL.rotation.z = 0.18;
    r.legR.rotation.z = -0.18;
    r.torso.rotation.z = -0.05;
    r.head.rotation.z = 0;
    r.armR.rotation.x = r.armL.rotation.x = 0;
    if (thr < 0.45) {
      r.armL.rotation.z = thr < 0.2 ? -2.4 : 1.4;
      r.armR.rotation.z = 0.3;
      bat.rotation.x = 0;
    } else if (s < 0.6) {
      const f = Math.floor(s / 0.2);
      r.armR.rotation.z = [-2.6, 1.6, 1.0][f]!;
      r.torso.rotation.z = [0.1, -0.3, -0.15][f]!;
      r.armL.rotation.z = 0.5;
    } else {
      r.armR.rotation.z = 0.9; // bat held ready across the body
      r.armR.rotation.x = 0.5;
      r.armL.rotation.z = 0.7;
      r.armL.rotation.x = 0.5;
    }
  }
  return {
    group: r.root,
    update,
    throwNow(t: number) {
      throwT = t;
    },
  };
}
