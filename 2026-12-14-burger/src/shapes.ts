// The burger's four parts as lathed profiles, then bent on the CPU so nothing
// is a perfect solid of revolution. Units are centimetres.
import * as THREE from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { fbm3, noise3 } from "./noise.ts";

export const DIM = {
  bunR: 4.75, // a small "snack" bun, about 9.5 cm across
  topH: 2.75, // crown height of the top bun
  botH: 1.3, // bottom bun, cut face up
  pattyR: 4.45, // a touch smaller than the bun
  pattyT: 0.5, // thin, flat-top griddled
  sauceT: 0.2,
};

type V2 = THREE.Vector2;
const v = (x: number, y: number) => new THREE.Vector2(x, y);

/** Points along a straight line, without the last one. */
function line(a: V2, b: V2, n: number, out: V2[]) {
  for (let i = 0; i < n; i++) out.push(a.clone().lerp(b, i / n));
}
/** Points along a circular arc around c, from angle a0 to a1, without the last one. */
function arc(c: V2, r: number, a0: number, a1: number, n: number, out: V2[]) {
  for (let i = 0; i < n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push(v(c.x + r * Math.cos(a), c.y + r * Math.sin(a)));
  }
}

/**
 * Top bun: flat cut face at y = 0, a rounded lip, then a superellipse dome.
 * The exponent > 2 gives a soft-bun "shoulder" rather than a hemisphere.
 */
function topBunProfile(): V2[] {
  const { bunR: R, topH: H } = DIM;
  const lip = 0.32;
  const pts: V2[] = [];
  line(v(0, 0), v(R - lip, 0), 40, pts);
  arc(v(R - lip, lip), lip, -Math.PI / 2, 0, 10, pts);
  const n = 2.1;
  const N = 90;
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * (Math.PI / 2);
    const x = R * Math.pow(Math.cos(t), 2 / n);
    const y = lip + (H - lip) * Math.pow(Math.sin(t), 2 / n);
    pts.push(v(Math.max(x, 0), y));
  }
  pts[pts.length - 1]!.x = 0;
  return pts;
}

/** Bottom bun: a puck with a soft bottom corner, a slight belly, a crisp cut edge. */
function bottomBunProfile(): V2[] {
  const { bunR: R, botH: H } = DIM;
  const rb = 0.5, rt = 0.16, belly = 0.07;
  const pts: V2[] = [];
  line(v(0, 0), v(R - rb, 0), 36, pts);
  arc(v(R - rb, rb), rb, -Math.PI / 2, 0, 14, pts);
  for (let i = 0; i < 16; i++) {
    const s = i / 16;
    const y = rb + (H - rt - rb) * s;
    pts.push(v(R + belly * Math.sin(Math.PI * s), y));
  }
  arc(v(R - rt, H - rt), rt, 0, Math.PI / 2, 8, pts);
  line(v(R - rt, H), v(0, H), 40, pts);
  pts.push(v(0, H));
  return pts;
}

/** A rounded slab: used for the patty and the dressing. */
function slabProfile(R: number, T: number, r: number, nFace = 50): V2[] {
  const pts: V2[] = [];
  line(v(0, 0), v(R - r, 0), nFace, pts);
  arc(v(R - r, r), r, -Math.PI / 2, 0, 8, pts);
  line(v(R, r), v(R, T - r), 4, pts);
  arc(v(R - r, T - r), r, 0, Math.PI / 2, 8, pts);
  line(v(R - r, T), v(0, T), nFace, pts);
  pts.push(v(0, T));
  return pts;
}

/** Lathe a profile, weld the seam and the poles, then bend every vertex. */
function lathe(profile: V2[], segments: number, bend: (p: THREE.Vector3) => void) {
  let g: THREE.BufferGeometry = new THREE.LatheGeometry(profile, segments);
  g.deleteAttribute("uv");
  g.deleteAttribute("normal");
  g = mergeVertices(g, 1e-4);
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    bend(p);
    pos.setXYZ(i, p.x, p.y, p.z);
  }
  g.computeVertexNormals();
  return g;
}

/** Radial wobble shared by both bun halves, so they still match at the cut. */
function bunWobble(theta: number) {
  return 1 + 0.018 * noise3(Math.cos(theta) * 1.3, Math.sin(theta) * 1.3, 4.2) + 0.008 * Math.cos(2 * theta + 0.4);
}

export function topBunGeometry() {
  const { bunR: R, topH: H } = DIM;
  return lathe(topBunProfile(), 200, (p) => {
    const r = Math.hypot(p.x, p.z);
    const th = Math.atan2(p.z, p.x);
    const s = bunWobble(th);
    p.x *= s;
    p.z *= s;
    if (p.y > 0.01) {
      const k = p.y / H;
      // Uneven rise, and a broad shallow dent from being pressed in a wrapper.
      const rise = 1 + 0.06 * fbm3(p.x * 0.18, 1.3, p.z * 0.18, 3);
      const dent = 0.09 * Math.exp(-((p.x - 1.2) ** 2 + (p.z + 0.6) ** 2) / 4.5);
      p.y = p.y * rise - dent * k * H * 0.5;
      // Shallow wrinkles on the crown.
      p.y += 0.025 * k * fbm3(p.x * 0.9, 7.1, p.z * 0.9, 3);
      // The soft crust sags outward a little near the base.
      const sag = Math.exp(-((p.y - 0.55) ** 2) / 0.25) * 0.04;
      const out = 1 + sag * (r / R);
      p.x *= out;
      p.z *= out;
    } else {
      // A cut face is never quite flat: the crumb springs back unevenly.
      p.y += 0.02 * fbm3(p.x * 0.6, 3.3, p.z * 0.6, 3) * (r / R);
    }
  });
}

export function bottomBunGeometry() {
  const { botH: H } = DIM;
  return lathe(bottomBunProfile(), 200, (p) => {
    const th = Math.atan2(p.z, p.x);
    const s = bunWobble(th);
    p.x *= s;
    p.z *= s;
    if (p.y > H - 0.02) p.y += 0.02 * fbm3(p.x * 0.6, 9.3, p.z * 0.6, 3);
    else if (p.y < 0.02) p.y += 0.01 * fbm3(p.x * 0.8, 1.1, p.z * 0.8, 2);
    else p.y *= 1 + 0.02 * fbm3(p.x * 0.4, p.y, p.z * 0.4, 2);
  });
}

/**
 * The patty: a griddled disc whose edge is ragged. The ragged edge is the most
 * important shape cue for ground meat (a perfect cylinder reads as plastic).
 */
export function pattyGeometry() {
  const { pattyR: R, pattyT: T } = DIM;
  return lathe(slabProfile(R, T, 0.16, 70), 360, (p) => {
    const r = Math.hypot(p.x, p.z);
    const th = Math.atan2(p.z, p.x);
    const cx = Math.cos(th), sz = Math.sin(th);
    const edge = Math.min(1, Math.max(0, (r - (R - 0.6)) / 0.6));
    // Low-frequency outline (out of round), then crumbly chunks at the rim.
    const outline = 0.12 * noise3(cx * 1.6, sz * 1.6, 0.5) + 0.05 * noise3(cx * 4, sz * 4, 2.5);
    const chunks = 0.07 * fbm3(p.x * 2.6, p.y * 3.5, p.z * 2.6, 3);
    const k = 1 + (outline + chunks * edge) / R;
    p.x *= k;
    p.z *= k;
    // The faces are pressed flat on the griddle but still lumpy, and the
    // rim shrinks and curls a bit while cooking.
    const lump = 0.035 * fbm3(p.x * 1.1, 0.3, p.z * 1.1, 4);
    const mid = p.y - T / 2;
    p.y = T / 2 + mid * (1 - 0.18 * edge) + lump + 0.06 * edge * edge;
  });
}

/**
 * The dressing: a thin rounded sheet whose outline bulges past the patty in a
 * few places, where it slumps down and hugs the patty's side.
 */
export function sauceGeometry() {
  const { sauceT: T, pattyR: PR } = DIM;
  const R0 = 4.25;
  // Where the bun squeezed it out: rounded tongues, not spikes. A
  // semicircular angular profile gives each tongue a round tip.
  const lobes = [
    { a: -0.45, w: 0.4, reach: 0.45 },
    { a: 0.7, w: 0.25, reach: 0.3 },
    { a: 1.6, w: 0.35, reach: 0.4 },
    { a: 2.7, w: 0.45, reach: 0.45 },
    { a: 3.9, w: 0.28, reach: 0.3 },
    { a: 5.15, w: 0.35, reach: 0.4 },
  ];
  // Corner radius = half the thickness: a rounded bead, so the edge
  // catches a highlight like a real squeeze of sauce.
  return lathe(slabProfile(R0, T, T * 0.48, 40), 320, (p) => {
    const r = Math.hypot(p.x, p.z);
    const th = Math.atan2(p.z, p.x);
    let reach = 0.22 * noise3(Math.cos(th) * 2.2, Math.sin(th) * 2.2, 8.1);
    for (const l of lobes) {
      let d = Math.abs(th - l.a) % (2 * Math.PI);
      if (d > Math.PI) d = 2 * Math.PI - d;
      const u = d / l.w;
      if (u < 1) reach += l.reach * Math.sqrt(1 - u * u);
    }
    const R = R0 + reach;
    let rr = (r / R0) * R;
    let y = p.y;
    if (rr > PR - 0.05) {
      // Over the edge: the overhang folds down against the patty side.
      const over = rr - (PR - 0.05);
      rr = PR - 0.05 + over * 0.3 + 0.08 * Math.sin(Math.min(over * 2.2, Math.PI));
      y -= over * 0.7;
    }
    // Thicker bead at the rim where it was squeezed out.
    const rim = Math.exp(-(((r - R0 * 0.9) / 0.4) ** 2));
    y += (p.y - T / 2) * 1.1 * rim;
    const s = r > 1e-6 ? rr / r : 0;
    p.x *= s;
    p.z *= s;
    p.y = y;
  });
}
