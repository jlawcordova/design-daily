// No. 51: Vela again, fully turned. Same pose, same moon, same necklace, and the
// same furry arm, so the two cards read as one person. The rest is flipped: 15
// becomes 51, and the sky and the name panel trade colours.
//
// Drawn facing right and mirrored, like the first card.
import type { Ink, Inker, Outline, Pt } from "../ink.ts";
import { BLUE, LIP, PANEL, PAPER, RED, SHADE, YELLOW, bubble, circle, number, rain, title, type Card } from "../kit.ts";

const FUR: Ink = [50, 25, 25];
const PALE: Ink = SHADE; // muzzle, throat and chest

type P = [number, number];

const NIGHT: Ink = [100, 100, 0];
const CRATER: Ink = [0, 25, 100];
const EAR: Ink = [0, 50, 50];

/** What he's covered in, and how long his claws are. */
type Coat = { main: Ink; shade: Ink; claws: number };

// --- the sky ---------------------------------------------------------------

const MOON = { x: 375, y: 332, r: 246 };

function moon(k: Inker) {
  const disc = circle(MOON.x, MOON.y, MOON.r, 40);
  k.flat(disc, YELLOW);
  // flat patches, overlapping: any line on them and they turn into eyes
  for (const [x, y, r] of [[188, 292, 36], [226, 318, 20], [182, 398, 16], [258, 196, 17], [540, 262, 22], [560, 344, 34], [536, 376, 22], [556, 452, 20], [214, 458, 22]] as const) k.flat(circle(x, y, r, 10), CRATER);
  k.stroke(disc[0]!.map((p) => [p[0], p[1], 6] as Pt), { closed: true });
}

/** A long thin cloud, solid black, combed out at both ends. */
function cloud(k: Inker, x: number, y: number, w: number, h: number) {
  for (const puff of [
    [[x - w / 2, y, 0], [x - w * 0.2, y - h * 0.2, h * 0.7], [x + w * 0.15, y, h], [x + w / 2, y + h * 0.1, 0]],
    [[x - w * 0.62, y + h * 0.7, 0], [x - w * 0.1, y + h * 0.6, h * 0.6], [x + w * 0.3, y + h * 0.75, 0]],
    [[x - w * 0.15, y - h * 0.75, 0], [x + w * 0.2, y - h * 0.65, h * 0.5], [x + w * 0.6, y - h * 0.5, 0]],
  ] as Pt[][]) {
    // blue goes under the black, or the yellow moon would turn it brown
    k.stroke(puff.map((p) => [p[0], p[1], p[2]! * 0.8] as Pt), { ink: NIGHT });
    k.stroke(puff);
  }
}

// --- hair and body ---------------------------------------------------------

/** One spike between two points on the scalp: black, lit along its top edge. */
function spike(k: Inker, from: [number, number], tip: [number, number], to: [number, number], { bend = 0.1, t = [0.16, 0.66] as [number, number], n = 5, lit = 0.62 } = {}) {
  // both sides bow the same way, which is what makes it a swept lock and not a leaf
  const side = (p: [number, number], amt: number): Pt[] => {
    const dx = tip[0] - p[0], dy = tip[1] - p[1];
    return [0, 0.3, 0.65, 1].map((q) => {
      const o = Math.sin(q * Math.PI) * amt;
      return [p[0] + dx * q - dy * o, p[1] + dy * q + dx * o];
    });
  };
  const a = side(from, bend), b = side(to, bend * 0.8);
  const o: Outline = [a, [...b].reverse(), [to, from]];
  k.flat(o, BLUE, false);
  k.black(...o);
  if (!n) return;
  // shine: strips between the lit edge and part-way to the other one
  const inset = (q: number) => a.map((p, i) => [p[0] + (b[i]![0] - p[0]) * q, p[1] + (b[i]![1] - p[1]) * q] as Pt);
  k.strands(inset(0.16), inset(lit), { n, t0: t[0], t1: t[1], ragged: 0.13, white: true });
}

function torso(k: Inker, coat: Coat) {
  const body: Outline = [
    [[322, 410], [318, 470], [264, 500], [200, 522], [154, 572], [138, 650], [122, 720], [126, 812]],
    [[126, 812], [650, 812]],
    [[650, 812], [654, 740], [640, 660], [624, 586], [582, 534], [516, 506], [452, 476], [446, 410]],
    [[446, 410], [322, 410]],
  ];
  k.flat(body, coat.main);
  k.flat([[[318, 470], [264, 500], [200, 522], [154, 572], [138, 650], [122, 720], [126, 812]], [[126, 812], [176, 812]], [[176, 812], [164, 720], [180, 640], [198, 584], [250, 540], [318, 500], [318, 470]]], coat.shade);

  // shadow of the jaw. The feathers are few and short, or they read as hair.
  const under: Outline = [[[318, 384], [352, 410], [400, 430], [446, 410]], [[446, 410], [447, 466]], [[447, 466], [424, 482], [392, 480], [352, 462], [320, 432]], [[320, 432], [318, 384]]];
  k.flat(under, BLUE, false);
  k.black(...under);
  k.feather([[328, 442], [352, 462], [384, 477]], { deg: 76, len: 26, n: 5, w: 8, vary: 0.35 });

  // outside contours, the heaviest lines he has
  k.stroke([[321, 430, 4], [318, 470, 7], [264, 500, 7], [200, 522, 8], [154, 572, 10], [138, 650, 9], [122, 720, 9], [126, 812, 9]]);
  k.stroke([[446, 440, 4], [452, 476, 7], [516, 506, 7], [582, 534, 8], [624, 586, 10], [640, 660, 9], [654, 740, 9], [650, 812, 9]]);

  // neck and collarbones
  k.stroke([[350, 500, 0], [366, 530, 5], [380, 556, 6]]);
  k.stroke([[438, 494, 0], [422, 526, 4.5], [406, 555, 6]]);
  k.stroke([[380, 570, 5], [346, 556, 6.5], [302, 552, 5], [258, 530, 0]]);
  k.stroke([[404, 569, 5], [440, 554, 6.5], [484, 546, 5], [524, 526, 0]]);
  k.stroke([[386, 576, 0], [392, 583, 3.5], [398, 576, 0]]);

  // shoulders meet the chest
  k.stroke([[270, 526, 0], [244, 562, 5], [234, 606, 8], [238, 646, 4], [246, 664, 0]]);
  k.stroke([[520, 522, 0], [542, 558, 5], [548, 598, 8], [536, 640, 5]]);
  k.stroke([[206, 548, 0], [186, 586, 4], [184, 622, 0]]);
  k.stroke([[592, 566, 0], [606, 592, 4], [608, 620, 0]]);
  k.stroke([[176, 640, 0], [168, 672, 4], [178, 702, 0]]);

  // chest
  k.stroke([[392, 628, 0], [390, 642, 5], [391, 652, 5]]);
  k.stroke([[391, 652, 5], [352, 666, 8], [300, 660, 8], [256, 628, 0]]);
  k.stroke([[391, 652, 5], [428, 650, 8], [478, 628, 7], [520, 588, 0]]);

  necklace(k);
}

/** On both cards, so you know who it is. */
function necklace(k: Inker) {
  k.stroke([[319, 500, 2.8], [346, 562, 2.8], [386, 602, 2.8]]);
  k.stroke([[450, 498, 2.8], [430, 560, 2.8], [392, 602, 2.8]]);
  const bone: Outline = [[[374, 618], [364, 622], [358, 614], [364, 608], [359, 601], [367, 596], [375, 603], [403, 605], [412, 599], [419, 605], [413, 612], [418, 619], [410, 625], [402, 619]]];
  k.flat(bone, YELLOW);
  k.stroke(bone[0]!.map((p) => [p[0], p[1], 4] as Pt), { closed: true });
}

function arms(k: Inker, coat: Coat) {
  // the arm underneath: the bend of its elbow, then the shadow the top arm drops on it
  k.stroke([[540, 716, 0], [580, 730, 6], [618, 722, 5], [640, 704, 0]]);
  k.stroke([[596, 752, 0], [616, 772, 4], [622, 798, 0]]);
  const cast: Outline = [[[540, 690], [430, 738], [310, 780], [200, 796]], [[200, 796], [300, 812], [400, 806]], [[400, 806], [484, 772], [540, 726], [540, 690]]];
  k.flat(cast, BLUE, false);
  k.black(...cast);
  k.feather([[536, 722], [486, 766], [410, 800]], { deg: 48, len: 30, n: 9, w: 9, vary: 0.4 });

  // the arm on top
  const over: Outline = [
    [[118, 730], [140, 690], [196, 672], [270, 664], [340, 668], [420, 654], [504, 626]],
    [[504, 626], [518, 660], [526, 704]],
    [[526, 704], [430, 742], [320, 780], [216, 798], [142, 788], [118, 730]],
  ];
  k.flat(over, coat.main);
  k.flat([[[118, 730], [150, 748], [220, 754], [320, 740], [430, 710]], [[430, 710], [430, 742], [320, 780], [216, 798], [142, 788], [118, 730]]], coat.shade);
  k.stroke([[158, 684, 0], [196, 673, 6], [270, 664, 7], [340, 668, 7], [420, 654, 7], [504, 626, 6]]);
  k.stroke([[526, 704, 6], [430, 742, 8], [320, 780, 9], [216, 798, 9], [142, 788, 9], [120, 736, 9], [124, 704, 5]]);
  // muscle and elbow
  k.stroke([[190, 700, 0], [250, 694, 5], [320, 702, 5], [380, 698, 0]]);
  k.stroke([[232, 722, 0], [290, 726, 4], [350, 716, 0]]);
  k.stroke([[142, 738, 0], [154, 756, 5], [180, 766, 0]]);
  k.stroke([[150, 716, 0], [168, 726, 3.5], [186, 726, 0]]);

  // fur from the wrist to the middle of the forearm
  const fur: Outline = [[[404, 654], [450, 642], [506, 622]], [[506, 622], [520, 660], [530, 706]], [[530, 706], [480, 728], [424, 748]], [[424, 748], [408, 700], [404, 654]]];
  k.flat(fur, BLUE, false);
  k.black(...fur);
  k.feather([[408, 660], [408, 700], [424, 738]], { deg: 166, len: 52, n: 9, w: 11, vary: 0.45, fan: -16 });
  k.feather([[430, 740], [480, 722], [522, 704]], { deg: 128, len: 24, n: 7, w: 9, vary: 0.4 });
  k.feather([[424, 654], [470, 640], [502, 628]], { deg: 206, len: 20, n: 5, w: 8, vary: 0.4 });
  k.strands([[500, 640], [450, 658], [396, 672]], [[510, 676], [460, 696], [404, 706]], { n: 8, t0: 0.12, t1: 0.66, ragged: 0.16, white: true });
  k.strands([[514, 690], [470, 708], [424, 726]], [[518, 700], [474, 720], [430, 738]], { n: 3, t0: 0.1, t1: 0.6, ragged: 0.16, white: true });

  hand(k, coat);
}

function hand(k: Inker, coat: Coat) {
  k.within((both) => {
    both((c) => {
      c.translate(524, 662);
      c.rotate((-20 * Math.PI) / 180);
      c.scale(1.22, 1.22);
    });
    // fingers, little one first so each sits on the next
    const fingers: [y: number, len: number][] = [[27, 40], [11, 52], [-5, 56], [-21, 48]];
    for (const [y, len] of fingers) {
      const x = 34 + len;
      const cl = 24 * coat.claws;
      const claw: Outline = [[[x - 6, y - 7], [x + cl * 0.42, y - 5], [x + cl, y + 6]], [[x + cl, y + 6], [x + cl * 0.35, y + 7], [x - 6, y + 6]], [[x - 6, y + 6], [x - 6, y - 7]]];
      k.flat(claw, PAPER);
      k.stroke([[x - 6, y - 7, 3], [x + cl * 0.42, y - 5, 4], [x + cl + 1, y + 6, 0]]);
      k.stroke([[x + cl + 1, y + 6, 0], [x + cl * 0.35, y + 7, 4], [x - 6, y + 6, 3]]);
      const f: Outline = [[[26, y - 9], [50, y - 10], [x - 8, y - 9], [x + 1, y - 2], [x - 4, y + 7], [50, y + 9], [26, y + 9]], [[26, y + 9], [26, y - 9]]];
      k.flat(f, coat.main);
      k.stroke([[28, y - 9, 3], [50, y - 10, 4.5], [x - 8, y - 9, 5], [x + 1, y - 2, 4.5], [x - 4, y + 7, 5], [50, y + 9, 4.5], [28, y + 9, 3]]);
      k.stroke([[34 + len * 0.52, y - 5, 0], [36 + len * 0.52, y, 2.4], [34 + len * 0.52, y + 5, 0]]);
      k.feather([[34, y - 4], [34, y + 5]], { deg: 0, len: 15, n: 3, w: 3 });
    }
    const back: Outline = [[[-18, -32], [10, -36], [32, -31]], [[32, -31], [38, 0], [34, 36]], [[34, 36], [10, 38], [-16, 32]], [[-16, 32], [-18, -32]]];
    k.flat(back, coat.main);
    k.stroke([[-18, -32, 4], [10, -36, 5], [34, -30, 4]]);
    k.stroke([[34, 36, 4], [10, 38, 5], [-16, 32, 4]]);
    // fur, thick at the wrist
    const wrist: Outline = [[[-20, -34], [-6, -34], [-2, 0], [-6, 34], [-20, 34]], [[-20, 34], [-20, -34]]];
    k.flat(wrist, BLUE, false);
    k.black(...wrist);
    k.feather([[-6, -30], [-2, 0], [-6, 30]], { deg: 0, len: 40, n: 10, w: 6, vary: 0.5, fan: 10 });
    k.feather([[-4, -34], [18, -37]], { deg: -40, len: 13, n: 4, w: 5 });
  });
}

// --- fur -------------------------------------------------------------------

/** A ragged edge: `pts` go valley, tip, valley, tip, valley. Each tuft sags a bit. */
function ragged(pts: P[], sag = 0.12): Pt[][] {
  return pts.slice(1).map((q, i) => {
    const p = pts[i]!, out = i % 2 === 0;
    const dx = q[0] - p[0], dy = q[1] - p[1], o = out ? sag : sag * 0.5;
    return [p, [p[0] + dx * 0.5 - dy * o, p[1] + dy * 0.5 + dx * o], q];
  });
}

/** Fill a ragged shape and ink its tufts, thick in the valleys and sharp at the tips. */
function pelt(k: Inker, pts: P[], ink: Ink, line = 6, sag = 0.12) {
  const runs = ragged(pts, sag);
  k.flat([...runs, [pts.at(-1)!, pts[0]!]], ink);
  runs.forEach((r, i) => {
    const w = i % 2 === 0 ? [line, line * 0.8, 1.5] : [1.5, line * 0.7, line];
    k.stroke(r.map((p, j) => [p[0], p[1], w[j]!] as Pt));
  });
}

/** Loose fur marks: two long flicks and a short one, bending the way the fur lies. */
function flicks(k: Inker, spots: [x: number, y: number, deg: number, len: number][]) {
  for (const [x, y, deg, len] of spots) {
    const a = (deg * Math.PI) / 180, dx = Math.cos(a), dy = Math.sin(a);
    for (const [i, s, lead] of [[-1, 0.62, 10], [0, 1, 0], [1, 0.8, 14]] as const) {
      const ox = x - dy * i * 10 + dx * lead, oy = y + dx * i * 10 + dy * lead, l = len * s * 1.5;
      k.stroke([[ox, oy, 0], [ox + dx * l * 0.45 - dy * l * 0.08, oy + dy * l * 0.45 + dx * l * 0.08, 4.2], [ox + dx * l, oy + dy * l, 0]]);
    }
  }
}

/** Tufts that flick off an outline: they leave along it and end in the air. */
function hooks(k: Inker, spots: [x: number, y: number, deg: number, len: number][]) {
  for (const [x, y, deg, len] of spots) {
    const a = (deg * Math.PI) / 180, dx = Math.cos(a), dy = Math.sin(a), side = dx < 0 ? 1 : -1;
    k.stroke([[x - dx * len * 0.5, y - dy * len * 0.5, 0], [x, y, 10], [x + dx * len * 0.55 + dy * side * 2, y + dy * len * 0.55 - dx * side * 2, 6.5], [x + dx * len, y + dy * len, 0]]);
  }
}

// --- body ------------------------------------------------------------------

function body(k: Inker) {
  torso(k, { main: FUR, shade: BLUE, claws: 1.5 });
  // pale chest, ragged down to the crossed arms
  pelt(k, [[334, 520], [322, 566], [344, 552], [334, 612], [356, 590], [352, 650], [376, 620], [390, 664], [404, 620], [430, 652], [424, 592], [446, 606], [430, 540], [420, 500]], PALE, 5);
  necklace(k);
  // tufts break the outline of the shoulders and arms
  hooks(k, [[212, 519, 152, 40], [166, 556, 128, 42], [146, 610, 116, 40], [133, 668, 112, 36], [566, 526, 32, 38], [612, 566, 54, 42], [634, 626, 66, 40], [647, 694, 68, 36]]);
  flicks(k, [[196, 580, 104, 30], [230, 540, 118, 26], [172, 640, 96, 26], [574, 566, 72, 26], [600, 604, 80, 24], [288, 590, 70, 24], [492, 566, 112, 26]]);
}

function furryArms(k: Inker) {
  arms(k, { main: FUR, shade: BLUE, claws: 1.5 });
  hooks(k, [[128, 756, 118, 34], [156, 793, 150, 30]]);
  flicks(k, [[250, 684, 176, 28], [340, 686, 174, 26], [226, 730, 170, 28], [326, 722, 168, 26], [584, 756, 40, 24]]);
}

// --- head ------------------------------------------------------------------

const CROWN: P[] = [[424, 196], [382, 172], [336, 176], [296, 206], [270, 256], [264, 316], [276, 372]];
const TIPS: P[] = [[448, 84], [346, 44], [238, 66], [162, 140], [128, 240], [134, 344]];

function mane(k: Inker) {
  const m: P = [372, 300];
  const skull: Outline = [CROWN, [CROWN.at(-1)!, m, CROWN[0]!]];
  k.flat(skull, BLUE);
  k.black(...skull);
  const mix = (a: P, b: P, q: number): P => [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q];
  for (const i of [5, 0, 4, 3, 1, 2]) {
    const p = CROWN[i]!, q = CROWN[i + 1]!;
    spike(k, mix(mix(q, p, -0.24), m, 0.14), TIPS[i]!, mix(mix(p, q, -0.24), m, 0.14), { bend: i < 1 ? -0.06 : 0.08, n: 7, lit: 0.58, t: [0.2, 0.7] });
  }
}

function ear(k: Inker, base: P, tip: P, end: P, near: boolean) {
  const mid = (a: P, b: P, q: number, o: number): P => [a[0] + (b[0] - a[0]) * q - (b[1] - a[1]) * o, a[1] + (b[1] - a[1]) * q + (b[0] - a[0]) * o];
  // both sides belly out a little below the middle
  const a = mid(base, tip, 0.45, -0.1), b = mid(tip, end, 0.55, -0.1);
  const o: Outline = [[base, a, tip], [tip, b, end], [end, base]];
  k.flat(o, near ? FUR : BLUE);
  if (!near) k.black(...o);
  const c = mid(base, end, 0.5, 0), q = (p: P, s: number): P => [c[0] + (p[0] - c[0]) * s, c[1] + (p[1] - c[1]) * s];
  k.flat([[q(base, 0.6), q(a, 0.68), q(tip, 0.84)], [q(tip, 0.84), q(b, 0.68), q(end, 0.6)], [q(end, 0.6), q(base, 0.6)]], EAR);
  k.stroke([[...base, 6], [...a, 9], [...tip, 3]]);
  k.stroke([[...tip, 3], [...b, 9], [...end, 6]]);
  // a fold of shadow down the back edge, and hair growing up out of the base
  k.stroke([[...q(base, 0.6), 0], [...q(a, 0.7), 7], [...q(tip, 0.86), 0]]);
  const to = q(tip, 0.6);
  for (const [f, l, w] of [[-0.42, 0.62, 7], [-0.12, 0.95, 8], [0.2, 0.75, 8], [0.45, 0.5, 6]] as const) {
    const s = mid(base, end, 0.5 + f, 0);
    k.stroke([[...s, w], [...mid(s, to, l * 0.5, 0.06), w * 0.7], [...mid(s, to, l, 0), 0]]);
  }
}

/** One tooth, from two points on the gum to its tip. */
function tooth(k: Inker, a: P, tip: P, b: P, w = 3) {
  const o: Outline = [[a, [(a[0] + tip[0]) / 2 - 1, (a[1] + tip[1]) / 2], tip], [tip, [(b[0] + tip[0]) / 2 + 1, (b[1] + tip[1]) / 2], b], [b, a]];
  k.flat(o, PAPER);
  k.stroke(o[0]!.map((p) => [p[0], p[1], w] as Pt));
  k.stroke(o[1]!.map((p) => [p[0], p[1], w] as Pt));
}

function head(k: Inker) {
  // ruff: two layers of tufts from behind the ear round to the throat
  pelt(k, [[300, 236], [236, 282], [286, 296], [214, 356], [274, 362], [208, 436], [282, 420], [238, 504], [310, 462], [292, 546], [352, 486], [364, 566], [398, 486], [436, 548], [434, 466], [486, 500], [456, 430], [440, 380]], FUR, 7);
  flicks(k, [[268, 326, 140, 26], [262, 392, 130, 28], [300, 440, 112, 28], [350, 466, 96, 26]]);

  // lower jaw
  const jaw: Outline = [
    [[424, 332], [462, 356], [506, 362], [540, 354], [556, 352]],
    [[556, 352], [560, 368], [544, 386], [498, 398], [446, 412], [404, 424]],
    [[404, 424], [372, 380], [424, 332]],
  ];
  k.flat(jaw, PALE);
  k.stroke([[556, 352, 4], [560, 368, 7], [544, 386, 8], [498, 398, 9], [446, 414, 9], [410, 430, 4]]);

  // the open mouth: black at the back, red toward the front, tongue on top
  const mouth: Outline = [
    [[424, 332], [462, 312], [500, 302], [534, 298], [546, 297]],
    [[546, 297], [538, 326], [541, 354]],
    [[541, 354], [506, 362], [462, 356], [424, 332]],
  ];
  k.flat(mouth, RED);
  k.black([[424, 332], [462, 312], [500, 302], [534, 298], [546, 297]], [[546, 297], [540, 308], [520, 314], [488, 326], [476, 344], [480, 360]], [[480, 360], [462, 356], [424, 332]]);
  const tongue: Outline = [[[470, 352], [486, 336], [512, 330], [534, 336], [540, 348]], [[540, 348], [524, 358], [500, 361], [470, 352]]];
  k.flat(tongue, LIP);
  k.stroke([[470, 352, 0], [486, 336, 4], [512, 330, 4], [534, 336, 4], [541, 349, 0]]);
  k.stroke([[492, 349, 0], [510, 342, 3], [526, 345, 0]]);
  // lower teeth, then the lip in front of them
  tooth(k, [540, 356], [553, 318], [556, 354], 3.5);
  for (const [x, h] of [[526, 12], [512, 13], [497, 13], [482, 11]] as const) tooth(k, [x - 7, 361], [x, 360 - h], [x + 7, 360], 2.6);
  k.stroke([[424, 332, 3], [462, 356, 6], [506, 363, 6], [540, 356, 5], [557, 353, 4]]);

  // skull and upper muzzle
  const upper: Outline = [
    [[366, 200], [408, 194], [446, 208], [468, 234]],
    [[468, 234], [506, 246], [546, 248], [574, 246]],
    [[574, 246], [596, 254], [598, 272], [582, 286], [566, 292]],
    [[566, 292], [534, 298], [500, 302], [462, 312], [424, 332]],
    [[424, 332], [400, 372], [404, 424]],
    [[404, 424], [340, 400], [296, 330], [300, 250], [366, 200]],
  ];
  k.flat(upper, FUR);
  // pale lip and cheek
  k.flat([[[566, 292], [534, 298], [500, 302], [462, 312], [424, 332]], [[424, 332], [398, 372], [404, 424]], [[404, 424], [366, 394], [372, 340], [404, 306], [450, 284], [508, 276], [566, 276]], [[566, 276], [566, 292]]], PALE);
  k.stroke([[412, 188, 0], [446, 208, 6], [468, 234, 7], [506, 246, 6], [546, 248, 7], [576, 245, 6]]);
  k.stroke([[572, 290, 5], [534, 299, 7], [500, 303, 7], [462, 313, 8], [424, 332, 8], [410, 350, 0]]);
  // cheek tufts over the hinge of the jaw
  pelt(k, [[372, 330], [340, 366], [372, 364], [346, 412], [388, 392], [376, 446], [410, 408], [416, 444], [424, 398], [440, 414], [430, 368], [412, 344]], PALE, 5);

  // upper teeth
  tooth(k, [522, 300], [536, 342], [547, 297], 4);
  tooth(k, [556, 295], [562, 310], [567, 292], 3);
  for (const [x, y, h] of [[511, 302, 18], [494, 305, 17], [477, 309, 15], [461, 314, 12]] as const) tooth(k, [x - 9, y + 3], [x + 1, y + h], [x + 8, y], 3);
  k.stroke([[572, 290, 4], [534, 298, 6], [500, 302, 6], [462, 312, 7], [430, 328, 6]]);

  // nose
  const nose: Outline = [[[562, 250], [580, 242], [600, 252], [602, 270], [586, 284], [570, 276], [562, 250]]];
  k.flat(nose, BLUE, false);
  k.black(...nose);
  k.stroke([[572, 254, 0], [582, 250, 5], [592, 256, 0]], { white: true });
  // a snarl folds the skin of the muzzle
  k.stroke([[548, 258, 0], [540, 272, 4.5], [544, 286, 0]]);
  k.stroke([[528, 252, 0], [518, 268, 5], [522, 284, 0]]);
  k.stroke([[506, 252, 0], [494, 268, 5], [496, 284, 0]]);
  for (const [x, y] of [[552, 282], [534, 288], [514, 290]] as const) k.black(...circle(x, y, 2.2, 8));

  // eye: a slanted slit under a heavy brow
  const eye: Outline = [[[412, 240], [430, 236], [448, 244], [458, 258]], [[458, 258], [440, 261], [424, 254], [412, 240]]];
  k.black([[398, 232], [430, 218], [462, 236], [478, 266]], [[478, 266], [452, 268], [420, 264], [398, 232]]);
  k.flat(eye, YELLOW);
  k.clip(eye, () => k.black(...circle(440, 249, 5, 10)));
  k.stroke([[384, 226, 0], [412, 214, 11], [444, 220, 14], [470, 244, 10], [482, 268, 0]]);
  k.stroke([[466, 264, 5], [484, 274, 4], [500, 276, 0]]);
  flicks(k, [[366, 262, 150, 26], [340, 316, 136, 28], [398, 292, 150, 20]]);
}

/** Fur that covers the seam where the ear grows out of the head. */
function earTuft(k: Inker) {
  pelt(k, [[372, 204], [330, 206], [338, 226], [296, 224], [308, 250], [264, 254], [288, 286]], FUR, 5, -0.1);
}

function forelock(k: Inker) {
  spike(k, [438, 200], [506, 196], [396, 176], { bend: -0.18, n: 5 });
  spike(k, [414, 186], [470, 142], [366, 180], { bend: -0.14, n: 6 });
  spike(k, [396, 180], [416, 236], [360, 190], { bend: -0.1, n: 4 });
}

// ---------------------------------------------------------------------------

export const velaWolf: Card = {
  id: "vela-wolf",
  name: "Vela (wolf)",
  alt: "A worn retro comic trading card, number 51: Vela fully turned into a werewolf, with grey fur, a wolf's head, a spiky blue-black mane, yellow eyes, open jaws and long claws, wearing the same bone necklace, arms crossed in front of a full moon and a red sky. He howls: Awoooo!",
  crops: { face: [255, 205, 220], tint: [330, 368, 84], cyan: [345, 440, 84], line: [205, 268, 84], solid: [500, 262, 110], overprint: [80, 590, 220] },
  draw(k) {
    k.flat(PANEL, RED);
    moon(k);
    rain(k, 700, 470, { n: 9, len: 78, dx: 0, dy: 14, deg: 214 });
    rain(k, 50, 560, { n: 9, len: 74, dx: 0, dy: 14, deg: 214, flip: true });
    cloud(k, 150, 452, 250, 26);
    cloud(k, 610, 380, 230, 22);
    k.within((both) => {
      both((c) => {
        c.translate(750, 0);
        c.scale(-1, 1);
      });
      const tilt = (fn: () => void) =>
        k.within((b) => {
          b((c) => {
            c.translate(385, 450);
            c.rotate((-7 * Math.PI) / 180);
            c.translate(-385, -450);
          });
          fn();
        });
      const bulk = (fn: () => void) =>
        k.within((b) => {
          b((c) => {
            c.translate(388, 812);
            c.scale(1.09, 1.06);
            c.translate(-388, -812);
          });
          fn();
        });
      tilt(() => (ear(k, [366, 200], [398, 62], [426, 206], false), mane(k)));
      bulk(() => (body(k), furryArms(k)));
      tilt(() => (head(k), forelock(k), ear(k, [280, 262], [246, 116], [362, 208], true), earTuft(k)));
    });
    bubble(k, [
      [[286, 122], [292, 96], [262, 72], [176, 62], [90, 72], [62, 104], [84, 138], [150, 150], [172, 150]],
      [[172, 150], [186, 178], [212, 204]],
      [[212, 204], [208, 170], [214, 148]],
      [[214, 148], [258, 142], [286, 122]],
    ], [["AWOOOO!", 178, 89, 30]]);
    number(k, "51");
    title(k, "VELA", NIGHT, YELLOW);
  },
};
