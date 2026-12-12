// Pop-up mechanics as rigid-body kinematics.
//
// Every formula here works in the *spread frame*: the gutter (spine) is the
// z axis, the reader sits at +z, and +y is the bisector between the two pages.
// A spread is fully described by one number, its opening angle φ (0 = closed,
// π = lying flat). The right page points along r̂ and the left page along l̂:
//
//            ŷ (bisector)
//      l̂ \   |   / r̂        r̂ = ( sin φ/2, cos φ/2, 0)
//         \  |  /           l̂ = (-sin φ/2, cos φ/2, 0)
//          \ | /
//           \|/  ← gutter (z axis, out of the screen toward the reader)
//
// Pieces of card are rigid. A piece that crosses a fold is two rigid halves
// hinged on that fold. So each half only needs a "basis": an origin and two
// unit vectors X, Y that say where the card's own 2D design coordinates
// (u, v) land in 3D. That is all a pop-up mechanism is: a rule that turns φ
// into a basis for every rigid half.

import * as THREE from "three";

export type Basis = { o: THREE.Vector3; x: THREE.Vector3; y: THREE.Vector3 };

const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);

export const rightDir = (phi: number) => new THREE.Vector3(Math.sin(phi / 2), Math.cos(phi / 2), 0);
export const leftDir = (phi: number) => new THREE.Vector3(-Math.sin(phi / 2), Math.cos(phi / 2), 0);

/** Write a basis into an Object3D's matrix (X, Y, X×Y, origin). */
export function applyBasis(obj: THREE.Object3D, b: Basis) {
  const z = new THREE.Vector3().crossVectors(b.x, b.y);
  obj.matrix.makeBasis(b.x, b.y, z).setPosition(b.o);
  obj.matrixWorldNeedsUpdate = true;
}

// ---------------------------------------------------------------------------
// V-fold
// ---------------------------------------------------------------------------
//
// A card folded in half along a crease c, its two bottom edges glued to the
// pages along lines g_R and g_L that leave the gutter at angle α from the
// spine. On the card itself the glue edge makes angle β with the crease. The
// card can't stretch, so the angle between c and g_R stays β forever:
//
//     c · g_R = cos β
//
// By symmetry the crease stays in the plane x = 0, so c = sin ψ ŷ + cos ψ ŝ
// (ŝ = ±ẑ, the direction the glue lines run). Expanding the dot product:
//
//     cos α · cos ψ  +  sin α · cos(φ/2) · sin ψ  =  cos β
//         A                    B
//
// which is A cos ψ + B sin ψ = C, solved as ψ = atan2(B, A) + acos(C / √(A²+B²)).
// At φ = π (book flat) B = 0, so cos ψ = cos β / cos α: that only has an
// answer when β ≥ α. That's the paper engineer's rule "the card's angle must
// be wider than the glue angle", or the piece tears when the book lies flat.
// With β = 90° the crease is exactly vertical at φ = π and each half stands
// straight up along its glue line.

export type VFold = { alpha: number; beta: number; s: 1 | -1 };

export function solveVFold(phi: number, v: VFold) {
  const A = Math.cos(v.alpha);
  const B = Math.sin(v.alpha) * Math.cos(phi / 2);
  const C = Math.cos(v.beta);
  const R = Math.hypot(A, B);
  const psi = Math.atan2(B, A) + Math.acos(THREE.MathUtils.clamp(C / R, -1, 1));
  const s = Z.clone().multiplyScalar(v.s);
  const c = Y.clone().multiplyScalar(Math.sin(psi)).addScaledVector(s, Math.cos(psi));
  const gR = s.clone().multiplyScalar(Math.cos(v.alpha)).addScaledVector(rightDir(phi), Math.sin(v.alpha));
  const gL = s.clone().multiplyScalar(Math.cos(v.alpha)).addScaledVector(leftDir(phi), Math.sin(v.alpha));
  return { psi, c, gR, gL };
}

/** Bases for the two halves of a V-fold whose vertex sits at `o`. The card's
 *  design has its crease on u = 0 (v up) and the right half on u > 0. */
export function vfoldBases(phi: number, v: VFold, o: THREE.Vector3): { right: Basis; left: Basis; psi: number } {
  const { psi, c, gR, gL } = solveVFold(phi, v);
  // In-plane direction perpendicular to the crease, pointing out to the glue side.
  const xR = gR.clone().addScaledVector(c, -gR.dot(c)).normalize();
  const xL = gL.clone().addScaledVector(c, -gL.dot(c)).normalize();
  // The left half's design coordinates run u < 0, so its +u axis points back
  // toward the crease: -xL. That also keeps both halves' front faces on the
  // same side of the card.
  return {
    psi,
    right: { o: o.clone(), x: xR, y: c.clone() },
    left: { o: o.clone(), x: xL.negate(), y: c.clone() },
  };
}

// ---------------------------------------------------------------------------
// Parallel fold (the 180° "floating platform")
// ---------------------------------------------------------------------------
//
// Two walls of height h, glued at distance d from the gutter on each page,
// carry a platform that has its own crease above the gutter. The gutter O,
// the right glue line P = d·r̂, the wall top T and the platform crease K form
// a parallelogram, which is a four-bar linkage:
//
//     P = d·r̂        T = d·r̂ + h·ŷ        K = h·ŷ
//
// Opposite sides of a parallelogram stay parallel, so the walls always point
// along the bisector and the platform halves always stay parallel to their
// pages. The platform is a "second spread" with the same φ, lifted by h,
// so any mechanism can be stacked on it just by moving its origin to K.

export type ParallelFold = { d: number; h: number };

export function parallelBases(phi: number, p: ParallelFold, base = new THREE.Vector3()) {
  const r = rightDir(phi);
  const l = leftDir(phi);
  const K = base.clone().addScaledVector(Y, p.h);
  return {
    crease: K,
    // Walls: design u runs along the spine, v up. The right wall's front face
    // looks out to the right (+x when flat), the left wall's to the left.
    rightWall: { o: base.clone().addScaledVector(r, p.d), x: Z.clone().negate(), y: Y.clone() },
    leftWall: { o: base.clone().addScaledVector(l, p.d), x: Z.clone(), y: Y.clone() },
    // Platform: a card creased on u = 0, design v runs toward the far end (-z).
    right: { o: K.clone(), x: r, y: Z.clone().negate() },
    left: { o: K.clone(), x: l.clone().negate(), y: Z.clone().negate() },
  } satisfies Record<string, Basis | THREE.Vector3>;
}

/** A piece glued flat to one page. */
export function flatBasis(phi: number, side: 1 | -1, lift = 0): Basis {
  const r = side > 0 ? rightDir(phi) : leftDir(phi);
  const n = new THREE.Vector3(-r.y, r.x, 0).multiplyScalar(side); // page normal, into the spread
  return { o: n.clone().multiplyScalar(lift), x: side > 0 ? r : r.clone().negate(), y: Z.clone().negate() };
}
