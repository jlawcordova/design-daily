// Everything the cards share: the ink recipes, the parts of the layout, and a
// few drawing habits. A card file only holds what is new about its character.
import { Inker, curve, css, reseed, rnd, type Ink, type Outline, type Pt } from "./ink.ts";

export const CARD = { w: 750, h: 1000 };
export const FONT = '79px "Bowlby One"';

export type Card = {
  id: string;
  name: string;
  /** What a screen reader says about the whole picture. */
  alt: string;
  /** Good places to look at it closely, for the pipeline thumbnails. */
  crops: { face: Crop; tint: Crop; cyan: Crop; line: Crop; solid: Crop; overprint: Crop };
  /** How far the ink creeps, as a share of the slider. Pen lines need less, or a bundle fills in to a blot. */
  creep?: number;
  /** How far light scatters around a dot, 0 to 1. High means the tint reads as a flat colour until you look close. */
  soft?: number;
  /** How much light gets through the black, as a share of the usual. */
  black?: number;
  /** Blotches and bare pits in the ink, as a share of the slider. */
  grain?: number;
  draw: (k: Inker) => void;
};
export type Crop = [x: number, y: number, w: number];

// --- ink recipes -----------------------------------------------------------

export const RED: Ink = [0, 100, 100];
export const YELLOW: Ink = [0, 0, 100];
export const BLUE: Ink = [100, 25, 0];
export const GREEN: Ink = [100, 0, 100];
export const SKIN: Ink = [0, 25, 50];
export const FLESH: Ink = [0, 35, 35]; // matched to the reference cards. The old chart jumps from 25 to 50, and neither is it
export const LIP: Ink = [0, 60, 60];
export const SHADE: Ink = [25, 0, 0]; // cool shadow on white cloth
export const PAPER: Ink = [0, 0, 0];

// --- hair ------------------------------------------------------------------

export type Guides = { a: Pt[]; b: Pt[] };

/** Turn a spine with widths into the two edges of a lock. */
export function edges(spine: Pt[]): Guides {
  const c = curve(spine, false, 14);
  const a: Pt[] = [], b: Pt[] = [];
  c.forEach((p, i) => {
    const q = c[Math.max(0, i - 1)]!, r = c[Math.min(c.length - 1, i + 1)]!;
    const l = Math.hypot(r[0] - q[0], r[1] - q[1]) || 1;
    const nx = ((r[1] - q[1]) / l) * (p[2] / 2), ny = (-(r[0] - q[0]) / l) * (p[2] / 2);
    a.push([p[0] - nx, p[1] - ny]);
    b.push([p[0] + nx, p[1] + ny]);
  });
  return { a, b };
}

export function lock(k: Inker, g: Guides, shine: [number, number][], n = 9, line = 4) {
  const o: Outline = [g.a, [...g.b].reverse()];
  k.flat(o, BLUE);
  k.black(...o);
  for (const [t0, t1] of shine) k.strands(g.a, g.b, { n, t0, t1, ragged: 0.075, white: true });
  if (!line) return;
  const thin = (e: Pt[]) => e.map((p, i) => [p[0], p[1], line * Math.min(1, (e.length - 1 - i) / 4)] as Pt);
  k.stroke(thin(g.a));
  k.stroke(thin(g.b));
}

export function snap(k: Inker, x: number, y: number) {
  const o: Outline = [Array.from({ length: 8 }, (_, i) => [x + 6.5 * Math.cos((i / 4) * Math.PI), y + 6.5 * Math.sin((i / 4) * Math.PI)] as Pt)];
  k.flat(o, PAPER);
  k.stroke(o[0]!.map((p) => [p[0], p[1], 3.5] as Pt), { closed: true });
  k.stroke([[x + 1, y + 3, 0], [x + 4, y + 1, 2], [x + 4, y - 2, 0]]);
}

// --- the card around the character ------------------------------------------

export const box = (x: number, y: number, w: number, h: number): Outline => [
  [[x, y], [x + w, y]],
  [[x + w, y], [x + w, y + h]],
  [[x + w, y + h], [x, y + h]],
  [[x, y + h], [x, y]],
];
export const PANEL = box(52, 52, 646, 896);
export const TITLE_Y = 802;

/** A ruled line: straight, but drawn by a person. */
export function rule(k: Inker, pts: Pt[], w = 7) {
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1]!, pts[i]!];
    const mid = (t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, w];
    k.stroke([mid(0), mid(0.25), mid(0.5), mid(0.75), mid(1)], { rough: 0.05 });
  }
}

/** Speed lines at the frame, all slanted the way the rain is blowing. */
export function rain(k: Inker, x: number, y: number, o: { n: number; len: number; dx: number; dy: number; deg?: number; flip?: boolean; w?: number }) {
  const a = ((o.deg ?? 122) * Math.PI) / 180;
  const dir = o.flip ? -1 : 1;
  for (let i = 0; i < o.n; i++) {
    const s = i / Math.max(1, o.n - 1);
    const len = o.len * (0.4 + 0.6 * Math.sin(Math.PI * (0.1 + 0.8 * s))) * (0.75 + rnd() * 0.5);
    const px = x + o.dx * i + (rnd() - 0.5) * 3, py = y + o.dy * i + (rnd() - 0.5) * 3;
    const ex = px + Math.cos(a) * len * dir, ey = py + Math.sin(a) * len * dir;
    const w = (o.w ?? 4) + rnd() * 2.5;
    k.stroke([[px, py, w], [(px + ex) / 2, (py + ey) / 2, w * 0.8], [ex, ey, 0]]);
  }
}

export function lightning(k: Inker, x: number, y: number, s: number, deg: number) {
  k.within((both) => {
    both((c) => {
      c.translate(x, y);
      c.rotate((deg * Math.PI) / 180);
      c.scale(s, s);
    });
    const p: Pt[] = [[6, -60], [-22, 2], [-4, -2], [-16, 58], [24, -14], [6, -10], [24, -58]];
    const o: Outline = p.map((q, i) => [q, p[(i + 1) % p.length]!]);
    k.flat(o, YELLOW);
    for (const [q, r] of o as Pt[][]) k.stroke([[q![0], q![1], 5.5], [r![0], r![1], 5.5]]);
  });
}

const circle = (x: number, y: number, r: number, n = 16): Outline => [
  Array.from({ length: n }, (_, i) => [x + r * Math.cos((i / n) * 2 * Math.PI), y + r * Math.sin((i / n) * 2 * Math.PI)] as Pt),
];
export { circle };

// Digits as single fat strokes, centred on 0, 0.
const DIGITS: Record<string, { w: number; s: [number, number][][] }> = {
  0: { w: 36, s: [[[2, -27], [-11, -20], [-17, 0], [-11, 21], [1, 28], [13, 21], [18, 1], [13, -19], [0, -27]]] },
  1: { w: 18, s: [[[-8, -16], [4, -26]], [[4, -26], [4, 27]]] },
  6: { w: 36, s: [[[12, -26], [-6, -18], [-16, 2], [-12, 22], [2, 29], [15, 21], [15, 6], [3, -3], [-14, 8]]] },
  8: { w: 36, s: [[[2, -27], [-12, -21], [-11, -7], [1, -1], [15, 9], [13, 24], [0, 29], [-14, 23], [-15, 9], [0, -1], [12, -9], [12, -21], [1, -27]]] },
  5: { w: 38, s: [[[20, -26], [-10, -25]], [[-10, -25], [-14, -3]], [[-14, -3], [1, -9], [17, 1], [17, 19], [2, 28], [-17, 22]]] },
};

export function number(k: Inker, text: string, line = 6.5) {
  const ring = circle(626, 124, 50);
  k.flat(ring, PAPER);
  k.stroke(ring[0]!.map((p) => [p[0], p[1], line] as Pt), { closed: true });
  const s = text.length > 1 ? 0.86 : 1, gap = 10;
  const total = [...text].reduce((n, d) => n + DIGITS[d]!.w + gap, -gap) * s;
  let x = 626 - total / 2;
  for (const d of text) {
    const g = DIGITS[d]!;
    const cx = x + (g.w * s) / 2;
    for (const run of g.s) k.stroke(run.map(([px, py]) => [cx + px * s, 124 + py * s, 12] as Pt), { ink: RED });
    x += (g.w + gap) * s;
  }
}

// Single-stroke capitals in a 10 x 14 box, the way a letterer builds them.
const GLYPHS: Record<string, { w: number; s: [number, number][][] }> = {
  W: { w: 13, s: [[[0, 0], [3, 14]], [[3, 14], [6.5, 4]], [[6.5, 4], [10, 14]], [[10, 14], [13, 0]]] },
  A: { w: 10, s: [[[5, 0], [0, 14]], [[5, 0], [10, 14]], [[1.8, 9.4], [8.4, 9]]] },
  I: { w: 1, s: [[[0.4, 0], [0.6, 14]]] },
  " ": { w: 5, s: [] },
  L: { w: 8, s: [[[0, 0], [0, 14]], [[0, 14], [8, 13.6]]] },
  N: { w: 10, s: [[[0, 14], [0, 0]], [[0, 0], [10, 14]], [[10, 14], [10, 0]]] },
  G: { w: 10, s: [[[9.6, 2.6], [6, 0], [1.6, 2.4], [0, 7], [1.8, 12], [6, 14], [9.8, 12], [10, 8]], [[10, 8], [6, 8.2]]] },
  P: { w: 9, s: [[[0, 14], [0.3, 0]], [[0.3, 0.4], [6, 0.2], [9, 3.6], [6, 7.4], [0.4, 7.6]]] },
  S: { w: 8.5, s: [[[8.2, 2], [4.4, 0], [0.8, 2.2], [1.6, 5.4], [6.6, 7.6], [8.4, 10.8], [5, 14], [0, 12.2]]] },
  O: { w: 11, s: [[[5.8, 0], [3, 0.7], [0.8, 3.4], [0, 7], [0.8, 10.8], [3, 13.4], [5.6, 14], [8.4, 13.2], [10.4, 10.6], [11, 7], [10.2, 3.2], [8, 0.8], [5.2, 0]]] },
  U: { w: 10, s: [[[0, 0], [0.4, 9], [2.4, 13.2], [5.4, 14], [8.6, 12.8], [10, 9], [10, 0]]] },
  B: { w: 9, s: [[[0, 0.2], [0.2, 14]], [[0.2, 0.3], [6, 0.4], [7.8, 3.4], [5.8, 6.3], [0.4, 6.6]], [[5, 6.5], [9, 9.8], [6.4, 13.6], [0.2, 13.9]]] },
  K: { w: 9, s: [[[0, 0], [0.2, 14]], [[8.6, 0], [0.6, 8]], [[3, 5.8], [9, 14]]] },
  5: { w: 8, s: [[[7.4, 0], [1, 0.4]], [[1, 0.4], [0.4, 5.8]], [[0.4, 5.8], [5, 5], [8.2, 9], [5.4, 13.6], [0, 12.6]]] },
  6: { w: 8.5, s: [[[7, 0.2], [2.4, 3.6], [0.2, 9], [2.4, 13.6], [6.4, 13.4], [8.4, 9.8], [5.6, 6.8], [1, 8.8]]] },
  7: { w: 8.5, s: [[[0, 0.4], [8.4, 0]], [[8.4, 0], [4.6, 6.6], [3, 14]]] },
  ",": { w: 3, s: [[[1.8, 12.6], [0.4, 17]]] },
  ".": { w: 3, s: [[[1.2, 13], [1.6, 13.2]]] },
  "!": { w: 3, s: [[[2, 0], [1.4, 9]], [[1.2, 13.4], [1.3, 13.6]]] },
};

export function letters(k: Inker, text: string, cx: number, y: number, size: number, w: number, ink: Ink) {
  const s = size / 14, gap = 3.4;
  const total = [...text].reduce((n, ch) => n + GLYPHS[ch]!.w + gap, -gap) * s;
  let x = cx - total / 2;
  for (const ch of text) {
    const g = GLYPHS[ch]!;
    const dy = (rnd() - 0.5) * 3, lean = (rnd() - 0.5) * 0.1;
    for (const run of g.s) k.stroke(run.map(([px, py]) => [x + px * s - (py - 7) * s * lean, y + py * s + dy, w] as Pt), { ink, rough: 0.1 });
    x += (g.w + gap) * s;
  }
}

/** A speech bubble: its outline, and one or more lines of [text, centre x, top, size]. */
export function bubble(k: Inker, o: Outline, lines: [string, number, number, number][], line = 5.5) {
  k.flat(o, PAPER);
  for (const run of o) k.stroke(run.map((p) => [p[0], p[1], line] as Pt));
  for (const [text, x, y, size] of lines) letters(k, text, x, y, size, size * 0.163, BLUE);
}

export function title(k: Inker, text: string, panel: Ink, fill: Ink) {
  k.flat(box(52, TITLE_Y, 646, 948 - TITLE_Y), panel);
  k.key.font = k.flats.font = FONT;
  // A short name gets bigger letters, so it still fills the panel.
  const natural = [...text].reduce((w, ch) => w + (ch === " " ? 20 : k.key.measureText(ch).width * 0.86 + 4), 0);
  const big = Math.min(1.5, Math.max(1, 400 / natural)), tall = 1 + (big - 1) * 0.55;
  const sx = 0.86 * big, gap = 4 + 26 * (big - 1);
  const widths = [...text].map((ch) => (ch === " " ? 20 : k.key.measureText(ch).width * sx + gap));
  const total = widths.reduce((a, b) => a + b, -gap);
  // Three passes over the word, so a letter's drop never covers its neighbour.
  const each = (fn: (ch: string, c: (f: (c: CanvasRenderingContext2D) => void) => void) => void) => {
    let x = 375 - total / 2;
    [...text].forEach((ch, i) => {
      const cx = x + widths[i]! / 2, u = (cx - 375) / (total / 2);
      k.within((both) => {
        both((c) => {
          c.translate(cx, 906 + 32 * (tall - 1) - 9 * (1 - u * u)); // a slight arch
          c.rotate(u * 0.035 + [0.02, -0.03, 0.01, -0.015][i % 4]!);
          c.scale(sx, (1.12 + 0.05 * (i % 2)) * tall);
          c.textAlign = "center";
        });
        fn(ch, both);
      });
      x += widths[i]!;
    });
  };
  each((ch) => {
    k.key.lineWidth = 15 / tall;
    for (let d = 0; d <= 9; d += 1.5) k.key.strokeText(ch, d * 0.8, d), k.key.fillText(ch, d * 0.8, d);
  });
  each((ch) => {
    k.key.globalCompositeOperation = "destination-out";
    k.key.fillText(ch, 0, 0);
    k.flats.fillStyle = css(fill);
    k.flats.fillText(ch, 0, 0);
  });
}

/** Ink one card: paper, flat background, the character, then the ruled frame. */
export function drawCard(card: Card, key: CanvasRenderingContext2D, flats: CanvasRenderingContext2D) {
  reseed(9);
  const k = new Inker(key, flats);
  k.flats.fillStyle = css(PAPER);
  k.flats.fillRect(0, 0, CARD.w, CARD.h);
  k.clip(PANEL, () => card.draw(k));
  rule(k, [[52, 52], [698, 52], [698, 948], [52, 948], [52, 52]], 8);
  rule(k, [[52, TITLE_Y], [698, TITLE_Y]], 7);
}
