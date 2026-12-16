import * as THREE from "three";
import { createStage, muted } from "./stage";
import { buildCity, GRID } from "./city";
import { vehicle, blockFootprint, type Kind, type Damage } from "./vehicles";
import { createWalkers, createSurvivor, type Lure } from "./walkers";
import { createAsh, createFire, createFlare } from "./fx";
import { TODAYLAND as P } from "./palette";
import { MONO, ink, STYLE, STYLES, STYLE_INDEX } from "./mode";

const HALF = GRID / 2;
const stage = createStage({
  background: P.charcoal,
  fit: GRID * 1.75,
  fitHeight: GRID * 1.7,
  fitPortrait: GRID * 1.45,
  target: [0, 4, 0],
  shadowExtent: 44,
  // Low, warm, hazy evening sun from the right, so the tower's shadow
  // falls back across the blocks behind it.
  sunColor: P.peach,
  // Noir: a harder, whiter key and less fill, so shadows go properly black.
  sunIntensity: MONO ? 5 : 3.2,
  sunPosition: [42, 58, 12],
  sky: P.silver,
  ground: P.darkBrown,
  hemiIntensity: MONO ? 0.9 : 1.2,
  zoom: 1,
});
const { scene, camera, toon, gradient } = stage;

// Smog and grade (post pass uniforms).
const u = stage.pass.material.uniforms;
u.uTint!.value.setRGB(0.62, 0.66, 0.52);
u.uMistColor!.value.copy(ink(P.silver));
u.uMistTop!.value = 2.2;
u.uMistAmount!.value = 0.22;
if (MONO) {
  // Night, not dusk: a dark sky that lightens towards a grey skyline haze.
  u.uSkyHigh!.value.setScalar(0.004);
  u.uSkyLow!.value.setScalar(0.02);
  u.uSkyGlow!.value.setScalar(0.05);
  u.uSkylineFar!.value.setScalar(0.09);
  u.uSkylineNear!.value.setScalar(0.03);
  u.uWindow!.value.setScalar(0.6);
} else {
  u.uSkyHigh!.value.copy(ink(P.charcoal));
  u.uSkyLow!.value.copy(ink(P.plum));
  u.uSkyGlow!.value.copy(ink(P.wine));
  u.uSkylineFar!.value.copy(ink("#3b2c48"));
  u.uSkylineNear!.value.copy(ink("#251f2e"));
  u.uWindow!.value.copy(ink(P.orange));
}
if (muted("fog")) u.uMistAmount!.value = 0;
if (muted("grade") || MONO) u.uGrade!.value = 0;
u.uNoir!.value = MONO ? 1 : 0;
u.uStyle!.value = STYLE_INDEX;
// Lines and dots are sized in screen pixels; the sky and dithers in "art"
// pixels of 3 screen pixels, so they keep their chunky look at px=1.
u.uLine!.value = STYLE === "comic" ? 2 : STYLE === "sketch" ? 1.5 : 1;
u.uArt!.value = stage.PIXEL === 1 ? 3 : 1;
if (muted("outline")) u.uOutlineStrength!.value = u.uHighlightStrength!.value = 0;

// Everything lives in grid space (0..40) inside one group centred on the origin.
const world = new THREE.Group();
world.position.set(-HALF, 0, -HALF);
scene.add(world);

const city = buildCity(toon);
world.add(city.group);

// Street lights and windows that still have power: small warm point lights.
if (!muted("fx"))
  for (const p of city.lights) {
    const l = new THREE.PointLight(ink(p.y < 0 ? P.aqua : p.y > 5 ? P.yellow : P.mint), 6, 7, 1.5);
    l.position.copy(p);
    world.add(l);
  }

// ---------------------------------------------------------------- wrecks
interface Wreck { kind: Kind; paint: string; x: number; z: number; yaw: number; roll?: number; dmg?: Damage }
const wrecks: Wreck[] = [
  { kind: "bus", paint: P.white, x: 20, z: 20.5, yaw: 0.62, dmg: { rust: 0.25, seed: 4 } },
  { kind: "cab", paint: P.yellow, x: 17.8, z: 9.2, yaw: Math.PI / 2 + 0.25, dmg: { burnt: true, seed: 2 } },
  { kind: "sedan", paint: P.blue, x: 22.4, z: 5.5, yaw: -Math.PI / 2 + 0.12, dmg: { rust: 0.5, seed: 3 } },
  { kind: "sedan", paint: P.red, x: 18.2, z: 2.6, yaw: Math.PI / 2 - 0.2, dmg: { rust: 0.3, seed: 6 } },
  { kind: "police", paint: P.navy, x: 22, z: 31.5, yaw: Math.PI / 2 + 0.55, dmg: { rust: 0.1, seed: 7 } },
  { kind: "sedan", paint: P.white, x: 7.5, z: 18.6, yaw: 0.12, roll: Math.PI, dmg: { rust: 0.4, seed: 8 } },
  { kind: "cab", paint: P.yellow, x: 31.5, z: 17.4, yaw: 0.35, dmg: { rust: 0.2, seed: 9 } },
  { kind: "sedan", paint: P.teal, x: 36, z: 22.6, yaw: -0.12, dmg: { rust: 0.6, seed: 10 } },
  { kind: "cab", paint: P.yellow, x: 18, z: 37, yaw: Math.PI / 2 - 0.08, dmg: { rust: 0.35, seed: 11 } },
];
let bus: { group: THREE.Group; height: number; length: number; width: number } | null = null;
for (const w of wrecks) {
  const v = vehicle(w.kind, w.paint, toon, w.dmg);
  v.group.position.set(w.x, 0, w.z);
  v.group.rotation.y = w.yaw;
  if (w.roll) {
    v.group.rotation.x = w.roll;
    v.group.position.y = v.height;
  }
  world.add(v.group);
  blockFootprint(city.walkable, GRID, w.x, w.z, w.yaw, v.length, v.width);
  if (w.kind === "bus") bus = v;
}

// ---------------------------------------------------------------- fire + ash
const fires = muted("fx")
  ? []
  : [createFire(new THREE.Vector3(17.8, 1.4, 9.2), 1.8, 1), createFire(new THREE.Vector3(26.6, 1.1, 31.2), 0.6, 2)];
for (const f of fires) world.add(...f.objects);
// The barrel the small fire burns in.
const barrel = new THREE.Mesh(MONO ? new THREE.CylinderGeometry(0.38, 0.38, 1.0, 10) : new THREE.BoxGeometry(0.7, 1.0, 0.7), toon(P.brown));
barrel.position.set(26.6, 0.5, 31.2);
barrel.castShadow = true;
world.add(barrel);
city.walkable[31 * GRID + 26] = 0;

const ash = createAsh(muted("fx") ? 0 : 160, GRID, 26);
world.add(ash.mesh);

// ---------------------------------------------------------------- survivor + walkers
const busTop = new THREE.Vector3(20, bus!.height + 0.0, 20.5);
const survivor = createSurvivor(toon);
survivor.group.scale.setScalar(1.3);
survivor.group.position.copy(busTop).add(new THREE.Vector3(0.6, 0, -0.4));
world.add(survivor.group);
const prey = new THREE.Vector2(busTop.x, busTop.z);

const horde = createWalkers(toon, city.walkable, city.ground, 34, 1337, (x, z) => Math.hypot(x - prey.x, z - prey.y) < 7);
world.add(horde.group);

const flare = createFlare();
world.add(flare.group);
let lure: Lure | null = null;

// Tap the street: the survivor throws a flare there and the walkers follow it.
const ray = new THREE.Raycaster();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.3);
function throwFlare(gx: number, gz: number) {
  const t = clock();
  survivor.throwNow(t);
  const hand = survivor.group.position.clone().add(new THREE.Vector3(0, 1.6, 0));
  flare.throw(hand, new THREE.Vector3(gx, 0.6, gz), t);
  lure = { pos: new THREE.Vector2(gx, gz), until: t + 16 };
}
stage.onTap = (e) => {
  ray.setFromCamera(stage.pointerNdc(e), camera);
  const hit = new THREE.Vector3();
  if (!ray.ray.intersectPlane(groundPlane, hit)) return;
  const gx = hit.x + HALF, gz = hit.z + HALF;
  if (gx >= 0 && gz >= 0 && gx <= GRID && gz <= GRID) throwFlare(gx, gz);
};
// ?flare=x,z throws one a second in (grid units), for screenshots.
const flareAt = new URLSearchParams(location.search).get("flare")?.split(",").map(Number);

let now = 0;
const clock = () => now;
const busRadius = 3.2;
stage.run((t, dt) => {
  now = t;
  if (flareAt && t >= 1 && t - dt < 1) throwFlare(flareAt[0]!, flareAt[1]!);
  horde.update(t, dt, lure, prey, busRadius);
  // The survivor watches the flare, or the closest walker.
  let nearest: THREE.Vector2 | null = null;
  let best = Infinity;
  for (const w of horde.walkers) {
    const d = w.pos.distanceTo(prey);
    if (d < best) {
      best = d;
      nearest = w.pos;
    }
  }
  const watching = lure && t < lure.until && t - (lure.until - 16) < 3 ? lure.pos : nearest;
  survivor.update(t, watching, survivor.group.position, best < busRadius + 0.6 ? 1 : 0);
  for (const f of fires) f.update(t, dt, gradient);
  ash.update(t, dt);
  flare.update(t);
});

// Style switcher in the caption.
const styleNav = document.getElementById("styles");
if (styleNav) {
  for (const st of STYLES) {
    const q = new URLSearchParams(location.search);
    q.delete("mode");
    q.delete("px");
    if (st.id === "color") q.delete("style");
    else q.set("style", st.id);
    const el = document.createElement(st.id === STYLE ? "b" : "a");
    if (el instanceof HTMLAnchorElement) el.href = `?${q}`;
    el.textContent = st.label;
    styleNav.append(el, " ");
  }
}
