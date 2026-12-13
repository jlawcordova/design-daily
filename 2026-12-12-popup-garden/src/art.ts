// A tiny gouache kit for canvas 2D. Pop-up books are usually printed from
// painted art: flat-ish colour shapes, a darker rim where the paint pools at
// the edge of a shape, visible brush marks, and a loose pencil line. Each of
// those is one function here, drawn in the piece's own design units.

import * as THREE from "three";
import { bounds, type Rings, type V2 } from "./card.ts";

export function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const shade = (hex: string, dl: number, ds = 0, dh = 0) => "#" + new THREE.Color(hex).offsetHSL(dh, ds, dl).getHexString();

export class Painter {
  rand: () => number;
  constructor(public ctx: CanvasRenderingContext2D, public px: number, seed = 1) {
    this.rand = rng(seed);
  }

  r(a = 0, b = 1) {
    return a + (b - a) * this.rand();
  }

  path(rings: V2[] | V2[][]) {
    const p = new Path2D();
    const list = (typeof rings[0]![0] === "number" ? [rings] : rings) as V2[][];
    for (const ring of list) {
      ring.forEach(([u, v], i) => (i ? p.lineTo(u, v) : p.moveTo(u, v)));
      p.closePath();
    }
    return p;
  }

  ellipse(cu: number, cv: number, ru: number, rv: number, rot = 0) {
    const p = new Path2D();
    p.ellipse(cu, cv, ru, rv, rot, 0, Math.PI * 2);
    return p;
  }

  fill(p: Path2D, color: string, alpha = 1, rule: CanvasFillRule = "nonzero") {
    const { ctx } = this;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fill(p, rule);
    ctx.globalAlpha = 1;
  }

  /** Flat colour + brush strokes + darker pooled rim. */
  gouache(p: Path2D, base: string, o: { strokes?: number; size?: number; vary?: number; angle?: number; rim?: number; box?: [number, number, number, number]; rule?: CanvasFillRule } = {}) {
    const { ctx } = this;
    const vary = o.vary ?? 0.06;
    const rule = o.rule ?? "nonzero";
    this.fill(p, base, 1, rule);
    ctx.save();
    ctx.clip(p, rule);
    const [u0, v0, u1, v1] = o.box ?? [-2, -2, 2, 2];
    const n = o.strokes ?? 220;
    const size = o.size ?? 0.03;
    ctx.lineCap = "round";
    for (let i = 0; i < n; i++) {
      const u = this.r(u0, u1), v = this.r(v0, v1);
      const a = (o.angle ?? this.r(0, Math.PI)) + this.r(-0.35, 0.35);
      const len = size * this.r(0.6, 1.6);
      ctx.strokeStyle = shade(base, this.r(-vary, vary), this.r(-0.05, 0.05), this.r(-0.01, 0.01));
      ctx.globalAlpha = this.r(0.15, 0.4);
      ctx.lineWidth = size * this.r(0.35, 0.7);
      ctx.beginPath();
      ctx.moveTo(u - Math.cos(a) * len, v - Math.sin(a) * len);
      ctx.lineTo(u + Math.cos(a) * len, v + Math.sin(a) * len);
      ctx.stroke();
    }
    // Pooled rim: a wide stroke along the outline, clipped to the inside.
    const rim = o.rim ?? 0.012;
    if (rim > 0) {
      ctx.globalAlpha = 0.35;
      ctx.strokeStyle = shade(base, -0.12, 0.05);
      ctx.lineWidth = rim;
      ctx.stroke(p);
      ctx.globalAlpha = 0.22;
      ctx.lineWidth = rim * 3;
      ctx.stroke(p);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  /** Loose pencil: two slightly jittered passes. */
  pencil(pts: V2[], color = "#3b2a1e", width = 0.004, closed = false, alpha = 0.7) {
    const { ctx } = this;
    ctx.lineCap = ctx.lineJoin = "round";
    for (let pass = 0; pass < 2; pass++) {
      ctx.globalAlpha = alpha * (pass ? 0.5 : 1);
      ctx.strokeStyle = color;
      ctx.lineWidth = width * (pass ? 0.6 : 1);
      ctx.beginPath();
      const j = width * 0.6;
      pts.forEach(([u, v], i) => {
        const x = u + this.r(-j, j), y = v + this.r(-j, j);
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      });
      if (closed) ctx.closePath();
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  outline(p: Path2D, color = "#3b2a1e", width = 0.004, alpha = 0.55) {
    const { ctx } = this;
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineJoin = "round";
    ctx.stroke(p);
    ctx.globalAlpha = 1;
  }

  speckle(box: [number, number, number, number], colors: string[], n: number, size: number, alpha = 0.6) {
    const { ctx } = this;
    for (let i = 0; i < n; i++) {
      ctx.globalAlpha = alpha * this.r(0.4, 1);
      ctx.fillStyle = colors[Math.floor(this.r(0, colors.length))]!;
      ctx.beginPath();
      ctx.arc(this.r(box[0], box[2]), this.r(box[1], box[3]), size * this.r(0.4, 1.2), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /** Text, upright in a v-up design space. */
  text(s: string, u: number, v: number, size: number, color: string, font = "Fraunces, Georgia, serif", align: CanvasTextAlign = "left", weight = "600") {
    const { ctx } = this;
    ctx.save();
    ctx.translate(u, v);
    ctx.scale(1, -1);
    ctx.font = `${weight} ${size * 100}px ${font}`;
    ctx.scale(0.01, 0.01);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.fillText(s, 0, 0);
    ctx.restore();
  }
}

export const tone = shade;

/**
 * Paint the art for a die-cut piece. The canvas covers the piece's bounding
 * box, drawing happens in design units (v up), clipped to the cut outline
 * with a hair of bleed, the way printers extend art past the die line.
 */
export function pieceTexture(rings: Rings, draw: (p: Painter) => void, seed = 1, pxPerUnit = 1000) {
  const b = bounds(rings);
  const w = b.u1 - b.u0, h = b.v1 - b.v0;
  const scale = Math.min(pxPerUnit, 2048 / Math.max(w, h));
  const c = document.createElement("canvas");
  c.width = Math.max(8, Math.round(w * scale));
  c.height = Math.max(8, Math.round(h * scale));
  const ctx = c.getContext("2d")!;
  ctx.setTransform(c.width / w, 0, 0, -c.height / h, -b.u0 * (c.width / w), b.v1 * (c.height / h));
  const p = new Painter(ctx, scale, seed);
  // Bleed: anything the art doesn't cover is bare card, never transparent.
  ctx.fillStyle = "#efe7d6";
  ctx.fillRect(b.u0 - 1, b.v0 - 1, w + 2, h + 2);
  draw(p);
  return canvasTexture(c);
}

export function canvasTexture(c: HTMLCanvasElement) {
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
