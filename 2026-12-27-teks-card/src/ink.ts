// A small brush-inking engine. Everything on the card is drawn with these few
// tools, the same ones a comic inker has: a brush whose line swells and
// tapers, solid blacks, feathering (a row of tapered strokes that fades a
// black out), and white-out to scratch highlights back into a black.
//
// Two canvases are painted together, like the two pieces of artwork a comic
// colourist hands to the printer:
//
//   key    the line art. Alpha = black ink.
//   flats  the flat colours under it, written as ink percentages:
//          red channel = cyan %, green = magenta %, blue = yellow %.
//
// Nothing here knows about dots, paper or misregistration. That's the
// shader's job.

export type Pt = readonly [x: number, y: number, w?: number];

/** Ink recipe in percent: cyan, magenta, yellow. */
export type Ink = readonly [c: number, m: number, y: number];

// --- random, but the same on every visit -----------------------------------

let seed = 7;
export const reseed = (n: number) => (seed = n);
export function rnd() {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const jitter = (amount: number) => (rnd() * 2 - 1) * amount;

// --- curves ----------------------------------------------------------------

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Smooth curve through every point (centripetal Catmull-Rom, which never
 * overshoots into loops). Width, the third number, is interpolated too, so a
 * point doubles as "how hard the brush presses here".
 */
export function curve(pts: readonly Pt[], closed = false, step = 3): [number, number, number][] {
  const P = pts.map((p) => [p[0], p[1], p[2] ?? 0] as [number, number, number]);
  if (P.length === 2 && !closed) {
    const [a, b] = P as [[number, number, number], [number, number, number]];
    const n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    return Array.from({ length: n + 1 }, (_, i) => [0, 1, 2].map((k) => lerp(a[k]!, b[k]!, i / n)) as [number, number, number]);
  }
  const n = P.length;
  const at = (i: number): [number, number, number] => {
    if (closed) return P[(i + n) % n]!;
    if (i < 0) return P[0]!.map((v, k) => 2 * v - P[1]![k]!) as [number, number, number];
    if (i >= n) return P[n - 1]!.map((v, k) => 2 * v - P[n - 2]![k]!) as [number, number, number];
    return P[i]!;
  };
  const out: [number, number, number][] = [];
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    const d = (a: number[], b: number[]) => Math.max(1e-3, Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!) ** 0.5);
    const t0 = 0, t1 = t0 + d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3);
    const count = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
    for (let j = 0; j < count; j++) {
      const t = lerp(t1, t2, j / count);
      const q = [0, 0, 0] as [number, number, number];
      for (let k = 0; k < 2; k++) {
        const A1 = ((t1 - t) * p0[k]! + (t - t0) * p1[k]!) / (t1 - t0);
        const A2 = ((t2 - t) * p1[k]! + (t - t1) * p2[k]!) / (t2 - t1);
        const A3 = ((t3 - t) * p2[k]! + (t - t2) * p3[k]!) / (t3 - t2);
        const B1 = ((t2 - t) * A1 + (t - t0) * A2) / (t2 - t0);
        const B2 = ((t3 - t) * A2 + (t - t1) * A3) / (t3 - t1);
        q[k] = ((t2 - t) * B1 + (t - t1) * B2) / (t2 - t1);
      }
      const s = j / count;
      q[2] = lerp(p1[2], p2[2], s * s * (3 - 2 * s));
      out.push(q);
    }
  }
  out.push(closed ? [...out[0]!] as [number, number, number] : P[n - 1]!);
  return out;
}

/** Point at fraction t (0..1) along a sampled polyline, by length. */
function along(line: [number, number, number][], t: number): [number, number, number, number] {
  let total = 0;
  const acc = [0];
  for (let i = 1; i < line.length; i++) acc.push((total += Math.hypot(line[i]![0] - line[i - 1]![0], line[i]![1] - line[i - 1]![1])));
  const want = Math.max(0, Math.min(1, t)) * total;
  let i = 1;
  while (i < line.length - 1 && acc[i]! < want) i++;
  const a = line[i - 1]!, b = line[i]!;
  const s = (want - acc[i - 1]!) / Math.max(1e-6, acc[i]! - acc[i - 1]!);
  return [lerp(a[0], b[0], s), lerp(a[1], b[1], s), lerp(a[2], b[2], s), Math.atan2(b[1] - a[1], b[0] - a[0])];
}

/** A closed outline made of smooth runs. Where two runs meet is a corner. */
export type Outline = readonly (readonly Pt[])[];

export function outlinePath(o: Outline): Path2D {
  const path = new Path2D();
  const single = o.length === 1;
  let first = true;
  for (const run of o) {
    for (const [x, y] of curve(run, single)) {
      if (first) path.moveTo(x, y);
      else path.lineTo(x, y);
      first = false;
    }
  }
  path.closePath();
  return path;
}

// --- the inker -------------------------------------------------------------

export class Inker {
  constructor(
    readonly key: CanvasRenderingContext2D,
    readonly flats: CanvasRenderingContext2D,
  ) {
    key.fillStyle = "#000";
    key.lineJoin = key.lineCap = flats.lineJoin = flats.lineCap = "round";
  }

  /** Run a block with both canvases transformed the same way. */
  within(fn: (both: (f: (c: CanvasRenderingContext2D) => void) => void) => void) {
    this.key.save();
    this.flats.save();
    fn((f) => {
      f(this.key);
      f(this.flats);
    });
    this.key.restore();
    this.flats.restore();
  }

  clip(o: Outline, fn: () => void) {
    const p = outlinePath(o);
    this.within((both) => {
      both((c) => c.clip(p));
      fn();
    });
  }

  /** Lay a flat colour, and clear any line art that was behind it. */
  flat(o: Outline, ink: Ink, clear = true) {
    const p = outlinePath(o);
    this.flats.fillStyle = css(ink);
    this.flats.fill(p);
    if (clear) this.erase(() => this.key.fill(p));
  }

  /** Solid black shape ("spotting blacks"). */
  black(...o: Outline) {
    this.key.fill(outlinePath(o));
  }

  private erase(fn: () => void) {
    this.key.globalCompositeOperation = "destination-out";
    fn();
    this.key.globalCompositeOperation = "source-over";
  }

  /** One brush stroke. The width of each point is the pressure there. */
  stroke(pts: readonly Pt[], opts: { white?: boolean; closed?: boolean; rough?: number; ink?: Ink } = {}) {
    const line = curve(pts, opts.closed);
    const rough = opts.rough ?? 0.07;
    // A hand is never perfectly steady: the width wanders slowly.
    const ph = rnd() * 100, f = 0.09 + rnd() * 0.05;
    const L: [number, number][] = [], R: [number, number][] = [];
    for (let i = 0; i < line.length; i++) {
      const a = line[Math.max(0, i - 1)]!, b = line[Math.min(line.length - 1, i + 1)]!;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const nx = -(b[1] - a[1]) / len, ny = (b[0] - a[0]) / len;
      const wob = 1 + rough * (Math.sin(ph + i * f) + 0.6 * Math.sin(ph * 1.7 + i * f * 2.7));
      const h = (line[i]![2] / 2) * wob;
      L.push([line[i]![0] + nx * h, line[i]![1] + ny * h]);
      R.push([line[i]![0] - nx * h, line[i]![1] - ny * h]);
    }
    const draw = () => {
      const k = opts.ink ? this.flats : this.key;
      if (opts.ink) k.fillStyle = css(opts.ink);
      k.beginPath();
      for (const [i, p] of L.entries()) i ? k.lineTo(p[0], p[1]) : k.moveTo(p[0], p[1]);
      for (const p of R.reverse()) k.lineTo(p[0], p[1]);
      k.closePath();
      k.fill();
      for (const e of [line[0]!, line[line.length - 1]!]) {
        if (e[2] < 1 || opts.closed) continue;
        k.beginPath();
        k.arc(e[0], e[1], e[2] / 2, 0, 7);
        k.fill();
      }
    };
    if (opts.white) this.erase(draw);
    else draw();
  }

  /** Several strokes at once, one array each. */
  strokes(...all: (readonly Pt[])[]) {
    for (const s of all) this.stroke(s);
  }

  /**
   * Feathering: a row of strokes that start fat on `edge` and taper to nothing
   * `len` px away in direction `deg`. It's how ink does a gradient.
   */
  feather(
    edge: readonly Pt[],
    o: { deg: number; len: number; n: number; w?: number; bend?: number; vary?: number; fan?: number; white?: boolean; from?: number; to?: number },
  ) {
    const line = curve(edge);
    const vary = o.vary ?? 0.35;
    for (let i = 0; i < o.n; i++) {
      const s = o.n === 1 ? 0.5 : i / (o.n - 1);
      const [x, y] = along(line, lerp(o.from ?? 0, o.to ?? 1, s) + jitter(0.25 / o.n));
      const a = ((o.deg + (o.fan ?? 0) * (s - 0.5) + jitter(3)) * Math.PI) / 180;
      // longest in the middle of the run, ragged everywhere
      const len = o.len * (0.45 + 0.55 * Math.sin(Math.PI * (0.12 + 0.76 * s))) * (1 - vary + rnd() * vary * 1.6);
      const w = (o.w ?? 5) * (0.75 + rnd() * 0.5);
      const bend = (o.bend ?? 0) * len;
      const dx = Math.cos(a), dy = Math.sin(a);
      this.stroke(
        [
          [x - dx * w * 0.35, y - dy * w * 0.35, w * 0.9],
          [x + dx * w * 0.1, y + dy * w * 0.1, w * 1.6],
          [x + dx * len * 0.18, y + dy * len * 0.18, w * 1.05],
          [x + dx * len * 0.5 - dy * bend, y + dy * len * 0.5 + dx * bend, w * 0.55],
          [x + dx * len, y + dy * len, 0],
        ],
        { white: o.white, rough: 0.03 },
      );
    }
  }

  /**
   * A hatch mark: a few short strokes laid so close that they merge in the
   * middle and stay ragged at both ends. Cheeks, folds, knuckles.
   */
  hatch(x: number, y: number, o: { deg: number; len: number; n?: number; w?: number; gap?: number; slant?: number }) {
    const { n = 4, w = 2.2, gap = w * 1.7, slant = 0 } = o;
    const a = (o.deg * Math.PI) / 180;
    const dx = Math.cos(a), dy = Math.sin(a);
    for (let i = 0; i < n; i++) {
      const s = i - (n - 1) / 2;
      const len = o.len * (0.5 + 0.5 * Math.cos((s / n) * Math.PI)) * (0.8 + rnd() * 0.4);
      const off = s * slant + jitter(len * 0.08);
      const cx = x - dy * s * gap + dx * off, cy = y + dx * s * gap + dy * off;
      this.stroke([[cx - (dx * len) / 2, cy - (dy * len) / 2, 0], [cx, cy, w * 1.2], [cx + (dx * len) / 2, cy + (dy * len) / 2, 0]], { rough: 0.02 });
    }
  }

  /**
   * A dry brush dragged along a curve: a handful of thin strokes side by side,
   * each starting and stopping somewhere else. They merge in the middle and
   * split at the ends. Cloth folds, tendons, the shadow in a cheek.
   */
  drybrush(pts: readonly Pt[], o: { n?: number; w?: number; gap?: number; rag?: number; lean?: number } = {}) {
    const line = curve(pts);
    const { n = 5, w = 1.7, gap = w * 1.75, rag = 0.3, lean = 0 } = o;
    for (let i = 0; i < n; i++) {
      const s = i - (n - 1) / 2, side = Math.abs(s) / Math.max(1, n / 2);
      const from = Math.max(0, rnd() * rag + side * rag * 0.5 + s * lean), to = Math.min(1, 1 - rnd() * rag - side * rag * 0.5 + s * lean);
      if (to - from < 0.08) continue;
      const off = s * gap + jitter(gap * 0.3), press = w * (0.7 + rnd() * 0.6);
      const steps = 7;
      this.stroke(
        Array.from({ length: steps + 1 }, (_, j) => {
          const e = j / steps, [x, y, , a] = along(line, lerp(from, to, e));
          return [x - Math.sin(a) * off, y + Math.cos(a) * off, press * Math.sin(Math.PI * e) ** 0.7] as const;
        }),
        { rough: 0.05 },
      );
    }
  }

  /**
   * Hair with one band of light. Black strokes grow in from both ends of the
   * hair, `a` and `b`, and stop short of each other. What's left between their
   * tips is the shine, so its edge is made of hairs.
   */
  comb(a: readonly Pt[], b: readonly Pt[], o: { n: number; dark: [number, number]; jag?: number; w?: number; bow?: number }) {
    const A = curve(a), B = curve(b);
    const { n, dark: [t0, t1], jag = 0.12 } = o;
    for (let i = 0; i < n; i++) {
      const s = (i + jitter(0.3)) / (n - 1), p = along(A, s), q = along(B, s);
      const w = (o.w ?? 4) * (0.8 + rnd() * 0.5);
      const dx = q[0] - p[0], dy = q[1] - p[1];
      const at = (t: number, press: number): Pt => {
        const side = (o.bow ?? 0) * Math.sin(Math.PI * Math.max(0, Math.min(1, t)));
        return [p[0] + dx * t - dy * side, p[1] + dy * t + dx * side, press];
      };
      const hi = t0 + jitter(jag), lo = t1 + jitter(jag);
      this.stroke([at(-0.02, w), at(hi * 0.6, w * 0.9), at(hi, 0)], { rough: 0.04 });
      this.stroke([at(1.02, w), at(1 - (1 - lo) * 0.6, w * 0.9), at(lo, 0)], { rough: 0.04 });
    }
  }

  /**
   * Strands that flow between two guide curves. `t0..t1` is the stretch of the
   * guides they cover, ragged at both ends. With `white`, they are scratched
   * out of a black mass, and the flat colour underneath becomes the shine.
   */
  strands(
    a: readonly Pt[],
    b: readonly Pt[],
    o: { n: number; t0?: number; t1?: number; ragged?: number; w?: number; white?: boolean; arch?: number; skip?: number },
  ) {
    const A = curve(a), B = curve(b);
    const { n, t0 = 0, t1 = 1, ragged = 0.12, arch = 0 } = o;
    for (let i = 0; i < n; i++) {
      if (o.skip && rnd() < o.skip) continue;
      const s = n === 1 ? 0.5 : (i + jitter(0.3)) / (n - 1);
      const lift = arch * (1 - (2 * s - 1) ** 2);
      const from = t0 - lift + jitter(ragged);
      const to = t1 + lift + jitter(ragged);
      if (to - from < 0.03) continue;
      const pts: Pt[] = [];
      let gap = 0;
      const steps = 8;
      for (let j = 0; j <= steps; j++) {
        const t = lerp(from, to, j / steps);
        const p = along(A, t), q = along(B, t);
        gap = Math.max(gap, Math.hypot(q[0] - p[0], q[1] - p[1]) / Math.max(1, n - 1));
        pts.push([lerp(p[0], q[0], s), lerp(p[1], q[1], s)]);
      }
      const w = (o.w ?? gap * 1.5) * (0.8 + rnd() * 0.45);
      this.stroke(
        pts.map((p, j) => {
          const e = j / steps;
          return [p[0], p[1], w * Math.sin(Math.PI * e) ** 0.85] as const;
        }),
        { white: o.white, rough: 0.03 },
      );
    }
  }
}

export const css = ([c, m, y]: Ink) => `rgb(${c * 2.55} ${m * 2.55} ${y * 2.55})`;
