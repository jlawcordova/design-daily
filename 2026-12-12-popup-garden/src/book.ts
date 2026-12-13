// The book: rigid board leaves hinged on the spine, and a pop-up rig for
// every spread that reads its opening angle from the two leaves around it.

import * as THREE from "three";
import { cardGeometry } from "./card.ts";
import { Painter, canvasTexture, pieceTexture } from "./art.ts";
import { parallelBases, vfoldBases, type Basis } from "./folds.ts";
import { PAGE_H, PAGE_W, type BookContent, type PieceDef, type SpreadDef } from "./content.ts";
import { boardEdgeMaterial, edgeMaterial, paperMaterial } from "./paper.ts";

const PAGE_T = 0.014; // laminated board page
const COVER_T = 0.024;
const COVER_PAD = 0.035;
export const CARD_T = 0.007; // thick card for the pop-up pieces
// Leaves fan out from the spine by a hair each, so stacked boards don't
// overlap at the fore-edge (real books do this too: pages meet at the spine).
const FAN = 0.0125;

const cardEdge = edgeMaterial();

// ---------------------------------------------------------------------------
// Page canvases
// ---------------------------------------------------------------------------
const PX = 720;
function spreadCanvas(def: SpreadDef, index: number) {
  const c = document.createElement("canvas");
  c.width = Math.round(2 * PAGE_W * PX);
  c.height = Math.round(PAGE_H * PX);
  const ctx = c.getContext("2d")!;
  // Drawing space: x ∈ [-W, W] left → right, v = -z (v up = far edge).
  ctx.setTransform(PX, 0, 0, -PX, PAGE_W * PX, (PAGE_H / 2) * PX);
  def.page(new Painter(ctx, PX, index + 11));
  return c;
}

function coverCanvas(content: BookContent, w: number, h: number, front: boolean) {
  const c = document.createElement("canvas");
  c.width = Math.round(w * 700);
  c.height = Math.round(h * 700);
  const ctx = c.getContext("2d")!;
  ctx.setTransform(700, 0, 0, -700, 0, (h / 2) * 700);
  content.cover(new Painter(ctx, 700, front ? 3 : 4), w, h, front);
  return c;
}

/** A page face: a plane at the board's surface with UVs into a canvas. */
function faceMesh(w: number, h: number, y: number, uOf: (x: number) => number, tex: THREE.Texture) {
  const g = new THREE.PlaneGeometry(w, h, 1, 1);
  g.rotateX(y > 0 ? -Math.PI / 2 : Math.PI / 2);
  g.translate(w / 2, y, 0);
  const pos = g.attributes.position!;
  const uv = g.attributes.uv!;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, uOf(pos.getX(i)), 0.5 - pos.getZ(i) / h);
  const m = new THREE.Mesh(g, paperMaterial({ map: tex }));
  m.receiveShadow = true;
  m.castShadow = true;
  return m;
}

// ---------------------------------------------------------------------------
// Leaves
// ---------------------------------------------------------------------------
export type Leaf = { group: THREE.Group; t: number; T: number; w: number };

function buildLeaves(content: BookContent, spreadTex: THREE.Texture[]) {
  const LEAVES = content.spreads.length + 1; // front cover, inner leaves, back cover
  const leaves: Leaf[] = [];
  const pageEdge = boardEdgeMaterial(content.board?.core, content.board?.skin);
  const clothEdge = paperMaterial({ color: content.cloth, roughness: 1 });
  for (let i = 0; i < LEAVES; i++) {
    const cover = i === 0 || i === LEAVES - 1;
    const T = cover ? COVER_T : PAGE_T;
    const w = cover ? PAGE_W + COVER_PAD : PAGE_W;
    const h = cover ? PAGE_H + COVER_PAD * 2 : PAGE_H;
    const group = new THREE.Group();
    // Covers are thicker than pages. Shift each cover so its *inside* face
    // sits where a page face would: otherwise, near the spine (where the
    // fanned leaves are only a hair apart) the thicker board pokes up
    // through the open spread as a strip along the gutter.
    const off = cover ? ((i === 0 ? 1 : -1) * (T - PAGE_T)) / 2 : 0;
    const board = new THREE.Mesh(new THREE.BoxGeometry(w, T, h), cover ? clothEdge : pageEdge);
    board.position.set(w / 2, off, 0);
    board.castShadow = board.receiveShadow = true;
    group.add(board);

    // Front face: right page of spread i (or the front cover).
    const frontTex = i === 0 ? canvasTexture(coverCanvas(content, w, h, true)) : spreadTex[i - 1]!;
    group.add(faceMesh(w, h, off + T / 2 + 0.0004, i === 0 ? (x) => x / w : (x) => 0.5 + (0.5 * x) / w, frontTex));
    // Back face: left page of spread i + 1 (or the back cover).
    const backTex = i === LEAVES - 1 ? canvasTexture(coverCanvas(content, w, h, false)) : spreadTex[i]!;
    group.add(faceMesh(w, h, off - T / 2 - 0.0004, i === LEAVES - 1 ? (x) => 1 - x / w : (x) => 0.5 - (0.5 * x) / w, backTex));

    group.traverse((o) => (o.userData.leaf = i));
    leaves.push({ group, t: 0, T, w });
  }
  return leaves;
}

// ---------------------------------------------------------------------------
// Pop-up rigs
// ---------------------------------------------------------------------------
type Part = { mesh: THREE.Mesh; basis: (phi: number) => Basis; piece: PieceDef };

const tmpZ = new THREE.Vector3();
function setBasis(obj: THREE.Object3D, b: Basis, zScale: number) {
  tmpZ.crossVectors(b.x, b.y).multiplyScalar(zScale);
  obj.matrix.makeBasis(b.x, b.y, tmpZ).setPosition(b.o);
  obj.matrixWorldNeedsUpdate = true;
}

function buildRig(def: SpreadDef, index: number) {
  const group = new THREE.Group(); // rotates with the spread's bisector
  const inner = new THREE.Group(); // lifted to the page surfaces
  group.add(inner);
  const parts: Part[] = [];
  const zero = new THREE.Vector3();

  def.pieces.forEach((piece, n) => {
    const tex = pieceTexture(piece.rings, piece.art, index * 50 + n + 1);
    const front = paperMaterial({ map: tex });
    const back = piece.back ? paperMaterial({ color: piece.back }) : front;
    const mats = [front, back, cardEdge];
    const m = piece.mount;

    const add = (side: 0 | 1 | -1, basis: (phi: number) => Basis) => {
      const g = cardGeometry(piece.rings, CARD_T, side);
      if (!g) return;
      const mesh = new THREE.Mesh(g, mats);
      mesh.matrixAutoUpdate = false;
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.name = piece.name;
      inner.add(mesh);
      parts.push({ mesh, basis, piece });
    };

    if (m.kind === "bedWall") {
      const bed = def.bed!;
      add(0, (phi) => (m.side > 0 ? parallelBases(phi, bed).rightWall : parallelBases(phi, bed).leftWall));
    } else if (m.kind === "bedTop") {
      const bed = def.bed!;
      add(1, (phi) => parallelBases(phi, bed).right);
      add(-1, (phi) => parallelBases(phi, bed).left);
    } else {
      const origin = (phi: number) => {
        const o = m.onBed ? parallelBases(phi, def.bed!).crease : zero.clone();
        o.z += m.z;
        return o;
      };
      add(1, (phi) => vfoldBases(phi, m.v, origin(phi)).right);
      add(-1, (phi) => vfoldBases(phi, m.v, origin(phi)).left);
    }
  });
  return { group, inner, parts, def };
}

export type Rig = ReturnType<typeof buildRig>;

// ---------------------------------------------------------------------------
// The book
// ---------------------------------------------------------------------------
export function createBook(content: BookContent) {
  const SPREADS = content.spreads;
  const root = new THREE.Group();
  const spreadCanvases = SPREADS.map(spreadCanvas);
  const spreadTex = spreadCanvases.map(canvasTexture);
  const leaves = buildLeaves(content, spreadTex);
  const LEAVES = leaves.length;
  for (const l of leaves) root.add(l.group);
  const rigs = SPREADS.map(buildRig);
  for (const r of rigs) root.add(r.group);

  const ease = (t: number) => t * t * (3 - 2 * t);
  const angleOf = (i: number, t: number) =>
    THREE.MathUtils.lerp(FAN * (LEAVES - 1 - i), Math.PI - FAN * i, ease(t));

  // shift: extra x offset, used to slide books on and off the table.
  const state = { kinematics: true, cardScale: 1, phis: SPREADS.map(() => 0), shift: 0 };

  function update() {
    const theta = leaves.map((l, i) => angleOf(i, l.t));
    leaves.forEach((l, i) => (l.group.rotation.z = theta[i]!));
    // Centre whatever is showing: the closed book sits on one side of the spine.
    root.position.x = state.shift + (PAGE_W / 2) * (-(1 - ease(leaves[0]!.t)) + ease(leaves[LEAVES - 1]!.t));

    rigs.forEach((rig, k) => {
      const left = theta[k]!; // leaf k's back face is this spread's left page
      const right = theta[k + 1]!;
      const phi = Math.max(0, left - right);
      state.phis[k] = phi;
      const visible = phi > 0.03;
      rig.group.visible = visible;
      if (!visible) return;
      const mean = (left + right) / 2;
      rig.group.rotation.z = mean - Math.PI / 2;
      // Both page surfaces sit half a board above their planes; their two
      // offset lines cross on the bisector at (T/2) / sin(φ/2).
      const T = (leaves[k]!.T + leaves[k + 1]!.T) / 2;
      rig.inner.position.y = Math.min((T / 2) / Math.sin(phi / 2), T * 2);
      const solvePhi = state.kinematics ? phi : Math.PI;
      for (const p of rig.parts) setBasis(p.mesh, p.basis(solvePhi), state.cardScale);
    });
  }

  return { content, root, leaves, rigs, state, update, spreadCanvases, angleOf };
}

export type Book = ReturnType<typeof createBook>;
