// The book's content: four spreads that tell a garden from bare earth to
// harvest. Each spread is a page painting plus a list of die-cut pieces,
// and each piece says which mechanism carries it (see folds.ts).

import { bump, circle, rect, silhouette, spike, type Rings, type V2 } from "./card.ts";
import { Painter, tone } from "./art.ts";
import type { ParallelFold, VFold } from "./folds.ts";

export const PAGE_W = 1.05; // spine → fore-edge
export const PAGE_H = 1.5; // along the spine
const deg = Math.PI / 180;

export type Bed = ParallelFold & { z0: number; z1: number };

export type Mount =
  | { kind: "vfold"; v: VFold; z: number; onBed?: boolean }
  | { kind: "bedTop" }
  | { kind: "bedWall"; side: 1 | -1 };

export type PieceDef = {
  name: string;
  rings: Rings;
  art: (p: Painter) => void;
  back?: string; // plain colour on the back; omit to show the art on both sides
  hero?: boolean; // the V-fold the pipeline graph reports on
  mount: Mount;
};

export type SpreadDef = {
  title: string;
  bed?: Bed;
  pieces: PieceDef[];
  page: (p: Painter) => void; // draws both pages, x ∈ [-W, W], v = -z
};

// ---------------------------------------------------------------------------
// Palette
// ---------------------------------------------------------------------------
const C = {
  paper: "#f4efe4",
  ink: "#3b2a1e",
  soil: "#5e3d27",
  soilDark: "#3d2617",
  soilLight: "#86593a",
  plank: "#b98049",
  plankDark: "#8b5a2f",
  grass: "#9cbc64",
  grassDark: "#6f9945",
  meadow: "#b9cf7d",
  sky: "#bcd9df",
  skyDeep: "#8fbfcb",
  cloud: "#fbf6ea",
  sun: "#f1b23a",
  hill: "#8fb35a",
  hillFar: "#a9c690",
  carrot: "#e8742a",
  carrotDark: "#c3541a",
  leaf: "#5c9a39",
  leafDark: "#3f7a2a",
  wood: "#c9a26b",
  tomato: "#d9452b",
  shed: "#b5523b",
  flower: "#f3d36b",
  pink: "#e79aa8",
};

// ---------------------------------------------------------------------------
// Shared pieces: the raised bed (a parallel fold)
// ---------------------------------------------------------------------------

function bedPieces(bed: Bed, soil: (p: Painter) => void): PieceDef[] {
  const lip = 0.01;
  const wall = (side: 1 | -1): PieceDef => {
    // Right wall's u runs along -z, left wall's along +z (see parallelBases).
    const u0 = side > 0 ? -bed.z1 : bed.z0;
    const u1 = side > 0 ? -bed.z0 : bed.z1;
    const r = rect(u0, 0, u1, bed.h);
    return {
      name: side > 0 ? "Bed wall R" : "Bed wall L",
      rings: [r],
      back: C.plankDark,
      mount: { kind: "bedWall", side },
      art: (p) => {
        const boards = 2;
        for (let i = 0; i < boards; i++) {
          const v0 = (bed.h / boards) * i, v1 = (bed.h / boards) * (i + 1);
          const b = p.path(rect(u0, v0, u1, v1));
          p.gouache(b, tone(C.plank, p.r(-0.04, 0.03)), { strokes: 260, size: 0.05, angle: 0, vary: 0.07, rim: 0.01, box: [u0, v0, u1, v1] });
          // wood grain
          for (let g = 0; g < 6; g++) {
            const v = p.r(v0 + 0.006, v1 - 0.006);
            const pts: V2[] = [];
            for (let u = u0; u <= u1; u += 0.02) pts.push([u, v + Math.sin(u * 9 + g) * 0.004]);
            p.pencil(pts, C.plankDark, 0.0025, false, 0.35);
          }
          p.pencil([[u0, v1], [u1, v1]], C.ink, 0.004, false, 0.6);
          for (const u of [u0 + 0.03, u1 - 0.03]) p.fill(p.ellipse(u, (v0 + v1) / 2, 0.006, 0.006), "#4a3a2c", 0.8);
        }
      },
    };
  };
  const top: PieceDef = {
    name: "Bed soil",
    rings: [rect(-bed.d - lip, -bed.z1, bed.d + lip, -bed.z0)],
    back: C.plankDark,
    mount: { kind: "bedTop" },
    art: (p) => {
      const box: [number, number, number, number] = [-bed.d - lip, -bed.z1, bed.d + lip, -bed.z0];
      const r = p.path(rect(...box));
      p.gouache(r, C.soil, { strokes: 1400, size: 0.018, vary: 0.06, rim: 0.02, box });
      p.speckle(box, [C.soilDark, C.soilLight, "#a07a5a", "#2e1c10"], 1800, 0.0035, 0.75);
      // Timber edging printed round the rim.
      p.ctx.save();
      p.ctx.lineWidth = lip * 1.6;
      p.ctx.strokeStyle = C.plank;
      p.ctx.strokeRect(box[0], box[1], box[2] - box[0], box[3] - box[1]);
      p.ctx.restore();
      p.outline(p.path(rect(box[0] + lip * 0.8, box[1] + lip * 0.8, box[2] - lip * 0.8, box[3] - lip * 0.8)), C.ink, 0.004, 0.5);
      soil(p);
    },
  };
  return [wall(1), wall(-1), top];
}

/** Furrows: ridges running along the spine, light on top, dark in the trough. */
function furrows(bed: Bed, n: number, seedLines = true) {
  return (p: Painter) => {
    for (let i = 0; i < n; i++) {
      const u = -bed.d + ((i + 0.5) / n) * bed.d * 2;
      const ridge: V2[] = [], trough: V2[] = [];
      for (let v = -bed.z1 + 0.04; v <= -bed.z0 - 0.04; v += 0.02) {
        ridge.push([u + Math.sin(v * 20 + i) * 0.004, v]);
        trough.push([u + bed.d / n + Math.sin(v * 17 + i) * 0.004, v]);
      }
      p.pencil(ridge, C.soilLight, 0.012, false, 0.55);
      p.pencil(trough, C.soilDark, 0.01, false, 0.5);
      if (seedLines) p.speckle([u - 0.01, -bed.z1 + 0.05, u + 0.01, -bed.z0 - 0.05], ["#e8d7b0"], 10, 0.004, 0.8);
    }
  };
}

// ---------------------------------------------------------------------------
// Page paintings
// ---------------------------------------------------------------------------

const W = PAGE_W, H = PAGE_H;

function pageBase(p: Painter, ground: string, seed = 0) {
  // Paper, a painted meadow under the pop-up, and a frame line per page.
  const { ctx } = p;
  ctx.fillStyle = C.paper;
  ctx.fillRect(-W, -H / 2, 2 * W, H);
  const meadow: V2[] = [];
  for (let i = 0; i <= 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    const r = 1 + 0.05 * Math.sin(a * 5 + seed) + 0.03 * Math.sin(a * 11 + seed * 2);
    meadow.push([Math.cos(a) * 0.86 * r, 0.06 + Math.sin(a) * 0.6 * r]);
  }
  p.gouache(p.path(meadow), ground, { strokes: 1600, size: 0.035, vary: 0.07, rim: 0.025, box: [-W, -H / 2, W, H / 2] });
  // grass tufts
  for (let i = 0; i < 160; i++) {
    const a = p.r(0, Math.PI * 2), r = Math.sqrt(p.r(0.1, 1));
    const x = Math.cos(a) * 0.82 * r, v = 0.06 + Math.sin(a) * 0.56 * r;
    for (let k = -1; k <= 1; k++) p.pencil([[x, v], [x + k * 0.008 + p.r(-0.004, 0.004), v + 0.022]], C.grassDark, 0.003, false, 0.6);
  }
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 0.003;
    const x0 = side < 0 ? -W + 0.06 : 0.06, x1 = side < 0 ? -0.06 : W - 0.06;
    ctx.strokeRect(x0, -H / 2 + 0.06, x1 - x0, H - 0.12);
    ctx.restore();
  }
}

function flowers(p: Painter, n: number, box: [number, number, number, number], colors = [C.flower, C.pink, "#ffffff"]) {
  for (let i = 0; i < n; i++) {
    const x = p.r(box[0], box[2]), v = p.r(box[1], box[3]);
    p.pencil([[x, v - 0.03], [x, v]], C.grassDark, 0.003, false, 0.7);
    const c = colors[i % colors.length]!;
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      p.fill(p.ellipse(x + Math.cos(a) * 0.008, v + Math.sin(a) * 0.008, 0.007, 0.007), c, 0.95);
    }
    p.fill(p.ellipse(x, v, 0.005, 0.005), "#c9772d");
  }
}

function story(p: Painter, n: number, title: string, lines: string[]) {
  const x = -W + 0.14;
  let v = -H / 2 + 0.36;
  p.text(`${n}.`, x, v + 0.07, 0.06, C.carrotDark, undefined, "left", "700");
  p.text(title, x + 0.08, v + 0.07, 0.05, C.ink, undefined, "left", "700");
  for (const line of lines) {
    v -= 0.055;
    p.text(line, x, v + 0.04, 0.034, C.ink, undefined, "left", "400");
  }
  p.text(String(n * 2), -W + 0.1, -H / 2 + 0.1, 0.028, C.ink, undefined, "left", "400");
  p.text(String(n * 2 + 1), W - 0.1, -H / 2 + 0.1, 0.028, C.ink, undefined, "right", "400");
}

function spade(p: Painter, x: number, v: number, s: number, rot: number) {
  const { ctx } = p;
  ctx.save();
  ctx.translate(x, v);
  ctx.rotate(rot);
  ctx.scale(s, s);
  p.gouache(p.path(rect(-0.012, 0, 0.012, 0.28)), C.wood, { strokes: 40, size: 0.03, rim: 0.004, box: [-0.02, 0, 0.02, 0.3] });
  p.gouache(p.path(rect(-0.05, 0.28, 0.05, 0.31)), C.wood, { strokes: 10, size: 0.02, rim: 0.004 });
  const blade: V2[] = [[-0.06, 0], [0.06, 0], [0.065, -0.13], [0, -0.18], [-0.065, -0.13]];
  p.gouache(p.path(blade), "#9aa3a6", { strokes: 60, size: 0.03, rim: 0.006, box: [-0.07, -0.2, 0.07, 0] });
  p.outline(p.path(blade), C.ink, 0.004, 0.6);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Backdrops (V-folds behind the bed)
// ---------------------------------------------------------------------------

function skyPanel(name: string, z: number, half: number, height: number, paint: (p: Painter, f: (u: number) => number) => void, seed: number): PieceDef {
  const f = (u: number) =>
    height + 0.025 * Math.sin(u * 23 + seed) + 0.03 * bump(u, -0.5 * half, 0.25) + 0.05 * bump(u, 0.55 * half, 0.16) - 0.16 * (Math.abs(u) / half) ** 3;
  const outline = silhouette(-half, half, f, 200);
  return {
    name,
    rings: [outline],
    back: "#e9e1cf",
    mount: { kind: "vfold", v: { alpha: 62 * deg, beta: 90 * deg, s: -1 }, z },
    art: (p) => {
      const box: [number, number, number, number] = [-half, 0, half, height + 0.1];
      p.gouache(p.path(outline), C.sky, { strokes: 700, size: 0.05, angle: 0, vary: 0.05, rim: 0.03, box });
      paint(p, f);
    },
  };
}

function clouds(p: Painter, list: [number, number, number][]) {
  for (const [u, v, s] of list) {
    const pth = new Path2D();
    for (const [du, dv, r] of [[-0.05, 0, 0.035], [0, 0.015, 0.045], [0.05, 0, 0.035], [0.015, -0.012, 0.03]] as const)
      pth.ellipse(u + du * s * 1.6, v + dv * s * 1.6, r * s * 1.6, r * s * 1.25, 0, 0, Math.PI * 2);
    p.gouache(pth, C.cloud, { strokes: 60, size: 0.02, vary: 0.03, rim: 0.006, box: [u - 0.15, v - 0.1, u + 0.15, v + 0.1] });
  }
}

function hills(p: Painter, half: number, base: number, color: string, seed: number, amp = 0.06) {
  const pts: V2[] = [[-half - 0.1, -0.01]];
  for (let u = -half - 0.1; u <= half + 0.1; u += 0.02) pts.push([u, base + amp * Math.sin(u * 4.2 + seed) + amp * 0.5 * Math.sin(u * 9 + seed * 3)]);
  pts.push([half + 0.1, -0.01]);
  p.gouache(p.path(pts), color, { strokes: 400, size: 0.04, vary: 0.06, rim: 0.02, box: [-half - 0.1, 0, half + 0.1, base + amp * 2] });
}

function shed(p: Painter, u: number, s: number) {
  const body = p.path(rect(u - 0.07 * s, 0, u + 0.07 * s, 0.1 * s));
  p.gouache(body, C.shed, { strokes: 60, size: 0.02, rim: 0.008, box: [u - 0.1, 0, u + 0.1, 0.2] });
  const roof: V2[] = [[u - 0.09 * s, 0.095 * s], [u + 0.09 * s, 0.095 * s], [u, 0.16 * s]];
  p.gouache(p.path(roof), "#6b4a3a", { strokes: 30, size: 0.02, rim: 0.006, box: [u - 0.1, 0.09, u + 0.1, 0.2] });
  p.gouache(p.path(rect(u - 0.018 * s, 0, u + 0.018 * s, 0.06 * s)), "#5a3a2a", { strokes: 10, rim: 0.003 });
  p.outline(body, C.ink, 0.003, 0.5);
}

function tree(p: Painter, u: number, s: number) {
  p.gouache(p.path(rect(u - 0.012 * s, 0, u + 0.012 * s, 0.12 * s)), "#7a5232", { strokes: 20, rim: 0.003 });
  const crown = new Path2D();
  crown.ellipse(u, 0.17 * s, 0.07 * s, 0.075 * s, 0, 0, Math.PI * 2);
  crown.ellipse(u - 0.04 * s, 0.13 * s, 0.045 * s, 0.045 * s, 0, 0, Math.PI * 2);
  crown.ellipse(u + 0.045 * s, 0.135 * s, 0.045 * s, 0.045 * s, 0, 0, Math.PI * 2);
  p.gouache(crown, "#6a9c45", { strokes: 120, size: 0.02, rim: 0.01, box: [u - 0.15, 0.05, u + 0.15, 0.3] });
}

// ---------------------------------------------------------------------------
// Plants
// ---------------------------------------------------------------------------

/** One fan of pointed leaves, as a function of u (for silhouettes). */
const tuft = (u: number, c: number, w: number, h: number) =>
  Math.max(spike(u, c, w) * h, spike(u, c - w * 0.45, w * 0.55) * h * 0.75, spike(u, c + w * 0.45, w * 0.55) * h * 0.75);

function paintTuft(p: Painter, c: number, w: number, h: number, base = 0, color = C.leaf) {
  for (const [dc, dw, dh] of [[0, 1, 1], [-0.45, 0.55, 0.75], [0.45, 0.55, 0.75]] as const) {
    const cc = c + dc * w, ww = w * dw, hh = h * dh;
    const leaf: V2[] = [[cc - ww * 0.9, base], [cc - ww * 0.3, base + hh * 0.45], [cc, base + hh], [cc + ww * 0.3, base + hh * 0.45], [cc + ww * 0.9, base]];
    p.gouache(p.path(leaf), tone(color, p.r(-0.04, 0.05)), { strokes: 30, size: 0.015, vary: 0.08, rim: 0.006, box: [cc - ww, base, cc + ww, base + hh] });
    p.pencil([[cc, base], [cc, base + hh * 0.9]], C.leafDark, 0.0025, false, 0.6);
  }
}

function rowPiece(name: string, z: number, alpha: number, len: number, plant: "sprout" | "carrot" | "lettuce", seed: number, onBed = true, s: 1 | -1 = 1): PieceDef {
  const n = Math.max(3, Math.round(len / 0.085));
  const spots = Array.from({ length: n * 2 }, (_, i) => {
    const k = i - n + 0.5;
    return (k / n) * len * 0.94;
  });
  const h = plant === "sprout" ? 0.075 : plant === "carrot" ? 0.11 : 0.07;
  const w = plant === "sprout" ? 0.026 : plant === "carrot" ? 0.03 : 0.04;
  const base = plant === "carrot" ? 0.03 : 0.012;
  const f = (u: number) => {
    let m = base + 0.004 * Math.sin(u * 60 + seed);
    for (const c of spots) {
      const hh = h * (0.85 + 0.3 * Math.sin(c * 37 + seed));
      m = Math.max(m, plant === "lettuce" ? base + bump(u, c, w) * hh : base + tuft(u, c, w, hh));
    }
    return m;
  };
  const outline = silhouette(-len, len, f, Math.round(len * 500));
  return {
    name,
    rings: [outline],
    mount: { kind: "vfold", v: { alpha, beta: 90 * deg, s }, z, onBed },
    art: (p) => {
      p.ctx.save();
      p.ctx.clip(p.path(outline));
      p.gouache(p.path(rect(-len, 0, len, base + 0.006)), C.soilDark, { strokes: 80, size: 0.02, rim: 0, box: [-len, 0, len, base] });
      for (const c of spots) {
        const hh = h * (0.85 + 0.3 * Math.sin(c * 37 + seed));
        if (plant === "carrot") {
          p.fill(p.ellipse(c, base, w * 0.55, 0.018), C.carrot);
          paintTuft(p, c, w, hh, base);
        } else if (plant === "lettuce") {
          const head = new Path2D();
          head.ellipse(c, base, w * 0.95, hh, 0, 0, Math.PI);
          p.gouache(head, "#86c05a", { strokes: 30, size: 0.015, rim: 0.008, box: [c - w, base, c + w, base + hh] });
          for (let k = -2; k <= 2; k++) p.pencil([[c, base], [c + k * w * 0.35, base + hh * (0.9 - Math.abs(k) * 0.15)]], C.leafDark, 0.0025, false, 0.5);
        } else {
          paintTuft(p, c, w, hh, base, "#79b346");
        }
      }
      p.ctx.restore();
    },
  };
}

// ---------------------------------------------------------------------------
// The four spreads
// ---------------------------------------------------------------------------

const bed1: Bed = { d: 0.4, h: 0.15, z0: -0.32, z1: 0.42 };
const bed2: Bed = { d: 0.42, h: 0.13, z0: -0.34, z1: 0.42 };
const bed3: Bed = { d: 0.4, h: 0.12, z0: -0.5, z1: 0.0 };
const bed4: Bed = { d: 0.4, h: 0.12, z0: -0.3, z1: 0.44 };

function sign(): PieceDef {
  const outline: V2[] = [
    [-0.12, 0], [0.12, 0], [0.12, 0.03], [0.015, 0.03], [0.015, 0.08], [0.13, 0.08], [0.13, 0.17], [-0.13, 0.17], [-0.13, 0.08], [-0.015, 0.08], [-0.015, 0.03], [-0.12, 0.03],
  ];
  return {
    name: "Sign",
    rings: [outline],
    back: C.plankDark,
    mount: { kind: "vfold", v: { alpha: 70 * deg, beta: 90 * deg, s: -1 }, z: 0.62 },
    art: (p) => {
      p.gouache(p.path(outline), C.wood, { strokes: 120, size: 0.03, angle: 0, rim: 0.008, box: [-0.13, 0, 0.13, 0.17] });
      p.text("PLOT 4", 0, 0.105, 0.045, C.ink, "Fraunces, Georgia, serif", "center", "800");
      p.outline(p.path(outline), C.ink, 0.003, 0.5);
    },
  };
}

function bigCarrot(): PieceDef {
  // Drawn as one polygon: a mound of soil, the orange shoulder breaking
  // through it, and a fan of fronds. Tips are listed right to left.
  const tips: V2[] = [[0.2, 0.3], [0.13, 0.43], [0.05, 0.52], [-0.035, 0.5], [-0.11, 0.45], [-0.19, 0.33]];
  const root = (t: number): V2 => [0.1 * Math.cos(t), 0.04 + 0.13 * Math.sin(t)];
  const S = 1.15; // printed at 115%
  const outline: V2[] = [[-0.22, 0], [0.22, 0], [0.2, 0.035], [0.12, 0.06]];
  for (let t = 0.35; t <= 1.2; t += 0.17) outline.push(root(t));
  tips.forEach((tip, i) => {
    outline.push(tip);
    const next = tips[i + 1];
    if (next) outline.push([((tip[0] + next[0]) / 2) * 0.35, 0.2 + 0.03 * Math.abs(i - 2.5)]);
  });
  for (let t = Math.PI - 1.2; t <= Math.PI - 0.35 + 1e-6; t += 0.17) outline.push(root(t));
  outline.push([-0.12, 0.06], [-0.2, 0.035]);
  for (const pt of outline) (pt[0] *= S), (pt[1] *= S);
  return {
    name: "Giant carrot",
    hero: true,
    rings: [outline],
    back: "#e2d6bb",
    mount: { kind: "vfold", v: { alpha: 68 * deg, beta: 90 * deg, s: -1 }, z: 0.17 },
    art: (p) => {
      p.ctx.save();
      p.ctx.clip(p.path(outline));
      p.ctx.scale(S, S);
      // fronds: a leaf from the crown to each tip, with feathery side veins
      tips.forEach(([tu, tv], i) => {
        const leaf: V2[] = [[tu * 0.15 - 0.03, 0.15], [tu * 0.55 - 0.035, (tv + 0.15) / 2], [tu, tv], [tu * 0.55 + 0.035, (tv + 0.15) / 2], [tu * 0.15 + 0.03, 0.15]];
        p.gouache(p.path(leaf), tone(C.leaf, ((i * 37) % 7) / 70 - 0.04), { strokes: 70, size: 0.02, rim: 0.01, box: [-0.25, 0.1, 0.25, 0.55] });
        p.pencil([[tu * 0.1, 0.14], [tu * 0.55, (tv + 0.15) / 2], [tu, tv - 0.01]], C.leafDark, 0.004, false, 0.75);
        for (let k = 0.3; k < 0.92; k += 0.13) {
          const v = 0.15 + (tv - 0.15) * k, cu = tu * 0.1 + (tu - tu * 0.1) * k;
          p.pencil([[cu, v], [cu - 0.028, v + 0.022]], C.leafDark, 0.0025, false, 0.5);
          p.pencil([[cu, v], [cu + 0.028, v + 0.022]], C.leafDark, 0.0025, false, 0.5);
        }
      });
      // shoulder
      const shoulder = p.ellipse(0, 0.04, 0.1, 0.13);
      p.gouache(shoulder, C.carrot, { strokes: 160, size: 0.02, angle: 0, vary: 0.06, rim: 0.016, box: [-0.1, 0, 0.1, 0.17] });
      for (let i = 0; i < 5; i++) {
        const v = 0.07 + i * 0.02;
        const half = 0.1 * Math.sqrt(Math.max(0, 1 - ((v - 0.04) / 0.13) ** 2));
        p.pencil([[-half, v], [-half * 0.45, v + 0.003]], C.carrotDark, 0.003, false, 0.7);
        p.pencil([[half * 0.45, v - 0.004], [half, v - 0.002]], C.carrotDark, 0.003, false, 0.7);
      }
      // the mound of soil it's pushing up
      const mound = p.path([[-0.23, -0.01], [0.23, -0.01], [0.2, 0.035], [0.1, 0.07], [0, 0.075], [-0.1, 0.07], [-0.2, 0.035]]);
      p.gouache(mound, C.soil, { strokes: 120, size: 0.015, rim: 0.008, box: [-0.23, 0, 0.23, 0.08] });
      p.speckle([-0.2, 0, 0.2, 0.06], [C.soilDark, C.soilLight], 120, 0.004, 0.8);
      p.ctx.restore();
      p.outline(p.path(outline), C.ink, 0.003, 0.4);
    },
  };
}

function trellis(): PieceDef {
  const half = 0.5, top = 0.6, base = 0.0, frame = 0.035, post = 0.022;
  const outer = silhouette(-half, half, (u) => top + 0.04 * bump(u, 0, 0.18) - 0.03 * (Math.abs(u) / half) ** 2, 120);
  // Diamond lattice holes, never crossing the crease post at u = 0.
  const holes: V2[][] = [];
  const cell = 0.085;
  for (let side = -1; side <= 1; side += 2) {
    for (let i = 0; i < 5; i++) for (let j = 0; j < 6; j++) {
      const cu = side * (post + frame * 0.3 + cell * 0.5 + i * cell * 1.0);
      const cv = 0.08 + frame + cell * 0.5 + j * cell * 0.86;
      const r = cell * 0.4;
      if (Math.abs(cu) + r > half - frame || cv + r > top - 0.07 - 0.03 * (Math.abs(cu) / half) ** 2) continue;
      holes.push([[cu, cv - r], [cu + r, cv], [cu, cv + r], [cu - r, cv]]);
    }
  }
  return {
    name: "Trellis",
    hero: true,
    rings: [outer, ...holes],
    back: C.wood,
    mount: { kind: "vfold", v: { alpha: 76 * deg, beta: 90 * deg, s: -1 }, z: -0.36 },
    art: (p) => {
      const box: [number, number, number, number] = [-half, 0, half, top + 0.05];
      const all = p.path([outer, ...holes]);
      p.gouache(all, C.wood, { strokes: 500, size: 0.03, vary: 0.06, rim: 0.012, box, rule: "evenodd" });
      for (const h of holes) p.outline(p.path(h), "#8a6a40", 0.006, 0.6);
      p.ctx.save();
      p.ctx.clip(all, "evenodd");
      // Bean vines climbing from the base, wandering through the lattice.
      for (let k = 0; k < 6; k++) {
        const u0 = -0.42 + k * 0.17;
        const pts: V2[] = [];
        for (let v = 0; v <= top; v += 0.01) pts.push([u0 + 0.05 * Math.sin(v * 14 + k * 1.7), v]);
        p.pencil(pts, C.leafDark, 0.007, false, 0.9);
        for (let i = 3; i < pts.length; i += 5) {
          const [u, v] = pts[i]!;
          const dir = i % 10 < 5 ? 1 : -1;
          const leaf = new Path2D();
          leaf.ellipse(u + dir * 0.02, v, 0.022, 0.012, dir * 0.5, 0, Math.PI * 2);
          p.gouache(leaf, tone(C.leaf, p.r(-0.05, 0.06)), { strokes: 8, size: 0.01, rim: 0.004, box: [u - 0.05, v - 0.03, u + 0.05, v + 0.03] });
          if (i % 15 === 3 && v < top - 0.08) {
            const pod = new Path2D();
            pod.ellipse(u - dir * 0.012, v - 0.03, 0.006, 0.03, 0, 0, Math.PI * 2);
            p.fill(pod, "#7ab84e");
          }
          if (i % 20 === 8 && v > 0.1) p.gouache(p.ellipse(u + dir * 0.01, v - 0.015, 0.016, 0.016), C.tomato, { strokes: 6, size: 0.008, rim: 0.004, box: [u - 0.03, v - 0.04, u + 0.03, v] });
        }
      }
      p.ctx.restore();
      p.outline(all, C.ink, 0.003, 0.4);
    },
  };
}

export const SPREADS: SpreadDef[] = [
  {
    title: "The plot",
    bed: bed1,
    pieces: [
      ...bedPieces(bed1, furrows(bed1, 5, false)),
      skyPanel("Sky", -0.42, 0.84, 0.5, (p, f) => {
        p.gouache(p.ellipse(0.46, 0.44, 0.075, 0.075), C.sun, { strokes: 60, size: 0.02, rim: 0.01, box: [0.38, 0.36, 0.54, 0.52] });
        clouds(p, [[-0.45, 0.42, 0.8], [0.1, 0.46, 0.6]]);
        hills(p, 0.84, 0.2, C.hillFar, 1, 0.05);
        tree(p, -0.55, 1.1);
        shed(p, 0.5, 1.2);
        hills(p, 0.84, 0.08, C.hill, 4, 0.04);
        p.outline(p.path(silhouette(-0.84, 0.84, f, 200)), C.ink, 0.004, 0.4);
      }, 1),
      { ...sign(), hero: true },
    ],
    page: (p) => {
      pageBase(p, C.meadow, 1);
      flowers(p, 26, [-0.85, -0.55, 0.85, -0.42]);
      spade(p, 0.72, -0.35, 1, -0.4);
      story(p, 1, "The plot", ["In spring there was only a", "patch of earth behind the shed,", "turned over and raked smooth."]);
    },
  },
  {
    title: "Seeds in rows",
    bed: bed2,
    pieces: [
      ...bedPieces(bed2, furrows(bed2, 6)),
      rowPiece("Row inner", -0.3, 13 * deg, 0.6, "sprout", 1),
      { ...rowPiece("Row outer", -0.27, 30 * deg, 0.62, "sprout", 2), hero: true },
      skyPanel("Fence", -0.44, 0.84, 0.36, (p, f) => {
        clouds(p, [[-0.3, 0.3, 0.6], [0.45, 0.28, 0.5]]);
        hills(p, 0.84, 0.13, C.hillFar, 2, 0.04);
        // picket fence
        for (let u = -0.8; u <= 0.8; u += 0.07) {
          const pk: V2[] = [[u - 0.02, 0], [u + 0.02, 0], [u + 0.02, 0.17], [u, 0.2], [u - 0.02, 0.17]];
          p.gouache(p.path(pk), "#f3ead6", { strokes: 10, size: 0.01, rim: 0.004, box: [u - 0.03, 0, u + 0.03, 0.2] });
          p.outline(p.path(pk), C.ink, 0.0025, 0.5);
        }
        p.gouache(p.path(rect(-0.84, 0.06, 0.84, 0.085)), "#efe4cc", { strokes: 40, rim: 0.004, box: [-0.84, 0.06, 0.84, 0.09] });
        p.gouache(p.path(rect(-0.84, 0.13, 0.84, 0.15)), "#efe4cc", { strokes: 40, rim: 0.004, box: [-0.84, 0.12, 0.84, 0.16] });
        p.outline(p.path(silhouette(-0.84, 0.84, f, 200)), C.ink, 0.004, 0.4);
      }, 3),
    ],
    page: (p) => {
      pageBase(p, C.meadow, 2);
      flowers(p, 20, [-0.85, -0.55, 0.85, -0.42]);
      // a seed packet
      p.ctx.save();
      p.ctx.translate(0.7, -0.4);
      p.ctx.rotate(0.2);
      const pk = p.path(rect(-0.08, -0.11, 0.08, 0.11));
      p.gouache(pk, "#efe2c0", { strokes: 30, rim: 0.006, box: [-0.1, -0.12, 0.1, 0.12] });
      p.fill(p.ellipse(0, 0.0, 0.03, 0.06, 0.3), C.carrot);
      p.text("SEEDS", 0, -0.085, 0.03, C.ink, undefined, "center", "800");
      p.outline(pk, C.ink, 0.003, 0.6);
      p.ctx.restore();
      story(p, 2, "Seeds in rows", ["Seeds went in a finger deep,", "in rows as straight as string,", "and the rain did the rest."]);
    },
  },
  {
    title: "Carrots",
    bed: bed3,
    pieces: [
      ...bedPieces(bed3, furrows(bed3, 5, false)),
      rowPiece("Carrot row A", -0.46, 18 * deg, 0.5, "carrot", 4),
      rowPiece("Carrot row B", -0.42, 36 * deg, 0.5, "carrot", 5),
      bigCarrot(),
      skyPanel("Burrow hill", -0.58, 0.8, 0.3, (p, f) => {
        hills(p, 0.8, 0.16, C.hill, 5, 0.05);
        // a rabbit peeking over the hill
        const r = (u: number, v: number) => {
          p.gouache(p.ellipse(u, v, 0.05, 0.04), "#d8cbb3", { strokes: 30, rim: 0.006, box: [u - 0.06, v - 0.05, u + 0.06, v + 0.05] });
          for (const s of [-1, 1]) p.gouache(p.ellipse(u + s * 0.02, v + 0.07, 0.012, 0.045, s * 0.2), "#d8cbb3", { strokes: 10, rim: 0.004, box: [u - 0.05, v, u + 0.05, v + 0.13] });
          p.fill(p.ellipse(u - 0.018, v + 0.005, 0.005, 0.006), C.ink);
          p.fill(p.ellipse(u + 0.018, v + 0.005, 0.005, 0.006), C.ink);
          p.fill(p.ellipse(u, v - 0.012, 0.006, 0.004), C.pink);
        };
        r(-0.42, 0.2);
        clouds(p, [[0.35, 0.24, 0.5]]);
        p.outline(p.path(silhouette(-0.8, 0.8, f, 200)), C.ink, 0.004, 0.4);
      }, 5),
    ],
    page: (p) => {
      pageBase(p, C.meadow, 3);
      flowers(p, 16, [-0.85, -0.6, 0.85, -0.5]);
      // a harvested carrot printed flat on the right page
      p.ctx.save();
      p.ctx.translate(0.66, -0.4);
      p.ctx.rotate(-0.5);
      const root: V2[] = [[-0.04, 0], [0.04, 0], [0.006, -0.22], [-0.006, -0.22]];
      p.gouache(p.path(root), C.carrot, { strokes: 40, size: 0.02, rim: 0.008, box: [-0.05, -0.23, 0.05, 0] });
      paintTuft(p, 0, 0.04, 0.12, 0);
      p.ctx.restore();
      story(p, 3, "Carrots", ["Under the feathery tops,", "in the cool dark soil,", "the carrots grew fat and orange."]);
    },
  },
  {
    title: "The trellis",
    bed: bed4,
    pieces: [
      ...bedPieces(bed4, furrows(bed4, 4, false)),
      rowPiece("Lettuces", -0.26, 22 * deg, 0.58, "lettuce", 6),
      trellis(),
      skyPanel("Sunset", -0.5, 0.86, 0.66, (p, f) => {
        p.gouache(p.path(silhouette(-0.86, 0.86, (u) => f(u) * 0.55, 100)), "#f4c98a", { strokes: 200, size: 0.05, angle: 0, rim: 0, box: [-0.86, 0, 0.86, 0.4] });
        p.gouache(p.ellipse(-0.55, 0.42, 0.09, 0.09), C.sun, { strokes: 60, size: 0.02, rim: 0.01, box: [-0.65, 0.32, -0.45, 0.52] });
        clouds(p, [[0.5, 0.52, 0.6]]);
        hills(p, 0.86, 0.12, C.hillFar, 7, 0.05);
        p.outline(p.path(silhouette(-0.86, 0.86, f, 200)), C.ink, 0.004, 0.4);
      }, 7),
    ],
    page: (p) => {
      pageBase(p, C.meadow, 4);
      flowers(p, 30, [-0.85, -0.6, 0.85, -0.45]);
      // a basket of the harvest
      p.ctx.save();
      p.ctx.translate(0.68, -0.42);
      const basket = new Path2D();
      basket.ellipse(0, 0, 0.12, 0.07, 0, Math.PI, 0);
      basket.closePath();
      for (const [u, v, c] of [[-0.05, 0.02, C.tomato], [0.02, 0.03, C.tomato], [0.06, 0.01, "#7ab84e"], [-0.01, 0.045, C.carrot]] as const)
        p.gouache(p.ellipse(u, v, 0.035, 0.03), c, { strokes: 10, rim: 0.005, box: [u - 0.04, v - 0.04, u + 0.04, v + 0.04] });
      p.gouache(basket, "#c08a4a", { strokes: 60, size: 0.02, angle: 0, rim: 0.008, box: [-0.13, -0.08, 0.13, 0] });
      p.outline(basket, C.ink, 0.003, 0.6);
      p.ctx.restore();
      story(p, 4, "The trellis", ["By summer the beans had climbed", "the trellis toward the sun,", "and the little garden was full."]);
    },
  },
];

// ---------------------------------------------------------------------------
// Covers
// ---------------------------------------------------------------------------

/** Book cloth over board: a fine woven texture, title blocked in. */
export function coverArt(p: Painter, w: number, h: number, front: boolean) {
  const { ctx } = p;
  const cloth = "#4f6b3a";
  ctx.fillStyle = cloth;
  ctx.fillRect(0, -h / 2, w, h);
  // weave: fine crossing lines
  for (let i = 0; i < 900; i++) {
    const v = -h / 2 + (i / 900) * h;
    ctx.globalAlpha = 0.08 + p.r(0, 0.06);
    ctx.strokeStyle = i % 2 ? "#3d5530" : "#6a8a50";
    ctx.lineWidth = 0.0012;
    ctx.beginPath();
    ctx.moveTo(0, v);
    ctx.lineTo(w, v);
    ctx.stroke();
  }
  for (let i = 0; i < 650; i++) {
    const u = (i / 650) * w;
    ctx.globalAlpha = 0.06 + p.r(0, 0.05);
    ctx.strokeStyle = i % 2 ? "#3d5530" : "#6a8a50";
    ctx.beginPath();
    ctx.moveTo(u, -h / 2);
    ctx.lineTo(u, h / 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // spine shadow line (hinge groove)
  ctx.fillStyle = "rgba(0,0,0,0.18)";
  ctx.fillRect(0.06, -h / 2, 0.012, h);
  if (!front) {
    p.text("Design Daily · 2026-12-12", w / 2, -h / 2 + 0.12, 0.03, "#e9dcb8", undefined, "center", "500");
    return;
  }
  // printed label
  const lbl = p.path(rect(0.18, -0.38, w - 0.1, 0.5));
  p.gouache(lbl, "#f1e7cf", { strokes: 200, size: 0.03, vary: 0.03, rim: 0.012, box: [0.18, -0.38, w - 0.1, 0.5] });
  p.outline(lbl, "#c7b48a", 0.01, 0.8);
  const cu = (0.18 + w - 0.1) / 2;
  p.text("The Little", cu, 0.34, 0.075, C.ink, undefined, "center", "700");
  p.text("Garden", cu, 0.24, 0.11, C.carrotDark, undefined, "center", "800");
  p.text("a pop-up book", cu, 0.16, 0.035, C.ink, undefined, "center", "400");
  // carrot vignette
  ctx.save();
  ctx.translate(cu, -0.12);
  const root: V2[] = [[-0.06, 0.06], [0.06, 0.06], [0.008, -0.2], [-0.008, -0.2]];
  p.gouache(p.path(root), C.carrot, { strokes: 50, size: 0.02, rim: 0.01, box: [-0.07, -0.21, 0.07, 0.07] });
  paintTuft(p, 0, 0.05, 0.16, 0.06);
  ctx.restore();
  p.gouache(p.path(circle(0.24 + 0.02, 0.42, 0.025)), C.sun, { strokes: 10, rim: 0.004 });
}
