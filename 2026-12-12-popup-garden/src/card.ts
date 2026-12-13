// Die-cut card: turn a 2D outline into a slab of card with real thickness.
//
// A pop-up piece is designed flat, as an outline in its own (u, v)
// coordinates, then printed, die-cut and folded. This file does the "cut":
//
//  1. Clip the outline at the crease (u = 0) when the piece folds, because
//     each half is a separate rigid body and no triangle may straddle the
//     hinge.
//  2. Triangulate the clipped outline twice, as front and back faces.
//  3. Walk the outline and stitch the two faces together with quads: those
//     are the cut edges, the part that shows the card is thick.
//
// Edges lying on the crease are skipped: inside the fold the card is
// continuous, so there's no cut face there.

import * as THREE from "three";

export type V2 = [number, number];
export type Rings = V2[][]; // [outer, ...holes]

const EPS = 1e-6;

/** Sutherland–Hodgman against one half-plane (keep sign·u ≥ 0). */
function clipRing(ring: V2[], sign: 1 | -1): V2[] {
  const out: V2[] = [];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]!;
    const b = ring[(i + 1) % ring.length]!;
    const da = a[0] * sign;
    const db = b[0] * sign;
    if (da >= 0) out.push(a);
    if ((da >= 0) !== (db >= 0)) {
      const t = da / (da - db);
      out.push([0, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

const area = (r: V2[]) => {
  let s = 0;
  for (let i = 0; i < r.length; i++) {
    const a = r[i]!;
    const b = r[(i + 1) % r.length]!;
    s += a[0] * b[1] - b[0] * a[1];
  }
  return s / 2;
};

export function bounds(rings: Rings) {
  let u0 = Infinity, v0 = Infinity, u1 = -Infinity, v1 = -Infinity;
  for (const [u, v] of rings[0]!) {
    u0 = Math.min(u0, u); u1 = Math.max(u1, u);
    v0 = Math.min(v0, v); v1 = Math.max(v1, v);
  }
  return { u0, v0, u1, v1 };
}

/**
 * Build one rigid half (side = ±1) or the whole piece (side = 0).
 * Groups: 0 = front face (+w), 1 = back face (-w), 2 = cut edges.
 * UVs on the faces span the *whole* piece, so one texture covers both halves.
 */
export function cardGeometry(rings: Rings, thickness: number, side: 0 | 1 | -1) {
  const b = bounds(rings);
  let rs = side === 0 ? rings.map((r) => r.slice()) : rings.map((r) => clipRing(r, side));
  rs = rs.filter((r, i) => r.length >= 3 && (i === 0 || Math.abs(area(r)) > EPS));
  if (!rs.length || rs[0]!.length < 3) return null;
  // Outer ring counter-clockwise, holes clockwise: then edge × w̃ is outward.
  rs = rs.map((r, i) => ((area(r) > 0) === (i === 0) ? r : r.slice().reverse()));

  const pos: number[] = [];
  const uv: number[] = [];
  const t = thickness / 2;
  const toUV = (u: number, v: number) => [(u - b.u0) / (b.u1 - b.u0), (v - b.v0) / (b.v1 - b.v0)];

  // Faces
  const outer = rs[0]!.map(([u, v]) => new THREE.Vector2(u, v));
  const holes = rs.slice(1).map((h) => h.map(([u, v]) => new THREE.Vector2(u, v)));
  const all = [...outer, ...holes.flat()];
  const tris = THREE.ShapeUtils.triangulateShape(outer, holes);
  const face = (w: number) => {
    for (const tri of tris) {
      let [i, j, k] = tri as [number, number, number];
      const p = all[i]!, q = all[j]!, r = all[k]!;
      const ccw = (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x) > 0;
      if (ccw !== w > 0) [j, k] = [k, j];
      for (const n of [i, j, k]) {
        const P = all[n]!;
        pos.push(P.x, P.y, w);
        uv.push(...toUV(P.x, P.y));
      }
    }
  };
  face(t);
  const frontCount = pos.length / 3;
  face(-t);
  const backCount = pos.length / 3 - frontCount;

  // Cut edges
  for (const r of rs) {
    for (let i = 0; i < r.length; i++) {
      const a = r[i]!;
      const c = r[(i + 1) % r.length]!;
      if (side !== 0 && Math.abs(a[0]) < EPS && Math.abs(c[0]) < EPS) continue; // the crease
      if (Math.hypot(c[0] - a[0], c[1] - a[1]) < EPS) continue;
      const quad = [
        [a, -t], [c, -t], [c, t],
        [a, -t], [c, t], [a, t],
      ] as const;
      for (const [p, w] of quad) {
        pos.push(p[0], p[1], w);
        // Edge UVs: x = distance-ish along the cut, y = across the thickness.
        uv.push((p[0] + p[1]) * 4, w > 0 ? 1 : 0);
      }
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  g.addGroup(0, frontCount, 0);
  g.addGroup(frontCount, backCount, 1);
  g.addGroup(frontCount + backCount, pos.length / 3 - frontCount - backCount, 2);
  return g;
}

// ---------------------------------------------------------------------------
// Outline helpers. Every piece is "a silhouette over a baseline" or a
// rectangle, which covers most real pop-up pieces too.
// ---------------------------------------------------------------------------

/** Outline from u0 to u1 whose top follows f(u), bottom on v = base. */
export function silhouette(u0: number, u1: number, f: (u: number) => number, n = 160, base = 0): V2[] {
  const top: V2[] = [];
  for (let i = 0; i <= n; i++) {
    const u = u0 + ((u1 - u0) * i) / n;
    top.push([u, Math.max(base + 0.004, f(u))]);
  }
  // Always put a vertex on the crease, so the clip line is exact.
  if (u0 < 0 && u1 > 0 && !top.some(([u]) => Math.abs(u) < EPS)) {
    const i = top.findIndex(([u]) => u > 0);
    top.splice(i, 0, [0, f(0)]);
  }
  return [[u0, base], [u1, base], ...top.reverse()];
}

export const rect = (u0: number, v0: number, u1: number, v1: number): V2[] => [
  [u0, v0], [u1, v0], [u1, v1], [u0, v1],
];

export const circle = (cu: number, cv: number, r: number, n = 24): V2[] =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return [cu + Math.cos(a) * r, cv + Math.sin(a) * r] as V2;
  });

/** Smooth bump: 1 at the centre, 0 at ±w. */
export const bump = (u: number, c: number, w: number) => {
  const x = (u - c) / w;
  return Math.abs(x) >= 1 ? 0 : 0.5 + 0.5 * Math.cos(Math.PI * x);
};

/** Pointed leaf profile (sharper than a bump). */
export const spike = (u: number, c: number, w: number) => {
  const x = Math.abs(u - c) / w;
  return x >= 1 ? 0 : (1 - x) ** 1.6;
};

/** Rounded rectangle outline (counter-clockwise). */
export function roundRect(u0: number, v0: number, u1: number, v1: number, r: number, n = 8): V2[] {
  r = Math.min(r, (u1 - u0) / 2, (v1 - v0) / 2);
  const pts: V2[] = [];
  const corner = (cu: number, cv: number, a0: number) => {
    for (let i = 0; i <= n; i++) {
      const a = a0 + (i / n) * (Math.PI / 2);
      pts.push([cu + Math.cos(a) * r, cv + Math.sin(a) * r]);
    }
  };
  corner(u1 - r, v0 + r, -Math.PI / 2);
  corner(u1 - r, v1 - r, 0);
  corner(u0 + r, v1 - r, Math.PI / 2);
  corner(u0 + r, v0 + r, Math.PI);
  return pts;
}
