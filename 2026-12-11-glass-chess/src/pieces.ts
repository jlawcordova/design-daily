// Chess pieces as lathes: a 2D profile (radius, height) swept around the
// Y axis. A piece is almost entirely rotationally symmetric, so one curve
// per piece gives a smooth, watertight mesh, which is exactly what a
// refraction shader wants (closed volume, clean normals, a real back side).
//
// Three's LatheGeometry has a seam and no hooks, so this builds its own
// grid that wraps around and runs an optional `deform` per vertex. That
// covers the non-round details: the rook's crenellations, the queen's
// crown points and the bishop's mitre cut.

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export const PIECES = ["pawn", "rook", "bishop", "queen", "king"] as const;
export type Piece = (typeof PIECES)[number];

type P = [r: number, y: number];
type Deform = (r: number, y: number, theta: number) => P;

/** Shared foot: a flat bottom, a bevelled plinth and two rings. */
const BASE: P[] = [
  [0, 0],
  [0.6, 0],
  [0.66, 0.03],
  [0.67, 0.1],
  [0.63, 0.15],
  [0.56, 0.18],
  [0.57, 0.22],
  [0.53, 0.26],
  [0.44, 0.3],
  [0.38, 0.36],
];

/** Points on a circle of the profile plane, for ball tops and domes. */
function arc(cx: number, cy: number, rad: number, from: number, to: number, n = 10): P[] {
  const out: P[] = [];
  for (let i = 0; i <= n; i++) {
    const a = THREE.MathUtils.degToRad(from + ((to - from) * i) / n);
    out.push([Math.max(0, cx + Math.cos(a) * rad), cy + Math.sin(a) * rad]);
  }
  return out;
}

const PROFILES: Record<Piece, P[]> = {
  pawn: [
    ...BASE,
    [0.3, 0.5],
    [0.23, 0.72],
    [0.2, 0.9],
    [0.33, 0.95],
    [0.34, 0.99],
    [0.2, 1.03],
    ...arc(0, 1.28, 0.27, -62, 90, 12),
  ],
  rook: [
    ...BASE,
    [0.42, 0.5],
    [0.38, 0.75],
    [0.36, 1.05],
    [0.4, 1.22],
    [0.48, 1.32],
    [0.5, 1.36],
    [0.5, 1.6],
    [0.48, 1.63],
    [0.38, 1.63],
    [0.36, 1.58],
    [0.36, 1.5],
    [0.2, 1.5],
    [0, 1.5],
  ],
  bishop: [
    ...BASE,
    [0.3, 0.5],
    [0.22, 0.8],
    [0.18, 1.1],
    [0.32, 1.16],
    [0.32, 1.2],
    [0.2, 1.25],
    [0.25, 1.33],
    [0.3, 1.48],
    [0.29, 1.62],
    [0.22, 1.78],
    [0.1, 1.9],
    [0.05, 1.94],
    ...arc(0, 2.02, 0.075, -70, 90, 8),
  ],
  queen: [
    ...BASE,
    [0.32, 0.5],
    [0.24, 0.85],
    [0.19, 1.25],
    [0.18, 1.45],
    [0.34, 1.52],
    [0.34, 1.57],
    [0.2, 1.62],
    [0.24, 1.72],
    [0.33, 1.88],
    [0.41, 2.02],
    [0.42, 2.07],
    [0.36, 2.08],
    [0.24, 2.12],
    [0.1, 2.18],
    ...arc(0, 2.27, 0.095, -70, 90, 8),
  ],
  king: [
    ...BASE,
    [0.33, 0.5],
    [0.25, 0.9],
    [0.2, 1.3],
    [0.19, 1.5],
    [0.35, 1.57],
    [0.35, 1.62],
    [0.21, 1.67],
    [0.25, 1.78],
    [0.34, 1.94],
    [0.38, 2.04],
    [0.37, 2.1],
    [0.28, 2.18],
    [0.14, 2.22],
    [0.08, 2.24],
    [0, 2.25],
  ],
};

/** Smooth 0..1 square wave around the circle: `n` teeth per turn, each `duty` of its period. */
const teeth = (theta: number, n: number, duty: number) => {
  const f = ((theta / (Math.PI * 2)) * n) % 1;
  const e = 0.06;
  return THREE.MathUtils.smoothstep(f, 0, e) * (1 - THREE.MathUtils.smoothstep(f, duty, duty + e));
};

const DEFORM: Partial<Record<Piece, Deform>> = {
  // Six notches cut down into the top rim.
  rook: (r, y, t) => {
    if (y > 1.52 && r > 0.34) {
      const notch = 1 - teeth(t, 6, 0.55);
      y = Math.min(y, 1.63 - notch * 0.16);
    }
    return [r, y];
  },
  // Eight crown points rising out of the rim.
  queen: (r, y, t) => {
    if (y > 1.95 && y < 2.1 && r > 0.3) {
      const k = THREE.MathUtils.smoothstep(y, 1.95, 2.07);
      const bump = Math.pow(0.5 + 0.5 * Math.cos(t * 8), 3);
      y += bump * 0.1 * k;
      r += bump * 0.02 * k;
    }
    return [r, y];
  },
  // The mitre's diagonal cut: pull the surface in near a tilted plane.
  bishop: (r, y, t) => {
    if (y > 1.4 && y < 1.92) {
      const x = r * Math.cos(t);
      const d = x * 0.75 + (y - 1.7) * 0.66; // signed distance to the cut plane
      const cut = 1 - THREE.MathUtils.smoothstep(Math.abs(d), 0.015, 0.05);
      r *= 1 - cut * 0.55 * THREE.MathUtils.smoothstep(x, -0.12, 0.02);
    }
    return [r, y];
  },
};

function lathe(profile: P[], segments: number, deform?: Deform) {
  // Resample the hand-placed points along a centripetal Catmull-Rom curve.
  // Centripetal doesn't overshoot at tight corners, so the plinth edges stay crisp.
  const curve = new THREE.CatmullRomCurve3(
    profile.map(([r, y]) => new THREE.Vector3(r, y, 0)),
    false,
    "chordal", // rounder than centripetal: softer, more poured-looking corners
  );
  const pts = curve.getSpacedPoints(420);
  pts[0]!.set(0, profile[0]![1], 0);
  pts[pts.length - 1]!.set(0, profile[profile.length - 1]![1], 0);

  const rows = pts.length;
  const pos = new Float32Array(rows * segments * 3);
  const uv = new Float32Array(rows * segments * 2);
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < segments; j++) {
      const t = (j / segments) * Math.PI * 2;
      let [r, y] = [Math.max(0, pts[i]!.x), pts[i]!.y];
      if (deform) [r, y] = deform(r, y, t);
      const k = i * segments + j;
      pos.set([Math.cos(t) * r, y, Math.sin(t) * r], k * 3);
      uv.set([j / segments, i / (rows - 1)], k * 2);
    }
  }
  // Wrap j around so the last column stitches to the first: no seam.
  const index: number[] = [];
  for (let i = 0; i < rows - 1; i++) {
    for (let j = 0; j < segments; j++) {
      const a = i * segments + j;
      const b = i * segments + ((j + 1) % segments);
      const c = a + segments;
      const d = b + segments;
      index.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

export function buildPiece(piece: Piece): THREE.BufferGeometry {
  const body = lathe(PROFILES[piece], 256, DEFORM[piece]);
  let g = body;
  if (piece === "king") {
    // The cross is the one part a lathe can't make: two rounded boxes.
    const v = new RoundedBoxGeometry(0.12, 0.42, 0.12, 8, 0.05).translate(0, 2.42, 0);
    const h = new RoundedBoxGeometry(0.32, 0.12, 0.12, 8, 0.05).translate(0, 2.48, 0);
    g = mergeGeometries([body.toNonIndexed(), v.toNonIndexed(), h.toNonIndexed()])!;
  }
  // Centre it vertically so the orbit pivots around the middle of the piece.
  g.computeBoundingBox();
  const bb = g.boundingBox!;
  g.translate(0, -(bb.min.y + bb.max.y) / 2, 0);
  g.computeBoundingSphere();
  return g;
}
