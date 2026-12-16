import * as THREE from "three";
import { mulberry32 } from "./noise";
import { TODAYLAND as P } from "./palette";
import { ink, MONO, BLOOD } from "./mode";

/**
 * Moving bits that sell "the city is still burning": fire, smoke, falling
 * ash and the survivor's road flare. Everything is instanced boxes, and
 * everything animates in steps (8 fps flicker, positions snapped to a ⅙
 * grid), so the motion reads as sprite frames rather than smooth tweening.
 */
const SNAP = 1 / 6;
const snap = (v: number) => Math.round(v / SNAP) * SNAP;
const UNIT = new THREE.BoxGeometry(1, 1, 1);

export function createFire(at: THREE.Vector3, size: number, seed: number) {
  const rand = mulberry32(seed);
  const N = Math.round(18 * size);
  const flames = new THREE.InstancedMesh(UNIT, new THREE.MeshBasicMaterial({ color: 0xffffff }), N);
  flames.castShadow = false;
  const base = Array.from({ length: N }, () => new THREE.Vector3((rand() - 0.5) * size, 0, (rand() - 0.5) * size * 0.6));
  const light = new THREE.PointLight(ink(P.orange), 10 * size, 7 * size + 2, 1.4);
  light.position.copy(at).add(new THREE.Vector3(0, 0.8, 0));
  flames.position.copy(at);
  const cols = [P.yellow, P.orange, P.orange, P.red].map((c) => ink(c));
  const m = new THREE.Matrix4();
  let last = -1;

  // Smoke: puffs rise, grow and darken, then recycle at the base.
  const S = Math.round(18 * size);
  const smoke = new THREE.InstancedMesh(MONO ? new THREE.SphereGeometry(0.6, 10, 6) : UNIT, new THREE.MeshToonMaterial({ color: 0xffffff }), S);
  smoke.castShadow = true;
  const puffs = Array.from({ length: S }, (_, i) => ({ age: (i / S) * 6, dx: (rand() - 0.5) * 0.6, dz: (rand() - 0.5) * 0.6 }));
  smoke.position.copy(at);
  const smokeCols = [P.black, P.charcoal, P.charcoal, P.slate].map((c) => ink(c));

  function update(t: number, dt: number, gradient: THREE.Texture) {
    (smoke.material as THREE.MeshToonMaterial).gradientMap = gradient;
    const f = Math.floor(t * 8);
    if (f !== last) {
      last = f;
      const r = mulberry32(f * 31 + seed);
      base.forEach((b, i) => {
        const h = (0.25 + r() * 0.9) * size * (1 - Math.abs(b.x) / size);
        const s = 0.22 + r() * 0.22;
        m.compose(new THREE.Vector3(snap(b.x), snap(h * 0.5 + 0.1), snap(b.z)), new THREE.Quaternion(), new THREE.Vector3(s, Math.max(0.17, h), s));
        flames.setMatrixAt(i, m);
        flames.setColorAt(i, cols[Math.min(3, Math.floor(r() * 2 + (h > 0.6 * size ? 2 : 0)))]!);
      });
      flames.instanceMatrix.needsUpdate = true;
      flames.instanceColor!.needsUpdate = true;
      light.intensity = (8 + r() * 6) * size;
    }
    puffs.forEach((p, i) => {
      p.age += dt;
      if (p.age > 6) p.age -= 6;
      const k = p.age / 6;
      const y = 0.8 + p.age * 1.4 * size;
      const s = snap(0.25 + k * 0.7 * size);
      m.compose(
        new THREE.Vector3(snap(p.dx + k * 3.5 + Math.sin(p.age + i) * 0.3), snap(y), snap(p.dz - k * 2)),
        new THREE.Quaternion(),
        new THREE.Vector3(s, s, s),
      );
      smoke.setMatrixAt(i, m);
      smoke.setColorAt(i, smokeCols[Math.min(3, Math.floor(k * 4))]!);
    });
    smoke.instanceMatrix.needsUpdate = true;
    smoke.instanceColor!.needsUpdate = true;
  }
  return { objects: [flames, smoke, light], flames, smoke, light, update };
}

/** Grey ash drifting down over the whole block. */
export function createAsh(count: number, extent: number, top: number) {
  const rand = mulberry32(5);
  const mesh = new THREE.InstancedMesh(UNIT, new THREE.MeshBasicMaterial({ color: 0xffffff }), count);
  mesh.castShadow = false;
  const flakes = Array.from({ length: count }, () => ({
    x: rand() * extent,
    y: rand() * top,
    z: rand() * extent,
    v: 0.4 + rand() * 0.5,
  }));
  const cols = [P.silver, P.white, P.slate].map((c) => ink(c));
  flakes.forEach((_, i) => mesh.setColorAt(i, cols[i % 3]!));
  const m = new THREE.Matrix4();
  function update(t: number, dt: number) {
    flakes.forEach((f, i) => {
      f.y -= f.v * dt;
      f.x += Math.sin(t * 0.8 + i) * 0.25 * dt + 0.15 * dt;
      if (f.y < 0) {
        f.y = top;
        f.x = rand() * extent;
        f.z = rand() * extent;
      }
      m.makeScale(0.17, 0.17, 0.17).setPosition(snap(f.x), snap(f.y), snap(f.z));
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }
  return { mesh, update };
}

/** A road flare: thrown in an arc, then a sputtering red light that draws the walkers. */
export function createFlare() {
  const g = new THREE.Group();
  const stick = new THREE.Mesh(UNIT, new THREE.MeshBasicMaterial({ color: MONO ? BLOOD : P.red }));
  stick.scale.set(0.35, 0.17, 0.17);
  const tip = new THREE.Mesh(UNIT, new THREE.MeshBasicMaterial({ color: MONO ? BLOOD : P.blush }));
  tip.scale.setScalar(0.2);
  tip.position.set(0.2, 0.05, 0);
  g.add(stick, tip);
  const light = new THREE.PointLight(MONO ? 0xff0000 : P.red, 0, MONO ? 8 : 9, 1.4);
  light.position.y = 0.6;
  g.add(light);
  g.visible = false;
  const sparks = new THREE.InstancedMesh(UNIT, new THREE.MeshBasicMaterial({ color: MONO ? BLOOD : P.yellow }), 6);
  g.add(sparks);
  const from = new THREE.Vector3(), to = new THREE.Vector3();
  let start = -10;
  let until = -10;
  const m = new THREE.Matrix4();
  return {
    group: g,
    get until() {
      return until;
    },
    throw(a: THREE.Vector3, b: THREE.Vector3, t: number, burn = 16) {
      from.copy(a);
      to.copy(b);
      start = t;
      until = t + burn;
      g.visible = true;
    },
    update(t: number) {
      if (t > until) {
        g.visible = false;
        light.intensity = 0;
        return;
      }
      const k = Math.min(1, (t - start) / 0.9);
      g.position.lerpVectors(from, to, k);
      g.position.y += Math.sin(k * Math.PI) * 4;
      g.rotation.z = k < 1 ? -t * 12 : 0;
      const f = Math.floor(t * 10);
      const r = mulberry32(f);
      light.intensity = (k < 1 ? 4 : 10 + r() * 8) * (MONO ? 1.2 : 1);
      for (let i = 0; i < 6; i++) {
        m.makeScale(0.12, 0.12, 0.12).setPosition(snap(0.2 + (r() - 0.5) * 0.6), snap(0.1 + r() * 0.6), snap((r() - 0.5) * 0.6));
        sparks.setMatrixAt(i, m);
      }
      sparks.instanceMatrix.needsUpdate = true;
    },
  };
}
