// No. 8: Zumba, a green snake who dances. He counts himself in, "5, 6, 7...",
// and the number in the corner finishes it.
//
// He's one long tube. A spine of [x, y, thickness] points gives both edges, and
// everything on him (belly, plates, markings, leg warmer) is placed by how far
// along the spine and how far across it sits, so it all bends with the dance.
import { curve, type Ink, type Inker, type Outline, type Pt } from "../ink.ts";
import { BLUE, GREEN, LIP, PANEL, PAPER, RED, SHADE, YELLOW, bubble, circle, edges, number, title, type Card } from "../kit.ts";

const ORANGE: Ink = [0, 50, 100];
const LIME: Ink = [50, 0, 100];
const CREAM: Ink = [0, 0, 50];
const ROSE: Ink = [0, 100, 50];
const NIGHT: Ink = [100, 100, 0];

type P = [number, number];

// --- the disco -------------------------------------------------------------

const BALL = { x: 404, y: 112, r: 46 };

function beams(k: Inker) {
  k.flat(PANEL, ORANGE);
  for (let i = 0; i < 9; i++) {
    const a = 0.12 + i * 0.36, b = a + 0.17;
    const p: P = [BALL.x + 1100 * Math.cos(a), BALL.y + 1100 * Math.sin(a)], q: P = [BALL.x + 1100 * Math.cos(b), BALL.y + 1100 * Math.sin(b)];
    k.flat([[[BALL.x, BALL.y], p], [p, q], [q, [BALL.x, BALL.y]]], YELLOW);
  }
}

function ball(k: Inker) {
  const { x, y, r } = BALL;
  k.stroke([[x, 50, 4], [x, y - r, 4]]);
  const o = circle(x, y, r, 28);
  k.flat(o, SHADE);
  // mirrors: a few catch the light, a few go dark
  k.clip(o, () => {
    const rows = [-0.94, -0.62, -0.24, 0.16, 0.54, 0.88, 1.1];
    for (let j = 0; j < rows.length - 1; j++)
      for (let i = -4; i < 4; i++) {
        const pick = (i * 7 + j * 5 + 40) % 6;
        if (pick > 2) continue;
        const at = (u: number, v: number): P => [x + r * Math.sin((u / 4) * 1.45) * Math.sqrt(Math.max(0, 1 - v * v)) * 1.02, y + r * v];
        const t = rows[j]!, b = rows[j + 1]!;
        k.flat([[at(i, t), at(i + 1, t)], [at(i + 1, t), at(i + 1, b)], [at(i + 1, b), at(i, b)], [at(i, b), at(i, t)]], pick === 0 ? BLUE : pick === 1 ? PAPER : YELLOW, false);
      }
    for (const v of rows) k.stroke([[x - r, y + r * v - 3, 2.6], [x, y + r * v + 3, 2.6], [x + r, y + r * v - 3, 2.6]]);
    for (let i = -3; i < 4; i++) {
      const s = Math.sin((i / 4) * 1.45);
      k.stroke([[x, y - r, 1.6], [x + r * s * 0.86, y - r * 0.5, 2.6], [x + r * s, y, 2.6], [x + r * s * 0.86, y + r * 0.5, 2.6], [x, y + r, 1.6]]);
    }
  });
  k.stroke(o[0]!.map((p) => [p[0], p[1], 6] as Pt), { closed: true });
  // twinkles
  for (const [sx, sy, s] of [[x + 60, y - 34, 15], [x - 62, y + 26, 11]] as const) {
    const st: Outline = [[[sx, sy - s], [sx + s * 0.2, sy - s * 0.2], [sx + s, sy]], [[sx + s, sy], [sx + s * 0.2, sy + s * 0.2], [sx, sy + s]], [[sx, sy + s], [sx - s * 0.2, sy + s * 0.2], [sx - s, sy]], [[sx - s, sy], [sx - s * 0.2, sy - s * 0.2], [sx, sy - s]]];
    k.flat(st, PAPER);
    for (const run of st) k.stroke(run.map((p) => [p[0], p[1], 3] as Pt));
  }
}

/** Quavers. Solid black, like everything else that isn't a colour. */
function note(k: Inker, x: number, y: number, s: number, double = false) {
  const head = (hx: number, hy: number) => k.stroke([[hx - 8 * s, hy + 3 * s, 11 * s], [hx, hy, 15 * s], [hx + 7 * s, hy - 3 * s, 11 * s]]);
  head(x, y);
  k.stroke([[x + 10 * s, y - 3 * s, 4.5 * s], [x + 13 * s, y - 52 * s, 4.5 * s]]);
  if (double) {
    head(x + 38 * s, y - 8 * s);
    k.stroke([[x + 48 * s, y - 11 * s, 4.5 * s], [x + 51 * s, y - 60 * s, 4.5 * s]]);
    k.black([[x + 11 * s, y - 54 * s], [x + 53 * s, y - 62 * s]], [[x + 53 * s, y - 62 * s], [x + 53 * s, y - 48 * s]], [[x + 53 * s, y - 48 * s], [x + 11 * s, y - 40 * s]], [[x + 11 * s, y - 40 * s], [x + 11 * s, y - 54 * s]]);
  } else k.stroke([[x + 13 * s, y - 52 * s, 7 * s], [x + 22 * s, y - 38 * s, 7 * s], [x + 27 * s, y - 22 * s, 0]]);
}

// --- the body --------------------------------------------------------------

const SPINE: Pt[] = [
  [282, 318, 74], [330, 326, 80], [402, 352, 88], [450, 422, 98], [430, 504, 106], [350, 554, 112], [262, 590, 114],
  [210, 662, 110], [236, 732, 104], [322, 762, 98], [430, 762, 92], [532, 750, 86], [620, 704, 76],
  [654, 622, 64], [620, 542, 52], [588, 476, 42], [604, 414, 31], [640, 380, 14], [660, 384, 3],
];

/** The body as a sheet: `at(t, u)` with t from neck to tail, u from belly to back. */
const EDGE = edges(SPINE);
const N = EDGE.a.length - 1;
function at(t: number, u: number): P {
  const f = Math.max(0, Math.min(1, t)) * N, i = Math.min(N - 1, Math.floor(f)), q = f - i;
  const mix = (s: Pt[]): P => [s[i]![0] + (s[i + 1]![0] - s[i]![0]) * q, s[i]![1] + (s[i + 1]![1] - s[i]![1]) * q];
  const a = mix(EDGE.a), b = mix(EDGE.b);
  return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
}
const along = (u: number, t0 = 0, t1 = 1, n = 60): P[] => Array.from({ length: n + 1 }, (_, i) => at(t0 + ((t1 - t0) * i) / n, u));
/** Lines get finer as he does. */
const thick = (t: number) => 9.5 - 5 * t;

function body(k: Inker) {
  k.flat([along(1), [at(1, 1), at(1, 0)], along(0).reverse(), [at(0, 0), at(0, 1)]], LIME);
  // belly plates
  k.flat([along(0), [at(1, 0), at(1, 0.36)], along(0.36).reverse(), [at(0, 0.36), at(0, 0)]], CREAM);
  k.stroke(along(0.36, 0.005, 0.985).map((p, i) => [p[0], p[1], 3.4 - i * 0.03] as Pt));
  for (let i = 1; i < 44; i++) {
    const t = 1 - (1 - i / 44) ** 1.12;
    k.stroke([[...at(t, 0.36), 1], [...at(t + 0.006, 0.18), thick(t) * 0.42], [...at(t, 0.02), thick(t) * 0.5]]);
  }
  // saddles over his back, dark green, each with a black heart
  for (let i = 0; i < 15; i++) {
    const t = 0.035 + i * 0.0655, w = 0.021;
    const s: Outline = [[at(t - w, 1), at(t - w * 0.7, 0.78), at(t, 0.58), at(t + w * 0.7, 0.78), at(t + w, 1)], [at(t + w, 1), at(t, 1.0), at(t - w, 1)]];
    k.flat(s, GREEN);
    k.stroke(s[0]!.map((p, j) => [p[0], p[1], [2, 4.4, 5, 4.4, 2][j]! * (1 - t * 0.5)] as Pt));
    if (i < 13) k.black([at(t - w * 0.42, 1), at(t - w * 0.3, 0.86), at(t, 0.76), at(t + w * 0.3, 0.86), at(t + w * 0.42, 1)], [at(t + w * 0.42, 1), at(t - w * 0.42, 1)]);
    // loose scales between them
    if (i < 12) {
      const m = t + 0.0327;
      for (const [du, dt] of [[0.86, 0], [0.7, -0.008], [0.7, 0.008], [0.52, 0]] as const) {
        const e = 0.0055;
        k.stroke([[...at(m + dt - e, du + 0.03), 0], [...at(m + dt, du - 0.03), 3.2], [...at(m + dt + e, du + 0.03), 0]]);
      }
    }
  }
  // contours
  for (const u of [0, 1]) k.stroke(along(u, 0, 0.995).map((p, i) => [p[0], p[1], thick(i / 60)] as Pt));
}

/** Something wrapped round him from t0 to t1, bulging a bit past his sides. */
function wrap(k: Inker, t0: number, t1: number, ink: Ink, bulge: number, stripes: [q: number, ink: Ink, w: number][] = [], line = 6) {
  const mid = (t0 + t1) / 2, dt = (t1 - t0) * 0.16;
  const o: Outline = [
    [at(t0, -bulge), at(mid, -bulge * 1.8), at(t1, -bulge)],
    [at(t1, -bulge), at(t1 + dt, 0.5), at(t1, 1 + bulge)],
    [at(t1, 1 + bulge), at(mid, 1 + bulge * 1.8), at(t0, 1 + bulge)],
    [at(t0, 1 + bulge), at(t0 + dt, 0.5), at(t0, -bulge)],
  ];
  k.flat(o, ink);
  k.clip(o, () => {
    for (const [q, i, w] of stripes) {
      const t = t0 + (t1 - t0) * q;
      k.stroke([[...at(t, -0.3), w], [...at(t + dt, 0.5), w], [...at(t, 1.3), w]], { ink: i, rough: 0 });
    }
  });
  for (const run of o) k.stroke(run.map((p) => [p[0], p[1], line] as Pt));
}

function maraca(k: Inker) {
  // a shaker on a stick, held in the crook of his tail
  k.within((both) => {
    both((c) => {
      c.translate(628, 384);
      c.rotate((14 * Math.PI) / 180);
    });
    const stick: Outline = [[[-7, 46], [-6, -40]], [[-6, -40], [6, -40]], [[6, -40], [8, 46]], [[8, 46], [0, 52], [-7, 46]]];
    k.flat(stick, YELLOW);
    for (const run of stick) k.stroke(run.map((p) => [p[0], p[1], 5] as Pt));
    const bulb: Outline = [[[-9, -40], [-32, -62], [-38, -94], [-22, -124], [0, -132], [22, -124], [38, -94], [32, -62], [9, -40]], [[9, -40], [-9, -40]]];
    k.flat(bulb, RED);
    k.clip(bulb, () => {
      k.stroke([[-50, -92, 17], [0, -84, 17], [50, -92, 17]], { ink: YELLOW, rough: 0 });
      k.stroke([[-50, -101, 4], [0, -93, 4], [50, -101, 4]]);
      k.stroke([[-50, -83, 4], [0, -75, 4], [50, -83, 4]]);
      k.black([[22, -128], [30, -90], [16, -48], [10, -36]], [[10, -36], [50, -60]], [[50, -60], [50, -110]], [[50, -110], [22, -128]]);
      k.feather([[25, -114], [30, -90], [22, -58]], { deg: 176, len: 14, n: 5, w: 6, vary: 0.4 });
    });
    for (const run of bulb) k.stroke(run.map((p) => [p[0], p[1], 7] as Pt));
    // shake, shake
    k.stroke([[-50, -118, 0], [-58, -92, 5], [-50, -66, 0]]);
    k.stroke([[-64, -112, 0], [-71, -92, 4], [-64, -72, 0]]);
    k.stroke([[50, -118, 0], [58, -92, 5], [50, -66, 0]]);
  });
}

// --- the head ---------------------------------------------------------------
// Drawn facing right around its own centre, then flipped.

function head(k: Inker) {
  // tongue, out the side and flapping
  const tongue: Outline = [
    [[12, 38], [44, 36], [84, 40], [120, 66], [150, 62]],
    [[150, 62], [166, 48], [186, 46]],
    [[186, 46], [172, 58], [166, 68]],
    [[166, 68], [178, 78], [196, 82]],
    [[196, 82], [172, 92], [152, 80]],
    [[152, 80], [118, 86], [80, 62], [44, 56], [12, 38]],
  ];

  // the jaw's shadow on his neck
  const under: Outline = [[[-96, 30], [-60, 40], [-20, 60], [20, 88]], [[20, 88], [-14, 84], [-56, 74], [-98, 54]], [[-98, 54], [-96, 30]]];
  k.flat(under, BLUE, false);
  k.black(...under);

  // lower jaw
  const jaw: Outline = [[[-62, -4], [-34, 48], [16, 84], [68, 88], [96, 76], [100, 54]], [[100, 54], [70, 58], [18, 50], [-26, 16], [-62, -22]], [[-62, -22], [-62, -4]]];
  k.flat(jaw, CREAM);
  k.stroke([[-62, 0, 4], [-34, 48, 8], [16, 84, 10], [68, 88, 10], [94, 77, 7], [101, 54, 4]]);
  k.stroke([[8, 68, 0], [30, 76, 3.4], [54, 78, 0]]);

  // mouth, all the way back to his ears if he had any
  const mouth: Outline = [[[-62, -22], [-34, 4], [6, 20], [52, 28], [98, 22], [124, 8]], [[124, 8], [104, 22], [98, 38], [100, 53]], [[100, 53], [70, 58], [18, 50], [-26, 16], [-62, -22]]];
  k.flat(mouth, RED);
  k.black([[-62, -22], [-34, 4], [6, 20], [52, 28], [98, 22]], [[98, 22], [60, 38], [20, 36], [-20, 12], [-62, -22]]);
  k.stroke([[-62, -22, 3], [-26, 16, 5], [18, 50, 6], [70, 58, 6], [100, 54, 4]]);

  k.flat(tongue, LIP);
  for (const run of tongue) k.stroke(run.map((p) => [p[0], p[1], 5] as Pt));
  k.stroke([[44, 50, 0], [84, 52, 3.4], [116, 74, 0]]);

  // skull and snout
  const top: Outline = [
    [[-62, -22], [-34, 4], [6, 20], [52, 28], [98, 22], [124, 8]],
    [[124, 8], [136, -8], [130, -30], [104, -46], [66, -58]],
    [[66, -58], [20, -86], [-36, -88], [-84, -56], [-104, -4], [-92, 50]],
    [[-92, 50], [-64, 58], [-34, 48]],
    [[-34, 48], [-54, 18], [-62, -22]],
  ];
  k.flat(top, LIME);
  // cream lip, dark crown
  k.flat([[[-62, -22], [-34, 4], [6, 20], [52, 28], [98, 22], [124, 8]], [[124, 8], [130, -4]], [[130, -4], [96, 6], [52, 10], [8, 2], [-30, -14], [-62, -22]]], CREAM);
  k.stroke([[-50, -21, 0], [-30, -14, 3], [8, 2, 3.4], [52, 10, 3.4], [96, 6, 3], [128, -4, 0]]);
  for (const [x, y] of [[-8, 5], [24, 14], [56, 18], [88, 15]] as const) k.stroke([[x, y - 10, 2.4], [x + 3, y + 8, 2.4]]);
  k.flat([[[-90, -46], [-104, -4], [-92, 50]], [[-92, 50], [-78, 54], [-70, 30], [-84, 0], [-72, -36], [-90, -46]]], GREEN);
  k.stroke([[-72, -36, 0], [-84, 0, 4.5], [-70, 32, 3.4], [-78, 54, 0]]);
  k.stroke([[124, 8, 4], [136, -8, 8], [130, -30, 8], [104, -46, 7], [66, -58, 5]]);
  k.stroke([[20, -86, 6], [-36, -88, 9], [-84, -56, 9], [-104, -4, 9], [-92, 50, 8]]);
  k.stroke([[-74, -32, 0], [-62, -22, 6], [-34, 4, 7], [6, 20, 7], [52, 28, 7], [98, 22, 7], [124, 8, 6]]);
  // smile creases
  k.stroke([[-66, -44, 0], [-78, -24, 5], [-66, -4, 0]]);
  // nostrils
  k.stroke([[112, -22, 0], [119, -27, 6], [125, -22, 0]]);
  k.stroke([[94, -26, 0], [101, -31, 5], [106, -27, 0]]);

  // two blunt little fangs
  for (const [x, y, s] of [[44, 28, 1], [92, 24, 0.9]] as const) {
    const f: Outline = [[[x - 8 * s, y - 1], [x - 5 * s, y + 15 * s], [x, y + 21 * s], [x + 5 * s, y + 15 * s], [x + 8 * s, y - 2]], [[x + 8 * s, y - 2], [x - 8 * s, y - 1]]];
    k.flat(f, PAPER);
    k.stroke(f[0]!.map((p) => [p[0], p[1], 4] as Pt));
  }

  sweatband(k);
  eyes(k);
}

function sweatband(k: Inker) {
  const o: Outline = [
    [[-34, -96], [-14, -98], [6, -94]],
    [[6, -94], [-24, -62], [-46, -26]],
    [[-46, -26], [-62, -28], [-78, -36]],
    [[-78, -36], [-60, -72], [-34, -96]],
  ];
  k.flat(o, ROSE);
  k.clip(o, () => k.stroke([[-10, -104, 9], [-40, -68, 9], [-66, -22, 9]], { ink: PAPER, rough: 0 }));
  for (const run of o) k.stroke(run.map((p) => [p[0], p[1], 6.5] as Pt));
  k.stroke([[-22, -90, 0], [-46, -62, 3], [-60, -38, 0]]);
}

function eyes(k: Inker) {
  // far one first; it's tucked behind the near one
  for (const [x, y, r, look] of [[70, -72, 30, 6], [20, -76, 37, 8]] as const) {
    const o = circle(x, y, r, 24);
    k.flat(o, PAPER);
    k.clip(o, () => {
      const px = x + look + r * 0.2, py = y + r * 0.14;
      k.black(...circle(px, py, r * 0.46, 14));
      k.stroke([[px - r * 0.18, py - r * 0.12, r * 0.24], [px - r * 0.17, py - r * 0.11, r * 0.24]], { white: true });
      // a lid at half mast: he's feeling it
      const lid: Outline = [[[x - r * 1.2, y - r * 0.02], [x, y - r * 0.26], [x + r * 1.2, y - r * 0.16]], [[x + r * 1.2, y - r * 0.16], [x + r * 1.2, y - r * 1.3]], [[x + r * 1.2, y - r * 1.3], [x - r * 1.2, y - r * 1.3]], [[x - r * 1.2, y - r * 1.3], [x - r * 1.2, y - r * 0.02]]];
      k.flat(lid, GREEN);
      k.stroke([[x - r * 1.2, y - r * 0.02, 7], [x, y - r * 0.26, 8], [x + r * 1.2, y - r * 0.16, 7]]);
      k.stroke([[x - r * 0.7, y - r * 0.44, 0], [x, y - r * 0.6, 3], [x + r * 0.7, y - r * 0.5, 0]]);
    });
    k.stroke(o[0]!.map((p) => [p[0], p[1], 7.5] as Pt), { closed: true });
  }
  // brows that no snake should have
  k.stroke([[-16, -122, 0], [4, -138, 11], [30, -138, 13], [54, -122, 2]]);
  k.stroke([[60, -112, 2], [76, -118, 10], [94, -110, 9], [106, -96, 0]]);
}

// ---------------------------------------------------------------------------

export const zumba: Card = {
  id: "zumba",
  name: "Zumba",
  alt: "A worn retro comic trading card, number 8: Zumba, a grinning green snake with half-shut eyes, a pink sweatband and a leg warmer, mid-wiggle under a disco ball and shaking a maraca with his tail. He counts: 5, 6, 7...",
  crops: { face: [120, 170, 230], tint: [430, 380, 84], cyan: [300, 560, 84], line: [250, 190, 84], solid: [560, 250, 110], overprint: [160, 580, 220] },
  draw(k) {
    beams(k);
    ball(k);
    // the floor: one flat shadow, combed out at the ends
    k.strokes([[120, 790, 0], [260, 796, 26], [460, 798, 28], [660, 788, 0]], [[90, 776, 0], [180, 782, 9], [260, 784, 0]], [[560, 780, 0], [640, 774, 9], [694, 766, 0]]);
    note(k, 500, 306, 0.9, true);
    note(k, 112, 540, 1.05);
    note(k, 520, 640, 0.85);
    maraca(k);
    body(k);
    wrap(k, 0.655, 0.745, ROSE, 0.07, [[0.2, PAPER, 7], [0.5, PAPER, 7], [0.8, PAPER, 7]]);
    wrap(k, 0.875, 0.915, YELLOW, 0.08, [[0.5, ORANGE, 4]], 5);
    // hips
    k.stroke([[512, 392, 0], [526, 430, 6], [518, 474, 0]]);
    k.stroke([[532, 404, 0], [544, 434, 5], [538, 464, 0]]);
    k.stroke([[160, 596, 0], [142, 640, 6], [142, 690, 0]]);
    k.stroke([[138, 612, 0], [124, 646, 5], [124, 676, 0]]);
    k.within((both) => {
      both((c) => {
        c.translate(262, 296);
        c.rotate((9 * Math.PI) / 180);
        c.scale(-0.98, 0.98);
      });
      head(k);
    });
    bubble(k, [
      [[242, 122], [248, 96], [220, 71], [154, 61], [92, 71], [64, 100], [84, 130], [120, 141]],
      [[120, 141], [118, 166], [104, 190]],
      [[104, 190], [142, 172], [160, 145]],
      [[160, 145], [212, 142], [242, 122]],
    ], [["5, 6, 7...", 156, 90, 23]]);
    number(k, "8");
    title(k, "ZUMBA", NIGHT, YELLOW);
  },
};
