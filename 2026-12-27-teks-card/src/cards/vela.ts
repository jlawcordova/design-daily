// No. 15: Vela, a werewolf. The moon is full around the 15th night of a lunar
// month, which is why he got this number and that grin.
//
// Drawn with a pen, like Chef: thin contours, and every shadow is a bundle of
// separate strokes. His hair is lines too, with one band of light left between.
//
// He's drawn facing right, then the whole figure is flipped, so his good side
// looks at the bubble. Placing features is easier when every face you draw
// points the same way.
import { rnd, type Ink, type Inker, type Outline, type Pt } from "../ink.ts";
import { BLUE, PANEL, PAPER, RED, SKIN, YELLOW, bubble, circle, number, rain, title, type Card } from "../kit.ts";

const NIGHT: Ink = [100, 100, 0];
const SHINE: Ink = [100, 0, 0]; // solid cyan: a blue with no dots in it
const EAR: Ink = [0, 50, 50];

type P = [number, number];

/** Give a run of points one pressure, easing off at both ends. */
const pen = (w: number, ...pts: P[]): Pt[] => pts.map((p, i) => [p[0], p[1], i === 0 || i === pts.length - 1 ? w * 0.35 : w] as Pt);
/** The same, but it starts and ends on nothing. */
const flick = (w: number, ...pts: P[]): Pt[] => pts.map((p, i) => [p[0], p[1], i === 0 || i === pts.length - 1 ? 0 : w] as Pt);
const mix = (a: P, b: P, q: number): P => [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q];

// --- background ------------------------------------------------------------

/** One flat colour. The lines growing in from the frame do the rest. */
function background(k: Inker) {
  k.flat(PANEL, NIGHT);
  const w = 2.6; // black on violet needs a bit more weight
  rain(k, 700, 226, { n: 13, len: 84, dx: 0, dy: 9, deg: 208, w });
  rain(k, 700, 452, { n: 14, len: 80, dx: 0, dy: 9, deg: 214, w });
  rain(k, 50, 268, { n: 12, len: 78, dx: 0, dy: 9, deg: 208, flip: true, w });
  rain(k, 50, 470, { n: 12, len: 74, dx: 0, dy: 9, deg: 214, flip: true, w });
}

// --- hair ------------------------------------------------------------------

/**
 * One swept lock between two points on the scalp. Black strokes grow up from the
 * root and back from the tip, and the blue left between them is the shine.
 */
function spike(k: Inker, from: P, tip: P, to: P, { bend = 0.08, dark = [0.42, 0.6] as [number, number] } = {}) {
  const n = Math.round(Math.hypot(from[0] - to[0], from[1] - to[1]) / 3.1); // close enough to go solid at the root
  // both sides bow the same way, which is what makes it a lock and not a leaf
  const side = (p: P, amt: number): P[] => {
    const dx = tip[0] - p[0], dy = tip[1] - p[1];
    return [0, 0.3, 0.65, 1].map((q) => {
      const o = Math.sin(q * Math.PI) * amt;
      return [p[0] + dx * q - dy * o, p[1] + dy * q + dx * o];
    });
  };
  const a = side(from, bend), b = side(to, bend * 0.8);
  const o: Outline = [a, [...b].reverse(), [to, from]];
  k.flat(o, SHINE);
  k.clip(o, () => {
    k.comb([from, to], [mix(tip, from, 0.04), mix(tip, to, 0.04)], { n, dark, jag: 0.12, w: 3.7, bow: bend * 0.9 });
    // the side away from the light stays dark the whole way up
    const inner = (q: number) => b.map((p, i) => mix(p, a[i]!, q));
    k.strands(inner(0.03), inner(0.34), { n: Math.round(n / 3), t0: 0, t1: 0.98, ragged: 0.12, w: 2.8 });
  });
  k.stroke(a.map((p, i) => [p[0], p[1], [2.4, 3.4, 2.8, 0.6][i]!] as Pt));
  k.stroke(b.map((p, i) => [p[0], p[1], [2.4, 3.8, 3.2, 0.6][i]!] as Pt));
}

/** A few hairs that didn't stay with the lock. */
function stray(k: Inker, ...lines: [P, P, P][]) {
  for (const l of lines) k.stroke([[...l[0], 2.2], [...l[1], 1.6], [...l[2], 0]]);
}

const SCALP: P[] = [[456, 212], [418, 168], [362, 154], [304, 178], [270, 230], [260, 290], [272, 350], [300, 404]];

function hairBack(k: Inker) {
  // the mass behind everything, solid: nobody sees into the roots
  const skull: Outline = [SCALP, [SCALP.at(-1)!, [314, 422], [350, 420]], [[350, 420], [430, 260]], [[430, 260], SCALP[0]!]];
  k.flat(skull, SHINE);
  k.black(...skull);
  // short ones first, filling in between
  spike(k, [286, 396], [214, 436], [318, 420], { bend: 0.06 });
  spike(k, [272, 330], [170, 352], [286, 372], { bend: 0.07 });
  spike(k, [268, 244], [150, 246], [272, 292], { bend: 0.07 });
  spike(k, [286, 196], [184, 146], [270, 246], { bend: 0.06 });
  spike(k, [330, 172], [252, 62], [298, 196], { bend: 0.06 });
  spike(k, [392, 168], [352, 44], [350, 170], { bend: 0.05 });
  spike(k, [448, 212], [452, 74], [412, 178], { bend: -0.04 });
  // then the big ones, from both ends toward the crown
  spike(k, [272, 346], [178, 412], [316, 414]);
  spike(k, [272, 278], [138, 304], [288, 356]);
  spike(k, [438, 200], [410, 30], [366, 170], { bend: 0.06 });
  spike(k, [288, 208], [140, 196], [272, 296]);
  spike(k, [336, 172], [194, 88], [278, 240]);
  spike(k, [388, 164], [292, 26], [306, 194]);
  stray(k, [[232, 420], [204, 440], [186, 462]], [[216, 344], [180, 366], [156, 376]], [[200, 238], [168, 232], [136, 236]], [[250, 128], [222, 106], [206, 78]], [[322, 86], [312, 60], [314, 40]], [[432, 96], [430, 72], [436, 50]]);
}

const HAIRLINE: P[] = [[468, 226], [446, 220], [412, 218], [376, 226], [346, 244], [328, 270], [320, 304]];

function hairFront(k: Inker) {
  // the cap is solid, and the locks in front grow out of the hairline over it, so
  // the light breaks up lock by lock. One band right round reads as a hat.
  const outer: P[] = [[472, 230], [454, 186], [408, 158], [350, 154], [302, 178], [274, 226], [270, 300]];
  const cap: Outline = [HAIRLINE, [HAIRLINE.at(-1)!, outer.at(-1)!], [...outer].reverse(), [outer[0]!, HAIRLINE[0]!]];
  k.flat(cap, SHINE, false);
  k.black(...cap);
  const dark: [number, number] = [0.36, 0.64];
  spike(k, [468, 224], [478, 112], [436, 218], { bend: -0.04, dark });
  spike(k, [332, 262], [186, 322], [320, 310], { bend: 0.07, dark });
  spike(k, [352, 240], [182, 214], [326, 276], { dark });
  spike(k, [446, 218], [424, 88], [400, 221], { bend: 0.05, dark });
  spike(k, [380, 224], [234, 116], [342, 250], { dark });
  spike(k, [412, 217], [334, 74], [366, 230], { bend: 0.07, dark });

  // fringe: bundles of strokes that hang off the hairline and fade out
  const tuft = (a: P, b: P, tip: P, n: number, bow = 0.1) => {
    for (let i = 0; i < n; i++) {
      const s = (i + 0.5) / n, p = mix(a, b, s + (rnd() - 0.5) * 0.1), len = 0.72 + rnd() * 0.34;
      const q: P = [p[0] + (tip[0] + (s - 0.5) * 7 - p[0]) * len, p[1] + (tip[1] - p[1]) * len];
      const dx = q[0] - p[0], dy = q[1] - p[1];
      const c: P = [p[0] + dx * 0.45 - dy * bow, p[1] + dy * 0.45 + dx * bow];
      // blue under each strand, or black over skin prints brown next to the rest of the hair
      k.stroke([[p[0], p[1], 3.4], [c[0], c[1], 2.6], [q[0], q[1], 0]], { ink: SHINE });
      k.stroke([[p[0], p[1], 3.2], [c[0], c[1], 2.7], [q[0], q[1], 0]]);
    }
  };
  tuft([468, 218], [448, 214], [474, 262], 6, -0.08);
  tuft([446, 212], [418, 212], [440, 276], 9, -0.12);
  tuft([416, 212], [392, 218], [404, 256], 6, -0.1);
  tuft([392, 216], [356, 234], [380, 288], 11, -0.12);
  tuft([356, 232], [336, 254], [340, 284], 7, -0.1);

  // sideburns that got out of hand, and stop before they turn into a beard
  const burn: Outline = [[[276, 286], [300, 292], [322, 292], [330, 318], [330, 350], [336, 382]], [[336, 382], [316, 366], [296, 336], [276, 286]]];
  k.flat(burn, SHINE);
  k.clip(burn, () => k.comb([[272, 288], [300, 286], [330, 290]], [[318, 384], [330, 386], [340, 380]], { n: 22, dark: [0.46, 0.62], jag: 0.16, w: 3.6 }));
  k.stroke([[272, 286, 5], [298, 291, 5], [324, 291, 4]]);
  k.stroke([[322, 290, 4], [330, 318, 4.4], [330, 350, 4.4], [337, 386, 0]]);
  k.stroke([[276, 288, 5], [296, 336, 5], [316, 366, 5], [337, 386, 0]]);
  k.feather([[324, 294], [329, 322], [329, 350], [334, 374]], { deg: 62, len: 19, n: 20, w: 1.7, vary: 0.7 });
  k.feather([[298, 338], [316, 364], [332, 379]], { deg: 70, len: 19, n: 11, w: 1.8, vary: 0.6 });
}

// --- ears ------------------------------------------------------------------

function ear(k: Inker, a: P, tip: P, b: P, bowA: number, bowB: number) {
  const bow = (p: P, q: P, amt: number): P => [(p[0] + q[0]) / 2 - (q[1] - p[1]) * amt, (p[1] + q[1]) / 2 + (q[0] - p[0]) * amt];
  const ma = bow(a, tip, bowA), mb = bow(tip, b, bowB);
  const o: Outline = [[a, ma, tip], [tip, mb, b], [b, a]];
  k.flat(o, SHINE);
  k.black(...o);
  const c = mix(a, b, 0.5), into = (p: P, q: number) => mix(p, c, q);
  // light catches a few hairs along the outer rim
  k.strands([into(b, 0.06), into(mb, 0.1), mix(tip, mb, 0.2)], [into(b, 0.2), into(mb, 0.24), mix(tip, mb, 0.24)], { n: 4, t0: 0.1, t1: 0.86, ragged: 0.16, w: 1.9, white: true });
  // the inside, with the skin showing and long hairs growing across it
  const ia = into(a, 0.2), ib = into(b, 0.34), it = mix(tip, c, 0.16);
  const inside: Outline = [[ia, into(ma, 0.2), it], [it, into(mb, 0.4), ib], [ib, ia]];
  k.flat(inside, EAR);
  const deg = (Math.atan2(tip[1] - c[1], tip[0] - c[0]) * 180) / Math.PI;
  k.feather([ia, ib], { deg, len: 58, n: 13, w: 2.2, vary: 0.6, fan: 24 });
  k.feather([mix(ib, b, 0.12), into(mb, 0.33), mix(mix(it, ib, 0.25), mb, 0.12)], { deg: deg + (bowA > 0 ? 140 : -140), len: 14, n: 13, w: 1.5, vary: 0.6 });
  k.stroke([[...a, 2.4], [...ma, 3.8], [...tip, 1.4]]);
  k.stroke([[...tip, 1.4], [...mb, 3.8], [...b, 2.4]]);
}

// --- face ------------------------------------------------------------------

function face(k: Inker) {
  const head: Outline = [
    [[454, 200], [461, 240], [467, 268], [461, 294], [466, 324], [464, 352], [458, 380], [454, 410], [440, 442]],
    [[440, 442], [414, 458], [384, 455]],
    [[384, 455], [346, 432], [320, 396], [308, 350]],
    [[308, 350], [296, 300], [300, 240], [340, 200], [400, 190], [454, 200]],
  ];
  k.flat(head, SKIN);
  k.stroke([[457, 216, 2], [461, 240, 3], [467, 268, 3.6], [461, 294, 2.8], [466, 324, 3.4], [464, 352, 3.8], [458, 380, 3.6], [454, 410, 4], [440, 442, 4.8], [414, 458, 5.4], [384, 455, 5.4], [346, 432, 5], [320, 396, 4.2], [309, 358, 2.6]]);

  // nose: the bridge is one line that never reaches the brow
  k.stroke([[425, 318, 0], [431, 336, 1.8], [441, 353, 2.8], [441, 363, 3.2], [431, 370, 2.2], [424, 368, 0]]);
  k.stroke([[405, 350, 0], [399, 360, 2.4], [402, 369, 2.6], [410, 371, 0]]);
  k.black([[411, 370], [416, 365], [423, 367]], [[423, 367], [418, 371], [411, 370]]);
  k.drybrush([[409, 312], [411, 326], [405, 342]], { n: 4, w: 1.4, gap: 2.8 });

  eyes(k);
  mouth(k);

  // cheek and jaw: a few separate strokes each
  k.drybrush([[347, 330], [341, 344], [339, 362]], { n: 5, w: 1.5, gap: 3.1 });
  k.drybrush([[462, 334], [458, 346], [457, 362]], { n: 3, w: 1.3, gap: 2.6 });
  k.stroke(flick(2.2, [398, 361], [377, 359], [357, 364], [345, 381]));
  k.stroke(flick(1.6, [352, 402], [352, 412], [358, 422]));
  k.drybrush([[336, 408], [352, 426], [374, 440]], { n: 5, w: 1.4, gap: 2.9 });
  k.stroke(flick(1.8, [409, 443], [412, 449], [410, 455]));
}

function eyes(k: Inker) {
  // A heavy lid, a yellow iris half hidden under it, a wedge of white behind.
  const near: Outline = [[[347, 317], [362, 311.5], [379, 311], [397, 318]], [[397, 318], [385, 322.5], [366, 323], [347, 317]]];
  const far: Outline = [[[428, 317], [436, 311.5], [448, 311], [461, 316]], [[461, 316], [451, 320.5], [438, 321], [428, 317]]];
  for (const [eye, x, y, r] of [[near, 381, 313, 8.4], [far, 450, 312.5, 7.2]] as const) {
    k.flat(eye, PAPER);
    k.clip(eye, () => {
      k.black(...circle(x, y, r + 1.7, 14));
      k.flat(circle(x, y, r, 14), YELLOW);
      k.black(...circle(x + 0.4, y + 0.6, 3.4, 10));
    });
  }
  k.stroke([[332, 324, 0], [346, 316.5, 3.6], [361, 309.5, 6.6], [378, 307.5, 8], [391, 312, 6], [403, 322, 0]]);
  k.stroke([[423, 322, 0], [428, 315, 3.4], [436, 309, 6.2], [449, 308, 6], [467, 315, 0]]);
  k.stroke(flick(1.8, [360, 324], [374, 326], [390, 322.5]));
  k.stroke(flick(1.6, [435, 323], [445, 324], [456, 319]));
  k.stroke(flick(1.5, [350, 306], [366, 300], [384, 300]));
  k.stroke(flick(1.6, [356, 332], [374, 335], [392, 329]));
  // low brows, pressed down at the nose, hair by hair
  k.drybrush([[412, 303], [397, 292], [369, 282], [331, 287]], { n: 11, w: 2.6, gap: 1.35, rag: 0.22 });
  k.drybrush([[420, 303], [431, 291], [449, 281], [470, 287]], { n: 9, w: 2.4, gap: 1.3, rag: 0.2 });
  k.feather([[399, 289], [377, 280], [350, 279], [336, 284]], { deg: 204, len: 10, n: 13, w: 1.3, vary: 0.6 });
  k.stroke(flick(1.7, [415, 296], [418, 306], [416, 318]));
}

function mouth(k: Inker) {
  // the grin goes up on one side, and shows a fang at each end
  const o: Outline = [[[366, 381], [386, 393], [411, 398], [430, 397], [443, 392]], [[443, 392], [430, 404], [410, 409], [388, 404], [366, 381]]];
  k.flat(o, PAPER);
  k.stroke([[354, 368, 0], [365, 380, 3.4], [386, 393, 3.2], [411, 398, 3.4], [430, 397, 3.2], [443, 392, 2.6], [449, 387, 0]]);
  k.stroke([[366, 381, 1.6], [388, 404, 2.4], [410, 409, 2.8], [430, 404, 2.4], [443, 392, 1.2]]);
  for (const [x, a, b] of [[401, 398, 407], [413, 399, 408]] as const) k.stroke([[x, a, 1.2], [x + 0.5, b, 0.5]]);
  k.black([[366, 381], [376, 389], [383, 400]], [[383, 400], [366, 381]]);
  const fang = (x: number, y: number, s: number): Outline => [[[x - 5 * s, y], [x - 2.5 * s, y + 10 * s], [x + 1 * s, y + 19 * s]], [[x + 1 * s, y + 19 * s], [x + 4.5 * s, y + 9 * s], [x + 6 * s, y]], [[x + 6 * s, y], [x - 5 * s, y]]];
  for (const f of [fang(389, 395, 0.95), fang(427, 397, 0.8)]) {
    k.flat(f, PAPER);
    for (const run of f.slice(0, 2)) k.stroke(run.map((p) => [p[0], p[1], 2] as Pt));
  }
  k.stroke(flick(2.6, [396, 420], [411, 423], [426, 418]));
}

// --- body ------------------------------------------------------------------

function torso(k: Inker) {
  const body: Outline = [
    [[322, 400], [320, 462], [298, 485], [252, 501], [206, 517], [170, 547], [151, 594], [145, 640], [136, 682], [122, 718], [112, 748]],
    [[112, 748], [130, 780], [172, 794], [172, 812]],
    [[172, 812], [644, 812]],
    [[644, 812], [656, 782], [655, 740], [646, 690], [634, 640], [628, 594], [606, 546], [568, 515], [522, 501], [476, 486], [452, 466], [446, 410]],
    [[446, 410], [322, 410]],
  ];
  k.flat(body, SKIN);

  // under the jaw: black where it's deepest, then strokes that let go of it
  const under: Outline = [[[318, 392], [352, 418], [400, 434], [440, 428]], [[440, 428], [414, 444], [386, 453], [350, 447], [321, 424]], [[321, 424], [318, 392]]];
  k.flat(under, BLUE, false); // or black over skin prints brown
  k.black(...under);
  k.feather([[324, 428], [350, 447], [386, 453], [412, 445]], { deg: 84, len: 34, n: 19, w: 1.8, vary: 0.6, fan: 16 });
  k.drybrush([[334, 440], [344, 466], [348, 496]], { n: 5 });

  k.stroke([[321, 402, 3], [320, 462, 3.8], [298, 485, 4], [252, 501, 4.2], [206, 517, 4.8], [170, 547, 5.4], [151, 594, 5.2], [145, 640, 4.6], [136, 682, 5], [124, 712, 5.2]]);
  k.stroke([[446, 404, 3], [446, 434, 3.4], [452, 466, 3.8], [476, 486, 4], [522, 501, 4.2], [568, 515, 4.8], [606, 546, 5.4], [628, 594, 5.2], [634, 640, 4.6], [646, 690, 5], [655, 740, 5.4], [656, 782, 5.2], [644, 812, 4]]);

  // neck: two cords down to the notch, and the collarbones out from it
  k.stroke([[342, 474, 0], [360, 516, 2.6], [377, 552, 3]]);
  k.stroke([[436, 472, 0], [421, 514, 2.4], [403, 551, 3]]);
  k.drybrush([[350, 500], [364, 526], [376, 546]], { n: 4 });
  k.stroke([[378, 562, 2.8], [346, 550, 3.6], [302, 545, 3], [254, 524, 0]]);
  k.stroke([[404, 561, 2.8], [438, 548, 3.6], [482, 541, 3], [526, 520, 0]]);
  k.stroke(flick(2.4, [384, 570], [391, 576], [398, 569]));
  k.drybrush([[366, 562], [336, 557], [300, 556]], { n: 4 });
  k.drybrush([[418, 560], [446, 554], [478, 551]], { n: 4 });
  k.drybrush([[312, 494], [290, 508], [262, 514]], { n: 5 });
  k.drybrush([[464, 494], [484, 505], [508, 510]], { n: 4 });

  // the shoulders wrap over the chest
  k.stroke([[266, 530, 0], [243, 562, 2.8], [233, 604, 3.8], [238, 642, 3], [250, 668, 0]]);
  k.stroke([[522, 526, 0], [544, 558, 2.8], [551, 598, 3.8], [542, 632, 2.6], [534, 648, 0]]);
  k.drybrush([[258, 556], [246, 594], [250, 636]], { n: 6 });
  k.drybrush([[532, 552], [541, 588], [536, 622]], { n: 5 });
  k.drybrush([[204, 536], [178, 572], [170, 620]], { n: 7 });
  k.drybrush([[216, 580], [208, 612], [212, 644]], { n: 5 });
  k.drybrush([[582, 540], [604, 572], [612, 614]], { n: 6 });
  k.stroke(flick(2.4, [158, 640], [176, 660], [202, 668]));
  k.drybrush([[150, 664], [140, 700], [128, 736]], { n: 5 });

  // chest
  k.stroke([[391, 640, 0], [389, 648, 2.4], [391, 655, 2.8]]);
  k.stroke([[391, 655, 2.8], [354, 662, 4], [302, 655, 3.8], [258, 628, 0]]);
  k.stroke([[391, 655, 2.8], [430, 650, 4], [480, 630, 3.8], [522, 594, 0]]);
  k.drybrush([[366, 652], [324, 649], [284, 630]], { n: 6 });
  k.drybrush([[414, 645], [450, 635], [488, 612]], { n: 5 });
  k.drybrush([[388, 584], [386, 592], [388, 600]], { n: 2 });

  necklace(k);
}

/** On both cards, so you know who it is. */
function necklace(k: Inker) {
  k.stroke([[320, 486, 1.8], [346, 556, 1.8], [386, 602, 1.8]]);
  k.stroke([[450, 484, 1.8], [430, 556, 1.8], [392, 602, 1.8]]);
  const bone: Outline = [[[374, 618], [364, 622], [358, 614], [364, 608], [359, 601], [367, 596], [375, 603], [403, 605], [412, 599], [419, 605], [413, 612], [418, 619], [410, 625], [402, 619]]];
  k.flat(bone, YELLOW);
  k.stroke(bone[0]!.map((p) => [p[0], p[1], 2.8] as Pt), { closed: true });
  k.stroke(flick(1.4, [376, 615], [388, 616.5], [401, 616]));
  k.stroke([[372, 626, 0], [390, 629, 1.8], [408, 630, 0]]);
}

// --- arms ------------------------------------------------------------------

const TOP: P[] = [[226, 690], [276, 676], [336, 667], [396, 662], [450, 654], [498, 638]];
const BOTTOM: P[] = [[112, 748], [126, 784], [172, 800], [244, 795], [322, 774], [398, 742], [458, 718], [508, 698]];

function arms(k: Inker) {
  // the arm underneath: the crook of its elbow, then the shadow falling on it
  k.stroke([[556, 712, 0], [588, 724, 3], [620, 716, 2.4], [638, 702, 0]]);
  k.drybrush([[572, 726], [596, 734], [622, 728]], { n: 5 });
  k.drybrush([[636, 660], [642, 700], [642, 744]], { n: 6 });
  k.stroke(flick(2.2, [604, 758], [622, 774], [628, 798]));
  const cast: Outline = [[[508, 700], [398, 744], [300, 782], [230, 798]], [[230, 798], [300, 804], [352, 790]], [[352, 790], [416, 762], [480, 730], [508, 700]]];
  k.flat(cast, BLUE, false);
  k.black(...cast);
  k.feather([[340, 789], [416, 757], [480, 725], [508, 703]], { deg: 52, len: 42, n: 36, w: 1.9, vary: 0.6, to: 0.9 });

  // the arm on top
  const over: Outline = [[[112, 748], [126, 722], [170, 700], TOP[0]!], TOP, [TOP.at(-1)!, BOTTOM.at(-1)!], [...BOTTOM].reverse()];
  k.flat(over, SKIN);
  k.stroke([[190, 694, 0], [226, 690, 3.4], [276, 676, 4], [336, 667, 4], [396, 662, 3.8], [450, 654, 3.4], [498, 638, 2.6]]);
  k.stroke([[124, 712, 5.2], [113, 748, 5.4], [126, 784, 5.4], [172, 800, 5.4], [244, 795, 5.2], [322, 774, 5], [398, 742, 4.6], [458, 718, 4], [508, 698, 3]]);
  // the crook, the long muscles, the elbow
  k.stroke([[250, 668, 0], [240, 684, 2.8], [216, 700, 2.6], [186, 706, 0]]);
  k.stroke(flick(2.6, [198, 726], [250, 708], [306, 704], [362, 708]));
  k.drybrush([[216, 734], [270, 724], [334, 726]], { n: 5 });
  k.drybrush([[162, 784], [236, 778], [318, 756]], { n: 6 });
  k.drybrush([[196, 760], [244, 756], [296, 744]], { n: 4 });
  k.stroke(flick(2.2, [128, 746], [138, 764], [158, 772]));
  k.drybrush([[134, 728], [152, 722], [176, 720]], { n: 4 });
  k.drybrush([[250, 690], [290, 684], [336, 682]], { n: 4 });

  hand(k);
  fur(k);
}

/** Fur from the middle of the forearm to the wrist: short strokes, lying toward the hand. */
function fur(k: Inker) {
  const top: P[] = [[360, 666], [396, 662], [450, 654], [498, 638]], bottom: P[] = [[372, 754], [398, 743], [458, 719], [510, 699]];
  const along = (c: P[], s: number): P => {
    const f = Math.max(0, Math.min(0.9999, s)) * (c.length - 1), i = Math.floor(f);
    return s > 1 ? mix(c.at(-2)!, c.at(-1)!, 1 + (s - 1) * 3) : s < 0 ? mix(c[0]!, c[1]!, s * 3) : mix(c[i]!, c[i + 1]!, f - i);
  };
  const at = (s: number, t: number) => mix(along(top, s), along(bottom, s), t);
  // blue underneath, torn at both ends so no edge of it is straight
  const torn = (s0: number, s1: number): P[] => Array.from({ length: 13 }, (_, i) => at(i % 2 ? s0 : s1 + rnd() * 0.05, i / 12));
  const left = torn(0.02, 0.17), right = torn(1.12, 0.98);
  const zig = (pts: P[]) => pts.slice(1).map((p, i) => [pts[i]!, p]);
  k.flat([[left[0]!, at(0.5, 0), right[0]!], ...zig(right), [right.at(-1)!, at(0.5, 1), left.at(-1)!], ...zig([...left].reverse())], SHINE);
  const rows = 24, cols = 15;
  for (let c = -2; c <= cols; c++)
    for (let r = 0; r <= rows; r++) {
      const t = Math.max(-0.01, Math.min(1.01, (r + (rnd() - 0.5) * 0.9) / rows)), s = (c + (rnd() - 0.5) * 0.9) / 13;
      if ((s < 0.06 || s > 1.04) && rnd() < 0.5) continue; // thinning out on the skin
      if (t > 0.2 && t < 0.44 && s > 0.14 && s < 0.84 && rnd() < 0.88) continue; // the light
      const p = at(s, t), q = at(s + 0.17 + rnd() * 0.08, t + (t - 0.42) * 0.12);
      const w = s < 0.06 || s > 1.04 ? 1.8 : 3.3;
      k.stroke([[p[0], p[1], w * 0.4], [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 1.5, w], [q[0], q[1], 0]], { rough: 0.05 });
    }
}

/**
 * The back of his hand, lying on the other arm. In its own space: x runs from the
 * wrist to the fingertips, y from the thumb down to the little finger.
 */
function hand(k: Inker) {
  k.within((both) => {
    both((c) => {
      c.translate(500, 669);
      c.rotate((-19 * Math.PI) / 180);
      c.scale(1.1, 1.1);
    });

    // the shadow it drops on the arm behind
    k.feather([[80, 38], [104, 42], [122, 41]], { deg: 96, len: 18, n: 10, w: 1.6, vary: 0.6 });

    // thumb, resting along the top
    const thumb: Outline = [[[10, -28], [26, -44], [48, -58], [72, -63], [84, -59], [82, -50], [66, -45], [54, -38], [50, -26]], [[50, -26], [10, -28]]];
    claw(k, 80, -55, 4, 11, 21);
    k.flat(thumb, SKIN);
    k.stroke([[8, -28, 2], [26, -44, 3.4], [48, -58, 3.6], [72, -63, 3.6], [84, -59, 3.4], [82, -50, 3.2], [66, -45, 3], [54, -38, 2.8], [50, -28, 0]]);
    k.stroke(flick(1.7, [50, -56], [55, -51], [56, -45]));
    k.stroke(flick(1.4, [44, -53], [49, -48], [49, -42]));

    // fingers, little one first so each lies over the next
    finger(k, 68, 27, 13, 58, 15);
    finger(k, 76, 11, 6, 72, 17);
    finger(k, 79, -7, 0, 79, 18);
    finger(k, 73, -25, -7, 70, 17.5);

    // the back of the hand comes over their roots
    const back: Outline = [[[-6, -28], [18, -32], [48, -36], [72, -34]], [[72, -34], [86, -16], [84, 4], [80, 20], [70, 36]], [[70, 36], [44, 36], [18, 31], [-6, 29]], [[-6, 29], [-6, -28]]];
    k.flat(back, SKIN);
    k.stroke([[-6, -28, 2], [18, -32, 3], [48, -36, 3.2], [72, -34, 2.8], [80, -33.5, 1.6]]);
    k.stroke([[72, 35.5, 2.6], [44, 36, 4], [18, 31, 4], [-6, 29, 3]]);
    // knuckles, the webs between them, and the cords running back to the wrist
    for (const [x, y, w] of [[72, -25, 8], [79, -7, 8.5], [76, 11, 8], [67, 27, 7]] as const) {
      k.stroke([[x - 7, y - w * 0.7, 0], [x - 1, y - w * 0.3, 2.2], [x, y + w * 0.5, 0]]);
      k.stroke(flick(1.4, [x - 12, y - w * 0.3], [x - 9, y + 1], [x - 9, y + w * 0.6]));
    }
    for (const [x, y] of [[84, -16], [85, 2], [80, 19]] as const) k.stroke([[x - 16, y - 0.8, 0], [x - 4, y - 0.2, 2.8], [x + 4, y + 0.3, 3.8], [x + 12, y + 0.6, 2.4]]);
    k.drybrush([[62, -14], [40, -10], [20, -8]], { n: 3, w: 1.4 });
    k.drybrush([[60, 6], [40, 6], [20, 4]], { n: 3, w: 1.4 });
    k.drybrush([[54, 24], [36, 21], [18, 17]], { n: 3, w: 1.4 });
    k.feather([[64, 35], [44, 35], [20, 31]], { deg: 282, len: 12, n: 14, w: 1.6, vary: 0.6 });
  });
}

/** `x, y` is the knuckle. The two joints are a little wider than what's between them. */
function finger(k: Inker, x: number, y: number, deg: number, len: number, w: number) {
  k.within((both) => {
    both((c) => {
      c.translate(x, y);
      c.rotate((deg * Math.PI) / 180);
    });
    const h = w / 2;
    claw(k, len - 5, -1, 8, w * 0.62, 25);
    const top: Pt[] = [[-6, -h, 1.4], [len * 0.22, -h * 0.94, 2.8], [len * 0.46, -h * 1.1, 3.2], [len * 0.64, -h * 0.88, 2.8], [len * 0.8, -h * 0.9, 3.2], [len * 0.95, -h * 0.55, 3.2], [len, h * 0.1, 3]];
    const bot: Pt[] = [[len, h * 0.1, 3], [len * 0.93, h * 0.78, 3.4], [len * 0.78, h * 0.92, 3.6], [len * 0.64, h * 0.86, 3.2], [len * 0.46, h * 1.02, 3.6], [len * 0.22, h * 0.92, 3.4], [-6, h, 2]];
    k.flat([top, bot, [bot.at(-1)!, top[0]!]], SKIN);
    k.stroke(top);
    k.stroke(bot);
    // skin gathers over the middle joint, and once more over the last one
    k.stroke(flick(1.8, [len * 0.41, -h * 0.6], [len * 0.45, 0], [len * 0.41, h * 0.5]));
    k.stroke(flick(1.5, [len * 0.49, -h * 0.55], [len * 0.52, -h * 0.05], [len * 0.49, h * 0.4]));
    k.stroke(flick(1.4, [len * 0.75, -h * 0.45], [len * 0.775, 0], [len * 0.75, h * 0.4]));
    // the cuticle, where a nail turned into something else
    k.stroke(flick(1.6, [len * 0.93, -h * 0.5], [len * 0.88, 0], [len * 0.92, h * 0.55]));
    k.feather([[len * 0.12, h * 0.8], [len * 0.4, h * 0.85], [len * 0.7, h * 0.75]], { deg: 285, len: 6, n: 9, w: 1.2, vary: 0.5 });
  });
}

function claw(k: Inker, x: number, y: number, drop: number, w: number, len: number) {
  const h = w / 2;
  const o: Outline = [[[x - 6, y - h], [x + len * 0.45, y - h * 0.7], [x + len, y + drop]], [[x + len, y + drop], [x + len * 0.35, y + h * 1.1], [x - 6, y + h]], [[x - 6, y + h], [x - 6, y - h]]];
  k.flat(o, PAPER);
  k.stroke([[x - 6, y - h, 2], [x + len * 0.45, y - h * 0.7, 2.8], [x + len, y + drop, 0.8]]);
  k.stroke([[x + len, y + drop, 0.8], [x + len * 0.35, y + h * 1.1, 3], [x - 6, y + h, 2]]);
  k.stroke(flick(1.2, [x + 6, y + h * 0.3], [x + len * 0.42, y + h * 0.45], [x + len * 0.72, y + drop * 0.75]));
}

// ---------------------------------------------------------------------------

export const vela: Card = {
  id: "vela",
  name: "Vela",
  alt: "A worn retro comic trading card, number 15: Vela, a werewolf bare-chested with a bone necklace, with spiky blue-black hair, pointed ears, half-shut yellow eyes, claws and one furry forearm, arms crossed and grinning with fangs. He says: Awoo.",
  crops: { face: [262, 262, 220], tint: [284, 340, 84], cyan: [345, 110, 84], line: [372, 235, 84], solid: [500, 292, 110], overprint: [100, 590, 220] },
  creep: 0.45,
  draw(k) {
    background(k);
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
      tilt(() => (hairBack(k), ear(k, [424, 208], [508, 112], [476, 232], -0.07, -0.13)));
      torso(k);
      arms(k);
      tilt(() => (face(k), hairFront(k), ear(k, [336, 240], [250, 132], [270, 298], 0.07, 0.13)));
    });
    bubble(k, [
      [[236, 140], [246, 112], [222, 82], [158, 70], [94, 82], [66, 114], [88, 148], [152, 160], [196, 155]],
      [[196, 155], [218, 180], [246, 200]],
      [[246, 200], [240, 170], [236, 140]],
    ], [["AWOO.", 158, 99, 30]], 3.8);
    number(k, "15", 4.2);
    title(k, "VELA", RED, YELLOW);
  },
};
