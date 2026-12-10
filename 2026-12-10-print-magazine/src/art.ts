// The "photographs": continuous-tone illustrations painted with Canvas 2D.
// They play the role of the RGB originals a designer hands to the printer;
// the halftone pipeline never knows they weren't photos.

export type Art = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A wobbly 1D curve: a few sines with random phases (poor man's 1D noise). */
function ridge(rand: () => number, octaves: [freq: number, amp: number][]) {
  const phases = octaves.map(() => rand() * Math.PI * 2);
  return (x: number) =>
    octaves.reduce((s, [f, a], i) => s + Math.sin(x * f + phases[i]!) * a, 0);
}

function hill(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  base: (x: number) => number,
  top: string,
  bottom: string,
) {
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 4) ctx.lineTo(x, base(x));
  ctx.lineTo(w, h);
  ctx.closePath();
  let minY = h;
  for (let x = 0; x <= w; x += 8) minY = Math.min(minY, base(x));
  const g = ctx.createLinearGradient(0, minY, 0, h);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fill();
}

/** Grass strokes and shading so the halftone has texture to chew on. */
function grass(
  ctx: CanvasRenderingContext2D,
  rand: () => number,
  w: number,
  h: number,
  base: (x: number) => number,
  colors: string[],
  count: number,
) {
  ctx.lineWidth = 1.2;
  for (let i = 0; i < count; i++) {
    const x = rand() * w;
    const y = base(x) + 6 + rand() * (h - base(x));
    const len = 3 + rand() * 7;
    ctx.strokeStyle = colors[(rand() * colors.length) | 0]!;
    ctx.globalAlpha = 0.25 + rand() * 0.35;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rand() - 0.3) * 4, y - len);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** Batan Island cliff pastures at golden hour, with the title knocked out. */
export const hero: Art = (ctx, w, h) => {
  const rand = rng(12);
  const horizon = h * 0.5;

  // Sky: deep blue overhead fading into a warm haze at the horizon.
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, "#1f3f73");
  sky.addColorStop(0.45, "#6a7fa8");
  sky.addColorStop(0.8, "#e8a67f");
  sky.addColorStop(1, "#f6d7a4");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizon + 2);

  // Sun and glow.
  const sx = w * 0.7;
  const sy = horizon - h * 0.055;
  const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, w * 0.45);
  glow.addColorStop(0, "rgba(255,236,190,0.9)");
  glow.addColorStop(1, "rgba(255,200,150,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, horizon);
  ctx.fillStyle = "#fff6dc";
  ctx.beginPath();
  ctx.arc(sx, sy, w * 0.055, 0, Math.PI * 2);
  ctx.fill();

  // Long flat clouds lit from below.
  for (let i = 0; i < 9; i++) {
    const cy = horizon * (0.42 + rand() * 0.45);
    const cx = rand() * w;
    const cw = w * (0.18 + rand() * 0.35);
    ctx.fillStyle = `rgba(${240 + rand() * 15},${170 + rand() * 40},${150 + rand() * 30},${0.25 + rand() * 0.3})`;
    ctx.beginPath();
    ctx.ellipse(cx, cy, cw / 2, 3 + rand() * 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sea, with a glittering path under the sun.
  const sea = ctx.createLinearGradient(0, horizon, 0, h * 0.72);
  sea.addColorStop(0, "#5f8fa6");
  sea.addColorStop(1, "#1d4c63");
  ctx.fillStyle = sea;
  ctx.fillRect(0, horizon, w, h * 0.3);
  for (let i = 0; i < 160; i++) {
    const y = horizon + 2 + rand() ** 1.6 * h * 0.2;
    const spread = 6 + (y - horizon) * 0.9;
    const x = sx + (rand() - 0.5) * spread * 2;
    ctx.fillStyle = `rgba(255,236,196,${0.35 + rand() * 0.5})`;
    ctx.fillRect(x, y, 4 + rand() * 18, 1.2);
  }

  // Distant island on the horizon (Sabtang, roughly).
  const isle = ridge(rand, [[0.02, 6], [0.07, 2]]);
  ctx.fillStyle = "#6d7c93";
  ctx.beginPath();
  ctx.moveTo(w * 0.05, horizon + 1);
  for (let x = w * 0.05; x <= w * 0.42; x += 3) {
    const t = (x - w * 0.05) / (w * 0.37);
    ctx.lineTo(x, horizon - Math.sin(t * Math.PI) ** 0.7 * (16 + isle(x)));
  }
  ctx.lineTo(w * 0.42, horizon + 1);
  ctx.fill();

  // Three layers of rolling pasture, lighter as they recede.
  const far = ridge(rand, [[0.008, 22], [0.023, 7]]);
  const mid = ridge(rand, [[0.006, 34], [0.019, 10]]);
  const near = ridge(rand, [[0.005, 44], [0.016, 12]]);
  const farY = (x: number) => h * 0.62 + far(x) - x * 0.07;
  const midY = (x: number) => h * 0.72 + mid(x) + x * 0.05;
  const nearY = (x: number) => h * 0.85 + near(x) - x * 0.07;

  // Cliff face where the far pasture drops into the sea.
  ctx.fillStyle = "#6b5b48";
  ctx.beginPath();
  ctx.moveTo(w * 0.45, farY(w * 0.45) + 30);
  for (let x = w * 0.45; x <= w; x += 4) ctx.lineTo(x, farY(x) - 2);
  ctx.lineTo(w, farY(w) + 60);
  ctx.fill();
  hill(ctx, w, h, (x) => farY(x) + 6 + Math.max(0, x - w * 0.5) * 0.06, "#c3c57a", "#7f9a4c");
  // Lighthouse on the far ridge.
  const lx0 = w * 0.3;
  const ly0 = farY(lx0) + 8;
  ctx.save();
  ctx.translate(lx0, ly0);
  ctx.scale(1.25, 1.25);
  const lx = 0;
  const ly = 0;
  ctx.fillStyle = "#f4f1e8";
  ctx.beginPath();
  ctx.moveTo(lx - 9, ly);
  ctx.lineTo(lx - 6, ly - 62);
  ctx.lineTo(lx + 6, ly - 62);
  ctx.lineTo(lx + 9, ly);
  ctx.fill();
  ctx.fillStyle = "#c9c2b3";
  ctx.fillRect(lx + 1, ly - 62, 5, 62);
  ctx.fillStyle = "#2a2a2a";
  ctx.fillRect(lx - 9, ly - 70, 18, 8);
  ctx.fillStyle = "#ffe9a8";
  ctx.fillRect(lx - 5, ly - 80, 10, 10);
  ctx.fillStyle = "#3a2a22";
  ctx.beginPath();
  ctx.moveTo(lx - 8, ly - 80);
  ctx.lineTo(lx, ly - 90);
  ctx.lineTo(lx + 8, ly - 80);
  ctx.fill();
  ctx.fillStyle = "#e9e3d4";
  ctx.fillRect(lx + 10, ly - 14, 26, 14);
  ctx.fillStyle = "#9e3b2a";
  ctx.fillRect(lx + 8, ly - 18, 30, 5);
  ctx.restore();

  hill(ctx, w, h, midY, "#8aa64e", "#45662b");
  grass(ctx, rand, w, h, midY, ["#a8bd6c", "#3f5d27"], 900);

  // Stone walls stitched along the middle pasture.
  ctx.strokeStyle = "#a59c88";
  ctx.lineWidth = 2;
  ctx.setLineDash([3, 2]);
  for (const off of [26, 70]) {
    ctx.beginPath();
    for (let x = 0; x <= w; x += 6) ctx.lineTo(x, midY(x) + off + Math.sin(x * 0.01) * 10);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Grazing cattle.
  for (let i = 0; i < 9; i++) {
    const cx = w * (0.08 + rand() * 0.85);
    const cy = midY(cx) + 20 + rand() * 60;
    const s = 0.6 + (cy / h) * 0.6;
    ctx.fillStyle = rand() > 0.4 ? "#3b2a20" : "#8a5a36";
    ctx.beginPath();
    ctx.ellipse(cx, cy, 7 * s, 3.6 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(cx + 5 * s, cy - 4 * s, 4 * s, 4 * s);
    ctx.fillRect(cx - 5 * s, cy, 1.5 * s, 5 * s);
    ctx.fillRect(cx + 4 * s, cy, 1.5 * s, 5 * s);
  }

  hill(ctx, w, h, nearY, "#4f7330", "#16260f");
  grass(ctx, rand, w, h, nearY, ["#86a24c", "#1c2e14", "#c2c27a"], 2600);

  // Title knocked out of the sky: drawn in white so it gets *no* ink on any
  // plate. Misregistration then shows up as coloured fringes inside it.
  ctx.fillStyle = "#ffffff";
  ctx.font = `${w * 0.3}px "Anton", "Impact", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillText("BATANES", w / 2, h * 0.3);
};

/** An Ivatan stone house under a thick cogon roof. */
export const house: Art = (ctx, w, h) => {
  const rand = rng(7);

  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.55);
  sky.addColorStop(0, "#8fb7d6");
  sky.addColorStop(1, "#e6eef0");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Sea strip and far hill.
  ctx.fillStyle = "#3f7d97";
  ctx.fillRect(0, h * 0.5, w, h * 0.06);
  const back = ridge(rand, [[0.02, 10], [0.05, 4]]);
  hill(ctx, w, h, (x) => h * 0.55 + back(x), "#97ab62", "#5b7a3a");

  // Walls: base colour, then individual stones.
  const x0 = w * 0.2;
  const x1 = w * 0.8;
  const y0 = h * 0.52;
  const y1 = h * 0.84;
  ctx.fillStyle = "#cbbca3";
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  for (let y = y0; y < y1; y += 9) {
    for (let x = x0 + (rand() * 6 - 6); x < x1; x += 10 + rand() * 9) {
      const sw = 8 + rand() * 10;
      const tone = 150 + rand() * 70;
      ctx.fillStyle = `rgb(${tone + 10},${tone},${tone - 22})`;
      ctx.beginPath();
      ctx.roundRect(Math.max(x, x0), y, Math.min(sw, x1 - Math.max(x, x0)), 7.5, 3);
      ctx.fill();
    }
  }
  // Shade the right wall to give it volume.
  const shade = ctx.createLinearGradient(x0, 0, x1, 0);
  shade.addColorStop(0, "rgba(0,0,0,0)");
  shade.addColorStop(1, "rgba(40,30,20,0.35)");
  ctx.fillStyle = shade;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);

  // Door and windows.
  ctx.fillStyle = "#3a2a1e";
  ctx.fillRect(w * 0.46, h * 0.63, w * 0.1, h * 0.21);
  ctx.fillStyle = "#5a3d28";
  ctx.fillRect(w * 0.27, h * 0.62, w * 0.09, h * 0.08);
  ctx.fillRect(w * 0.65, h * 0.62, w * 0.09, h * 0.08);

  // Thick cogon roof, drawn as a fan of straw strokes.
  ctx.fillStyle = "#a77d3c";
  ctx.beginPath();
  ctx.moveTo(w * 0.12, h * 0.55);
  ctx.lineTo(w * 0.32, h * 0.2);
  ctx.lineTo(w * 0.68, h * 0.2);
  ctx.lineTo(w * 0.88, h * 0.55);
  ctx.quadraticCurveTo(w * 0.5, h * 0.6, w * 0.12, h * 0.55);
  ctx.fill();
  ctx.save();
  ctx.clip();
  for (let i = 0; i < 1400; i++) {
    const x = w * 0.1 + rand() * w * 0.8;
    const y = h * 0.18 + rand() * h * 0.4;
    const lean = (x - w / 2) * 0.12;
    const tone = rand();
    ctx.strokeStyle = tone > 0.6 ? "#e0bb6e" : tone > 0.25 ? "#8d6430" : "#5c3f1c";
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + lean * 0.3, y + 10 + rand() * 12);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const roofShade = ctx.createLinearGradient(0, h * 0.2, 0, h * 0.58);
  roofShade.addColorStop(0, "rgba(255,230,170,0.25)");
  roofShade.addColorStop(1, "rgba(50,30,10,0.4)");
  ctx.fillStyle = roofShade;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  // Ground.
  hill(ctx, w, h, () => h * 0.84, "#6f8c3f", "#3b5624");
  grass(ctx, rand, w, h, () => h * 0.84, ["#9cb35c", "#2b4219"], 500);
};

export const ART: Record<string, Art> = { hero, house };
