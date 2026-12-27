// No. 10: Heidi, who lifts. A 1 and a 0 are a bar and a plate.
//
// The arms and the singlet are drawn once, for the left of the card, and
// mirrored: a press overhead is the one pose where a figure really is
// symmetrical. The lean, the head and the wobble of the brush keep it alive.
import type { Ink, Inker, Outline, Pt } from "../ink.ts";
import { BLUE, LIP, PANEL, PAPER, RED, SHADE, SKIN, YELLOW, bubble, circle, number, title, type Card } from "../kit.ts";

const PINK: Ink = [0, 50, 25];
const ROSE: Ink = [0, 100, 50];
const SKIN_SHADE: Ink = [0, 50, 75];
const GOLD_SHADE: Ink = [0, 50, 100];
const SHEEN: Ink = [50, 0, 0]; // where the spandex stretches and catches light

/** Draw something, then draw it again on the other side of the card. */
function pair(k: Inker, fn: () => void) {
  fn();
  k.within((both) => {
    both((c) => {
      c.translate(750, 0);
      c.scale(-1, 1);
    });
    fn();
  });
}

// --- background ------------------------------------------------------------

/** Rays from behind her, like a circus poster. */
function rays(k: Inker) {
  k.flat(PANEL, PINK);
  const n = 22, cx = 375, cy = 470;
  for (let i = 0; i < n; i += 2) {
    const a = (i / n) * Math.PI * 2 + 0.07, b = ((i + 1) / n) * Math.PI * 2 + 0.07;
    k.flat([[[cx, cy], [cx + 900 * Math.cos(a), cy + 900 * Math.sin(a)]], [[cx + 900 * Math.cos(a), cy + 900 * Math.sin(a)], [cx + 900 * Math.cos(b), cy + 900 * Math.sin(b)]], [[cx + 900 * Math.cos(b), cy + 900 * Math.sin(b)], [cx, cy]]], ROSE);
  }
}

// --- barbell ---------------------------------------------------------------

const BAR: Pt[] = [[30, 268], [130, 247], [250, 231], [375, 226], [500, 231], [620, 247], [720, 268]]; // it bends, so it's heavy

function bar(k: Inker) {
  k.stroke(BAR.map((p) => [p[0], p[1], 21] as Pt), { rough: 0.01 });
  k.stroke(BAR.map((p) => [p[0], p[1], 12] as Pt), { white: true, rough: 0 });
  k.stroke(BAR.map((p) => [p[0], p[1], 14] as Pt), { ink: PAPER, rough: 0 });
  k.stroke(BAR.map((p) => [p[0], p[1] + 3.5, 5] as Pt), { ink: SHADE, rough: 0 });
}

function plates(k: Inker) {
  const disc = (x: number, y: number, rx: number, ry: number): Outline => [Array.from({ length: 25 }, (_, i) => [x + rx * Math.cos((i / 24) * Math.PI * 2), y + ry * Math.sin((i / 24) * Math.PI * 2)] as Pt)];
  for (const [x, y, rx, ry, t] of [[66, 256, 20, 66, 16], [96, 251, 30, 92, 20]] as const) {
    for (const o of [disc(x - t, y, rx, ry), disc(x, y, rx, ry)]) {
      k.flat(o, BLUE);
      k.black(...o);
    }
    // rim, and a worn shine on the face
    const ring = (s: number, w: number) => k.stroke(disc(x, y, rx * s, ry * s)[0]!.map((p) => [p[0], p[1], w] as Pt), { white: true, closed: true });
    ring(0.93, 3);
    ring(0.7, 2.6);
    k.strands([[x - rx * 0.5, y - ry * 0.72], [x + rx * 0.1, y - ry * 0.86], [x + rx * 0.6, y - ry * 0.62]], [[x - rx * 0.3, y - ry * 0.4], [x + rx * 0.1, y - ry * 0.5], [x + rx * 0.44, y - ry * 0.34]], { n: 6, t0: 0.1, t1: 0.8, ragged: 0.2, white: true });
  }
  // collar
  k.flat([[[118, 236], [136, 234]], [[136, 234], [136, 262]], [[136, 262], [118, 264]], [[118, 264], [118, 236]]], PAPER);
  k.stroke([[118, 235, 5], [137, 233, 5]]);
  k.stroke([[137, 233, 5], [137, 263, 5]]);
  k.stroke([[137, 263, 5], [118, 265, 5]]);
}

// --- arms ------------------------------------------------------------------

function arm(k: Inker) {
  const o: Outline = [
    [[146, 300], [110, 342], [82, 396], [76, 450], [88, 490]],
    [[88, 490], [124, 540], [176, 590], [226, 630]],
    [[226, 630], [300, 640], [306, 494]],
    [[306, 494], [272, 482], [238, 476], [210, 458]],
    [[210, 458], [204, 422], [170, 394]],
    [[170, 394], [200, 362], [214, 326], [207, 296]],
    [[207, 296], [146, 300]],
  ];
  k.flat(o, SKIN);
  // underside, away from the light
  k.flat([[[76, 440], [88, 490], [124, 540], [176, 590], [226, 630]], [[226, 630], [238, 590], [190, 556], [140, 508], [108, 466], [76, 440]]], SKIN_SHADE);
  k.flat([[[146, 300], [110, 342], [82, 396], [76, 450]], [[76, 450], [98, 440], [104, 396], [128, 348], [160, 300]], [[160, 300], [146, 300]]], SKIN_SHADE);
  k.stroke([[146, 298, 5], [110, 342, 8], [82, 396, 10], [76, 450, 9], [88, 490, 10], [124, 540, 10], [176, 590, 9], [226, 630, 7]]);
  k.stroke([[316, 498, 0], [272, 482, 6], [238, 476, 8], [210, 458, 6], [214, 448, 0]]);
  k.stroke([[212, 470, 0], [207, 436, 7], [196, 410, 9], [168, 393, 7], [138, 400, 5], [116, 420, 0]]);
  k.stroke([[168, 394, 0], [200, 362, 8], [214, 326, 8], [207, 294, 5]]);
  // the muscles
  k.stroke([[100, 470, 0], [142, 496, 6], [188, 512, 7], [228, 508, 0]]);
  k.stroke([[262, 500, 0], [240, 524, 6], [230, 560, 8], [240, 602, 0]]);
  k.stroke([[190, 428, 0], [176, 448, 5], [172, 474, 0]]);
  k.stroke([[176, 438, 0], [162, 452, 3.5], [158, 470, 0]]);
  k.stroke([[150, 306, 0], [134, 350, 5], [126, 392, 5], [132, 420, 0]]);
  k.stroke([[190, 312, 0], [182, 340, 4.5], [162, 368, 0]]);
  k.stroke([[150, 540, 0], [180, 556, 4], [206, 560, 0]]);
  k.stroke([[92, 452, 0], [100, 464, 4], [98, 478, 0]]);

  // wristband
  const band: Outline = [[[134, 318], [146, 292]], [[146, 292], [178, 288], [210, 292]], [[210, 292], [214, 326]], [[214, 326], [174, 322], [134, 318]]];
  k.flat(band, PAPER);
  k.clip(band, () => k.stroke([[130, 307, 9], [176, 304, 9], [220, 310, 9]], { ink: BLUE }));
  for (const run of band) k.stroke(run.map((p) => [p[0], p[1], 6] as Pt));
}

/** A fist round the bar, seen from the front: four fingers over, thumb across. */
function fist(k: Inker) {
  const back: Outline = [[[136, 290], [132, 256], [142, 224]], [[142, 224], [178, 216], [214, 224]], [[214, 224], [222, 256], [214, 292]], [[214, 292], [174, 288], [136, 290]]];
  k.flat(back, SKIN);
  for (const run of back.slice(0, 3)) k.stroke(run.map((p) => [p[0], p[1], 7] as Pt));
  for (const [x, top, bot] of [[146, 226, 268], [166, 219, 274], [187, 219, 274], [207, 225, 267]] as const) {
    const f: Outline = [[[x - 10, top + 8], [x, top], [x + 10, top + 8], [x + 10, bot - 8], [x, bot], [x - 10, bot - 8], [x - 10, top + 8]]];
    k.flat(f, SKIN);
    k.stroke(f[0]!.map((p) => [p[0], p[1], 5] as Pt), { closed: true });
    k.stroke([[x - 6, top + 21, 0], [x, top + 23, 2.6], [x + 6, top + 20, 0]]);
    // short nails, tucked under
    k.stroke([[x - 5, bot - 9, 0], [x, bot - 12, 2.4], [x + 5, bot - 9, 0]]);
  }
  const thumb: Outline = [[[212, 288], [190, 291], [168, 284], [160, 275], [168, 267], [190, 271], [214, 268]], [[214, 268], [212, 288]]];
  k.flat(thumb, SKIN);
  k.stroke([[214, 268, 3], [190, 271, 5], [168, 267, 5], [160, 275, 5], [168, 284, 5], [190, 291, 5], [212, 288, 3]]);
  k.stroke([[166, 272, 0], [173, 276, 2.6], [168, 281, 0]]);
}

// --- body ------------------------------------------------------------------

/** Contrast binding along an edge of the singlet. */
function binding(k: Inker, pts: Pt[]) {
  k.stroke(pts.map((p) => [p[0], p[1], 19] as Pt), { rough: 0.03 });
  k.stroke(pts.map((p) => [p[0], p[1], 10] as Pt), { white: true, rough: 0.03 });
  k.stroke(pts.map((p) => [p[0], p[1], 13] as Pt), { ink: YELLOW, rough: 0 });
}

function torso(k: Inker) {
  // neck, traps and upper chest
  const skin: Outline = [[[322, 440], [318, 474], [296, 494], [250, 500]], [[250, 500], [236, 640]], [[236, 640], [514, 640]], [[514, 640], [500, 500]], [[500, 500], [454, 494], [432, 474], [428, 440]], [[428, 440], [322, 440]]];
  k.flat(skin, SKIN);
  pair(k, () => {
    k.stroke([[320, 446, 5], [317, 474, 8], [296, 492, 6], [272, 500, 0]]);
    k.stroke([[366, 552, 5], [336, 536, 7], [296, 534, 5], [262, 520, 0]]);
    k.stroke([[340, 496, 0], [350, 522, 5], [364, 542, 5]]);
  });
  // shadow under the jaw
  const under: Outline = [[[322, 440], [340, 484], [376, 498], [412, 484], [428, 440]], [[428, 440], [322, 440]]];
  k.flat(under, BLUE, false);
  k.black(...under);

}

function singlet(k: Inker) {
  // the straps go over the shoulders, so nothing of the suit shows above them
  const below: Outline = [[[0, 466], [214, 468], [240, 477], [272, 483], [296, 491], [316, 476]], [[316, 476], [434, 476]], [[434, 476], [454, 491], [478, 483], [510, 477], [536, 468], [750, 466]], [[750, 466], [750, 1000]], [[750, 1000], [0, 1000]], [[0, 1000], [0, 466]]];
  k.clip(below, () => cloth(k));
  pair(k, () => k.stroke([[317, 474, 7], [296, 492, 7], [272, 482, 7], [246, 477, 6]]));
}

function cloth(k: Inker) {
  const suit: Outline = [
    [[284, 470], [274, 548], [254, 600], [224, 636]],
    [[224, 636], [206, 690], [212, 750], [226, 812]],
    [[226, 812], [524, 812]],
    [[524, 812], [538, 750], [544, 690], [526, 636]],
    [[526, 636], [496, 600], [476, 548], [466, 470]],
    [[466, 470], [430, 470]],
    [[430, 470], [424, 540], [410, 580], [375, 596], [340, 580], [326, 540], [320, 470]],
    [[320, 470], [284, 470]],
  ];
  k.flat(suit, BLUE);
  pair(k, () => {
    // stretched cloth shines over the ribs and along the straps
    k.flat([[[290, 500], [302, 500], [300, 548], [282, 596], [274, 598], [288, 548], [290, 500]]], SHEEN);
    k.flat([[[268, 704], [280, 730], [280, 760], [262, 742], [268, 704]]], SHEEN);
    // shadow down the side, feathered toward the middle
    const side: Outline = [[[224, 636], [206, 690], [212, 750], [226, 812]], [[226, 812], [258, 812]], [[258, 812], [242, 750], [240, 700], [250, 656], [224, 636]]];
    k.black(...side);
    k.feather([[250, 660], [240, 700], [242, 750], [256, 806]], { deg: 12, len: 30, n: 11, w: 9, vary: 0.45 });
    k.stroke([[222, 652, 0], [214, 694, 4], [219, 746, 4], [230, 790, 0]], { white: true });
    // under the chest: a plain tapered line. Feather it and it's an eye with lashes.
    k.stroke([[250, 656, 0], [276, 680, 7], [312, 694, 8], [350, 690, 0]]);
    // abs, through the cloth
    k.stroke([[322, 716, 0], [342, 724, 4], [364, 720, 0]]);
    k.stroke([[300, 706, 0], [296, 728, 4], [302, 746, 0]]);
    k.stroke([[222, 634, 5], [206, 690, 10], [212, 750, 9], [226, 812, 9]]);
  });
  k.stroke([[375, 694, 0], [374, 714, 4.5], [376, 740, 0]]);
  // a chevron across the chest
  const chevron: Pt[] = [[238, 628], [300, 640], [375, 672], [450, 640], [512, 628]];
  k.stroke(chevron.map((p) => [p[0], p[1], 25] as Pt), { rough: 0.02 });
  k.stroke(chevron.map((p) => [p[0], p[1], 17] as Pt), { white: true, rough: 0.02 });
  k.stroke(chevron.map((p) => [p[0], p[1], 20] as Pt), { ink: PAPER, rough: 0 });
  k.stroke(chevron.map((p) => [p[0], p[1], 6] as Pt), { ink: RED, rough: 0 });
  pair(k, () => binding(k, [[286, 470], [277, 548], [257, 600], [226, 636]]));
  binding(k, [[319, 470], [325, 540], [340, 579], [375, 595], [410, 579], [425, 540], [431, 470]]);
  belt(k);
}

function star(x: number, y: number, r: number): Outline {
  const at = (i: number): [number, number] => {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2, s = i % 2 ? r * 0.46 : r;
    return [x + s * Math.cos(a), y + s * Math.sin(a)];
  };
  return Array.from({ length: 10 }, (_, i) => [at(i), at(i + 1)]);
}

function belt(k: Inker) {
  const o: Outline = [[[210, 742], [290, 756], [375, 760], [460, 756], [540, 742]], [[540, 742], [534, 812]], [[534, 812], [216, 812]], [[216, 812], [210, 742]]];
  k.flat(o, RED);
  pair(k, () => {
    k.stroke([[210, 742, 9], [290, 756, 8], [376, 760, 7]]);
    k.stroke([[210, 742, 9], [216, 812, 9]]);
    k.stroke([[228, 756, 3], [290, 767, 3], [316, 769, 0]]);
    const dark: Outline = [[[214, 748], [240, 754], [236, 812]], [[236, 812], [216, 812]], [[216, 812], [214, 748]]];
    k.flat(dark, BLUE, false);
    k.black(...dark);
    k.feather([[238, 758], [236, 806]], { deg: 4, len: 30, n: 5, w: 9, vary: 0.4 });
  });
  const plate: Outline = [Array.from({ length: 21 }, (_, i) => [375 + 66 * Math.cos((i / 20) * Math.PI * 2), 778 + 42 * Math.sin((i / 20) * Math.PI * 2)] as Pt)];
  k.flat(plate, YELLOW);
  k.stroke(plate[0]!.map((p) => [p[0], p[1], 8] as Pt), { closed: true });
  k.stroke(plate[0]!.map((p) => [375 + (p[0] - 375) * 0.82, 778 + (p[1] - 778) * 0.78, 3] as Pt), { closed: true });
  const s = star(375, 778, 25);
  k.flat(s, RED);
  for (const run of s) k.stroke(run.map((p) => [p[0], p[1], 3.5] as Pt));
}

// --- head ------------------------------------------------------------------

function hairBack(k: Inker) {
  // cropped at the nape, with a few short ends
  const o: Outline = [[[304, 180], [266, 218], [256, 270], [268, 322], [280, 352]], [[280, 352], [272, 372], [296, 366]], [[296, 366], [300, 384], [316, 362]], [[316, 362], [330, 280], [304, 180]]];
  k.flat(o, GOLD_SHADE);
  k.black([[300, 250], [272, 300], [284, 350], [276, 368], [296, 364], [302, 380], [318, 360]], [[318, 360], [326, 280], [300, 250]]);
  k.stroke([[264, 216, 6], [256, 270, 8], [268, 322, 7], [280, 352, 6], [271, 373, 0]]);
  k.stroke([[271, 373, 0], [296, 366, 5], [300, 385, 0]]);
  k.feather([[280, 262], [276, 300], [288, 336]], { deg: 236, len: 26, n: 6, w: 7, vary: 0.4 });
}

function face(k: Inker) {
  const head: Outline = [
    [[456, 204], [463, 240], [465, 268], [458, 292], [467, 322], [468, 350], [463, 380], [455, 412], [438, 442]],
    [[438, 442], [412, 458], [376, 455]],
    [[376, 455], [338, 438], [314, 404], [304, 350]],
    [[304, 350], [294, 300], [298, 240], [340, 190], [400, 180], [456, 204]],
  ];
  k.flat(head, SKIN);
  k.flat([[[304, 340], [314, 404], [338, 438], [376, 455]], [[376, 455], [412, 458], [438, 442]], [[438, 442], [396, 440], [356, 420], [332, 384], [304, 340]]], SKIN_SHADE);
  k.stroke([[458, 212, 3], [463, 240, 5], [465, 268, 6], [458, 292, 4], [467, 322, 6], [468, 350, 7], [463, 380, 7], [455, 412, 7], [438, 442, 9], [412, 458, 11], [376, 455, 11], [338, 438, 9], [314, 404, 7], [305, 356, 4]]);

  const ear: Outline = [[[314, 296], [300, 285], [285, 292], [280, 314], [288, 338], [299, 358], [314, 354]]];
  k.flat(ear, SKIN);
  k.stroke([[312, 291, 4], [300, 285, 6], [285, 292, 7], [280, 314, 7], [288, 339, 7], [299, 358, 6], [312, 356, 3]]);
  k.stroke([[307, 302, 1], [296, 299, 4], [291, 312, 4], [298, 328, 3], [294, 340, 1]]);
  k.stroke([[308, 316, 6], [302, 328, 6], [306, 342, 1]]);
  const stud = circle(300, 364, 6.5, 8);
  k.flat(stud, YELLOW);
  k.stroke(stud[0]!.map((p) => [p[0], p[1], 3.5] as Pt), { closed: true });

  // eyes: wide awake, brows down. She's counting.
  const near: Outline = [[[344, 314], [355, 307], [373, 305], [388, 310], [394, 318]], [[394, 318], [378, 323], [357, 321], [344, 314]]];
  const far: Outline = [[[424, 317], [432, 308], [445, 305], [454, 309], [458, 316]], [[458, 316], [444, 322], [432, 321], [424, 317]]];
  for (const [eye, x, y, r] of [[near, 373, 312, 10], [far, 444, 312, 9]] as const) {
    k.flat(eye, PAPER);
    k.clip(eye, () => {
      k.black(...circle(x, y, r + 2, 12));
      k.flat(circle(x, y, r - 0.5, 12), BLUE);
      k.black(...circle(x, y, 4.6, 10));
      k.stroke([[x - 4, y - 4, 4], [x - 3, y - 3.6, 4]], { white: true });
    });
  }
  k.stroke([[324, 299, 0], [338, 311, 6], [352, 306, 8], [372, 302.5, 10], [388, 308, 8], [397, 319, 2]]);
  k.stroke([[330, 310, 0], [342, 314, 4], [350, 308, 3]]);
  k.stroke([[422, 318, 2], [431, 307, 7], [445, 303, 9], [457, 307, 6], [469, 299, 0]]);
  k.stroke([[352, 324, 0], [372, 328, 2.8], [388, 323, 0]]);
  k.stroke([[430, 324, 0], [444, 327, 2.6], [455, 322, 0]]);
  k.stroke([[340, 296, 0], [364, 290, 3], [390, 298, 0]]);
  k.stroke([[402, 294, 2], [394, 284, 10], [380, 275, 11], [354, 268, 7], [326, 277, 0]]);
  k.stroke([[417, 294, 2], [422, 284, 9], [435, 275, 10], [450, 270, 6], [467, 276, 0]]);
  // effort, between the brows
  k.stroke([[411, 280, 0], [408, 291, 3.4], [412, 304, 0]]);

  // nose: short, a little turned up
  k.stroke([[430, 328, 0], [438, 342, 3.6], [437, 353, 4.6], [428, 360, 1.5]]);
  k.stroke([[405, 342, 0], [398, 351, 4], [401, 360, 3.4], [409, 361, 0]]);
  k.stroke([[405, 360, 0], [411, 357, 5], [418, 361, 0]]);
  k.stroke([[414, 362, 0], [421, 365, 2.4], [431, 358, 0]]);
  // freckles
  for (const [x, y] of [[383, 341], [372, 344], [378, 352], [363, 351], [389, 351], [449, 340], [457, 344], [451, 350]] as const) k.black(...circle(x, y, 1.9, 7));

  // a wide, easy smile, higher on one side: this isn't even her heaviest
  const mouth: Outline = [
    [[366, 379], [386, 387], [410, 388], [430, 384], [446, 374]],
    [[446, 374], [440, 393], [421, 406], [399, 405], [380, 395], [366, 379]],
  ];
  const lips: Outline = [
    [[362, 377], [386, 379], [403, 375], [412, 378], [421, 374], [434, 373], [450, 372]],
    [[450, 372], [444, 398], [422, 415], [396, 413], [375, 400], [362, 377]],
  ];
  k.flat(lips, LIP);
  k.flat(mouth, PAPER);
  k.black(...mouth);
  k.clip(mouth, () => k.stroke([[368, 382, 5], [388, 393, 11], [411, 395, 13], [430, 390, 11], [444, 379, 5]], { white: true }));
  k.stroke([[352, 368, 0], [363, 377, 6], [386, 387, 4], [410, 388, 4.5], [430, 384, 4], [447, 373, 5], [455, 364, 0]]);
  k.stroke([[388, 379.5, 0], [403, 375, 2.4], [412, 378, 3], [421, 374, 2.4], [436, 373, 0]]);
  k.stroke([[376, 401, 0], [396, 414, 3], [422, 416, 3], [440, 402, 0]]);
  k.stroke([[350, 358, 0], [345, 372, 4.5], [351, 388, 0]]);
  k.stroke([[396, 428, 0], [410, 431, 4.5], [424, 427, 0]]);
}

function hairTop(k: Inker) {
  // swept straight back off the forehead, short at the sides
  const front: Pt[] = [[322, 344], [324, 306], [336, 268], [366, 242], [408, 232], [440, 236], [462, 242]];
  const o: Outline = [
    [[462, 242], [473, 214], [458, 180], [412, 155], [352, 150], [298, 170], [264, 212], [256, 256]],
    [[256, 256], [280, 270], [300, 292]],
    [[300, 292], [308, 300], [322, 344]],
    front,
  ];
  k.flat(o, YELLOW);
  k.flat([[[256, 250], [280, 270], [300, 292]], [[300, 292], [322, 344]], [[322, 344], [324, 306], [336, 268], [366, 242]], [[366, 242], [330, 240], [296, 236], [256, 250]]], GOLD_SHADE, false);
  k.flat([[[462, 242], [440, 236], [408, 232], [366, 242]], [[366, 242], [404, 218], [446, 214], [470, 222]], [[470, 222], [462, 242]]], GOLD_SHADE, false);
  k.stroke([[462, 242, 4], [473, 214, 9], [458, 180, 9], [412, 155, 10], [352, 150, 10], [298, 170, 9], [264, 212, 9], [256, 258, 6]]);
  k.stroke(front.map((p, i) => [p[0], p[1], [0, 5, 6, 6, 5, 5, 3][i]!] as Pt));
  // comb marks: they leave the hairline, lift a little and run to the back
  const comb: [from: Pt, rise: Pt, over: Pt, end: Pt, w: number][] = [
    [[456, 236], [454, 208], [416, 180], [344, 166], 7],
    [[436, 234], [426, 208], [384, 188], [312, 184], 6],
    [[412, 231], [396, 211], [354, 198], [288, 204], 8],
    [[388, 235], [368, 219], [332, 212], [274, 224], 6],
    [[362, 246], [342, 234], [314, 230], [268, 243], 6],
    [[344, 262], [324, 253], [304, 251], [276, 260], 5],
    [[332, 284], [320, 272], [308, 268], [292, 274], 4],
  ];
  for (const [a, b, c, d, w] of comb) k.stroke([[a[0], a[1], 2.5], [b[0], b[1], w], [c[0], c[1], w * 0.75], [d[0], d[1], 0]]);
  // short fine ones between them
  k.stroke([[440, 192, 0], [416, 176, 3.5], [380, 168, 0]]);
  k.stroke([[404, 203, 0], [378, 195, 3.5], [344, 191, 0]]);
}

/** Drops flying off with the effort. */
function sweat(k: Inker, spots: [x: number, y: number, deg: number, s: number][]) {
  for (const [x, y, deg, s] of spots) {
    const a = (deg * Math.PI) / 180, c = Math.cos(a), n = Math.sin(a);
    const at = (u: number, v: number): Pt => [x + (u * c - v * n) * s, y + (u * n + v * c) * s];
    const o: Outline = [[at(0, 0), at(12, 5), at(20, 7), at(27, 0), at(20, -7), at(12, -5), at(0, 0)]];
    k.flat(o, PAPER);
    k.stroke(o[0]!.map((p, i) => [p[0], p[1], i % 6 ? 4 : 1.5] as Pt));
  }
}

// ---------------------------------------------------------------------------

export const heidi: Card = {
  id: "heidi",
  name: "Heidi",
  alt: "A worn retro comic trading card, number 10: Heidi, a big, powerful woman with short blonde hair swept back, in a blue wrestling singlet and a champion's belt, pressing a bending barbell over her head with a wide smile. She says: Isa pa!",
  crops: { face: [268, 330, 220], tint: [326, 395, 84], cyan: [270, 495, 84], line: [326, 355, 84], solid: [150, 420, 110], overprint: [60, 210, 220] },
  draw(k) {
    rays(k);
    k.within((both) => {
      both((c) => {
        c.translate(375, 812);
        c.rotate((1.6 * Math.PI) / 180);
        c.translate(-375, -812);
      });
      pair(k, () => plates(k));
      bar(k);
      const head = (fn: () => void) =>
        k.within((b) => {
          b((c) => {
            c.translate(375, 480);
            c.rotate((3 * Math.PI) / 180);
            c.scale(-0.8, 0.8);
            c.translate(-384, -430);
          });
          fn();
        });
      head(() => hairBack(k));
      torso(k);
      pair(k, () => (arm(k), fist(k)));
      singlet(k);
      head(() => (face(k), hairTop(k)));
      sweat(k, [[262, 326, 204, 1.3], [250, 372, 178, 1.05], [490, 318, -28, 1.3], [506, 360, -4, 1.05]]);
    });
    bubble(k, [
      [[236, 124], [242, 98], [216, 72], [152, 62], [90, 72], [64, 102], [86, 134], [148, 146], [196, 142]],
      [[196, 142], [232, 170], [286, 186]],
      [[286, 186], [252, 152], [236, 124]],
    ], [["ISA PA!", 153, 91, 27]]);
    number(k, "10");
    title(k, "HEIDI", BLUE, YELLOW);
  },
};
