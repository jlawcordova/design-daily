// No. 10: Heidi, who lifts. A 1 and a 0 are a bar and a plate.
//
// Head to toe, so she's built from a few big rounded masses: barrel, thighs,
// arms. She's bulky, not lean, and what says so is what isn't drawn: no abs, no
// cut lines, just full contours and one or two folds where a mass turns under.
import type { Ink, Inker, Outline, Pt } from "../ink.ts";
import { BLUE, LIP, PANEL, PAPER, RED, SHADE, SKIN, YELLOW, bubble, circle, number, rule, title, type Card } from "../kit.ts";

const PINK: Ink = [0, 50, 25];
const ROSE: Ink = [0, 100, 50];
const SKIN_SHADE: Ink = [0, 50, 75];
const BOARDS: Ink = [0, 50, 100];
const SHEEN: Ink = [50, 0, 0]; // where the spandex stretches and catches light

/** Draw something, then draw it again mirrored about x. */
function pair(k: Inker, x: number, fn: () => void) {
  fn();
  k.within((both) => {
    both((c) => {
      c.translate(2 * x, 0);
      c.scale(-1, 1);
    });
    fn();
  });
}

const MID = 388; // her centre line
const GRIP = 300; // the middle of the bar, where her one hand is

// --- background ------------------------------------------------------------

/** Rays from behind her, like a circus poster, over a wooden stage. */
function stage(k: Inker) {
  k.flat(PANEL, PINK);
  const n = 22, cx = MID, cy = 470;
  for (let i = 0; i < n; i += 2) {
    const a = (i / n) * Math.PI * 2 + 0.07, b = ((i + 1) / n) * Math.PI * 2 + 0.07;
    k.flat([[[cx, cy], [cx + 900 * Math.cos(a), cy + 900 * Math.sin(a)]], [[cx + 900 * Math.cos(a), cy + 900 * Math.sin(a)], [cx + 900 * Math.cos(b), cy + 900 * Math.sin(b)]], [[cx + 900 * Math.cos(b), cy + 900 * Math.sin(b)], [cx, cy]]], ROSE);
  }
  k.flat([[[52, 726], [698, 726]], [[698, 726], [698, 804]], [[698, 804], [52, 804]], [[52, 804], [52, 726]]], BOARDS);
  rule(k, [[52, 726], [698, 726]], 7);
  for (const x of [-420, -250, -90, 90, 250, 420]) k.stroke([[MID + x * 0.82, 728, 3], [MID + x * 1.12, 802, 4]]);
  // her weight on the boards
  k.strokes([[150, 788, 0], [250, 792, 13], [390, 794, 9], [530, 792, 13], [630, 787, 0]], [[190, 778, 0], [250, 781, 6], [300, 782, 0]], [[480, 782, 0], [530, 781, 6], [596, 777, 0]]);
}

// --- barbell ---------------------------------------------------------------

const BAR: Pt[] = [[104, 166], [150, 157], [220, 151], [300, 148], [380, 151], [450, 157], [496, 166]]; // it bends, so it's heavy

function bar(k: Inker) {
  k.stroke(BAR.map((p) => [p[0], p[1], 18] as Pt), { rough: 0.01 });
  k.stroke(BAR.map((p) => [p[0], p[1], 9] as Pt), { white: true, rough: 0 });
  k.stroke(BAR.map((p) => [p[0], p[1], 11] as Pt), { ink: PAPER, rough: 0 });
  k.stroke(BAR.map((p) => [p[0], p[1] + 3, 4] as Pt), { ink: SHADE, rough: 0 });
  for (const x of [104, 496]) {
    const hub = circle(x, 166, 9, 12);
    k.flat(hub, PAPER);
    k.stroke(hub[0]!.map((p) => [p[0], p[1], 5] as Pt), { closed: true });
  }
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

// --- the arm that's working --------------------------------------------------

function raised(k: Inker) {
  const o: Outline = [
    [[274, 190], [252, 226], [246, 262], [256, 292]],
    [[256, 292], [232, 322], [228, 362], [244, 404], [264, 440]],
    [[264, 440], [330, 440], [352, 352]],
    [[352, 352], [356, 326], [350, 300], [338, 282]],
    [[338, 282], [346, 254], [340, 222], [326, 190]],
    [[326, 190], [324, 172]],
    [[324, 172], [276, 172]],
    [[276, 172], [274, 190]],
  ];
  k.flat(o, SKIN);
  k.flat([[[274, 190], [252, 226], [246, 262], [256, 292]], [[256, 292], [232, 322], [228, 362], [244, 404], [264, 440]], [[264, 440], [284, 440], [262, 396], [252, 352], [262, 318], [276, 296]], [[276, 296], [264, 262], [272, 226], [292, 190]], [[292, 190], [274, 190]]], SKIN_SHADE);
  k.stroke([[274, 190, 5], [252, 226, 7], [246, 262, 8], [256, 293, 6]]);
  k.stroke([[272, 300, 0], [256, 292, 6], [232, 322, 9], [228, 362, 9], [244, 404, 9], [264, 440, 7]]);
  k.stroke([[326, 190, 5], [340, 222, 7], [346, 254, 7], [337, 283, 6], [322, 292, 0]]);
  k.stroke([[338, 282, 3], [351, 302, 7], [356, 328, 7], [351, 354, 4]]);
  // one fold at the elbow, one where the shoulder rolls over
  k.stroke([[300, 284, 0], [314, 296, 4], [332, 296, 0]]);
  k.stroke([[262, 402, 0], [286, 384, 5], [304, 356, 0]]);
  k.stroke([[322, 226, 0], [326, 246, 3.5], [320, 264, 0]]);

  const band: Outline = [[[268, 204], [274, 184]], [[274, 184], [300, 181], [326, 184]], [[326, 184], [334, 206]], [[334, 206], [300, 210], [268, 204]]];
  k.flat(band, PAPER);
  k.clip(band, () => k.stroke([[262, 195, 7], [300, 196, 7], [340, 195, 7]], { ink: BLUE }));
  for (const run of band) k.stroke(run.map((p) => [p[0], p[1], 5] as Pt));
}

/** A fist round the bar, seen from the front: four fingers over, thumb across. */
export function fist(k: Inker) {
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

// --- the arm that isn't ------------------------------------------------------

function resting(k: Inker) {
  const o: Outline = [
    [[466, 358], [512, 362], [554, 392], [584, 440], [608, 490]],
    [[608, 490], [610, 522], [586, 546]],
    [[586, 546], [550, 562], [512, 566]],
    [[512, 566], [504, 544], [508, 522]],
    [[508, 522], [526, 510], [538, 492]],
    [[538, 492], [516, 470], [500, 438]],
    [[500, 438], [480, 400], [466, 358]],
  ];
  k.flat(o, SKIN);
  k.flat([[[584, 440], [608, 490]], [[608, 490], [610, 522], [586, 546]], [[586, 546], [550, 562], [512, 566]], [[512, 566], [508, 550]], [[508, 550], [556, 540], [584, 518], [584, 440]]], SKIN_SHADE);
  k.stroke([[462, 356, 3], [512, 362, 8], [554, 392, 9], [584, 440, 9], [608, 490, 9], [610, 522, 9], [586, 546, 9], [550, 562, 8], [512, 566, 6]]);
  k.stroke([[508, 522, 5], [526, 510, 6], [539, 491, 6], [516, 470, 7], [499, 436, 7], [492, 414, 0]]);
  k.stroke([[538, 492, 3], [554, 494, 5], [572, 486, 0]]);
  k.stroke([[520, 442, 0], [544, 430, 5], [560, 408, 0]]);
}

function hipFist(k: Inker) {
  const hand: Outline = [[[520, 518], [498, 510], [474, 520], [464, 542], [472, 564], [496, 574], [520, 568]], [[520, 568], [526, 542], [520, 518]]];
  k.flat(hand, SKIN);
  k.stroke([[522, 517, 4], [498, 510, 7], [474, 520, 7], [464, 542, 7], [472, 564, 7], [496, 574, 7], [521, 568, 4]]);
  for (const [x, y] of [[470, 530], [468, 543], [472, 556]] as const) k.stroke([[x - 3, y, 3], [x + 12, y - 1, 4], [x + 22, y - 4, 0]]);
  const band: Outline = [[[516, 510], [512, 542], [518, 574]], [[518, 574], [542, 572]], [[542, 572], [538, 540], [544, 502]], [[544, 502], [516, 510]]];
  k.flat(band, PAPER);
  k.clip(band, () => k.stroke([[531, 500, 7], [525, 541, 7], [530, 580, 7]], { ink: BLUE }));
  for (const run of band) k.stroke(run.map((p) => [p[0], p[1], 5] as Pt));
}

// --- legs ------------------------------------------------------------------

function leg(k: Inker) {
  const skin: Outline = [[[242, 640], [244, 676], [254, 700], [250, 724]], [[250, 724], [356, 724]], [[356, 724], [360, 700], [372, 676], [378, 640]], [[378, 640], [242, 640]]];
  k.flat(skin, SKIN);
  k.flat([[[242, 640], [244, 676], [254, 700], [250, 724]], [[250, 724], [272, 724], [272, 700], [262, 676], [264, 640]], [[264, 640], [242, 640]]], SKIN_SHADE);
  k.stroke([[242, 640, 7], [244, 676, 9], [254, 700, 7], [250, 724, 7]]);
  k.stroke([[378, 640, 6], [372, 676, 8], [360, 700, 7], [357, 724, 6]]);
  k.stroke([[282, 688, 0], [300, 698, 5], [326, 696, 5], [340, 684, 0]]);
  k.stroke([[290, 710, 0], [310, 714, 4], [330, 708, 0]]);

  // boots, laced up the front
  const boot: Outline = [
    [[250, 714], [244, 738], [250, 760]],
    [[250, 760], [222, 768], [210, 790]],
    [[210, 790], [344, 790]],
    [[344, 790], [346, 766], [358, 740], [358, 714]],
    [[358, 714], [304, 720], [250, 714]],
  ];
  k.flat(boot, RED);
  k.clip(boot, () => {
    const dark: Outline = [[[362, 712], [360, 740], [346, 768], [344, 792]], [[344, 792], [330, 792]], [[330, 792], [334, 764], [344, 740], [346, 712]], [[346, 712], [362, 712]]];
    k.flat(dark, BLUE, false);
    k.black(...dark);
    k.feather([[346, 728], [342, 746], [334, 772]], { deg: 186, len: 22, n: 6, w: 7, vary: 0.4 });
    k.stroke([[200, 787, 9], [350, 787, 9]], { ink: PAPER, rough: 0 });
    k.stroke([[200, 781, 3.5], [350, 781, 3.5]]);
    k.stroke([[284, 732, 6], [312, 734, 6]], { ink: PAPER });
    k.stroke([[280, 746, 6], [308, 749, 6]], { ink: PAPER });
    k.stroke([[270, 760, 6], [298, 764, 6]], { ink: PAPER });
    k.stroke([[246, 717, 11], [304, 723, 11], [362, 717, 11]], { ink: YELLOW, rough: 0 });
    k.stroke([[246, 724, 4], [304, 730, 4], [362, 724, 4]]);
  });
  for (const run of boot) k.stroke(run.map((p) => [p[0], p[1], 7.5] as Pt));
}

// --- body ------------------------------------------------------------------

/** Contrast binding along an edge of the singlet. */
function binding(k: Inker, pts: Pt[]) {
  k.stroke(pts.map((p) => [p[0], p[1], 13] as Pt), { rough: 0.03 });
  k.stroke(pts.map((p) => [p[0], p[1], 6.5] as Pt), { white: true, rough: 0.03 });
  k.stroke(pts.map((p) => [p[0], p[1], 9] as Pt), { ink: YELLOW, rough: 0 });
}

function chest(k: Inker) {
  const skin: Outline = [[[368, 308], [360, 344], [338, 354], [300, 360]], [[300, 360], [262, 440]], [[262, 440], [506, 440]], [[506, 440], [480, 360]], [[480, 360], [462, 354], [446, 342], [440, 308]], [[440, 308], [368, 308]]];
  k.flat(skin, SKIN);
  k.stroke([[367, 308, 5], [359, 342, 6], [342, 355, 4]]);
  k.stroke([[440, 308, 5], [447, 342, 6], [466, 357, 4]]);
  k.stroke([[340, 372, 0], [362, 382, 5], [384, 388, 0]]);
  k.stroke([[436, 372, 0], [418, 382, 5], [398, 388, 0]]);
  const under: Outline = [[[362, 318], [374, 342], [404, 353], [432, 344], [444, 318]], [[444, 318], [362, 318]]];
  // a colour, not a black: solid black under a chin this size prints as a beard
  k.flat(under, SKIN_SHADE);
  k.stroke([[378, 344, 0], [404, 353, 4], [428, 346, 0]]);
}

function suit(k: Inker) {
  const o: Outline = [
    [[318, 352], [310, 392], [292, 422], [262, 442]],
    [[262, 442], [262, 480], [266, 516]],
    [[266, 516], [258, 556], [250, 600], [238, 652]],
    [[238, 652], [310, 664], [382, 652]],
    [[382, 652], [388, 626]],
    [[388, 626], [394, 652]],
    [[394, 652], [466, 664], [538, 652]],
    [[538, 652], [526, 600], [518, 556], [510, 516]],
    [[510, 516], [514, 480], [510, 436]],
    [[510, 436], [490, 412], [474, 356]],
    [[474, 356], [444, 350]],
    [[444, 350], [440, 384], [424, 410], [396, 420], [366, 410], [350, 384], [346, 350]],
    [[346, 350], [318, 352]],
  ];
  k.flat(o, BLUE);
  k.clip(o, () => {
    // stretched cloth shines on the big round parts
    k.flat([[[300, 452], [326, 442], [340, 448], [318, 462], [304, 484], [296, 474], [300, 452]]], SHEEN);
    k.flat([[[290, 596], [312, 588], [318, 598], [300, 616], [294, 640], [284, 628], [290, 596]]], SHEEN);
    k.flat([[[466, 596], [486, 590], [494, 602], [478, 616], [474, 636], [462, 624], [466, 596]]], SHEEN);
    // she turns away from the light on one side only
    const side: Outline = [[[520, 430], [518, 480], [514, 516]], [[514, 516], [522, 556], [530, 600], [544, 660]], [[544, 660], [506, 664]], [[506, 664], [500, 606], [490, 560], [482, 520], [490, 470], [494, 430]], [[494, 430], [520, 430]]];
    k.black(...side);
    k.feather([[492, 440], [484, 500], [488, 550]], { deg: 182, len: 30, n: 10, w: 9, vary: 0.45 });
    k.feather([[494, 580], [500, 610], [506, 654]], { deg: 186, len: 26, n: 7, w: 9, vary: 0.45 });
    // between the thighs
    const gap: Outline = [[[388, 588], [380, 622], [366, 664]], [[366, 664], [410, 664]], [[410, 664], [396, 622], [388, 588]]];
    k.black(...gap);
    k.feather([[384, 612], [378, 632], [370, 654]], { deg: 190, len: 26, n: 6, w: 8, vary: 0.4 });
    // the folds where the round parts tuck under
    k.stroke([[276, 474, 0], [300, 494, 6], [342, 502, 7], [380, 494, 0]]);
    k.stroke([[404, 494, 0], [438, 501, 6], [470, 494, 0]]);
    k.stroke([[262, 590, 0], [292, 578, 4], [318, 580, 0]]);
  });
  // chevron
  const chevron: Pt[] = [[262, 444], [320, 446], [392, 470], [456, 448], [500, 440]];
  k.clip(o, () => {
    k.stroke(chevron.map((p) => [p[0], p[1], 21] as Pt), { rough: 0.02 });
    k.stroke(chevron.map((p) => [p[0], p[1], 13] as Pt), { white: true, rough: 0.02 });
    k.stroke(chevron.map((p) => [p[0], p[1], 15] as Pt), { ink: PAPER, rough: 0 });
    k.stroke(chevron.map((p) => [p[0], p[1], 5] as Pt), { ink: RED, rough: 0 });
  });
  k.stroke([[262, 440, 7], [261, 480, 9], [266, 516, 8], [258, 556, 9], [250, 600, 10], [238, 654, 8]]);
  k.stroke([[507, 436, 6], [513, 480, 8], [509, 518, 7]]);
  k.stroke([[508, 560, 6], [520, 566, 8], [528, 604, 10], [539, 654, 8]]);
  binding(k, [[238, 653], [310, 665], [380, 653]]);
  binding(k, [[396, 653], [466, 665], [538, 653]]);
  binding(k, [[318, 354], [310, 392], [293, 421], [264, 441]]);
  binding(k, [[474, 358], [488, 408], [506, 434]]);
  binding(k, [[347, 351], [351, 384], [367, 410], [396, 420], [424, 410], [440, 384], [444, 351]]);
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
  const o: Outline = [[[260, 516], [320, 530], [388, 535], [456, 530], [516, 516]], [[516, 516], [522, 556]], [[522, 556], [456, 572], [388, 577], [320, 572], [254, 556]], [[254, 556], [260, 516]]];
  k.flat(o, RED);
  k.clip(o, () => {
    const dark: Outline = [[[486, 510], [480, 580]], [[480, 580], [530, 580]], [[530, 580], [530, 510]], [[530, 510], [486, 510]]];
    k.flat(dark, BLUE, false);
    k.black(...dark);
    k.feather([[485, 526], [481, 566]], { deg: 182, len: 24, n: 5, w: 8, vary: 0.4 });
    k.stroke([[266, 528, 2.5], [320, 540, 2.5], [350, 543, 0]]);
    k.stroke([[262, 549, 2.5], [320, 563, 2.5], [350, 567, 0]]);
  });
  for (const run of o) k.stroke(run.map((p) => [p[0], p[1], 7] as Pt));
  const oval = (rx: number, ry: number, w = 0) => Array.from({ length: 25 }, (_, i) => [MID + rx * Math.cos((i / 24) * Math.PI * 2), 554 + ry * Math.sin((i / 24) * Math.PI * 2), w] as Pt);
  k.flat([oval(50, 34)], YELLOW);
  k.stroke(oval(50, 34, 7), { closed: true });
  k.stroke(oval(41, 26, 2.8), { closed: true });
  const s = star(MID, 555, 20);
  k.flat(s, RED);
  for (const run of s) k.stroke(run.map((p) => [p[0], p[1], 3.2] as Pt));
}

// --- head ------------------------------------------------------------------
// Drawn about twice the size it prints, so the lines here look heavy on purpose.

function head(k: Inker) {
  // short at the nape
  const back: Outline = [[[-70, -40], [-104, -30], [-106, 14], [-92, 46]], [[-92, 46], [-104, 62], [-116, 66]], [[-116, 66], [-98, 74], [-80, 62]], [[-80, 62], [-84, 76], [-92, 86]], [[-92, 86], [-70, 82], [-56, 60]], [[-56, 60], [-44, 20], [-70, -40]]];
  k.flat(back, BLUE);
  k.black(...back);

  const face: Outline = [
    [[62, -74], [72, -44], [73, -16], [67, 2], [80, 26], [82, 48], [74, 74], [54, 98]],
    [[54, 98], [28, 110], [-8, 104]],
    [[-8, 104], [-48, 84], [-72, 52], [-78, 10]],
    [[-78, 10], [-78, -40], [-40, -84], [20, -94], [62, -74]],
  ];
  k.flat(face, SKIN);
  k.flat([[[-78, 20], [-72, 52], [-48, 84], [-8, 104]], [[-8, 104], [28, 110], [54, 98]], [[54, 98], [18, 101], [-24, 88], [-56, 56], [-66, 20]], [[-66, 20], [-78, 20]]], SKIN_SHADE);
  k.stroke([[66, -66, 5], [73, -40, 8], [73, -16, 9], [67, 2, 7], [80, 26, 8], [82, 48, 8], [74, 74, 8], [54, 98, 9], [28, 110, 10], [-8, 104, 10], [-48, 84, 9], [-72, 52, 8], [-78, 24, 5]]);

  const ear: Outline = [[[-62, 0], [-78, -16], [-94, -4], [-92, 22], [-80, 42], [-64, 36]], [[-64, 36], [-62, 0]]];
  k.flat(ear, SKIN);
  k.stroke([[-62, -4, 5], [-78, -16, 8], [-94, -4, 8], [-92, 22, 8], [-80, 42, 8], [-63, 36, 4]]);
  k.stroke([[-70, 0, 0], [-81, 2, 6], [-78, 18, 5], [-72, 26, 0]]);
  k.flat(circle(-79, 51, 11, 12), YELLOW);
  k.stroke(circle(-79, 51, 11, 12)[0]!.map((p) => [p[0], p[1], 5] as Pt), { closed: true });

  // eyes, narrowed by the grin
  const near: Outline = [[[-20, 0], [-8, -15], [10, -18], [27, 0]], [[27, 0], [8, 9], [-20, 0]]];
  const far: Outline = [[[44, 0], [51, -16], [61, -16], [66, -3]], [[66, -3], [56, 8], [44, 0]]];
  for (const [eye, x] of [[near, 9], [far, 58]] as const) {
    k.flat(eye, PAPER);
    k.clip(eye, () => {
      k.black(...circle(x, -4, 10.5, 12));
      k.stroke([[x - 4, -9, 6], [x - 3, -8.4, 6]], { white: true });
    });
  }
  k.stroke([[-40, -18, 0], [-24, -4, 9], [-8, -16, 11], [10, -19, 12], [29, 2, 4]]);
  k.stroke([[-34, -28, 0], [-22, -16, 7], [-12, -14, 5]]);
  k.stroke([[42, 2, 4], [51, -17, 10], [63, -17, 10], [80, -26, 0]]);
  k.stroke([[-10, 13, 0], [8, 15, 4], [22, 10, 0]]);
  // brows: one up
  k.stroke([[28, -36, 5], [16, -46, 11], [-6, -51, 10], [-32, -38, 0]]);
  k.stroke([[44, -34, 4], [54, -42, 9], [66, -40, 7], [74, -32, 0]]);

  // nose
  k.stroke([[46, 10, 0], [54, 24, 6], [48, 34, 7], [38, 34, 0]]);
  k.stroke([[24, 22, 0], [20, 31, 6], [28, 36, 0]]);

  // the grin, in lipstick
  const lips: Outline = [[[-18, 42], [10, 44], [26, 42], [32, 46], [40, 42], [54, 42], [70, 37]], [[70, 37], [66, 70], [40, 93], [8, 86], [-18, 42]]];
  k.flat(lips, RED);
  const mouth: Outline = [[[-14, 46], [14, 54], [40, 54], [66, 42]], [[66, 42], [60, 68], [38, 84], [12, 78], [-14, 46]]];
  k.flat(mouth, PAPER);
  k.black(...mouth);
  k.clip(mouth, () => {
    k.stroke([[-10, 50, 8], [14, 62, 16], [40, 62, 17], [64, 48, 9]], { white: true });
    k.flat([[[6, 86], [20, 74], [44, 75], [58, 86]], [[58, 86], [6, 86]]], LIP);
  });
  k.stroke([[-24, 36, 0], [-13, 46, 9], [14, 54, 7], [40, 54, 7], [66, 42, 8], [72, 34, 0]]);
  k.stroke([[-14, 48, 5], [12, 78, 7], [38, 85, 8], [60, 68, 6], [67, 44, 3]]);
  k.stroke([[-28, 26, 0], [-34, 44, 6], [-26, 62, 0]]);
  // round cheek, soft chin
  k.stroke([[2, 86, 0], [22, 93, 4], [44, 92, 4], [60, 78, 0]]);

  // black hair, swept straight back
  const line: Pt[] = [[-64, 24], [-60, -10], [-46, -44], [-14, -66], [28, -74], [68, -64]];
  const hair: Outline = [[[68, -64], [82, -92], [64, -120], [18, -136], [-38, -130], [-84, -100], [-106, -52], [-104, 0]], [[-104, 0], [-92, -18], [-76, -14]], [[-76, -14], [-72, 6], [-64, 24]], line];
  k.flat(hair, BLUE);
  k.black(...hair);
  // the shine follows the comb
  k.strands([[66, -76], [40, -98], [-10, -108], [-60, -92]], [[-34, -62], [-52, -60], [-70, -52], [-90, -38]], { n: 7, t0: 0.12, t1: 0.86, ragged: 0.16, w: 7, white: true });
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
  alt: "A worn retro comic trading card, number 10: Heidi, a big, bulky woman with short black hair swept back, in a blue wrestling singlet, champion's belt and red boots. She holds a bending barbell over her head with one hand, the other fist on her hip, and grins. She says: Isa pa!",
  crops: { face: [325, 243, 170], tint: [290, 600, 84], cyan: [300, 470, 84], line: [366, 260, 84], solid: [440, 520, 110], overprint: [60, 90, 200] },
  draw(k) {
    stage(k);
    pair(k, GRIP, () =>
      k.within((both) => {
        both((c) => {
          c.translate(104, 166);
          c.scale(0.74, 0.74);
          c.translate(-96, -251);
        });
        plates(k);
      }));
    bar(k);
    pair(k, MID, () => leg(k));
    chest(k);
    raised(k);
    k.within((both) => {
      both((c) => {
        c.translate(GRIP, 150);
        c.scale(0.7, 0.7);
        c.translate(-176, -250);
      });
      fist(k);
    });
    resting(k);
    suit(k);
    hipFist(k);
    k.within((both) => {
      both((c) => {
        c.translate(402, 284);
        c.rotate((4 * Math.PI) / 180);
        c.scale(0.5, 0.5);
      });
      head(k);
    });
    sweat(k, [[366, 214, 232, 0.95], [384, 202, 254, 0.8], [470, 250, -24, 0.95]]);
    bubble(k, [
      [[690, 292], [668, 262], [604, 251], [544, 262], [518, 290], [522, 304]],
      [[522, 304], [500, 316], [466, 318]],
      [[466, 318], [506, 330], [544, 324]],
      [[544, 324], [606, 336], [668, 324], [690, 292]],
    ], [["ISA PA!", 605, 281, 26]]);
    number(k, "10");
    title(k, "HEIDI", BLUE, YELLOW);
  },
};
