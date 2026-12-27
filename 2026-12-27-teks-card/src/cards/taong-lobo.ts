// No. 15: Taong Lobo, Tagalog for werewolf. The moon is full around the 15th
// night of a lunar month, which is why he got this number and that grin.
//
// He's drawn facing right, then the whole figure is flipped, so his good side
// looks at the bubble. Placing features is easier when every face you draw
// points the same way.
import { curve, type Ink, type Inker, type Outline, type Pt } from "../ink.ts";
import { BLUE, PANEL, PAPER, RED, SHADE, SKIN, YELLOW, bubble, circle, edges, lock, number, rain, snap, title, type Card } from "../kit.ts";

const NIGHT: Ink = [100, 100, 0];
const CRATER: Ink = [0, 25, 100];
const EAR: Ink = [0, 50, 50];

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

// --- head ------------------------------------------------------------------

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

  shades(k);
}

function shades(k: Inker) {
  // brows show over the frame
  k.stroke([[408, 288, 1], [400, 280, 10], [384, 268, 12], [354, 262, 8], [326, 270, 0]]);
  k.stroke([[420, 288, 1], [425, 280, 9], [440, 266, 10], [454, 262, 6], [470, 266, 0]]);

  const near: Outline = [[[336, 292], [366, 288], [402, 294]], [[402, 294], [402, 314], [390, 334], [364, 338], [344, 326], [336, 292]]];
  const far: Outline = [[[422, 294], [446, 288], [468, 290]], [[468, 290], [468, 312], [460, 330], [440, 334], [427, 320], [422, 294]]];
  for (const [lens, x, y, r] of [[near, 380, 312, 9.5], [far, 452, 309, 8]] as const) {
    k.flat(lens, BLUE);
    k.black(...lens);
    k.clip(lens, () => {
      // two slanted glints, then his eyes: two moons, half shut, glowing through
      k.stroke([[x - 34, y + 26, 0], [x - 18, y, 7], [x - 6, y - 26, 6]], { white: true });
      k.stroke([[x - 20, y + 28, 0], [x - 8, y + 8, 3], [x - 2, y - 8, 0]], { white: true });
      k.flat(circle(x + 5, y - 1, r + 3, 12), NIGHT);
      k.black(...circle(x + 5, y - 1, r + 3, 12));
      k.flat(circle(x + 5, y - 1, r, 12), YELLOW);
      k.stroke([[x - 14, y - r - 2, r], [x + 22, y - r + 3, r]]);
    });
    for (const run of lens) k.stroke(run.map((p) => [p[0], p[1], 5.5] as Pt));
  }
  k.stroke([[334, 292, 9], [366, 288, 8], [404, 295, 7], [414, 299, 6], [423, 295, 7], [446, 288, 7], [469, 291, 6]]);
  // arm of the glasses, back to the ear
  k.stroke([[338, 296, 8], [318, 294, 7], [296, 288, 6]]);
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

function neck(k: Inker) {
  k.flat([[[322, 400], [320, 470], [286, 520]], [[286, 520], [380, 640], [490, 520]], [[490, 520], [448, 480], [444, 420]], [[444, 420], [322, 400]]], SKIN);
  k.stroke([[322, 440, 4], [320, 474, 6], [290, 516, 6]]);
  k.stroke([[444, 440, 4], [448, 482, 6], [482, 514, 6]]);
  const under: Outline = [[[318, 384], [352, 410], [400, 430], [446, 410]], [[446, 410], [447, 466]], [[447, 466], [424, 482], [392, 480], [352, 462], [320, 432]], [[320, 432], [318, 384]]];
  k.flat(under, BLUE);
  k.black(...under);
  k.feather([[324, 440], [352, 462], [386, 478]], { deg: 72, len: 50, n: 8, w: 6, vary: 0.45 });
  k.feather([[400, 480], [444, 468]], { deg: 102, len: 16, n: 5, w: 5, vary: 0.5 });
  k.stroke([[352, 510, 0], [368, 536, 4], [380, 558, 5]]);
  k.stroke([[438, 500, 0], [422, 530, 3.5], [406, 556, 5]]);
}

// --- jacket ----------------------------------------------------------------

function jacket(k: Inker) {
  // shirt
  k.flat([[[296, 528], [330, 566], [388, 586], [446, 566], [480, 526]], [[480, 526], [470, 700]], [[470, 700], [300, 700]], [[300, 700], [296, 528]]], PAPER);
  k.flat([[[296, 528], [334, 570], [346, 620], [340, 700]], [[340, 700], [296, 700]], [[296, 700], [296, 528]]], SHADE);
  k.stroke([[300, 532, 6], [330, 564, 6], [388, 585, 7], [446, 564, 6], [478, 530, 6]]);
  k.stroke([[300, 546, 0], [330, 577, 2.5], [388, 598, 3], [446, 577, 2.5], [478, 544, 0]]);
  // chest hair over the collar
  k.feather([[352, 572], [388, 582], [424, 570]], { deg: -90, len: 34, n: 9, w: 5, vary: 0.5, fan: 60 });
  // dog tag
  k.stroke([[322, 512, 2.6], [344, 566, 2.6], [386, 618, 2.6]]);
  k.stroke([[452, 512, 2.6], [430, 566, 2.6], [392, 618, 2.6]]);
  const bone: Outline = [[[374, 634], [364, 638], [358, 630], [364, 624], [359, 617], [367, 612], [375, 619], [403, 621], [412, 615], [419, 621], [413, 628], [418, 635], [410, 641], [402, 635]]];
  k.flat(bone, YELLOW);
  k.stroke(bone[0]!.map((p) => [p[0], p[1], 4] as Pt), { closed: true });

  // body of the jacket, one black mass
  const left: Outline = [[[318, 476], [244, 506], [178, 544], [134, 614], [112, 700], [122, 812]], [[122, 812], [350, 812]], [[350, 812], [340, 690], [318, 476]]];
  const right: Outline = [[[446, 480], [536, 502], [598, 540], [644, 612], [664, 700], [656, 812]], [[656, 812], [400, 812]], [[400, 812], [424, 690], [446, 480]]];
  const hem: Outline = [[[130, 690], [650, 690]], [[650, 690], [650, 812]], [[650, 812], [130, 812]], [[130, 812], [130, 690]]];
  for (const o of [left, right, hem]) {
    k.flat(o, BLUE);
    k.black(...o);
  }

  // shoulders and upper arms: the shine follows the round of the arm
  k.strands([[214, 542], [164, 604], [142, 690]], [[262, 548], [222, 622], [206, 700]], { n: 12, t0: 0.06, t1: 0.42, ragged: 0.12, white: true });
  k.strands([[150, 640], [136, 700], [140, 752]], [[186, 650], [176, 706], [180, 748]], { n: 7, t0: 0.2, t1: 0.75, ragged: 0.16, white: true });
  k.strands([[572, 544], [616, 610], [634, 690]], [[536, 556], [570, 624], [588, 700]], { n: 10, t0: 0.06, t1: 0.4, ragged: 0.12, white: true });
  // a line of blue inside the outline keeps the black from going flat
  k.stroke([[246, 516, 0], [188, 550, 3.5], [146, 618, 4], [124, 700, 3.5], [128, 780, 0]], { white: true });
  k.stroke([[530, 510, 0], [592, 548, 3.5], [634, 614, 4], [652, 700, 3.5], [648, 780, 0]], { white: true });

  collar(k);
  arms(k);
}

function collar(k: Inker) {
  const parts: [Outline, Pt[][]][] = [
    // lapels
    [[[[256, 552], [210, 606]], [[210, 606], [262, 646], [342, 690]], [[342, 690], [342, 624], [318, 556]], [[318, 556], [256, 552]]], [[[258, 566], [230, 604], [276, 634], [326, 662]], [[306, 568], [296, 596], [310, 622], [334, 652]]]],
    [[[[512, 548], [558, 598]], [[558, 598], [506, 640], [424, 690]], [[424, 690], [430, 624], [456, 558]], [[456, 558], [512, 548]]], [[[508, 562], [538, 598], [494, 630], [440, 662]], [[466, 566], [476, 594], [460, 622], [436, 652]]]],
    // popped collar
    [[[[322, 428], [286, 448], [250, 498], [230, 552]], [[230, 552], [276, 556], [322, 580]], [[322, 580], [330, 510], [322, 428]]], [[[312, 444], [282, 470], [262, 506], [246, 540]], [[318, 470], [306, 500], [306, 530], [308, 560]]]],
    [[[[450, 432], [488, 452], [520, 496], [540, 546]], [[540, 546], [494, 552], [452, 578]], [[452, 578], [444, 510], [450, 432]]], [[[460, 446], [488, 470], [508, 506], [524, 536]], [[454, 470], [466, 500], [466, 530], [466, 560]]]],
  ];
  for (const [o, [a, b]] of parts) {
    k.flat(o, BLUE, false);
    k.black(...o);
    // blue border line, then the shine
    for (const run of o) k.stroke(run.map((p) => [p[0], p[1], 9] as Pt), { white: true });
    for (const run of o) k.stroke(run.map((p) => [p[0], p[1], 5] as Pt));
    k.strands(a!, b!, { n: 9, t0: 0.22, t1: 0.58, ragged: 0.14, white: true });
  }
  // zip teeth down both open edges
  for (const edge of [[[322, 592], [335, 640], [337, 692]], [[449, 594], [437, 640], [435, 692]]] as Pt[][])
    for (const [x, y] of curve(edge, false, 9)) k.stroke([[x - 4, y, 3.4], [x + 4, y, 3.4]], { white: true });
  snap(k, 240, 604);
  snap(k, 528, 598);
}

function arms(k: Inker) {
  // the arm underneath: only its forearm shows, below the other one
  const under: Outline = [[[650, 740], [648, 790], [630, 812]], [[630, 812], [300, 812]], [[300, 812], [420, 740], [560, 706]], [[560, 706], [650, 740]]];
  k.flat(under, BLUE, false);
  k.black(...under);
  k.strands([[610, 752], [520, 750], [430, 770]], [[606, 784], [520, 786], [430, 798]], { n: 6, t0: 0.12, t1: 0.7, ragged: 0.16, white: true });

  // the arm on top
  const over: Outline = [
    [[120, 720], [150, 676], [214, 676], [320, 678], [420, 654], [500, 624]],
    [[500, 624], [516, 660], [524, 704]],
    [[524, 704], [430, 746], [310, 786], [210, 800], [140, 786], [120, 720]],
  ];
  k.flat(over, BLUE, false);
  k.black(...over);
  k.stroke([[128, 716, 0], [156, 684, 4], [214, 684, 5], [320, 686, 5], [420, 662, 5], [496, 634, 4]], { white: true });
  k.stroke([[516, 700, 4], [430, 737, 4.5], [310, 777, 5], [210, 790, 4], [150, 780, 0]], { white: true });
  k.strands([[236, 702], [330, 702], [424, 678], [494, 650]], [[236, 738], [330, 734], [430, 708], [506, 682]], { n: 8, t0: 0.08, t1: 0.42, ragged: 0.12, white: true });
  k.strands([[236, 702], [330, 702], [424, 678], [494, 650]], [[236, 738], [330, 734], [430, 708], [506, 682]], { n: 8, t0: 0.6, t1: 0.88, ragged: 0.1, white: true });
  // creases that fan out of the elbow
  k.stroke([[150, 716, 0], [176, 728, 7], [222, 726, 0]], { white: true });
  k.stroke([[146, 744, 0], [180, 752, 7], [232, 760, 0]], { white: true });
  k.stroke([[166, 696, 0], [194, 706, 5], [226, 704, 0]], { white: true });
  // cuff zip
  k.stroke([[462, 652, 3], [470, 684, 3], [476, 716, 3]], { white: true });

  hand(k);
}

function hand(k: Inker) {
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
      const claw: Outline = [[[x - 6, y - 7], [x + 10, y - 5], [x + 24, y + 6]], [[x + 24, y + 6], [x + 8, y + 7], [x - 6, y + 6]], [[x - 6, y + 6], [x - 6, y - 7]]];
      k.flat(claw, PAPER);
      k.stroke([[x - 6, y - 7, 3], [x + 10, y - 5, 4], [x + 25, y + 6, 0]]);
      k.stroke([[x + 25, y + 6, 0], [x + 8, y + 7, 4], [x - 6, y + 6, 3]]);
      const f: Outline = [[[26, y - 9], [50, y - 10], [x - 8, y - 9], [x + 1, y - 2], [x - 4, y + 7], [50, y + 9], [26, y + 9]], [[26, y + 9], [26, y - 9]]];
      k.flat(f, SKIN);
      k.stroke([[28, y - 9, 3], [50, y - 10, 4.5], [x - 8, y - 9, 5], [x + 1, y - 2, 4.5], [x - 4, y + 7, 5], [50, y + 9, 4.5], [28, y + 9, 3]]);
      k.stroke([[34 + len * 0.52, y - 5, 0], [36 + len * 0.52, y, 2.4], [34 + len * 0.52, y + 5, 0]]);
      k.feather([[34, y - 4], [34, y + 5]], { deg: 0, len: 15, n: 3, w: 3 });
    }
    const back: Outline = [[[-18, -32], [10, -36], [32, -31]], [[32, -31], [38, 0], [34, 36]], [[34, 36], [10, 38], [-16, 32]], [[-16, 32], [-18, -32]]];
    k.flat(back, SKIN);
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

export const taongLobo: Card = {
  id: "taong-lobo",
  name: "Taong Lobo",
  alt: "A worn retro comic trading card, number 15: Taong Lobo, a werewolf in a black leather jacket with spiky blue-black hair, pointed ears and furry sideburns, arms crossed and grinning with fangs, a full moon behind him and in his sunglasses. He says: Awoo.",
  crops: { face: [262, 258, 220], tint: [284, 368, 84], cyan: [370, 560, 84], line: [352, 283, 84], solid: [500, 292, 110], overprint: [100, 590, 220] },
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
      neck(k);
      jacket(k);
      tilt(() => (face(k), hairFront(k)));
    });
    bubble(k, [
      [[236, 140], [246, 112], [222, 82], [158, 70], [94, 82], [66, 114], [88, 148], [152, 160], [196, 155]],
      [[196, 155], [226, 172], [262, 180]],
      [[262, 180], [246, 162], [236, 140]],
    ], [["AWOO.", 158, 99, 30]]);
    number(k, "15");
    title(k, "TAONG LOBO", RED, YELLOW);
  },
};
