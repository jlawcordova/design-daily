// The ransom-note headline: every letter cut from a different magazine page.
//
// What sells "cut out of a magazine" is that no two neighbours agree:
// different typeface, size, case, ink and paper, each scrap rotated a few
// degrees, glued slightly off the baseline, with scissor-cut edges that are
// never quite straight. A seeded random generator keeps the layout the same
// on every visit (and in screenshots).

type Look = {
  font: string;
  weight?: number;
  italic?: boolean;
  bg: string;
  fg: string;
  lower?: boolean;
  size?: number;
  dots?: string; // halftone colour printed under the letter
};

const LOOKS: Look[] = [
  { font: "Anton", bg: "#141414", fg: "#ffffff", size: 1.05 },
  { font: "Playfair Display", weight: 900, italic: true, bg: "#f3efe4", fg: "#151515", size: 1.1 },
  { font: "Archivo Black", bg: "#ff4fa3", fg: "#ffffff", size: 0.92 },
  { font: "Alfa Slab One", bg: "#ffe14d", fg: "#141414", size: 0.95 },
  { font: "Abril Fatface", bg: "#ffffff", fg: "#e0262e", size: 1.2 },
  { font: "Shrikhand", bg: "#e0262e", fg: "#fff4dc", lower: true, size: 1.0 },
  { font: "Courier Prime", weight: 700, bg: "#f6f3ea", fg: "#1a3f9c", lower: true, size: 1.05, dots: "#9ec5ff" },
  { font: "Lobster", bg: "#7fd3ff", fg: "#121212", size: 1.15 },
  { font: "Anton", bg: "#c9a7ff", fg: "#1b1030", size: 0.98 },
  { font: "Playfair Display", weight: 900, bg: "#ffffff", fg: "#111111", size: 1.25 },
  { font: "Alfa Slab One", bg: "#1d6b4f", fg: "#ffe9f4", size: 0.9 },
  { font: "Archivo Black", bg: "#fff7d6", fg: "#ff3d8b", size: 1.0, dots: "#ffc2dc" },
];

function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Scissor cuts: a quad with jittered corners and a few nicks along each edge.
function scissorPolygon(r: () => number) {
  const j = (n: number) => (r() - 0.5) * n;
  const pts: string[] = [];
  const edge = (x0: number, y0: number, x1: number, y1: number) => {
    const steps = 2 + Math.floor(r() * 3);
    for (let i = 0; i < steps; i++) {
      const t = i / steps;
      const x = x0 + (x1 - x0) * t + (i ? j(3) : 0);
      const y = y0 + (y1 - y0) * t + (i ? j(3) : 0);
      pts.push(`${x.toFixed(1)}% ${y.toFixed(1)}%`);
    }
  };
  const c = [
    [0 + r() * 6, 0 + r() * 8],
    [100 - r() * 6, 0 + r() * 8],
    [100 - r() * 6, 100 - r() * 8],
    [0 + r() * 6, 100 - r() * 8],
  ] as const;
  edge(c[0][0], c[0][1], c[1][0], c[1][1]);
  edge(c[1][0], c[1][1], c[2][0], c[2][1]);
  edge(c[2][0], c[2][1], c[3][0], c[3][1]);
  edge(c[3][0], c[3][1], c[0][0], c[0][1]);
  return `polygon(${pts.join(",")})`;
}

export function buildHeadline(host: HTMLElement, lines: string[], seed = 7) {
  const r = rng(seed);
  host.innerHTML = "";
  let last = -1;
  lines.forEach((line, li) => {
    const row = document.createElement("div");
    row.className = "rn-line" + (li === lines.length - 1 && lines.length > 2 ? " rn-small" : "");
    for (const ch of line) {
      if (ch === " ") {
        const gap = document.createElement("span");
        gap.className = "rn-gap";
        row.append(gap);
        continue;
      }
      let k = Math.floor(r() * LOOKS.length);
      if (k === last) k = (k + 1 + Math.floor(r() * (LOOKS.length - 1))) % LOOKS.length;
      last = k;
      const look = LOOKS[k]!;
      const cut = document.createElement("span");
      cut.className = "rn-cut";
      cut.style.setProperty("--rot", `${((r() - 0.5) * 16).toFixed(1)}deg`);
      cut.style.setProperty("--dy", `${((r() - 0.5) * 0.16).toFixed(3)}em`);
      cut.style.setProperty("--lift", `${(0.5 + r()).toFixed(2)}`);
      const scrap = document.createElement("span");
      scrap.className = "rn-scrap";
      scrap.textContent = look.lower ? ch.toLowerCase() : ch;
      Object.assign(scrap.style, {
        fontFamily: `"${look.font}", serif`,
        fontWeight: String(look.weight ?? 400),
        fontStyle: look.italic ? "italic" : "normal",
        background: look.dots
          ? `radial-gradient(circle, ${look.dots} 28%, transparent 31%) 0 0 / 5px 5px, ${look.bg}`
          : look.bg,
        color: look.fg,
        fontSize: `${(look.size ?? 1) * (0.92 + r() * 0.2)}em`,
        clipPath: scissorPolygon(r),
        padding: `${(0.06 + r() * 0.08).toFixed(2)}em ${(0.1 + r() * 0.1).toFixed(2)}em`,
      });
      cut.append(scrap);
      row.append(cut);
    }
    host.append(row);
  });
}
