// No. 86: Chef. In a kitchen, "86" means a dish has run out, and that's exactly
// what he's saying: "Ubos na!"
//
// This one is drawn with a pen and a dry brush instead of a loaded one. Contours
// stay under 5 units, and every shadow is a bundle of separate thin strokes:
// no dot tints for shade, and hardly any solid black.
import type { Ink, Inker, Outline, Pt } from "../ink.ts";
import { BLUE, LIP, PANEL, PAPER, RED, SHADE, YELLOW, bubble, circle, number, rain, title, type Card } from "../kit.ts";

const CHAMBRAY = SHADE; // pale enough that the lines do the work
const DENIM = BLUE;
const TAN: Ink = [0, 25, 35]; // the reference with a yellow ground has the yellower skin too
const WOOD: Ink = [0, 50, 100];
const SHINE: Ink = [100, 0, 0]; // solid cyan: a blue with no dots in it

/** Give a run of points one pressure, easing off at both ends. */
const pen = (w: number, ...pts: [number, number][]): Pt[] => pts.map((p, i) => [p[0], p[1], i === 0 || i === pts.length - 1 ? w * 0.35 : w] as Pt);

// --- background ------------------------------------------------------------

/** One flat colour. The lines growing in from the frame do the rest. */
function background(k: Inker) {
  k.flat(PANEL, YELLOW);
  const w = 1.8;
  rain(k, 470, 50, { n: 13, len: 74, dx: 8, dy: 0, deg: 124, w });
  rain(k, 700, 196, { n: 9, len: 62, dx: 0, dy: 9, deg: 156, w });
  rain(k, 700, 420, { n: 14, len: 84, dx: 0, dy: 9, deg: 148, w });
  rain(k, 50, 250, { n: 8, len: 56, dx: 0, dy: 9, deg: 156, flip: true, w });
  rain(k, 50, 470, { n: 15, len: 92, dx: 0, dy: 9, deg: 146, flip: true, w });
  rain(k, 56, 800, { n: 9, len: 96, dx: 8, dy: 0, deg: 112, flip: true, w });
  rain(k, 640, 800, { n: 8, len: 80, dx: 8, dy: 0, deg: 66, flip: true, w });
}

// --- jacket ----------------------------------------------------------------

function jacket(k: Inker) {
  const o: Outline = [
    [[326, 458], [305, 466], [232, 484], [180, 506], [152, 545], [142, 600], [134, 660], [122, 714]],
    [[122, 714], [117, 758], [134, 788]],
    [[134, 788], [166, 790], [168, 830]],
    [[168, 830], [640, 830]],
    [[640, 830], [647, 768], [642, 712]],
    [[642, 712], [624, 646], [617, 580], [604, 530], [573, 494], [520, 472], [474, 464], [442, 456]],
    [[442, 458], [326, 458]],
  ];
  k.flat(o, DENIM);

  // the pale front panel, overlapped to one side
  const panel: Outline = [[[318, 474], [306, 560], [310, 660], [302, 830]], [[302, 830], [446, 830]], [[446, 830], [450, 660], [446, 560], [430, 474]], [[430, 474], [318, 474]]];
  k.flat(panel, CHAMBRAY);
  k.stroke(pen(3.4, [318, 478], [306, 560], [310, 660], [302, 830]));
  k.stroke(pen(3.8, [430, 478], [446, 560], [450, 660], [446, 830]));
  // its second row of stitching, one hair-thin line
  k.stroke(pen(1.4, [325, 484], [313.5, 560], [317.5, 660], [310, 830]));
  k.stroke(pen(1.4, [423, 484], [438.5, 560], [442.5, 660], [438, 830]));

  // folds: long pulls from the shoulders and buttons toward the hands
  k.drybrush([[344, 520], [362, 580], [366, 668]], { n: 6 });
  k.drybrush([[420, 508], [410, 552], [384, 604]], { n: 5 });
  k.drybrush([[270, 496], [258, 548], [270, 610]], { n: 6 });
  k.drybrush([[488, 500], [502, 548], [496, 604]], { n: 5 });
  // armholes, and the dark where the sleeve presses on the body
  k.stroke(pen(3, [246, 489], [222, 520], [214, 560], [220, 604]));
  k.stroke(pen(1.3, [238, 492], [214, 522], [206.5, 562], [211, 596]));
  k.stroke(pen(3, [520, 489], [546, 522], [556, 562], [550, 604]));
  k.stroke(pen(1.3, [528, 492], [554, 524], [563.5, 562], [559, 596]));
  const pits: [Pt[], Pt[], number][] = [
    [[[220, 594], [224, 622], [216, 650]], [[220, 594], [238, 624], [246, 660]], 8],
    [[[550, 596], [544, 626], [552, 664]], [[550, 596], [532, 630], [524, 672]], 172],
  ];
  for (const [out, inn, deg] of pits) {
    k.black(out, [out[2]!, inn[2]!], [...inn].reverse());
    k.feather(inn, { deg, len: 26, n: 20, w: 1.7, vary: 0.55 });
  }

  // sleeves: long strokes that follow the arm
  k.drybrush([[192, 534], [170, 590], [156, 652]], { n: 7 });
  k.drybrush([[576, 534], [596, 590], [608, 648]], { n: 7 });

  // contour
  k.stroke([[326, 458, 3], [305, 466, 5], [232, 484, 5.8], [180, 506, 6.4], [152, 545, 6.6], [142, 600, 6.2], [134, 660, 6.2], [122, 714, 6.6], [117, 758, 6.4]]);
  k.stroke([[442, 456, 3], [474, 464, 5], [520, 472, 5.8], [573, 494, 6.4], [604, 530, 6.6], [617, 580, 6.2], [624, 646, 6.2], [642, 712, 6.6], [647, 768, 6.6], [640, 830, 5]]);

  k.stroke([[166, 788, 5], [168, 798, 5], [168, 806, 5]]);

  // breast pocket: a welt and a thread's width of shadow
  const welt: Outline = [[[522, 582], [586, 598]], [[586, 598], [583.5, 612]], [[583.5, 612], [519.5, 596]], [[519.5, 596], [522, 582]]];
  k.flat(welt, CHAMBRAY);
  for (const run of welt) k.stroke(run.map((p) => [p[0], p[1], 2.8] as Pt));
  k.stroke(pen(1.8, [524, 602], [552, 610], [580, 616]));

  for (const [x, y] of [[284, 534], [282, 602], [418, 540]] as const) button(k, x, y);
}

/** Small and flat, with a cut of shadow under it. */
function button(k: Inker, x: number, y: number) {
  const o = circle(x, y, 6, 12);
  k.flat(o, PAPER);
  k.stroke(o[0]!.map((p) => [p[0], p[1], 2.2] as Pt), { closed: true });
  k.stroke([[x - 2.2, y - 0.6, 1.6], [x - 1.8, y - 0.4, 1.6]]);
  k.stroke([[x + 1.8, y + 0.4, 1.6], [x + 2.2, y + 0.6, 1.6]]);
  k.stroke([[x - 5, y + 7, 0], [x + 1, y + 9, 2], [x + 7, y + 5, 0]]);
}

function collar(k: Inker) {
  const skin: Outline = [[[330, 396], [328, 446], [350, 484], [378, 512]], [[378, 512], [408, 482], [432, 444], [430, 396]], [[430, 396], [330, 396]]];
  k.flat(skin, TAN);
  // under the jaw: one solid shadow. A comb of strokes there reads as stubble.
  k.black([[334, 424], [350, 449], [380, 462], [412, 454], [434, 428]], [[434, 428], [434, 398]], [[434, 398], [334, 398]], [[334, 398], [334, 424]]);
  k.drybrush([[414, 446], [404, 466], [390, 486]], { n: 5 });
  k.stroke(pen(1.8, [362, 478], [372, 490], [377, 504]));
  const l: Outline = [[[322, 430], [306, 468]], [[306, 468], [336, 502], [376, 530]], [[376, 530], [382, 504]], [[382, 504], [354, 478], [335, 436]], [[335, 436], [322, 430]]];
  const r: Outline = [[[440, 428], [456, 468]], [[456, 468], [424, 504], [378, 530]], [[378, 530], [374, 504]], [[374, 504], [406, 476], [428, 432]], [[428, 432], [440, 428]]];
  for (const o of [r, l]) {
    k.flat(o, CHAMBRAY);
    for (const run of o) k.stroke(run.map((p) => [p[0], p[1], 3.8] as Pt));
  }
  k.stroke(pen(1.3, [314, 468], [341, 496], [372, 518]));
  k.stroke(pen(1.3, [448, 468], [421, 496], [386, 517]));
  k.drybrush([[334, 452], [342, 472], [354, 488]], { n: 4 });
  k.drybrush([[432, 450], [422, 470], [410, 484]], { n: 4 });
}

function sleeves(k: Inker) {
  const l: Outline = [[[166, 648], [206, 662], [262, 684]], [[262, 684], [258, 772]], [[258, 772], [196, 790], [134, 789]], [[134, 789], [116, 764], [120, 722]], [[120, 722], [138, 676], [166, 648]]];
  k.flat(l, DENIM);
  k.stroke([[152, 646, 0], [176, 650, 3.4], [206, 662, 4.4], [262, 684, 4]]);
  // the sleeve was painted over the jacket's outline, so draw that stretch again
  k.stroke([[134, 660, 6.2], [122, 714, 6.6], [117, 752, 6.4], [120, 774, 6.4], [136, 789, 6.4], [196, 790, 6], [258, 772, 4.6]]);
  k.feather([[252, 773], [200, 788], [142, 788]], { deg: 292, len: 24, n: 28, w: 1.7, vary: 0.55 });
  k.drybrush([[254, 704], [212, 694], [168, 700]], { n: 6 });
  k.drybrush([[250, 730], [206, 732], [150, 750]], { n: 7 });
  k.drybrush([[168, 668], [144, 696], [128, 738]], { n: 5 });

  const r: Outline = [[[580, 664], [608, 668], [628, 688]], [[628, 688], [647, 740], [645, 792]], [[645, 792], [640, 830]], [[640, 830], [604, 806], [562, 764]], [[562, 764], [580, 664]]];
  k.flat(r, DENIM);
  k.stroke([[580, 664, 4], [606, 662, 4.4], [622, 668, 3], [632, 676, 0]]);
  k.stroke([[562, 764, 4], [600, 794, 5], [640, 812, 5]]);
  k.stroke([[628, 688, 0], [646, 738, 6], [646, 790, 6], [640, 830, 4.6]]);
  k.feather([[570, 768], [604, 792], [640, 806]], { deg: -70, len: 22, n: 18, w: 1.7, vary: 0.55 });
  k.drybrush([[590, 688], [616, 700], [640, 740]], { n: 6 });
  k.drybrush([[588, 722], [610, 740], [630, 776]], { n: 5 });
}

/** A turned-back cuff. `deg` points from the hand up the arm. */
function cuff(k: Inker, x: number, y: number, deg: number, flip = 1) {
  k.within((both) => {
    both((c) => {
      c.translate(x, y);
      c.rotate((deg * Math.PI) / 180);
      c.scale(1, flip);
    });
    // the inside of the sleeve, behind the wrist
    const o: Outline = [[[0, -40], [-7, -18], [-6, 18], [2, 40]], [[2, 40], [30, 47], [60, 48]], [[60, 48], [67, 20], [65, -20], [58, -48]], [[58, -48], [28, -47], [0, -40]]];
    k.flat(o, CHAMBRAY);
    for (const run of o) k.stroke(run.map((p) => [p[0], p[1], 3.8] as Pt));
    k.stroke(pen(1.3, [8, -40], [1.5, -18], [2.5, 18], [10, 40]));
    k.drybrush([[56, -34], [36, -20], [12, -14]], { n: 5 });
    k.drybrush([[60, 8], [36, 14], [12, 10]], { n: 5 });
    k.feather([[8, 41], [30, 46], [58, 47]], { deg: -78, len: 18, n: 20, w: 1.6, vary: 0.55 });
  });
}

// --- the spoon -------------------------------------------------------------

const GRIP = { x: 434, y: 650, tilt: 20 };
const spoonSpace = (k: Inker, fn: () => void) =>
  k.within((both) => {
    both((c) => {
      c.translate(GRIP.x, GRIP.y);
      c.rotate((GRIP.tilt * Math.PI) / 180);
    });
    fn();
  });

/** A wooden rice paddle, held like a sword. Nothing left on it but a few grains. */
function sandok(k: Inker) {
  spoonSpace(k, () => {
    const o: Outline = [
      [[-11, 200], [-10, -190], [-13, -244], [-38, -288], [-48, -338], [-41, -392], [-20, -422], [0, -426]],
      [[0, -426], [20, -422], [41, -392], [48, -338], [38, -288], [13, -244], [10, -190], [11, 200]],
      [[11, 200], [-11, 200]],
    ];
    k.flat(o, WOOD);
    k.stroke(pen(4.2, ...(o[0] as [number, number][])));
    k.stroke(pen(4.8, ...(o[1] as [number, number][])));
    // the hollow of the bowl, then the grain
    k.stroke([[-30, -300, 0], [-38, -340, 2], [-32, -386, 2], [-14, -408, 0]]);
    k.feather([[24, -412], [40, -386], [45, -338], [36, -292], [16, -254]], { deg: 184, len: 20, n: 26, w: 2.2, vary: 0.6 });
    k.drybrush([[4, -300], [2, -250], [3, -170]], { n: 4, w: 1.6 });
    k.drybrush([[7, -230], [5, -140], [6, -60]], { n: 3, w: 1.7, gap: 1.8 });
    k.stroke(pen(1.3, [-5, -210], [-4, -150], [-5, -90]));
    for (const [x, y, a] of [[-14, -372, 30], [8, -390, -40], [-6, -338, 80], [14, -356, 10], [-20, -322, -20]] as const) {
      const r = (a * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
      const at = (u: number, v: number): Pt => [x + u * c - v * s, y + u * s + v * c];
      const g: Outline = [[at(-9, 0), at(-4, -4), at(5, -3.4), at(9, 0), at(5, 4), at(-4, 4), at(-9, 0)]];
      k.flat(g, PAPER);
      k.stroke(g[0]!.map((p) => [p[0], p[1], 1.8] as Pt), { closed: true });
    }
  });
}

// --- hands -----------------------------------------------------------------
// Both are seen from the front: the back of the hand comes in from the wrist,
// turns at the knuckles, and the fingers go round the handle and out of sight.
// In spoon space, so x runs across the handle and y runs down it.

/**
 * Where a finger bends: the joint's edge, a crease behind it, and fine strokes
 * on the part that turns away round the handle. `x, y` is the top of the
 * fingertip's edge, `d` the way back to the knuckle.
 */
function joint(k: Inker, x: number, y: number, d: number) {
  k.feather([[x - 2 * d, y + 3], [x - 5 * d, y + 9], [x - 3 * d, y + 16]], { deg: d > 0 ? 8 : 172, len: 11, n: 6, w: 1.2, vary: 0.5 });
  k.stroke([[x + 13 * d, y + 1, 0], [x + 9 * d, y + 7, 1.9], [x + 11 * d, y + 14, 0]]);
  k.stroke([[x + 19 * d, y + 3, 0], [x + 17 * d, y + 7, 1.4], [x + 18.5 * d, y + 11, 0]]);
}

/** His left hand, on top. */
function upperHand(k: Inker) {
  const o: Outline = [
    [[112, -30], [86, -38], [66, -48], [50, -55], [34, -54]],
    [[34, -54], [8, -53], [-14, -53], [-33, -49], [-42, -40], [-38, -30]],
    [[-38, -30], [-36, -26], [-46, -20], [-48, -9], [-41, -2]],
    [[-41, -2], [-47, 5], [-47, 16], [-38, 22]],
    [[-38, 22], [-40, 30], [-35, 39], [-22, 43], [4, 44]],
    [[4, 44], [30, 47], [52, 45], [80, 38], [112, 32]],
    [[112, 32], [112, -30]],
  ];
  k.flat(o, TAN);
  // contour, heavier underneath
  k.stroke([[112, -30, 3], [86, -38, 3.4], [66, -48, 3.6], [50, -55, 4], [34, -54, 3.4], [8, -53, 3.4], [-14, -53, 3.6], [-33, -49, 4], [-42, -40, 4], [-38, -30, 3]]);
  k.stroke([[-36, -26, 2.6], [-46, -20, 3.8], [-48, -9, 4], [-41, -2, 2.6]]);
  k.stroke([[-41, -2, 2.6], [-47, 5, 3.8], [-47, 16, 4], [-38, 22, 2.6]]);
  k.stroke([[-38, 22, 2.6], [-41, 30, 3.8], [-35, 39, 4.4], [-22, 43, 4.6], [4, 44, 4.6], [30, 47, 4.6], [52, 45, 4.4], [80, 38, 4], [112, 32, 3.4]]);
  // between the fingers: pressed hard at the web, gone by the knuckle
  k.stroke([[-38, -28, 4], [-14, -29, 3.2], [12, -29.5, 3], [34, -30, 3.6], [46, -32, 0]]);
  k.stroke([[-42, -2, 2], [-16, -3, 2.6], [12, -4, 3], [38, -5, 3.8], [52, -7, 0]]);
  k.stroke([[-39, 22, 2], [-14, 21, 2.6], [10, 20, 3], [34, 18, 3.6], [47, 15, 0]]);
  // knuckles
  k.stroke([[46, -52, 0], [56, -45, 2.2], [57, -35, 0]]);
  k.stroke([[56, -28, 0], [63, -19, 2.4], [61, -9, 0]]);
  k.stroke([[55, -2, 0], [61, 6, 2.2], [58, 14, 0]]);
  k.stroke([[48, 20, 0], [53, 28, 2], [49, 36, 0]]);
  // creases where each finger bends
  for (const [x, y] of [[-33, -45], [-41, -20], [-41, 5], [-31, 24]] as const) joint(k, x, y, 1);
  // tendons, and shade on the underside
  k.drybrush([[70, -30], [84, -24], [102, -18]], { n: 3, w: 1.6 });
  k.drybrush([[72, -10], [88, -6], [106, -3]], { n: 3, w: 1.6 });
  k.feather([[4, 43], [30, 46], [54, 44], [84, 37], [108, 32]], { deg: 292, len: 13, n: 20, w: 1.9, vary: 0.6 });
  k.drybrush([[66, 24], [82, 20], [98, 18]], { n: 4, w: 1.6 });
}

/** The end of his left thumb, coming over the handle from behind. */
function thumb(k: Inker) {
  const o: Outline = [[[40, -50], [28, -66], [8, -76], [-16, -80], [-32, -76], [-36, -66], [-28, -58], [-10, -54], [0, -46]], [[0, -46], [40, -50]]];
  k.flat(o, TAN);
  k.stroke([[42, -52, 2.6], [28, -66, 3.6], [8, -76, 3.6], [-16, -80, 3.8], [-32, -76, 4], [-36, -66, 4], [-28, -58, 3.6], [-10, -54, 3]]);
  // the nail, seen edge on
  k.stroke([[-34, -72, 0], [-24, -75, 2], [-16, -73, 1.8], [-18, -67, 1.6], [-30, -65, 0]]);
  k.stroke([[6, -72, 0], [9, -66, 1.7], [8, -60, 0]]);
}

/** His right hand, below, coming from the other side with the little finger loose. */
function lowerHand(k: Inker) {
  const o: Outline = [
    [[-104, -30], [-80, -34], [-60, -43], [-44, -50], [-28, -50]],
    [[-28, -50], [-2, -49], [18, -47], [35, -42], [42, -33], [38, -24]],
    [[38, -24], [47, -18], [49, -7], [42, 0]],
    [[42, 0], [47, 7], [46, 18], [37, 24]],
    [[37, 24], [41, 33], [35, 43], [22, 47], [-2, 46]],
    [[-2, 46], [-26, 47], [-48, 45], [-74, 38], [-104, 34]],
    [[-104, 34], [-104, -30]],
  ];
  k.flat(o, TAN);
  k.stroke([[-104, -30, 3], [-80, -34, 3.4], [-60, -43, 3.6], [-44, -50, 4], [-28, -50, 3.4], [-2, -49, 3.4], [18, -47, 3.6], [35, -42, 4], [42, -33, 4], [38, -24, 2.6]]);
  k.stroke([[38, -24, 2.6], [47, -18, 3.8], [49, -7, 4], [42, 0, 2.6]]);
  k.stroke([[42, 0, 2.6], [47, 7, 3.8], [46, 18, 4], [37, 24, 2.6]]);
  k.stroke([[37, 24, 2.6], [41, 33, 3.8], [35, 43, 4.4], [22, 47, 4.6], [-2, 46, 4.6], [-26, 47, 4.6], [-48, 45, 4.4], [-74, 38, 4], [-104, 34, 3.4]]);
  k.stroke([[39, -24, 2], [14, -25, 2.6], [-12, -25, 3], [-32, -27, 3.6], [-44, -30, 0]]);
  k.stroke([[43, 0, 2], [16, 0, 2.6], [-12, -1, 3], [-36, -3, 3.8], [-50, -6, 0]]);
  k.stroke([[38, 24, 2], [14, 24, 2.6], [-10, 22, 3], [-32, 20, 3.6], [-45, 17, 0]]);
  k.stroke([[-40, -47, 0], [-50, -40, 2.2], [-51, -31, 0]]);
  k.stroke([[-52, -24, 0], [-60, -15, 2.4], [-58, -5, 0]]);
  k.stroke([[-52, 1, 0], [-59, 9, 2.2], [-55, 17, 0]]);
  k.stroke([[-46, 22, 0], [-51, 30, 2], [-47, 38, 0]]);
  for (const [x, y] of [[36, -41], [42, -17], [41, 7], [31, 26]] as const) joint(k, x, y, -1);
  k.drybrush([[-68, -22], [-84, -18], [-100, -14]], { n: 3, w: 1.6 });
  k.drybrush([[-70, 0], [-86, 2], [-102, 3]], { n: 3, w: 1.6 });
  k.feather([[-4, 45], [-26, 46], [-50, 44], [-76, 37], [-100, 34]], { deg: 248, len: 13, n: 20, w: 1.9, vary: 0.6 });
  // the other hand's shadow, falling on this one
  k.feather([[-46, -48], [-20, -49], [10, -47], [32, -42]], { deg: 84, len: 14, n: 18, w: 1.9, vary: 0.6 });
}

function hands(k: Inker) {
  spoonSpace(k, () => {
    k.within((both) => {
      both((c) => {
        c.translate(-2, 96);
        c.rotate((-14 * Math.PI) / 180);
      });
      lowerHand(k);
    });
    upperHand(k);
  });
}

// --- head ------------------------------------------------------------------
// Drawn facing right around its own centre, then flipped.

function head(k: Inker) {
  const o: Outline = [
    [[62, -92], [72, -66], [75, -46], [69, -28], [73, -12], [81, 8], [82, 30], [77, 58], [66, 84], [50, 104]],
    [[50, 104], [28, 113], [4, 110], [-22, 100]],
    [[-22, 100], [-52, 78], [-72, 44], [-80, 8]],
    [[-80, 8], [-86, -90], [62, -92]],
  ];
  k.flat(o, TAN);
  k.stroke([[68, -80, 2.4], [73, -60, 3.6], [75, -46, 4.3], [69, -28, 3.6], [73, -12, 3.8], [81, 8, 4.8], [82, 30, 4.8], [77, 58, 4.8], [66, 84, 5], [50, 104, 5.8], [28, 113, 6.7], [4, 110, 6.7], [-22, 100, 6.5], [-52, 78, 6], [-72, 44, 5.3], [-80, 14, 4.6], [-78, 4, 4]]);

  hair(k);
  ear(k);
  eyes(k);

  // Three marks make a nose. None of the reference cards draws the bridge.
  k.stroke([[67, 13, 0], [71, 20, 3], [68, 28, 3.4], [60, 31, 0]]);
  k.stroke([[36, 8, 0], [28, 18, 3.4], [30, 28, 3.8], [40, 32, 0]]);
  k.black([[43, 32], [51, 28.5], [59, 31]], [[59, 31], [51, 35], [43, 32]]);

  // cheeks, laugh lines, crow's feet
  k.drybrush([[-32, -8], [-41, 14], [-45, 42]], { n: 5, w: 1.5, gap: 3.1 });
  k.stroke([[24, 22, 0], [6, 30, 2.2], [-12, 46, 2.6], [-20, 66, 0]]);
  k.stroke([[-24, 56, 0], [-28, 68, 1.7], [-26, 80, 0]]);
  k.stroke([[-18, -22, 0], [-28, -27, 1.8], [-40, -29, 0]]);
  k.stroke([[-19, -17, 0], [-30, -17, 1.8], [-42, -14, 0]]);
  k.stroke([[-17, -12, 0], [-26, -7, 1.6], [-34, 0, 0]]);
  k.stroke([[78, 34, 0], [75, 46, 1.8], [77, 58, 0]]);

  mouth(k);
}

function eyes(k: Inker) {
  // A heavy lid, an iris half hidden under it, a wedge of white to one side.
  // No line goes all the way round, and the brow sits close.
  const near: Outline = [[[-14, -18], [2, -26], [18, -27], [32, -18]], [[32, -18], [22, -14.5], [4, -14], [-14, -18]]];
  const far: Outline = [[[49, -19], [55, -26], [63, -26.5], [69, -20]], [[69, -20], [61, -15.5], [53, -15.5], [49, -19]]];
  k.flat(near, PAPER);
  k.clip(near, () => {
    k.black(...circle(17, -20.5, 8.2, 14));
    k.stroke([[12.6, -21.5, 3], [13.4, -21.5, 3]], { white: true });
  });
  k.flat(far, PAPER);
  k.clip(far, () => {
    k.black(...circle(61, -20.5, 6.8, 14));
    k.stroke([[57.6, -21.5, 2.5], [58.2, -21.5, 2.5]], { white: true });
  });
  k.stroke([[-27, -9, 0], [-14, -18, 3.4], [2, -27, 5.8], [18, -28.5, 6.8], [28, -23, 5], [37, -13, 0]]);
  k.stroke([[46, -15, 0], [49, -20, 3], [55, -27, 5.4], [63, -27.5, 5], [71, -19, 0]]);
  k.stroke([[0, -13.5, 0], [12, -12.6, 1.9], [26, -14.6, 0]]);
  k.stroke([[54, -14.6, 0], [60, -13.8, 1.7], [67, -16.6, 0]]);
  // the fold of the lid, and the pouch of a smile
  k.stroke([[-10, -27, 0], [6, -34, 1.5], [22, -34, 0]]);
  k.stroke([[-10, -7, 0], [10, -3, 1.6], [28, -7, 0]]);
  k.stroke([[54, -8, 0], [61, -6.5, 1.4], [68, -10, 0]]);
  // brows, hair by hair
  k.drybrush([[38, -35], [22, -45], [2, -49], [-24, -38]], { n: 10, w: 2.6, gap: 1.4, rag: 0.24 });
  k.drybrush([[47, -36], [56, -45], [66, -47], [74, -40]], { n: 8, w: 2.4, gap: 1.3, rag: 0.22 });
  k.feather([[34, -40], [18, -49], [0, -53], [-16, -47]], { deg: 200, len: 10, n: 13, w: 1.3, vary: 0.6 });
  // between them
  k.stroke([[43, -38, 0], [44, -32, 1.6], [42, -26, 0]]);
}

function hair(k: Inker) {
  // combed down from under the hat, cut short above the ear
  const o: Outline = [[[-94, -94], [-104, -64], [-104, -34], [-94, 2]], [[-94, 2], [-84, -10], [-74, -16], [-66, 8]], [[-66, 8], [-56, -12], [-52, -44], [-46, -94]], [[-46, -94], [-94, -94]]];
  k.flat(o, SHINE);
  k.clip(o, () => k.comb([[-108, -84], [-80, -90], [-42, -86]], [[-106, 4], [-82, 0], [-58, 6]], { n: 40, dark: [0.32, 0.6], jag: 0.13, w: 2.8 }));
  k.stroke([[-95, -86, 2.6], [-104, -62, 3.6], [-104, -34, 3.4], [-94, 2, 0]]);
  // loose ends at the temple and the nape
  k.feather([[-49, -84], [-53, -50], [-58, -14], [-67, 6]], { deg: 62, len: 13, n: 17, w: 1.7, vary: 0.7 });
  k.feather([[-104, -44], [-101, -20], [-94, 0]], { deg: 112, len: 14, n: 9, w: 1.8, vary: 0.6 });
}

function ear(k: Inker) {
  const o: Outline = [[[-68, -28], [-80, -42], [-96, -36], [-99, -16], [-92, 4], [-82, 18], [-72, 14]], [[-72, 14], [-68, -28]]];
  k.flat(o, TAN);
  k.stroke([[-68, -29, 2], [-80, -42, 3.4], [-96, -36, 3.8], [-99, -16, 3.8], [-92, 4, 3.8], [-82, 18, 3.8], [-73, 15, 2]]);
  k.stroke([[-74, -30, 0], [-85, -33, 2], [-91, -22, 2.2], [-88, -6, 1.8], [-82, 4, 0]]);
  k.black([[-74, -18], [-82, -18], [-82, -6], [-76, 2]], [[-76, 2], [-74, -8], [-74, -18]]);
  k.drybrush([[-88, -8], [-84, 2], [-79, 8]], { n: 3, w: 1.6 });
}

function mouth(k: Inker) {
  const o: Outline = [[[-8, 54], [18, 58], [44, 57], [66, 49]], [[66, 49], [60, 70], [42, 82], [18, 81], [2, 70], [-8, 54]]];
  k.flat(o, PAPER);
  k.black(...o);
  k.clip(o, () => {
    k.stroke([[-4, 56, 8], [20, 62, 15], [43, 62, 16], [64, 51, 9]], { white: true });
    k.flat([[[12, 86], [23, 75], [40, 75], [52, 82]], [[52, 82], [12, 86]]], LIP);
  });
  k.stroke([[-13, 50, 0], [-7, 56, 2.4], [2, 70, 2.4], [18, 81, 2.6], [42, 82.5, 2.6], [60, 70, 2.4], [67, 49, 1.6]]);
  // lower lip: just its shadow
  k.stroke([[20, 90, 0], [36, 92, 2.6], [54, 87, 0]]);
  k.stroke([[26, 96.5, 0], [36, 98, 1.6], [47, 95, 0]]);

  // moustache: black, with light scratched along it hair by hair
  const near: Outline = [[[56, 36], [36, 33], [14, 38], [-6, 50], [-26, 52]], [[-26, 52], [-16, 61], [6, 63], [32, 58], [56, 52]], [[56, 52], [56, 36]]];
  const far: Outline = [[[54, 36], [68, 35], [78, 42], [88, 44]], [[88, 44], [80, 52], [68, 54], [54, 52]], [[54, 52], [54, 36]]];
  for (const m of [far, near]) {
    k.flat(m, SHINE);
    k.black(...m);
  }
  k.stroke([[55, 37, 4], [55, 51, 4]]);
  k.strands([[52, 38], [34, 37], [12, 43], [-8, 53], [-24, 53]], [[52, 49], [32, 54], [8, 59], [-10, 58], [-24, 54]], { n: 11, t0: 0.2, t1: 0.74, ragged: 0.2, w: 1.7, white: true });
  k.strands([[60, 38], [70, 38], [82, 44]], [[60, 49], [70, 51], [82, 47]], { n: 5, t0: 0.2, t1: 0.7, ragged: 0.2, w: 1.4, white: true });
  k.strands([[40, 33], [10, 38], [-14, 51], [-36, 47]], [[40, 56], [6, 65], [-12, 62], [-32, 55]], { n: 12, t0: 0.1, t1: 0.96, ragged: 0.1, w: 1.5 });
  k.strands([[62, 34], [78, 40], [94, 40]], [[62, 54], [76, 55], [91, 45]], { n: 7, t0: 0.1, t1: 0.96, ragged: 0.1, w: 1.4 });
  k.feather([[50, 52], [32, 58], [8, 63], [-14, 61]], { deg: 124, len: 9, n: 26, w: 1.3, vary: 0.7 });
  k.feather([[80, 51], [70, 54], [58, 52]], { deg: 70, len: 7, n: 11, w: 1.2, vary: 0.7 });
  k.feather([[48, 34], [30, 34], [12, 39], [-4, 48]], { deg: 200, len: 9, n: 14, w: 1.2, vary: 0.7 });
}

function toque(k: Inker) {
  const puff: Outline = [
    [[-88, -98], [-122, -122], [-134, -166], [-110, -203], [-72, -208]],
    [[-72, -208], [-58, -244], [-16, -260], [28, -250], [46, -222]],
    [[46, -222], [84, -236], [116, -212], [120, -172], [102, -134], [82, -110]],
    [[82, -110], [0, -130], [-88, -98]],
  ];
  k.flat(puff, PAPER);
  for (const run of puff.slice(0, 3)) k.stroke(run.map((p, i, a) => [p[0], p[1], i === 0 || i === a.length - 1 ? 2.6 : 4.8] as Pt));
  // where the puffs tuck into each other
  k.stroke([[-72, -208, 3], [-62, -190, 2.4], [-38, -176, 0]]);
  k.drybrush([[-78, -204], [-64, -176], [-36, -160]], { n: 5 });
  k.stroke([[46, -222, 3], [43, -200, 2.4], [26, -184, 0]]);
  k.drybrush([[54, -218], [48, -188], [28, -168]], { n: 5 });
  // gathers, a bundle to each, rising out of the band
  for (const [x, y, dx, len, n] of [[-72, -102, -16, 72, 6], [-46, -110, -9, 50, 4], [-20, -118, -5, 84, 6], [8, -122, 3, 52, 4], [34, -118, 9, 76, 6], [60, -112, 16, 58, 5]] as const)
    k.drybrush([[x, y], [x + dx * 0.4, y - len * 0.5], [x + dx, y - len]], { n, rag: 0.4 });
  // the far side turns away
  k.feather([[-90, -102], [-120, -124], [-131, -160], [-116, -194]], { deg: -8, len: 28, n: 32, w: 1.5, vary: 0.65, fan: 30 });

  const band: Outline = [[[-98, -64], [-96, -112]], [[-96, -112], [-10, -134], [86, -118]], [[86, -118], [86, -72]], [[86, -72], [0, -90], [-98, -64]]];
  k.flat(band, PAPER);
  for (const run of band) k.stroke(run.map((p) => [p[0], p[1], 4] as Pt));
  k.stroke(pen(1.4, [-95, -72], [0, -97], [84, -80]));
  k.feather([[-96, -110], [-97, -88], [-97, -68]], { deg: -14, len: 24, n: 17, w: 1.5, vary: 0.6 });
}

// ---------------------------------------------------------------------------

export const chef: Card = {
  id: "chef",
  name: "Chef",
  alt: "A worn retro comic trading card, number 86: Chef, a cheerful cook with a big black moustache and a tall white hat, in a denim chef's jacket with pale cuffs, holding a wooden rice paddle in both hands like a sword. He says: Ubos na!",
  crops: { face: [290, 280, 210], tint: [330, 400, 84], cyan: [150, 560, 84], line: [310, 290, 84], solid: [540, 640, 110], overprint: [330, 620, 200] },
  creep: 0.45,
  soft: 0.85,
  black: 0.5,
  grain: 0.6,
  draw(k) {
    background(k);
    jacket(k);
    spoonSpace(k, () => thumb(k));
    sandok(k);
    sleeves(k);
    hands(k);
    cuff(k, 526, 686, 16);
    cuff(k, 312, 728, 182, -1);
    collar(k);
    k.within((both) => {
      both((c) => {
        c.translate(384, 336);
        c.rotate((3 * Math.PI) / 180);
        c.scale(-1, 1);
      });
      head(k);
      toque(k);
    });
    bubble(k, [
      [[240, 118], [240, 92], [212, 70], [150, 62], [90, 72], [64, 104], [84, 136], [140, 148], [176, 146]],
      [[176, 146], [196, 196], [246, 232]],
      [[246, 232], [222, 186], [218, 136]],
      [[218, 136], [234, 130], [240, 118]],
    ], [["UBOS NA!", 153, 94, 22]], 3.8);
    number(k, "86", 4.2);
    title(k, "CHEF", RED, YELLOW);
  },
};
