// Colour separation + screening: the two jobs a print RIP does before a plate
// is ever made. Everything here is a formula per pixel, written in plain TS
// because the page is static and only renders when a setting changes.

export type Plate = "c" | "m" | "y" | "k";
export const PLATES: Plate[] = ["c", "m", "y", "k"];

export type Screen =
  | { kind: "am"; cell: number } // amplitude modulated: fixed grid, dot size varies
  | { kind: "fm"; grain: number } // frequency modulated: fixed grain, dot count varies
  | { kind: "contone" }; // no screen at all, ink amount as opacity (for comparison)

/** Classic screen angles. 30° apart for C/M/K so their grids form a rosette
 *  instead of moiré; yellow is the least visible ink so it gets the leftover 0°. */
export const SCREEN_ANGLES: Record<Plate, number> = { c: 15, m: 75, y: 0, k: 45 };

// ---------------------------------------------------------------------------
// 1. Separation: RGB light -> CMYK ink coverage (0..1 per plate)
// ---------------------------------------------------------------------------

/**
 * Naive "device" separation. Each ink absorbs one primary of light:
 * cyan eats red, magenta eats green, yellow eats blue. So the amount of cyan
 * is how much red is *missing*. Then under colour removal (UCR) swaps the
 * grey part that all three share for black ink, which is cheaper, dries
 * faster and gives a deeper neutral than C+M+Y stacked.
 */
export function separate(
  rgba: Uint8ClampedArray,
  ucr: number,
): Record<Plate, Float32Array> {
  const n = rgba.length / 4;
  const out = {
    c: new Float32Array(n),
    m: new Float32Array(n),
    y: new Float32Array(n),
    k: new Float32Array(n),
  };
  for (let i = 0; i < n; i++) {
    const c = 1 - rgba[i * 4]! / 255;
    const m = 1 - rgba[i * 4 + 1]! / 255;
    const y = 1 - rgba[i * 4 + 2]! / 255;
    const k = Math.min(c, m, y) * ucr;
    out.c[i] = c - k;
    out.m[i] = m - k;
    out.y[i] = y - k;
    out.k[i] = k;
  }
  return out;
}

// ---------------------------------------------------------------------------
// 2. Screening: coverage -> ink / no ink
// ---------------------------------------------------------------------------

/**
 * A press can't print 37% ink: each spot of the plate either takes ink or
 * doesn't. Screening turns a grey level into a *pattern* whose area is that
 * grey. RIPs do it with a threshold array: for each position inside one
 * halftone cell, a number 0..1 that says at what coverage that spot turns on.
 *
 * We build it the PostScript way: a spot function scores every position in
 * the cell, and sorting by score turns those scores into ranks, so that "turn
 * on everything below 0.37" lights exactly 37% of the cell.
 */
const TILE = 64;
const thresholdTile = (() => {
  const scores = new Float32Array(TILE * TILE);
  for (let j = 0; j < TILE; j++) {
    for (let i = 0; i < TILE; i++) {
      const x = ((i + 0.5) / TILE) * 2 - 1;
      const y = ((j + 0.5) / TILE) * 2 - 1;
      const ax = Math.abs(x);
      const ay = Math.abs(y);
      // Euclidean spot: round dots in the highlights, a checkerboard at 50%,
      // round *holes* in the shadows. Higher score = inks first.
      scores[j * TILE + i] =
        ax + ay <= 1 ? 1 - (x * x + y * y) : (ax - 1) ** 2 + (ay - 1) ** 2 - 1;
    }
  }
  const order = [...scores.keys()].sort((a, b) => scores[b]! - scores[a]!);
  const tile = new Float32Array(TILE * TILE);
  order.forEach((idx, rank) => (tile[idx] = (rank + 0.5) / order.length));
  return tile;
})();

/** Cheap integer hash -> 0..1, used as a white-noise threshold for FM. */
function hash(x: number, y: number, seed: number): number {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/**
 * Turn one plate's coverage into an alpha mask (0..255), one byte per pixel.
 * `scale` is device pixels per CSS pixel, so screen sizes stay in CSS px.
 */
export function screenPlate(
  coverage: Float32Array,
  w: number,
  h: number,
  plate: Plate,
  screen: Screen,
  scale: number,
): Uint8ClampedArray {
  const alpha = new Uint8ClampedArray(w * h);

  if (screen.kind === "contone") {
    for (let i = 0; i < alpha.length; i++) alpha[i] = coverage[i]! * 255;
    return alpha;
  }

  if (screen.kind === "fm") {
    // Stochastic screen: same-size grains, scattered at random. More ink =
    // more grains. Riso "grain touch" and inkjet dithering work like this.
    const g = Math.max(1, Math.round(screen.grain * scale));
    const seed = PLATES.indexOf(plate) + 1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        alpha[i] = coverage[i]! > hash((x / g) | 0, (y / g) | 0, seed) ? 255 : 0;
      }
    }
    return alpha;
  }

  // AM screen: rotate pixel coords into the plate's screen grid, find where
  // we are inside the current cell, look up that spot's threshold.
  const cell = screen.cell * scale;
  const a = (SCREEN_ANGLES[plate] * Math.PI) / 180;
  const cos = Math.cos(a) / cell;
  const sin = Math.sin(a) / cell;
  // Soft edge about one device pixel wide, so dots aren't jaggy.
  const edge = 2.5 / cell;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const c = coverage[i]!;
      if (c < 0.004) continue; // paper stays paper
      if (c > 0.996) {
        alpha[i] = 255;
        continue;
      }
      let u = x * cos + y * sin;
      let v = -x * sin + y * cos;
      u -= Math.floor(u);
      v -= Math.floor(v);
      const t = thresholdTile[((v * TILE) | 0) * TILE + ((u * TILE) | 0)]!;
      alpha[i] = clamp01((c - t) / edge + 0.5) * 255;
    }
  }
  return alpha;
}
