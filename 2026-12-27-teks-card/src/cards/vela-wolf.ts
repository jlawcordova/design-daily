// No. 51: Vela again, fully turned. Same pose, same moon, same necklace, and the
// same furry arm, so the two cards read as one person. The rest is flipped: 15
// becomes 51, and the sky and the name panel trade colours.
//
// Drawn facing right and mirrored, like the first card.
import type { Ink, Inker, Outline, Pt } from "../ink.ts";
import { BLUE, LIP, PANEL, PAPER, RED, SHADE, YELLOW, bubble, circle, number, rain, title, type Card } from "../kit.ts";
import { EAR, NIGHT, arms, cloud, moon, necklace, spike, torso } from "./vela.ts";

const FUR: Ink = [50, 25, 25];
const PALE: Ink = SHADE; // muzzle, throat and chest

type P = [number, number];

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
