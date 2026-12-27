// No. 15: Vela, a werewolf. The moon is full around the 15th night of a lunar
// month, which is why he got this number and that grin.
//
// He's drawn facing right, then the whole figure is flipped, so his good side
// looks at the bubble. Placing features is easier when every face you draw
// points the same way.
import type { Ink, Inker, Outline, Pt } from "../ink.ts";
import { BLUE, PANEL, PAPER, RED, SKIN, YELLOW, bubble, circle, number, rain, title, type Card } from "../kit.ts";

export const NIGHT: Ink = [100, 100, 0];
const CRATER: Ink = [0, 25, 100];
export const EAR: Ink = [0, 50, 50];
const SKIN_SHADE: Ink = [0, 50, 75];

/** What he's covered in. The werewolf card passes fur and longer claws. */
export type Coat = { main: Ink; shade: Ink; claws: number };
const BARE: Coat = { main: SKIN, shade: SKIN_SHADE, claws: 1 };

// --- the sky ---------------------------------------------------------------

const MOON = { x: 375, y: 332, r: 246 };

export function moon(k: Inker) {
  const disc = circle(MOON.x, MOON.y, MOON.r, 40);
  k.flat(disc, YELLOW);
  // flat patches, overlapping: any line on them and they turn into eyes
  for (const [x, y, r] of [[188, 292, 36], [226, 318, 20], [182, 398, 16], [258, 196, 17], [540, 262, 22], [560, 344, 34], [536, 376, 22], [556, 452, 20], [214, 458, 22]] as const) k.flat(circle(x, y, r, 10), CRATER);
  k.stroke(disc[0]!.map((p) => [p[0], p[1], 6] as Pt), { closed: true });
}

/** A long thin cloud, solid black, combed out at both ends. */
export function cloud(k: Inker, x: number, y: number, w: number, h: number) {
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

// --- head ------------------------------------------------------------------

/** One spike between two points on the scalp: black, lit along its top edge. */
export function spike(k: Inker, from: [number, number], tip: [number, number], to: [number, number], { bend = 0.1, t = [0.16, 0.66] as [number, number], n = 5, lit = 0.62 } = {}) {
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

/** Scalp points and tips, from the forehead over the top to the nape. */
const SCALP: [number, number][] = [[456, 212], [418, 168], [362, 154], [304, 178], [270, 230], [260, 290], [272, 350], [300, 404]];
const TIPS: [number, number][] = [[486, 104], [410, 36], [290, 30], [196, 92], [146, 194], [142, 300], [190, 398]];

function hairBack(k: Inker) {
  const m: [number, number] = [372, 292];
  const skull: Outline = [SCALP, [SCALP.at(-1)!, [350, 350], [430, 260], SCALP[0]!]];
  k.flat(skull, BLUE);
  k.black(...skull);
  const mix = (a: [number, number], b: [number, number], q: number): [number, number] => [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q];
  // from both ends toward the crown, so the tallest spike is in front
  for (const i of [6, 0, 5, 1, 4, 3, 2]) {
    const p = SCALP[i]!, q = SCALP[i + 1]!;
    // roots overlap their neighbours and start inside the skull
    const a = mix(mix(q, p, -0.22), m, 0.14), b = mix(mix(p, q, -0.22), m, 0.14);
    const small = mix(mix(p, q, 0.1), TIPS[i]!, 0.72);
    k.black([mix(p, m, 0.1), mix(p, small, 0.6), small], [small, mix(q, m, 0.1)], [mix(q, m, 0.1), mix(p, m, 0.1)]);
    spike(k, a, TIPS[i]!, b, { bend: i < 1 ? -0.05 : 0.07, n: 7, lit: 0.58, t: [0.2, 0.7] });
  }
}

function ears(k: Inker) {
  // far ear, only the front of it
  const far: Outline = [[[430, 222], [462, 176], [506, 128]], [[506, 128], [510, 180], [484, 238]], [[484, 238], [430, 222]]];
  k.flat(far, BLUE);
  k.black(...far);
  k.flat([[[452, 220], [472, 186], [498, 150]], [[498, 150], [498, 186], [478, 226]], [[478, 226], [452, 220]]], EAR);
  k.stroke([[430, 222, 4], [462, 176, 6], [507, 126, 3]]);
  k.stroke([[507, 126, 3], [511, 180, 6], [484, 238, 5]]);
  k.feather([[456, 222], [476, 226]], { deg: -62, len: 34, n: 4, w: 4 });

  // near ear
  const near: Outline = [[[326, 266], [302, 206], [250, 142]], [[250, 142], [236, 214], [268, 302]], [[268, 302], [326, 266]]];
  k.flat(near, BLUE);
  k.black(...near);
  k.stroke([[262, 160, 0], [246, 214, 4], [270, 284, 0]], { white: true });
  k.flat([[[312, 262], [294, 216], [262, 174]], [[262, 174], [258, 222], [282, 284]], [[282, 284], [312, 262]]], EAR);
  k.stroke([[326, 266, 5], [302, 206, 7], [250, 141, 3]]);
  k.feather([[284, 286], [312, 264]], { deg: -108, len: 62, n: 6, w: 6, fan: 26 });
}

function face(k: Inker) {
  const head: Outline = [
    [[452, 196], [460, 240], [467, 270], [461, 296], [467, 326], [464, 352], [458, 380], [454, 412], [440, 444]],
    [[440, 444], [412, 460], [380, 456]],
    [[380, 456], [342, 434], [318, 400], [308, 350]],
    [[308, 350], [296, 300], [300, 240], [340, 190], [400, 180], [452, 196]],
  ];
  k.flat(head, SKIN);
  k.stroke([[455, 212, 3], [460, 240, 4], [467, 270, 5], [461, 296, 3], [467, 326, 5], [464, 352, 6], [458, 380, 5], [455, 412, 6], [440, 444, 8], [412, 460, 9], [380, 456, 9], [342, 434, 8], [318, 400, 6], [308, 354, 3]]);

  // nose: long, straight, one flared nostril
  k.stroke([[428, 332, 0], [441, 352, 4], [441, 363, 5], [430, 371, 1.5]]);
  k.stroke([[408, 350, 0], [400, 361, 4], [404, 370, 3], [413, 371, 0]]);
  k.stroke([[408, 370, 0], [414, 366, 5], [421, 371, 0]]);
  k.stroke([[417, 373, 0], [424, 375, 2.4], [434, 368, 0]]);

  // the grin, up on one side, with fangs
  const mouth: Outline = [
    [[366, 386], [388, 395], [414, 397], [434, 393], [446, 386]],
    [[446, 386], [434, 404], [412, 411], [388, 406], [366, 386]],
  ];
  k.flat(mouth, PAPER);
  k.stroke([[356, 376, 0], [365, 386, 5], [388, 395, 4], [414, 397, 4.5], [434, 393, 4], [447, 385, 3.5], [452, 380, 0]]);
  k.stroke([[366, 386, 3], [388, 406, 3.5], [412, 411, 4], [434, 404, 3.5], [446, 387, 2]]);
  k.stroke([[399, 397, 1.5], [400, 409, 1.5]]);
  k.stroke([[413, 398, 1.5], [413, 411, 1.5]]);
  const fang = (x: number, y: number, s: number): Outline => [[[x - 5 * s, y], [x - 2 * s, y + 10 * s], [x + 1 * s, y + 20 * s]], [[x + 1 * s, y + 20 * s], [x + 5 * s, y + 9 * s], [x + 6 * s, y]], [[x + 6 * s, y], [x - 5 * s, y]]];
  for (const f of [fang(387, 395, 1), fang(429, 395, 0.85)]) {
    k.flat(f, PAPER);
    k.stroke(f[0]!.map((p) => [p[0], p[1], 3] as Pt));
    k.stroke(f[1]!.map((p) => [p[0], p[1], 3] as Pt));
  }
  k.stroke([[352, 364, 0], [348, 378, 4], [354, 394, 0]]);
  k.stroke([[398, 423, 0], [412, 426, 4], [426, 421, 0]]);
  k.stroke([[408, 444, 0], [411, 450, 2.5], [409, 456, 0]]);
  k.stroke([[458, 340, 0], [453, 350, 2], [451, 360, 0]]);

  // sideburns that got out of hand. They stop short of the jaw: skin has to show
  // between them and the shadow on the neck, or it all turns into a beard.
  const chop: Outline = [
    [[298, 292], [326, 298], [334, 330], [336, 362], [346, 388], [362, 408]],
    [[362, 408], [340, 402], [314, 372], [296, 330], [288, 290], [298, 292]],
  ];
  k.flat(chop, BLUE, false);
  k.black(...chop);
  k.feather([[332, 318], [336, 356], [343, 384], [360, 406]], { deg: 26, len: 24, n: 10, w: 8, vary: 0.5, fan: 26 });
  k.feather([[312, 374], [336, 402], [360, 408]], { deg: 66, len: 24, n: 7, w: 8, vary: 0.5, fan: -36 });
  k.strands([[302, 316], [306, 344], [320, 374], [344, 400]], [[322, 310], [326, 344], [332, 372], [350, 396]], { n: 4, t0: 0.12, t1: 0.7, ragged: 0.14, white: true, w: 3 });

  eyes(k);
}

function eyes(k: Inker) {
  // low, straight brows, pressed down at the nose
  k.stroke([[410, 292, 2], [401, 283, 11], [384, 272, 13], [354, 266, 8], [326, 274, 0]]);
  k.stroke([[420, 292, 2], [426, 283, 10], [441, 270, 11], [455, 266, 6], [470, 270, 0]]);
  k.stroke([[414, 294, 0], [419, 310, 3], [416, 326, 0]]);

  const near: Outline = [[[346, 318], [356, 312], [374, 311], [390, 314], [397, 320]], [[397, 320], [376, 327], [357, 325], [346, 318]]];
  const far: Outline = [[[426, 317], [434, 311], [447, 310], [458, 312], [463, 317]], [[463, 317], [448, 325], [434, 324], [426, 317]]];
  for (const [eye, x, y, r] of [[near, 379, 315, 9.5], [far, 450, 314, 8.8]] as const) {
    k.flat(eye, PAPER);
    k.clip(eye, () => {
      // wolf's eyes: yellow, ringed in black, with a small pupil
      k.black(...circle(x, y, r + 2.6, 12));
      k.flat(circle(x, y, r, 12), YELLOW);
      k.black(...circle(x + 1, y, 4.2, 10));
    });
  }
  // the heavy upper lid does the attitude; the lower one is barely there
  k.stroke([[336, 322, 0], [347, 315, 6], [358, 310, 9], [374, 308.5, 10], [390, 313, 8], [400, 322, 2]]);
  k.stroke([[424, 321, 2], [433, 311, 7.5], [447, 307.5, 9], [459, 310, 7], [466, 317, 0]]);
  k.stroke([[354, 325, 0], [376, 329, 3], [394, 323, 0]]);
  k.stroke([[432, 324, 0], [448, 327, 2.6], [460, 321, 0]]);
  k.stroke([[350, 301, 0], [370, 297, 3], [390, 302, 0]]);
  k.stroke([[436, 301, 0], [448, 298, 2.6], [460, 301, 0]]);
}

function hairFront(k: Inker) {
  // hairline: a jagged black band across the forehead that joins the skull
  const band: Outline = [[[466, 222], [450, 184], [396, 164], [344, 168], [304, 196], [282, 240], [280, 300]], [[280, 300], [306, 304], [318, 270], [350, 244], [400, 230], [466, 222]]];
  k.flat(band, BLUE, false);
  k.black(...band);
  k.strands([[312, 290], [318, 244], [346, 206], [396, 186], [436, 194]], [[300, 290], [300, 236], [334, 190], [390, 172], [430, 180]], { n: 5, t0: 0.24, t1: 0.6, ragged: 0.12, white: true });
  k.strands([[334, 226], [376, 200], [424, 194]], [[324, 212], [368, 186], [418, 180]], { n: 4, t0: 0.4, t1: 0.8, ragged: 0.14, white: true });
  // broken fringe: points hang into the light at odd lengths
  spike(k, [464, 206], [478, 268], [440, 206], { bend: -0.12, n: 0 });
  spike(k, [446, 206], [446, 282], [410, 208], { bend: -0.12, n: 4 });
  spike(k, [416, 206], [398, 270], [384, 212], { bend: -0.1, n: 0 });
  spike(k, [396, 208], [388, 296], [348, 218], { bend: -0.12, n: 5 });
  spike(k, [358, 214], [336, 284], [322, 232], { bend: -0.1, n: 0 });
  spike(k, [336, 220], [322, 318], [296, 250], { bend: -0.1, n: 4 });
}

// --- body ------------------------------------------------------------------
// All skin, so there are no big blacks to lean on. Long tapered lines follow the
// muscles, a dot tint turns the far side, and the fur on his arm is the black.

export function torso(k: Inker, coat = BARE) {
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
export function necklace(k: Inker) {
  k.stroke([[319, 500, 2.8], [346, 562, 2.8], [386, 602, 2.8]]);
  k.stroke([[450, 498, 2.8], [430, 560, 2.8], [392, 602, 2.8]]);
  const bone: Outline = [[[374, 618], [364, 622], [358, 614], [364, 608], [359, 601], [367, 596], [375, 603], [403, 605], [412, 599], [419, 605], [413, 612], [418, 619], [410, 625], [402, 619]]];
  k.flat(bone, YELLOW);
  k.stroke(bone[0]!.map((p) => [p[0], p[1], 4] as Pt), { closed: true });
}

export function arms(k: Inker, coat = BARE) {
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

// ---------------------------------------------------------------------------

export const vela: Card = {
  id: "vela",
  name: "Vela",
  alt: "A worn retro comic trading card, number 15: Vela, a werewolf bare-chested with a bone necklace, with spiky blue-black hair, pointed ears, half-shut yellow eyes and one furry forearm, arms crossed and grinning with fangs, a full moon behind him. He says: Awoo.",
  crops: { face: [262, 235, 220], tint: [284, 340, 84], cyan: [345, 110, 84], line: [372, 235, 84], solid: [500, 292, 110], overprint: [100, 590, 220] },
  draw(k) {
    k.flat(PANEL, NIGHT);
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
            c.rotate((-4 * Math.PI) / 180);
            c.scale(0.94, 0.94);
            c.translate(-385, -462);
          });
          fn();
        });
      tilt(() => (hairBack(k), ears(k)));
      torso(k);
      arms(k);
      tilt(() => (face(k), hairFront(k)));
    });
    bubble(k, [
      [[236, 140], [246, 112], [222, 82], [158, 70], [94, 82], [66, 114], [88, 148], [152, 160], [196, 155]],
      [[196, 155], [226, 172], [262, 180]],
      [[262, 180], [246, 162], [236, 140]],
    ], [["AWOO.", 158, 99, 30]]);
    number(k, "15");
    title(k, "VELA", RED, YELLOW);
  },
};
