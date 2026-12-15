// Sticker artwork, drawn once with Canvas 2D into two textures per sticker.
//
// A sticker is described like a print job: SVG paths in a design box, split
// into what the printer would separate:
//   foil   areas of metallic foil (silver, or holographic in the shader)
//   tints  transparent inks printed over the foil (the foil shines through)
//   lines  opaque ink outlines (no foil under them)
//   border the white die-cut paper margin around everything
//
// Texture A (RGBA): rgb = tint / ink colour, a = sticker shape incl. border
// Texture B (RGBA): r = height (puffy dome + bevel + pressed-in lines),
//                   g = foil coverage, a = soft shape for the drop shadow

export type Pattern = 0 | 1 | 2 | 3; // prism, rings, glitter, brushed

export type Art = {
  w: number;
  h: number;
  foil: string[];
  tints?: { d: string; fill: string | ((ctx: CanvasRenderingContext2D) => CanvasGradient) }[];
  lines?: { d: string; width: number; fill?: boolean }[];
  ink?: string;
  border: number;
  pattern: Pattern;
  holo: number;
  height: number; // puffiness, CSS px at 100% size
};

const INK = "#3b2160";

// --- helpers to build paths ---------------------------------------------------
function star(cx: number, cy: number, R: number, r: number, n = 5, rot = -Math.PI / 2) {
  let d = "";
  for (let i = 0; i < n * 2; i++) {
    const a = rot + (i * Math.PI) / n;
    const rr = i % 2 ? r : R;
    d += `${i ? "L" : "M"}${(cx + Math.cos(a) * rr).toFixed(2)} ${(cy + Math.sin(a) * rr).toFixed(2)}`;
  }
  return d + "Z";
}
function circle(cx: number, cy: number, r: number) {
  return `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
}
function band(cx: number, cy: number, r0: number, r1: number) {
  // upper half annulus
  return `M${cx - r1} ${cy}A${r1} ${r1} 0 0 1 ${cx + r1} ${cy}L${cx + r0} ${cy}A${r0} ${r0} 0 0 0 ${cx - r0} ${cy}Z`;
}
function sparkle(cx: number, cy: number, R: number, r: number) {
  // four-point twinkle with concave sides
  const k = r;
  return (
    `M${cx} ${cy - R}Q${cx + k} ${cy - k} ${cx + R} ${cy}Q${cx + k} ${cy + k} ${cx} ${cy + R}` +
    `Q${cx - k} ${cy + k} ${cx - R} ${cy}Q${cx - k} ${cy - k} ${cx} ${cy - R}Z`
  );
}

// --- the unicorn ---------------------------------------------------------------
// An original head-and-neck profile facing right: rounded muzzle, closed
// lashy eye, a curly rainbow mane, and a spiral horn.
const UNI_HEAD =
  "M24 112C21 96 23 80 30 66C36 54 42 42 47 33" +
  "C45 25 47 17 52 11C56 17 58 24 57 31" +
  "C63 32 69 35 74 40C81 46 88 54 93 61" +
  "C97 66 96 74 90 76C84 78 78 76 72 77" +
  "C65 79 59 81 55 86C51 92 50 102 52 112Z";
const UNI_HORN = "M58 32C61 22 67 10 76 1C74 13 71 25 68 36C65 35 61 33 58 32Z";
const UNI_MANE =
  "M52 11C44 8 33 12 32 22C24 21 17 28 21 36C12 37 8 47 14 53C5 56 4 68 12 72C4 77 5 89 14 92" +
  "C8 98 11 108 20 109C22 110 23 111 24 112C21 96 23 80 30 66C36 54 42 42 47 33C45 25 47 17 52 11Z";
const UNI_FORELOCK = "M57 31C60 25 67 24 70 29C71 33 68 37 65 36C66 33 64 31 61 33C60 33 58 32 57 31Z";

export const UNICORN: Art = {
  w: 100,
  h: 114,
  foil: [UNI_HEAD, UNI_MANE, UNI_HORN, UNI_FORELOCK],
  tints: [
    {
      d: UNI_MANE,
      fill: (ctx) => {
        const g = ctx.createLinearGradient(0, 8, 0, 110);
        g.addColorStop(0.0, "#ff8fd0");
        g.addColorStop(0.3, "#c79bff");
        g.addColorStop(0.55, "#8fc8ff");
        g.addColorStop(0.8, "#8ff0d2");
        g.addColorStop(1.0, "#ffd68f");
        return g;
      },
    },
    { d: UNI_FORELOCK, fill: "#ff9fd8" },
    { d: UNI_HORN, fill: "#ffe2a0" },
    { d: circle(76, 62, 5), fill: "#ffb5d9" },
  ],
  lines: [
    { d: UNI_HEAD, width: 1.6 },
    { d: UNI_MANE, width: 1.6 },
    { d: UNI_HORN, width: 1.4 },
    { d: UNI_FORELOCK, width: 1.3 },
    // horn spiral
    { d: "M60 27C63 28 66 29 69 30M63 20C66 21 69 22 71 23M66 13C68 14 70 15 73 15M70 7C71 8 72 8 74 8", width: 1.2 },
    // mane curls
    { d: "M32 22C35 26 39 27 43 26M21 36C25 40 30 41 35 39M14 53C19 56 24 56 29 53M12 72C17 74 22 74 26 71M14 92C18 93 21 92 24 89", width: 1.2 },
    // closed eye with lashes
    { d: "M66 48C69 52 74 52 77 48M68 51L66 54M71.5 52.3L71 55.5M75 51L76.5 54", width: 1.4 },
    // nostril and smile
    { d: "M86 66C87.5 65 89.5 65.5 89.5 67.5M82 73C84 74.5 86.5 74.5 88 73", width: 1.2 },
    // ear inner
    { d: "M52 17C54 21 55 25 54 29", width: 1.1 },
  ],
  border: 4.5,
  pattern: 0,
  holo: 0.75,
  height: 5,
};

// --- rainbow -------------------------------------------------------------------
const RB_COLORS = ["#ff6b81", "#ffa654", "#ffe866", "#7de89a", "#6cbfff", "#b98cff"];
function rainbow(): Art {
  const cx = 60, cy = 58;
  const tints = RB_COLORS.map((c, i) => ({ d: band(cx, cy, 48 - (i + 1) * 5.4, 48 - i * 5.4), fill: c }));
  const bands = RB_COLORS.map((_, i) => band(cx, cy, 48 - (i + 1) * 5.4, 48 - i * 5.4));
  const cloud = (x: number) =>
    `${circle(x - 8, cy + 3, 8)}${circle(x + 1, cy - 3, 10)}${circle(x + 10, cy + 3, 8)}${circle(x + 1, cy + 6, 8)}`;
  const cloudL = cloud(cx - 39.6);
  const cloudR = cloud(cx + 39.6 - 2);
  return {
    w: 120,
    h: 76,
    foil: [...bands, cloudL, cloudR],
    tints,
    lines: [
      { d: band(cx, cy, 48 - 6 * 5.4, 48), width: 1.5 },
    ],
    border: 4.5,
    pattern: 3,
    holo: 0.35,
    height: 4,
  };
}
export const RAINBOW = rainbow();

// clouds sit on top of the rainbow ends as their own foil with outlines
(() => {
  const cy = 58;
  const cloud = (x: number) => [circle(x - 8, cy + 3, 8), circle(x + 1, cy - 3, 10), circle(x + 10, cy + 3, 8), circle(x + 1, cy + 6, 8)];
  const parts = [...cloud(20.4), ...cloud(97.6)];
  RAINBOW.tints!.push(...parts.map((d) => ({ d, fill: "#ffffff" })));
  // outline of the union is drawn in art() via `outlineUnion`
  (RAINBOW as Art & { union?: string[] }).union = parts;
})();

// --- stars -----------------------------------------------------------------------
export const STAR = (pattern: Pattern, holo: number, tint = "#ffffff"): Art => ({
  w: 100,
  h: 96,
  foil: [star(50, 52, 47, 21)],
  tints: [{ d: star(50, 52, 47, 21), fill: tint }],
  lines: [{ d: star(50, 52, 47, 21), width: 1.4 }],
  border: 5,
  pattern,
  holo,
  height: 6,
});

export const SHOOTING_STAR: Art = {
  w: 140,
  h: 84,
  foil: [
    star(104, 40, 34, 15, 5, -Math.PI / 2 + 0.25),
    "M8 28C40 22 70 26 90 30L88 40C66 38 38 36 10 36C6 36 4 29 8 28Z",
    "M14 46C42 44 66 44 86 46L86 54C64 54 42 56 16 56C10 56 9 47 14 46Z",
    "M24 64C48 62 68 60 90 58L92 66C70 70 50 72 26 72C20 72 19 65 24 64Z",
  ],
  tints: [
    { d: "M8 28C40 22 70 26 90 30L88 40C66 38 38 36 10 36C6 36 4 29 8 28Z", fill: "#ff9bd2" },
    { d: "M14 46C42 44 66 44 86 46L86 54C64 54 42 56 16 56C10 56 9 47 14 46Z", fill: "#c4a0ff" },
    { d: "M24 64C48 62 68 60 90 58L92 66C70 70 50 72 26 72C20 72 19 65 24 64Z", fill: "#8fd1ff" },
    { d: star(104, 40, 34, 15, 5, -Math.PI / 2 + 0.25), fill: "#fff3c8" },
  ],
  lines: [{ d: star(104, 40, 34, 15, 5, -Math.PI / 2 + 0.25), width: 1.4 }],
  border: 5,
  pattern: 0,
  holo: 0.9,
  height: 5,
};

const HEART_D = "M50 90C30 74 6 60 6 36C6 20 18 8 32 8C41 8 47 13 50 20C53 13 59 8 68 8C82 8 94 20 94 36C94 60 70 74 50 90Z";
export const HEART: Art = {
  w: 100,
  h: 96,
  foil: [HEART_D],
  tints: [{ d: HEART_D, fill: "#ff8ec8" }],
  lines: [{ d: HEART_D, width: 1.4 }],
  border: 5,
  pattern: 2,
  holo: 1,
  height: 6,
};

export const SPARKLE: Art = {
  w: 100,
  h: 100,
  foil: [sparkle(50, 50, 46, 9)],
  lines: [{ d: sparkle(50, 50, 46, 9), width: 1.4 }],
  border: 5,
  pattern: 3,
  holo: 0.4,
  height: 5,
};

// --- rasterizing --------------------------------------------------------------------
export type Baked = {
  a: HTMLCanvasElement;
  b: Uint8Array;
  w: number;
  h: number;
  /** quad size in design units, including the padding for border + shadow */
  boxW: number;
  boxH: number;
  /** low-res shape mask for hit-testing */
  hit: { w: number; h: number; data: Uint8Array };
  art: Art;
};

const PAD = 12; // design units around the art (border + shadow blur)

function boxBlur(src: Float32Array, w: number, h: number, r: number) {
  // three box passes ≈ a Gaussian; separable, O(1) per pixel per pass
  const tmp = new Float32Array(src.length);
  let a = src, b = tmp;
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 0; y < h; y++) {
      let acc = 0;
      const row = y * w;
      for (let x = -r; x <= r; x++) acc += a[row + Math.min(w - 1, Math.max(0, x))]!;
      for (let x = 0; x < w; x++) {
        b[row + x] = acc / (2 * r + 1);
        acc += a[row + Math.min(w - 1, x + r + 1)]! - a[row + Math.max(0, x - r)]!;
      }
    }
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let y = -r; y <= r; y++) acc += b[Math.min(h - 1, Math.max(0, y)) * w + x]!;
      for (let y = 0; y < h; y++) {
        a[y * w + x] = acc / (2 * r + 1);
        acc += b[Math.min(h - 1, y + r + 1) * w + x]! - b[Math.max(0, y - r) * w + x]!;
      }
    }
  }
  return a;
}

export function bake(art: Art, longSide: number): Baked {
  const boxW = art.w + PAD * 2;
  const boxH = art.h + PAD * 2;
  const k = longSide / Math.max(boxW, boxH);
  const w = Math.round(boxW * k);
  const h = Math.round(boxH * k);

  const mk = () => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    ctx.setTransform(k, 0, 0, k, PAD * k, PAD * k);
    ctx.lineJoin = ctx.lineCap = "round";
    return { c, ctx };
  };
  const paths = (ds: string[]) => ds.map((d) => new Path2D(d));
  const foil = paths(art.foil);
  const union = (art as Art & { union?: string[] }).union ? paths((art as Art & { union?: string[] }).union!) : [];

  // shape incl. border: fill + a fat round stroke grows each path by `border`
  const shape = (ctx: CanvasRenderingContext2D, color: string) => {
    ctx.fillStyle = ctx.strokeStyle = color;
    ctx.lineWidth = art.border * 2;
    for (const p of foil) {
      ctx.fill(p);
      ctx.stroke(p);
    }
  };
  const drawLines = (ctx: CanvasRenderingContext2D, color: string, extra = 0) => {
    ctx.strokeStyle = color;
    for (const l of art.lines ?? []) {
      ctx.lineWidth = l.width + extra;
      ctx.stroke(new Path2D(l.d));
    }
    // clouds: outline the union by stroking every circle, then refilling
    if (union.length) {
      ctx.lineWidth = 1.5 + extra;
      for (const p of union) ctx.stroke(p);
    }
  };

  // --- texture A: colour --------------------------------------------------------
  const A = mk();
  shape(A.ctx, "#ffffff");
  for (const t of art.tints ?? []) {
    A.ctx.fillStyle = typeof t.fill === "string" ? t.fill : t.fill(A.ctx);
    A.ctx.fill(new Path2D(t.d));
  }
  drawLines(A.ctx, art.ink ?? INK);
  if (union.length) {
    A.ctx.fillStyle = "#ffffff";
    for (const p of union) A.ctx.fill(p);
  }

  // --- masks for texture B --------------------------------------------------------
  const gray = (draw: (ctx: CanvasRenderingContext2D) => void) => {
    const g = mk();
    g.ctx.fillStyle = "#000";
    g.ctx.save();
    g.ctx.setTransform(1, 0, 0, 1, 0, 0);
    g.ctx.fillRect(0, 0, w, h);
    g.ctx.restore();
    draw(g.ctx);
    const d = g.ctx.getImageData(0, 0, w, h).data;
    const out = new Float32Array(w * h);
    for (let i = 0; i < out.length; i++) out[i] = d[i * 4]! / 255;
    return out;
  };
  const M = gray((ctx) => shape(ctx, "#fff"));
  const F = gray((ctx) => {
    ctx.fillStyle = "#fff";
    for (const p of foil) ctx.fill(p);
    drawLines(ctx, "#000");
    for (const p of union) ctx.fill(p);
  });

  // height: a soft dome over the whole sticker, a firmer bevel at the foil
  // edge, and the ink lines pressed in (they get no foil, so F dips there)
  const px = k; // texels per design unit
  const dome = boxBlur(M.slice(), w, h, Math.max(1, Math.round(art.border * px * 0.9)));
  const bevel = boxBlur(F.slice(), w, h, Math.max(1, Math.round(1.1 * px)));
  const S = boxBlur(M.slice(), w, h, Math.max(1, Math.round(2.8 * px)));

  const B = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const hgt = M[i]! * (0.45 * dome[i]! + 0.55 * bevel[i]!);
    B[i * 4] = Math.round(Math.min(1, hgt) * 255);
    B[i * 4 + 1] = Math.round(F[i]! * 255);
    B[i * 4 + 2] = 0;
    B[i * 4 + 3] = Math.round(Math.min(1, S[i]!) * 255);
  }

  // hit mask at 1/4 res
  const hw = Math.ceil(w / 4), hh = Math.ceil(h / 4);
  const hit = new Uint8Array(hw * hh);
  for (let y = 0; y < hh; y++) for (let x = 0; x < hw; x++) hit[y * hw + x] = M[Math.min(h - 1, y * 4) * w + Math.min(w - 1, x * 4)]! > 0.5 ? 1 : 0;

  return { a: A.c, b: B, w, h, boxW, boxH, hit: { w: hw, h: hh, data: hit }, art };
}
