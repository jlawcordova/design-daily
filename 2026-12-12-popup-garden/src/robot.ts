// Book two: "Pip the Helper Robot", a bedtime-story pop-up book about what
// a robot is and how one is put together, for kids meeting their first
// robotics kit. Same engine and paper as the garden, but cosier: rounded
// shapes, warm evening light, contour-cut pieces with a sticker border, and
// crayon tooth over everything.

import { roundRect, silhouette, bump, type V2 } from "./card.ts";
import { Painter, contourCut, tone, tooth } from "./art.ts";
import { PAGE_H, PAGE_W, type Bed, type BookContent, type PieceDef, type SpreadDef } from "./content.ts";
import type { VFold } from "./folds.ts";

const deg = Math.PI / 180;
const W = PAGE_W, H = PAGE_H;

// ---------------------------------------------------------------------------
// Palette: a lamp-lit room at the end of the day
// ---------------------------------------------------------------------------
const C = {
  paper: "#f7efdf",
  ink: "#4a3426",
  cream: "#fbf5e8",
  peach: "#f2b8a0",
  coral: "#e48a6c",
  terracotta: "#cf7152",
  mustard: "#e9b949",
  honey: "#f3d58a",
  sage: "#9db58a",
  sageDark: "#6f8f62",
  sky: "#a9c8d8",
  dusk: "#6f86a8",
  night: "#3f4f6e",
  wood: "#c9915e",
  woodDark: "#9a6a43",
  floor: "#dcae7e",
  pink: "#eaa6a6",
  screen: "#2f4a57",
  glow: "#a6f0ff",
  slate: "#5c6577",
  steel: "#97a1b2",
  skin: "#f3cfb4",
  hair: "#f4f1ea",
  lilac: "#b9a6d3",
};

// ---------------------------------------------------------------------------
// Little drawing helpers (design units, v up)
// ---------------------------------------------------------------------------
function rr(p: Painter, u0: number, v0: number, u1: number, v1: number, r: number, color: string, o: { rim?: number; strokes?: number; line?: boolean } = {}) {
  const path = p.path(roundRect(u0, v0, u1, v1, r));
  p.gouache(path, color, { strokes: o.strokes ?? 50, size: Math.min(u1 - u0, v1 - v0) * 0.25, vary: 0.05, rim: o.rim ?? 0.008, box: [u0, v0, u1, v1] });
  if (o.line !== false) p.outline(path, C.ink, 0.0035, 0.55);
  return path;
}

function disc(p: Painter, u: number, v: number, r: number, color: string, line = true, ry = r) {
  const path = p.ellipse(u, v, r, ry);
  p.gouache(path, color, { strokes: 24, size: r * 0.5, vary: 0.05, rim: r * 0.25, box: [u - r, v - ry, u + r, v + ry] });
  if (line) p.outline(path, C.ink, 0.003, 0.5);
  return path;
}

function glow(p: Painter, u: number, v: number, r: number, color: string, alpha = 0.55) {
  const { ctx } = p;
  const g = ctx.createRadialGradient(u, v, 0, u, v, r);
  g.addColorStop(0, color);
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(u, v, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function arc(p: Painter, u: number, v: number, r: number, a0: number, a1: number, color = C.ink, w = 0.004) {
  const pts: V2[] = [];
  for (let i = 0; i <= 16; i++) {
    const a = a0 + ((a1 - a0) * i) / 16;
    pts.push([u + Math.cos(a) * r, v + Math.sin(a) * r]);
  }
  p.pencil(pts, color, w, false, 0.85);
}

/** A soft curvy arm/limb: a thick round-capped stroke along a quadratic. */
function limb(p: Painter, a: V2, c: V2, b: V2, w: number, color: string) {
  const { ctx } = p;
  ctx.lineCap = "round";
  ctx.strokeStyle = C.ink;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = w + 0.007;
  const curve = () => {
    ctx.beginPath();
    ctx.moveTo(...a);
    ctx.quadraticCurveTo(...c, ...b);
    ctx.stroke();
  };
  curve();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  curve();
}

// ---------------------------------------------------------------------------
// Pip, the helper robot
// ---------------------------------------------------------------------------
// Two parts that click together: a head that is the brain (screen face,
// buttons, light and sound sensors) and a base with tracks that is the
// wheels. Drawn at scale s with its tracks sitting on v = base.
type PipPose = { wave?: boolean; tray?: boolean; part?: "both" | "head" | "wheels"; look?: "happy" | "wink" | "o" };

function drawPip(p: Painter, cx: number, base: number, s: number, o: PipPose = {}) {
  const part = o.part ?? "both";
  const S = (x: number) => x * s;
  if (part !== "head") {
    // arms first, so the body overlaps their roots
    if (part === "both") {
      if (o.tray) {
        limb(p, [cx - S(0.09), base + S(0.12)], [cx - S(0.14), base + S(0.07)], [cx - S(0.07), base + S(0.06)], S(0.028), C.cream);
        limb(p, [cx + S(0.09), base + S(0.12)], [cx + S(0.14), base + S(0.07)], [cx + S(0.07), base + S(0.06)], S(0.028), C.cream);
      } else {
        limb(p, [cx - S(0.09), base + S(0.12)], [cx - S(0.16), base + S(0.1)], [cx - S(0.15), base + S(0.04)], S(0.028), C.cream);
        if (o.wave) limb(p, [cx + S(0.09), base + S(0.13)], [cx + S(0.2), base + S(0.14)], [cx + S(0.19), base + S(0.27)], S(0.028), C.cream);
        else limb(p, [cx + S(0.09), base + S(0.12)], [cx + S(0.16), base + S(0.1)], [cx + S(0.15), base + S(0.04)], S(0.028), C.cream);
        disc(p, cx - S(0.15), base + S(0.035), S(0.022), C.peach);
        disc(p, o.wave ? cx + S(0.19) : cx + S(0.15), o.wave ? base + S(0.285) : base + S(0.035), S(0.022), C.peach);
      }
    }
    // tracks
    rr(p, cx - S(0.13), base, cx + S(0.13), base + S(0.065), S(0.032), C.slate, { strokes: 30 });
    for (const k of [-0.085, 0, 0.085]) disc(p, cx + S(k), base + S(0.0325), S(0.02), C.steel);
    // body
    rr(p, cx - S(0.105), base + S(0.055), cx + S(0.105), base + S(0.16), S(0.035), C.cream);
    rr(p, cx - S(0.06), base + S(0.075), cx + S(0.06), base + S(0.135), S(0.02), C.peach, { strokes: 20 });
    if (part === "wheels") {
      // the plug the brain clicks onto
      rr(p, cx - S(0.04), base + S(0.155), cx + S(0.04), base + S(0.18), S(0.008), C.steel, { strokes: 10 });
    }
  }
  if (part !== "wheels") {
    const hb = part === "head" ? base - S(0.155) : base;
    // antenna
    p.pencil([[cx, hb + S(0.33)], [cx + S(0.01), hb + S(0.385)]], C.ink, S(0.008), false, 0.8);
    glow(p, cx + S(0.012), hb + S(0.4), S(0.05), C.honey, 0.7);
    disc(p, cx + S(0.012), hb + S(0.4), S(0.02), C.mustard);
    // ears = sensors
    disc(p, cx - S(0.145), hb + S(0.245), S(0.03), C.coral);
    disc(p, cx + S(0.145), hb + S(0.245), S(0.03), C.coral);
    // head + screen
    rr(p, cx - S(0.14), hb + S(0.15), cx + S(0.14), hb + S(0.34), S(0.07), C.cream, { strokes: 60 });
    rr(p, cx - S(0.105), hb + S(0.18), cx + S(0.105), hb + S(0.31), S(0.045), C.screen, { strokes: 30, rim: 0.004 });
    // face
    const ey = hb + S(0.255);
    for (const side of [-1, 1]) {
      const ex = cx + side * S(0.045);
      glow(p, ex, ey, S(0.04), C.glow, 0.45);
      if (o.look === "wink" && side > 0) arc(p, ex, ey - S(0.008), S(0.018), 0.3, Math.PI - 0.3, C.glow, S(0.009));
      else p.fill(p.ellipse(ex, ey, S(0.017), S(o.look === "o" ? 0.024 : 0.021)), C.glow);
      p.fill(p.ellipse(ex + S(0.006), ey + S(0.008), S(0.005), S(0.005)), "#ffffff");
    }
    arc(p, cx, hb + S(0.225), S(0.022), Math.PI + 0.5, Math.PI * 2 - 0.5, C.glow, S(0.008));
    p.fill(p.ellipse(cx - S(0.08), hb + S(0.215), S(0.014), S(0.009)), C.pink, 0.8);
    p.fill(p.ellipse(cx + S(0.08), hb + S(0.215), S(0.014), S(0.009)), C.pink, 0.8);
    // buttons on the brow
    for (const [k, c] of [[-0.05, C.coral], [0, C.mustard], [0.05, C.sage]] as const) disc(p, cx + S(k), hb + S(0.165), S(0.009), c, false);
  }
  if (o.tray && part === "both") {
    rr(p, cx - S(0.12), base + S(0.05), cx + S(0.12), base + S(0.07), S(0.01), C.wood, { strokes: 10 });
    // glass of water
    const glass: V2[] = [[cx - S(0.065), base + S(0.07)], [cx - S(0.025), base + S(0.07)], [cx - S(0.02), base + S(0.16)], [cx - S(0.07), base + S(0.16)]];
    p.fill(p.path(glass), "#dff1f5", 0.9);
    p.fill(p.path([[cx - S(0.064), base + S(0.072)], [cx - S(0.026), base + S(0.072)], [cx - S(0.023), base + S(0.12)], [cx - S(0.067), base + S(0.12)]]), C.sky, 0.8);
    p.outline(p.path(glass), C.ink, 0.003, 0.6);
    // medicine box with a heart
    rr(p, cx + S(0.02), base + S(0.07), cx + S(0.09), base + S(0.12), S(0.01), C.pink, { strokes: 10 });
    heart(p, cx + S(0.055), base + S(0.095), S(0.014), C.coral);
  }
}

function heart(p: Painter, u: number, v: number, r: number, color: string) {
  const path = new Path2D();
  path.moveTo(u, v - r);
  path.bezierCurveTo(u - r * 1.8, v + r * 0.2, u - r * 0.6, v + r * 1.5, u, v + r * 0.5);
  path.bezierCurveTo(u + r * 0.6, v + r * 1.5, u + r * 1.8, v + r * 0.2, u, v - r);
  p.fill(path, color);
}

// ---------------------------------------------------------------------------
// Other characters and props
// ---------------------------------------------------------------------------
function drawLola(p: Painter, cx: number, base: number, s: number) {
  const S = (x: number) => x * s;
  // cardigan body
  const body = new Path2D();
  body.moveTo(cx - S(0.17), base);
  body.bezierCurveTo(cx - S(0.2), base + S(0.2), cx - S(0.12), base + S(0.3), cx, base + S(0.3));
  body.bezierCurveTo(cx + S(0.12), base + S(0.3), cx + S(0.2), base + S(0.2), cx + S(0.17), base);
  body.closePath();
  p.gouache(body, C.mustard, { strokes: 80, size: S(0.04), vary: 0.06, rim: 0.01, box: [cx - S(0.2), base, cx + S(0.2), base + S(0.3)] });
  p.outline(body, C.ink, 0.0035, 0.55);
  // cardigan stitches
  for (let v = base + S(0.03); v < base + S(0.26); v += S(0.025)) p.fill(p.ellipse(cx, v, S(0.006), S(0.006)), C.cream, 0.9);
  // blanket on the lap
  const blanket = new Path2D();
  blanket.moveTo(cx - S(0.2), base);
  blanket.bezierCurveTo(cx - S(0.21), base + S(0.1), cx - S(0.1), base + S(0.13), cx, base + S(0.12));
  blanket.bezierCurveTo(cx + S(0.1), base + S(0.13), cx + S(0.21), base + S(0.1), cx + S(0.2), base);
  blanket.closePath();
  p.gouache(blanket, C.sage, { strokes: 60, size: S(0.03), rim: 0.01, box: [cx - S(0.21), base, cx + S(0.21), base + S(0.13)] });
  p.ctx.save();
  p.ctx.clip(blanket);
  for (let k = -0.2; k <= 0.2; k += 0.05) {
    p.pencil([[cx + S(k), base], [cx + S(k + 0.02), base + S(0.14)]], C.sageDark, S(0.006), false, 0.5);
    p.pencil([[cx - S(0.22), base + S(0.03 + (k + 0.2) * 0.3)], [cx + S(0.22), base + S(0.03 + (k + 0.2) * 0.3)]], C.cream, S(0.004), false, 0.5);
  }
  p.ctx.restore();
  p.outline(blanket, C.ink, 0.0035, 0.55);
  // hands on the blanket
  disc(p, cx - S(0.05), base + S(0.115), S(0.022), C.skin);
  disc(p, cx + S(0.05), base + S(0.115), S(0.022), C.skin);
  // head
  const hv = base + S(0.38);
  for (const [du, dv, r] of [[-0.075, 0.03, 0.04], [0.075, 0.03, 0.04], [-0.06, 0.07, 0.045], [0.06, 0.07, 0.045], [0, 0.09, 0.055], [0, 0.15, 0.045]] as const)
    disc(p, cx + S(du), hv + S(dv), S(r), C.hair, false);
  disc(p, cx, hv, S(0.085), C.skin);
  // fringe curls
  for (const du of [-0.05, -0.015, 0.02, 0.055]) disc(p, cx + S(du), hv + S(0.065), S(0.028), C.hair, false);
  // closed smiling eyes, glasses, cheeks, smile
  for (const side of [-1, 1]) {
    arc(p, cx + side * S(0.033), hv + S(0.005), S(0.014), Math.PI + 0.4, Math.PI * 2 - 0.4, C.ink, S(0.006));
    p.outline(p.ellipse(cx + side * S(0.035), hv + S(0.003), S(0.027), S(0.022)), C.woodDark, S(0.005), 0.8);
    p.fill(p.ellipse(cx + side * S(0.055), hv - S(0.03), S(0.016), S(0.01)), C.pink, 0.75);
  }
  p.pencil([[cx - S(0.008), hv + S(0.003)], [cx + S(0.008), hv + S(0.003)]], C.woodDark, S(0.005), false, 0.8);
  arc(p, cx, hv - S(0.035), S(0.022), Math.PI + 0.6, Math.PI * 2 - 0.6, C.ink, S(0.005));
}

function drawCat(p: Painter, cx: number, base: number, s: number) {
  const S = (x: number) => x * s;
  disc(p, cx, base + S(0.035), S(0.16), C.pink, true, S(0.04)); // cushion
  // curled tail
  limb(p, [cx + S(0.1), base + S(0.06)], [cx + S(0.17), base + S(0.12)], [cx + S(0.06), base + S(0.12)], S(0.03), C.coral);
  const body = p.ellipse(cx, base + S(0.1), S(0.12), S(0.07));
  p.gouache(body, C.coral, { strokes: 40, size: S(0.04), rim: 0.008, box: [cx - S(0.12), base + S(0.03), cx + S(0.12), base + S(0.17)] });
  p.outline(body, C.ink, 0.0035, 0.55);
  for (const k of [-0.03, 0.01, 0.05]) arc(p, cx + S(k), base + S(0.16), S(0.03), Math.PI * 1.25, Math.PI * 1.75, C.terracotta, S(0.008));
  // head with ears
  for (const side of [-1, 1]) {
    const ear = p.path([[cx - S(0.075) + side * S(0.03), base + S(0.2)], [cx - S(0.07) + side * S(0.045), base + S(0.255)], [cx - S(0.075) + side * S(0.06), base + S(0.2)]]);
    p.fill(ear, C.coral);
    p.outline(ear, C.ink, 0.003, 0.5);
  }
  disc(p, cx - S(0.075), base + S(0.165), S(0.055), C.coral);
  for (const side of [-1, 1]) arc(p, cx - S(0.075) + side * S(0.022), base + S(0.17), S(0.012), Math.PI + 0.4, Math.PI * 2 - 0.4, C.ink, S(0.006));
  p.fill(p.ellipse(cx - S(0.075), base + S(0.15), S(0.006), S(0.004)), C.pink);
  // a few z's
  p.text("z", cx - S(0.0), base + S(0.24), S(0.04), C.dusk, undefined, "left", "700");
  p.text("z", cx + S(0.04), base + S(0.29), S(0.05), C.dusk, undefined, "left", "700");
}

function drawCrayons(p: Painter, cx: number, base: number, s: number) {
  const S = (x: number) => x * s;
  const cols = [C.coral, C.mustard, C.sage, C.dusk, C.lilac, C.pink];
  cols.forEach((c, i) => {
    const u = cx + S(-0.075 + i * 0.03);
    const top = base + S(0.2 + 0.05 * Math.sin(i * 2.1));
    const lean = S((i - 2.5) * 0.012);
    rr(p, u - S(0.014) + lean, base + S(0.08), u + S(0.014) + lean, top, S(0.004), c, { strokes: 8 });
    const tip = p.path([[u - S(0.014) + lean, top], [u + S(0.014) + lean, top], [u + lean, top + S(0.04)]]);
    p.fill(tip, tone(c, -0.08));
    p.outline(tip, C.ink, 0.003, 0.5);
  });
  rr(p, cx - S(0.11), base, cx + S(0.11), base + S(0.15), S(0.04), C.terracotta, { strokes: 40 });
  for (const v of [0.04, 0.1]) p.pencil([[cx - S(0.1), base + S(v)], [cx + S(0.1), base + S(v)]], C.cream, S(0.01), false, 0.7);
}

// ---------------------------------------------------------------------------
// Piece builders
// ---------------------------------------------------------------------------

/** A free-standing character or prop: V-fold, contour-cut with a border. */
function cutPiece(name: string, box: [number, number, number], draw: (p: Painter) => void, mount: { v: VFold; z: number; onBed?: boolean }, extra: Partial<PieceDef> = {}): PieceDef {
  const outline = contourCut(box, draw);
  return {
    name,
    rings: [outline],
    back: "#efe3cc",
    mount: { kind: "vfold", ...mount },
    art: (p) => {
      draw(p);
      tooth(p, [box[0], 0, box[1], box[2]], 0.8);
    },
    ...extra,
  };
}

/** A room wall behind the scene: a V-fold with a soft arched top. */
function wallPiece(name: string, z: number, half: number, height: number, paint: (p: Painter, f: (u: number) => number) => void, seed: number): PieceDef {
  const f = (u: number) => {
    const x = u / half;
    // a rounded "tombstone" arch with gentle scallops, like a cut paper frame
    return height * (0.78 + 0.22 * Math.sqrt(Math.max(0, 1 - x * x))) + 0.012 * Math.cos(u * 26 + seed) - 0.05 * Math.abs(x) ** 6;
  };
  const outline = silhouette(-half, half, f, 220);
  return {
    name,
    rings: [outline],
    back: "#eadbc2",
    mount: { kind: "vfold", v: { alpha: 62 * deg, beta: 90 * deg, s: -1 }, z },
    art: (p) => {
      paint(p, f);
      tooth(p, [-half, 0, half, height + 0.02]);
      p.outline(p.path(outline), C.ink, 0.004, 0.45);
    },
  };
}

/** A parallel-fold platform (bench, chair seat, play mat) with rounded top. */
function platformPieces(name: string, bed: Bed, o: { top: string; wall: string; paintTop?: (p: Painter) => void; paintWall?: (p: Painter, u0: number, u1: number) => void; corner?: number }): PieceDef[] {
  const lip = 0.03;
  const box: [number, number, number, number] = [-bed.d - lip, -bed.z1 - lip * 0.5, bed.d + lip, -bed.z0];
  const top = roundRect(...box, o.corner ?? 0.07, 10);
  const wall = (side: 1 | -1): PieceDef => {
    const u0 = side > 0 ? -bed.z1 : bed.z0;
    const u1 = side > 0 ? -bed.z0 : bed.z1;
    return {
      name: `${name} wall ${side > 0 ? "R" : "L"}`,
      rings: [roundRect(u0, 0, u1, bed.h, 0.015, 4)],
      back: tone(o.wall, -0.1),
      mount: { kind: "bedWall", side },
      art: (p) => {
        p.gouache(p.path(roundRect(u0, 0, u1, bed.h, 0.015)), o.wall, { strokes: 160, size: 0.04, angle: 0, vary: 0.05, rim: 0.01, box: [u0, 0, u1, bed.h] });
        o.paintWall?.(p, u0, u1);
        tooth(p, [u0, 0, u1, bed.h]);
      },
    };
  };
  return [
    wall(1),
    wall(-1),
    {
      name: `${name} top`,
      rings: [top],
      back: tone(o.wall, -0.1),
      mount: { kind: "bedTop" },
      art: (p) => {
        p.gouache(p.path(top), o.top, { strokes: 900, size: 0.035, vary: 0.05, rim: 0.02, box });
        o.paintTop?.(p);
        tooth(p, box);
        p.outline(p.path(top), C.ink, 0.004, 0.5);
      },
    },
  ];
}

// ---------------------------------------------------------------------------
// Pages
// ---------------------------------------------------------------------------
function floorPage(p: Painter, floor: string, rug: string, seed: number) {
  const { ctx } = p;
  ctx.fillStyle = C.paper;
  ctx.fillRect(-W, -H / 2, 2 * W, H);
  // a soft rounded floor area, wooden boards running away from the reader
  const area = p.path(roundRect(-W + 0.05, -H / 2 + 0.05, W - 0.05, H / 2 - 0.05, 0.14));
  p.gouache(area, floor, { strokes: 1400, size: 0.05, angle: Math.PI / 2, vary: 0.05, rim: 0.03, box: [-W, -H / 2, W, H / 2] });
  ctx.save();
  ctx.clip(area);
  for (let x = -W + 0.12; x < W; x += 0.14) {
    const pts: V2[] = [];
    for (let v = -H / 2; v <= H / 2; v += 0.05) pts.push([x + 0.004 * Math.sin(v * 9 + x * 3 + seed), v]);
    p.pencil(pts, tone(floor, -0.16), 0.003, false, 0.45);
  }
  ctx.restore();
  // a round rag rug under the scene: soft braided rings
  const rings = [rug, C.cream, tone(rug, 0.1)];
  rings.forEach((c, i) => {
    const k = 1 - i * 0.2;
    const blob: V2[] = [];
    for (let j = 0; j <= 72; j++) {
      const a = (j / 72) * Math.PI * 2;
      const r = 1 + 0.025 * Math.sin(a * 5 + seed + i);
      blob.push([Math.cos(a) * 0.74 * k * r, 0.06 + Math.sin(a) * 0.52 * k * r]);
    }
    p.gouache(p.path(blob), c, { strokes: 700, size: 0.03, vary: 0.07, rim: 0.03, box: [-0.8, -0.5, 0.8, 0.62] });
    // braid: little slanted stitches all the way round
    for (let j = 0; j < blob.length - 1; j++) {
      const [u, v] = blob[j]!;
      p.pencil([[u - 0.008, v - 0.008], [u + 0.008, v + 0.008]], tone(c, -0.14), 0.005, false, 0.35);
    }
  });
  ctx.globalAlpha = 1;
}

function storyText(p: Painter, n: number, title: string, lines: string[]) {
  // a rounded "speech card" so it reads like the narrator's voice
  const x = -W + 0.1, top = -H / 2 + 0.5;
  const card = p.path(roundRect(x - 0.03, -H / 2 + 0.08, x + 0.66, top + 0.02, 0.05));
  p.gouache(card, C.cream, { strokes: 140, size: 0.03, vary: 0.03, rim: 0.015, box: [x - 0.03, -H / 2 + 0.08, x + 0.66, top + 0.02] });
  p.outline(card, C.ink, 0.003, 0.45);
  p.text(title, x + 0.02, top - 0.06, 0.05, C.terracotta, "Fraunces, Georgia, serif", "left", "700");
  let v = top - 0.12;
  for (const line of lines) {
    p.text(line, x + 0.02, v, 0.032, C.ink, "Fraunces, Georgia, serif", "left", "400");
    v -= 0.048;
  }
  p.text(String(n * 2), -W + 0.1, -H / 2 + 0.03, 0.026, C.ink, undefined, "left", "400");
  p.text(String(n * 2 + 1), W - 0.1, -H / 2 + 0.03, 0.026, C.ink, undefined, "right", "400");
}

/** Leader-line label printed on the page, pointing at a pop-up part. */
function label(p: Painter, x: number, v: number, tx: number, tv: number, text: string, sub: string, color: string) {
  const pts: V2[] = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    pts.push([x + (tx - x) * t, v + (tv - v) * t + Math.sin(t * Math.PI) * 0.04]);
  }
  p.pencil(pts, C.ink, 0.003, false, 0.6);
  disc(p, tx, tv, 0.012, color);
  const right = x > tx;
  p.text(text, x, v + 0.012, 0.036, color, "Fraunces, Georgia, serif", right ? "left" : "right", "700");
  p.text(sub, x, v - 0.034, 0.027, C.ink, "Fraunces, Georgia, serif", right ? "left" : "right", "400");
}

// ---------------------------------------------------------------------------
// Spreads
// ---------------------------------------------------------------------------
const VF = (alpha: number, s: 1 | -1 = -1): VFold => ({ alpha: alpha * deg, beta: 90 * deg, s });

const bench: Bed = { d: 0.4, h: 0.17, z0: -0.3, z1: 0.2 };
const mat: Bed = { d: 0.46, h: 0.05, z0: -0.4, z1: 0.42 };
const seat: Bed = { d: 0.3, h: 0.12, z0: -0.46, z1: -0.1 };
const stand: Bed = { d: 0.26, h: 0.24, z0: -0.22, z1: 0.04 };

const SPREADS: SpreadDef[] = [
  // 1 ── What is a robot? ─────────────────────────────────────────────────
  {
    title: "Hello, Pip!",
    bed: bench,
    pieces: [
      wallPiece("Workshop wall", -0.46, 0.86, 0.64, (p) => {
        p.gouache(p.path(roundRect(-0.9, 0, 0.9, 0.7, 0.02)), C.honey, { strokes: 600, size: 0.05, vary: 0.04, rim: 0, box: [-0.9, 0, 0.9, 0.7] });
        for (let u = -0.84; u < 0.86; u += 0.09) p.pencil([[u, 0], [u, 0.7]], tone(C.honey, 0.06), 0.03, false, 0.45);
        // round window with the moon
        disc(p, -0.45, 0.43, 0.15, C.night);
        p.ctx.save();
        p.ctx.clip(p.ellipse(-0.45, 0.43, 0.15, 0.15));
        glow(p, -0.4, 0.48, 0.12, C.honey, 0.5);
        disc(p, -0.4, 0.48, 0.045, C.honey, false);
        for (const [u, v] of [[-0.53, 0.5], [-0.5, 0.37], [-0.36, 0.38], [-0.56, 0.42]] as const) p.fill(p.ellipse(u, v, 0.006, 0.006), C.cream);
        p.ctx.restore();
        p.outline(p.ellipse(-0.45, 0.43, 0.15, 0.15), C.woodDark, 0.02, 0.9);
        p.pencil([[-0.6, 0.43], [-0.3, 0.43]], C.woodDark, 0.012, false, 0.9);
        p.pencil([[-0.45, 0.28], [-0.45, 0.58]], C.woodDark, 0.012, false, 0.9);
        // pegboard with tools
        rr(p, 0.18, 0.2, 0.74, 0.52, 0.04, "#e8c99a", { strokes: 100 });
        for (let u = 0.22; u < 0.72; u += 0.04) for (let v = 0.24; v < 0.5; v += 0.04) p.fill(p.ellipse(u, v, 0.004, 0.004), C.woodDark, 0.5);
        rr(p, 0.24, 0.27, 0.26, 0.46, 0.01, C.steel, { strokes: 5 }); // screwdriver shaft
        rr(p, 0.225, 0.4, 0.275, 0.48, 0.02, C.coral, { strokes: 8 });
        disc(p, 0.38, 0.38, 0.06, C.mustard); // gear
        disc(p, 0.38, 0.38, 0.022, "#e8c99a");
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          disc(p, 0.38 + Math.cos(a) * 0.065, 0.38 + Math.sin(a) * 0.065, 0.014, C.mustard, false);
        }
        rr(p, 0.5, 0.3, 0.68, 0.34, 0.02, C.sage, { strokes: 8 }); // ruler
        p.fill(p.ellipse(0.6, 0.44, 0.05, 0.035), C.sky); // tape
        disc(p, 0.6, 0.44, 0.018, "#e8c99a");
        // string lights
        const lights: V2[] = [];
        for (let u = -0.84; u <= 0.84; u += 0.02) lights.push([u, 0.62 - 0.05 * Math.cos(u * 3.6)]);
        p.pencil(lights, C.ink, 0.003, false, 0.7);
        for (let i = 2; i < lights.length; i += 7) {
          const [u, v] = lights[i]!;
          glow(p, u, v - 0.02, 0.05, C.honey, 0.6);
          disc(p, u, v - 0.02, 0.012, [C.mustard, C.coral, C.sage, C.lilac][i % 4]!);
        }
        // shelf with jars
        rr(p, -0.84, 0.15, -0.2, 0.17, 0.01, C.wood, { strokes: 10 });
        for (const [u, c] of [[-0.75, C.sky], [-0.62, C.pink], [-0.5, C.sage], [-0.36, C.mustard]] as const) rr(p, u - 0.04, 0.17, u + 0.04, 0.26, 0.02, c, { strokes: 12 });
      }, 1),
      ...platformPieces("Workbench", bench, {
        top: C.wood,
        wall: C.woodDark,
        paintTop: (p) => {
          // spare parts on the bench: bolts, a gear, a little screwdriver
          for (const [u, v] of [[-0.3, -0.1], [-0.25, 0.05], [0.28, 0.12], [0.3, -0.02]] as const) disc(p, u, v, 0.014, C.steel);
          disc(p, -0.22, 0.18, 0.04, C.mustard);
          disc(p, -0.22, 0.18, 0.014, C.wood);
          rr(p, 0.15, 0.2, 0.33, 0.215, 0.006, C.steel, { strokes: 5 });
          rr(p, 0.3, 0.195, 0.37, 0.22, 0.01, C.coral, { strokes: 5 });
          for (let u = -0.4; u < 0.4; u += 0.1) p.pencil([[u, -0.21], [u, 0.3]], C.woodDark, 0.002, false, 0.3);
        },
        paintWall: (p, u0, u1) => {
          // drawers with round knobs
          const mid = (u0 + u1) / 2;
          for (const c of [mid - (u1 - u0) / 4, mid + (u1 - u0) / 4]) {
            rr(p, c - 0.1, 0.03, c + 0.1, 0.14, 0.02, tone(C.woodDark, 0.06), { strokes: 20 });
            disc(p, c, 0.085, 0.012, C.mustard);
          }
        },
      }),
      cutPiece("Pip", [-0.38, 0.38, 0.68], (p) => drawPip(p, 0, 0, 1.55, { wave: true }), { v: VF(70), z: 0.0, onBed: true }, { hero: true }),
      cutPiece("Sleepy cat", [-0.26, 0.26, 0.34], (p) => drawCat(p, 0, 0, 1.0), { v: VF(66), z: 0.38 }),
    ],
    page: (p) => {
      floorPage(p, C.floor, C.sage, 1);
      storyText(p, 1, "Hello, Pip!", [
        "Once upon a time, in a little",
        "workshop, two friends built",
        "a helper. They called it Pip.",
        "A robot is a machine that",
        "people make, to help with work.",
      ]);
    },
  },

  // 2 ── Robots follow instructions ───────────────────────────────────────
  {
    title: "Step, step, turn",
    bed: mat,
    pieces: [
      wallPiece("Playroom wall", -0.5, 0.86, 0.58, (p) => {
        p.gouache(p.path(roundRect(-0.9, 0, 0.9, 0.7, 0.02)), C.sky, { strokes: 600, size: 0.05, vary: 0.04, rim: 0, box: [-0.9, 0, 0.9, 0.7] });
        // polka dots wallpaper
        for (let u = -0.84; u < 0.86; u += 0.12) for (let v = 0.06; v < 0.66; v += 0.12) p.fill(p.ellipse(u + ((v * 50) % 2 ? 0.06 : 0), v, 0.014, 0.014), C.cream, 0.6);
        // bunting
        const line: V2[] = [];
        for (let u = -0.84; u <= 0.84; u += 0.02) line.push([u, 0.54 - 0.06 * Math.cos(u * 3.4)]);
        p.pencil(line, C.ink, 0.003, false, 0.7);
        for (let i = 3; i < line.length - 3; i += 6) {
          const [u, v] = line[i]!;
          const flag = p.path([[u - 0.035, v], [u + 0.035, v], [u, v - 0.07]]);
          p.gouache(flag, [C.coral, C.mustard, C.sage, C.lilac][i % 4]!, { strokes: 6, rim: 0.004, box: [u - 0.04, v - 0.08, u + 0.04, v] });
        }
        // instruction cards pinned up: forward, forward, turn
        const cards: [number, string, string][] = [[-0.42, "↑", "forward"], [-0.14, "↑", "forward"], [0.14, "↱", "turn"], [0.42, "★", "stop"]];
        for (const [u, sym, word] of cards) {
          rr(p, u - 0.11, 0.12, u + 0.11, 0.4, 0.04, C.cream, { strokes: 30 });
          p.fill(p.ellipse(u, 0.385, 0.012, 0.012), C.coral);
          p.text(sym, u, 0.21, 0.13, word === "turn" ? C.terracotta : word === "stop" ? C.mustard : C.sageDark, "system-ui, sans-serif", "center", "800");
          p.text(word, u, 0.15, 0.034, C.ink, "Fraunces, Georgia, serif", "center", "600");
        }
      }, 2),
      ...platformPieces("Play mat", mat, {
        top: C.lilac,
        wall: tone(C.lilac, -0.12),
        corner: 0.12,
        paintTop: (p) => {
          // a path of squares to drive along, with a star at the start and a flag at the end
          const path: V2[] = [[0, 0.36], [0, 0.24], [0, 0.12], [0.12, 0.12], [0.24, 0.12], [0.24, 0.0], [0.24, -0.12], [0.24, -0.24]];
          path.forEach(([u, v], i) => {
            rr(p, u - 0.05, v - 0.05, u + 0.05, v + 0.05, 0.02, i % 2 ? C.cream : C.honey, { strokes: 8 });
          });
          p.text("★", 0, 0.335, 0.07, C.coral, "system-ui, sans-serif", "center", "800");
          p.pencil([[0.24, -0.27], [0.24, -0.2]], C.ink, 0.004, false, 0.8);
          p.fill(p.path([[0.24, -0.2], [0.3, -0.215], [0.24, -0.23]]), C.coral);
          // scattered blocks
          for (const [u, v, c] of [[-0.3, 0.2, C.coral], [-0.36, -0.05, C.sage], [-0.22, -0.2, C.mustard], [0.38, 0.3, C.sky]] as const) {
            rr(p, u - 0.035, v - 0.035, u + 0.035, v + 0.035, 0.01, c, { strokes: 6 });
          }
        },
      }),
      (() => {
        // A row of block towers either side, standing on the mat.
        const len = 0.46;
        const towers = [-0.4, -0.25, 0.25, 0.4];
        const hs = [2, 3, 3, 2];
        const bs = 0.075;
        const f = (u: number) => {
          let m = 0.004;
          towers.forEach((c, i) => {
            if (Math.abs(u - c) < bs * 0.55) m = Math.max(m, hs[i]! * bs + 0.01 * bump(u, c, bs * 0.55));
          });
          return m;
        };
        const outline = silhouette(-len, len, f, 400);
        return {
          name: "Block towers",
          rings: [outline],
          back: "#efe3cc",
          mount: { kind: "vfold" as const, v: VF(40, 1), z: -0.38, onBed: true },
          art: (p: Painter) => {
            p.ctx.save();
            p.ctx.clip(p.path(outline));
            towers.forEach((c, i) => {
              for (let k = 0; k < hs[i]!; k++) {
                const col = [C.coral, C.mustard, C.sage, C.sky, C.lilac][(i + k) % 5]!;
                rr(p, c - bs * 0.5, k * bs, c + bs * 0.5, (k + 1) * bs, 0.01, col, { strokes: 6 });
                p.text("ABCDEFG"[(i * 3 + k) % 7]!, c, k * bs + 0.013, 0.03, C.cream, "Fraunces, Georgia, serif", "center", "800");
              }
            });
            p.ctx.restore();
            tooth(p, [-len, 0, len, 0.26]);
          },
        } satisfies PieceDef;
      })(),
      cutPiece("Pip", [-0.29, 0.29, 0.54], (p) => drawPip(p, 0, 0, 1.2, { look: "o" }), { v: VF(68), z: 0.14, onBed: true }, { hero: true }),
    ],
    page: (p) => {
      floorPage(p, "#e2b98d", C.coral, 2);
      storyText(p, 2, "Step, step, turn", [
        "Pip can't think on its own.",
        "So Mia lays down cards:",
        "forward, forward, turn.",
        "Pip follows them, again and",
        "again, and never gets bored.",
      ]);
      // a tablet with big buttons on the right page: another way to tell Pip what to do
      rr(p, 0.52, -0.66, 0.92, -0.4, 0.04, C.slate, { strokes: 30 });
      rr(p, 0.55, -0.63, 0.89, -0.43, 0.03, C.screen, { strokes: 20 });
      for (const [u, c] of [[0.62, C.coral], [0.72, C.mustard], [0.82, C.sage]] as const) disc(p, u, -0.53, 0.03, c);
    },
  },

  // 3 ── Robots help people ───────────────────────────────────────────────
  {
    title: "A glass for Lola",
    bed: seat,
    pieces: [
      wallPiece("Living room wall", -0.56, 0.86, 0.62, (p) => {
        p.gouache(p.path(roundRect(-0.9, 0, 0.9, 0.7, 0.02)), C.peach, { strokes: 600, size: 0.05, vary: 0.04, rim: 0, box: [-0.9, 0, 0.9, 0.7] });
        // wallpaper sprigs
        for (let u = -0.82; u < 0.86; u += 0.13) for (let v = 0.08; v < 0.66; v += 0.14) {
          p.pencil([[u, v], [u + 0.01, v + 0.04]], C.sageDark, 0.003, false, 0.5);
          p.fill(p.ellipse(u + 0.012, v + 0.045, 0.008, 0.008), C.cream, 0.7);
        }
        // window with curtains and evening sky
        rr(p, 0.3, 0.2, 0.72, 0.56, 0.12, C.dusk, { strokes: 60 });
        glow(p, 0.51, 0.3, 0.2, C.honey, 0.55);
        for (const side of [-1, 1]) {
          const cu = side < 0 ? 0.31 : 0.71;
          const curtain = new Path2D();
          curtain.moveTo(cu - 0.05 * side, 0.58);
          curtain.bezierCurveTo(cu + 0.1 * side, 0.5, cu - 0.02 * side, 0.3, cu + 0.06 * side, 0.16);
          curtain.lineTo(cu - 0.07 * side, 0.16);
          curtain.closePath();
          p.gouache(curtain, C.coral, { strokes: 40, size: 0.03, rim: 0.01, box: [cu - 0.1, 0.15, cu + 0.12, 0.6] });
        }
        // a framed picture of a sun and a lamp glow on the left
        rr(p, -0.66, 0.32, -0.38, 0.54, 0.03, C.cream, { strokes: 20 });
        disc(p, -0.52, 0.43, 0.05, C.mustard);
        glow(p, -0.2, 0.42, 0.22, C.honey, 0.5);
        const shade = p.path([[-0.27, 0.36], [-0.13, 0.36], [-0.16, 0.46], [-0.24, 0.46]]);
        p.gouache(shade, C.mustard, { strokes: 20, rim: 0.006, box: [-0.28, 0.35, -0.12, 0.47] });
        p.outline(shade, C.ink, 0.003, 0.5);
        p.pencil([[-0.2, 0.36], [-0.2, 0.05]], C.woodDark, 0.006, false, 0.8);
        // potted plant on the floor
        rr(p, -0.82, 0, -0.66, 0.1, 0.03, C.terracotta, { strokes: 10 });
        for (let k = -2; k <= 2; k++) disc(p, -0.74 + k * 0.03, 0.14 + (2 - Math.abs(k)) * 0.03, 0.035, C.sage, false);
      }, 3),
      ...platformPieces("Armchair seat", seat, { top: C.sage, wall: C.sageDark, corner: 0.08 }),
      cutPiece("Armchair back", [-0.42, 0.42, 0.44], (p) => {
        // a wingback chair: a big rounded back with curled arms
        const back = new Path2D();
        back.moveTo(-0.38, 0);
        back.bezierCurveTo(-0.42, 0.3, -0.32, 0.4, -0.22, 0.36);
        back.bezierCurveTo(-0.15, 0.43, 0.15, 0.43, 0.22, 0.36);
        back.bezierCurveTo(0.32, 0.4, 0.42, 0.3, 0.38, 0);
        back.closePath();
        p.gouache(back, C.sage, { strokes: 160, size: 0.04, vary: 0.05, rim: 0.02, box: [-0.42, 0, 0.42, 0.44] });
        p.outline(back, C.ink, 0.004, 0.55);
        // buttons tufted into the back
        for (const [u, v] of [[-0.12, 0.3], [0, 0.32], [0.12, 0.3], [-0.06, 0.22], [0.06, 0.22]] as const) disc(p, u, v, 0.008, C.sageDark, false);
        for (const side of [-1, 1]) {
          const arm = p.ellipse(side * 0.3, 0.13, 0.08, 0.13);
          p.gouache(arm, tone(C.sage, 0.04), { strokes: 30, rim: 0.012, box: [side * 0.3 - 0.08, 0, side * 0.3 + 0.08, 0.26] });
          p.outline(arm, C.ink, 0.0035, 0.5);
          arc(p, side * 0.3, 0.22, 0.035, 0, Math.PI * 2, C.sageDark, 0.005);
        }
      }, { v: VF(58, 1), z: -0.44, onBed: true }),
      cutPiece("Lola", [-0.27, 0.27, 0.62], (p) => drawLola(p, 0, 0, 1.05), { v: VF(70, 1), z: -0.36, onBed: true }),
      cutPiece("Pip", [-0.35, 0.35, 0.6], (p) => drawPip(p, 0, 0, 1.35, { tray: true }), { v: VF(68), z: 0.17 }, { hero: true }),
    ],
    page: (p) => {
      floorPage(p, C.floor, C.terracotta, 3);
      storyText(p, 3, "A glass for Lola", [
        "Lola feels tired today, and",
        "she can't walk very far.",
        "Pip rolls over, slow and",
        "careful, with water and",
        "her medicine. Lola smiles.",
      ]);
      // slippers by the chair
      for (const u of [0.55, 0.68]) {
        const sl = p.ellipse(u, -0.5, 0.045, 0.08, 0.15);
        p.gouache(sl, C.pink, { strokes: 10, rim: 0.008, box: [u - 0.05, -0.6, u + 0.05, -0.4] });
        p.outline(sl, C.ink, 0.003, 0.5);
        p.fill(p.ellipse(u, -0.45, 0.02, 0.012), C.cream);
      }
    },
  },

  // 4 ── Parts work as a team ─────────────────────────────────────────────
  {
    title: "Brain and wheels",
    bed: stand,
    pieces: [
      wallPiece("Chalkboard", -0.5, 0.86, 0.6, (p) => {
        p.gouache(p.path(roundRect(-0.9, 0, 0.9, 0.7, 0.02)), C.sageDark, { strokes: 600, size: 0.05, vary: 0.04, rim: 0, box: [-0.9, 0, 0.9, 0.7] });
        rr(p, -0.78, 0.1, 0.78, 0.58, 0.06, "#3f5a4a", { strokes: 200, rim: 0.02 });
        // chalk doodle: brain + wheels = robot
        p.ctx.save();
        p.ctx.globalAlpha = 0.85;
        const chalk = "#f3eee0";
        p.outline(p.path(roundRect(-0.68, 0.32, -0.46, 0.48, 0.04)), chalk, 0.006, 0.85);
        p.text("+", -0.38, 0.33, 0.09, chalk, "system-ui, sans-serif", "center", "700");
        p.outline(p.path(roundRect(-0.3, 0.33, -0.1, 0.4, 0.03)), chalk, 0.006, 0.85);
        for (const u of [-0.26, -0.2, -0.14]) p.outline(p.ellipse(u, 0.365, 0.015, 0.015), chalk, 0.004, 0.85);
        p.text("=", 0.0, 0.33, 0.09, chalk, "system-ui, sans-serif", "center", "700");
        p.text("♥", 0.12, 0.32, 0.1, C.pink, "system-ui, sans-serif", "center", "700");
        p.text("brain", -0.57, 0.24, 0.04, chalk, "Fraunces, Georgia, serif", "center", "600");
        p.text("wheels", -0.2, 0.24, 0.04, chalk, "Fraunces, Georgia, serif", "center", "600");
        p.text("a team!", 0.13, 0.24, 0.04, chalk, "Fraunces, Georgia, serif", "center", "600");
        // sensor doodles
        p.outline(p.ellipse(0.4, 0.42, 0.05, 0.03), chalk, 0.005, 0.85); // eye
        p.outline(p.ellipse(0.4, 0.42, 0.012, 0.012), chalk, 0.005, 0.85);
        arc(p, 0.6, 0.42, 0.04, -1.2, 1.2, chalk, 0.005); // ear / sound
        arc(p, 0.6, 0.42, 0.07, -1.0, 1.0, chalk, 0.005);
        p.text("see", 0.4, 0.31, 0.035, chalk, "Fraunces, Georgia, serif", "center", "600");
        p.text("hear", 0.62, 0.31, 0.035, chalk, "Fraunces, Georgia, serif", "center", "600");
        p.ctx.restore();
        rr(p, -0.5, 0.08, 0.5, 0.11, 0.01, C.wood, { strokes: 10 });
      }, 4),
      ...platformPieces("Stand", stand, { top: C.mustard, wall: tone(C.mustard, -0.12), corner: 0.06 }),
      cutPiece("Pip's brain", [-0.33, 0.33, 0.46], (p) => drawPip(p, 0, 0, 1.6, { part: "head", look: "wink" }), { v: VF(60), z: -0.04, onBed: true }, { hero: true }),
      cutPiece("Pip's wheels", [-0.33, 0.33, 0.33], (p) => drawPip(p, 0, 0, 1.6, { part: "wheels" }), { v: VF(66), z: 0.28 }),
    ],
    page: (p) => {
      floorPage(p, C.floor, C.mustard, 4);
      storyText(p, 4, "Brain and wheels", [
        "Pip comes in two parts that",
        "click together, like a team.",
        "The brain listens and looks.",
        "The wheels roll where the",
        "brain says. We press buttons!",
      ]);
      label(p, 0.56, 0.32, 0.16, 0.3, "Brain", "the controller", C.terracotta);
      label(p, 0.6, 0.12, 0.2, 0.18, "Sensors", "see light, hear sound", C.dusk);
      label(p, 0.6, -0.08, 0.14, 0.12, "Buttons", "tell Pip what to do", C.sageDark);
      label(p, 0.58, -0.36, 0.17, -0.24, "Wheels", "move Pip around", C.slate);
    },
  },

  // 5 ── Your turn: draw a helper ─────────────────────────────────────────
  {
    title: "Your turn",
    pieces: [
      wallPiece("Cork board", -0.44, 0.86, 0.6, (p) => {
        p.gouache(p.path(roundRect(-0.9, 0, 0.9, 0.7, 0.02)), C.cream, { strokes: 500, size: 0.05, vary: 0.03, rim: 0, box: [-0.9, 0, 0.9, 0.7] });
        rr(p, -0.76, 0.08, 0.76, 0.56, 0.05, "#d3a670", { strokes: 500, rim: 0.02 });
        p.speckle([-0.74, 0.1, 0.74, 0.54], ["#b98652", "#e6c08e"], 900, 0.004, 0.6);
        // children's drawings of helper robots, pinned
        const drawings: [number, number, number, string][] = [[-0.52, 0.32, -0.08, C.coral], [-0.17, 0.36, 0.06, C.sky], [0.18, 0.32, -0.05, C.mustard], [0.52, 0.35, 0.07, C.lilac]];
        drawings.forEach(([u, v, rot, c], i) => {
          p.ctx.save();
          p.ctx.translate(u, v);
          p.ctx.rotate(rot);
          rr(p, -0.13, -0.15, 0.13, 0.15, 0.01, "#fffaf0", { strokes: 20, rim: 0.004 });
          // crayon robot doodle
          p.outline(p.path(roundRect(-0.06, 0.0, 0.06, 0.08, 0.02)), c, 0.008, 0.9);
          p.outline(p.path(roundRect(-0.05, -0.09, 0.05, 0.0, 0.01)), c, 0.008, 0.9);
          p.fill(p.ellipse(-0.025, 0.04, 0.008, 0.008), C.ink);
          p.fill(p.ellipse(0.025, 0.04, 0.008, 0.008), C.ink);
          arc(p, 0, 0.025, 0.015, Math.PI + 0.5, Math.PI * 2 - 0.5, C.ink, 0.004);
          if (i % 2) p.pencil([[0.05, -0.04], [0.1, 0.02]], c, 0.008, false, 0.9);
          else p.pencil([[0, 0.08], [0, 0.11]], c, 0.006, false, 0.9);
          p.ctx.restore();
          disc(p, u, v + 0.14, 0.014, [C.coral, C.sage, C.dusk, C.mustard][i]!);
        });
      }, 5),
      cutPiece("Pip", [-0.38, 0.38, 0.68], (p) => drawPip(p, 0, 0, 1.55, { wave: true }), { v: VF(70), z: -0.1 }, { hero: true }),
      cutPiece("Crayon cup", [-0.22, 0.22, 0.42], (p) => drawCrayons(p, 0, 0, 1.4), { v: VF(64), z: 0.3 }),
    ],
    page: (p) => {
      floorPage(p, C.floor, C.lilac, 5);
      storyText(p, 5, "Your turn", [
        "Pip helps in the workshop,",
        "on the play mat and with Lola.",
        "What would YOUR robot help",
        "with? Draw it in the frame,",
        "then tell a friend about it.",
      ]);
      // an empty dotted frame to draw in
      const { ctx } = p;
      ctx.save();
      ctx.setLineDash([0.012, 0.012]);
      ctx.strokeStyle = C.ink;
      ctx.globalAlpha = 0.6;
      ctx.lineWidth = 0.004;
      ctx.beginPath();
      ctx.roundRect(0.42, -0.7, 0.54, 0.44, 0.04);
      ctx.stroke();
      ctx.restore();
      p.text("my helper robot", 0.69, -0.3, 0.03, C.terracotta, "Fraunces, Georgia, serif", "center", "700");
    },
  },
];

// ---------------------------------------------------------------------------
// Covers
// ---------------------------------------------------------------------------
function coverArt(p: Painter, w: number, h: number, front: boolean) {
  const { ctx } = p;
  ctx.fillStyle = C.dusk;
  ctx.fillRect(0, -h / 2, w, h);
  // soft corduroy-ish cloth texture
  for (let i = 0; i < 700; i++) {
    const u = (i / 700) * w;
    ctx.globalAlpha = 0.07 + p.r(0, 0.05);
    ctx.strokeStyle = i % 2 ? "#566c8e" : "#8aa0c0";
    ctx.lineWidth = 0.0014;
    ctx.beginPath();
    ctx.moveTo(u, -h / 2);
    ctx.lineTo(u, h / 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = "rgba(0,0,0,0.18)";
  ctx.fillRect(front ? 0.06 : w - 0.072, -h / 2, 0.012, h);
  if (!front) {
    p.text("Design Daily · Book two", w / 2, -h / 2 + 0.12, 0.03, C.cream, undefined, "center", "500");
    return;
  }
  // stars
  for (let i = 0; i < 40; i++) p.fill(p.ellipse(p.r(0.1, w - 0.05), p.r(-h / 2 + 0.05, h / 2 - 0.05), 0.005, 0.005), C.honey, p.r(0.4, 0.9));
  // a round label like a moon
  const cu = (0.1 + w) / 2;
  glow(p, cu, 0.08, 0.5, C.honey, 0.35);
  disc(p, cu, 0.08, 0.36, C.cream);
  p.text("Pip", cu, 0.24, 0.13, C.terracotta, "Fraunces, Georgia, serif", "center", "800");
  p.text("the Helper Robot", cu, 0.17, 0.05, C.ink, "Fraunces, Georgia, serif", "center", "700");
  drawPip(p, cu, -0.24, 1.0, { wave: true });
  p.text("a bedtime pop-up book", cu, -h / 2 + 0.12, 0.034, C.cream, "Fraunces, Georgia, serif", "center", "500");
}

export const ROBOT: BookContent = {
  id: "robot",
  title: "Pip the Helper Robot",
  spreads: SPREADS,
  cover: coverArt,
  cloth: "#5a6f90",
  board: { core: "#a39686", skin: "#f6eddc" },
  grain: { tone: 1.5, relief: 1.7 },
};
