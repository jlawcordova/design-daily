// No. 15: Vela, a werewolf. The moon is full around the 15th night of a lunar
// month, which is why he got this number and that grin.
//
// Drawn with a pen, like Chef. The proportions were measured off the reference
// cards: how wide a neck is against a face, where it leaves the jaw, how many
// faces fit across the shoulders. Then the skin is left alone. A reference
// shoulder has one bundle of strokes on it, not seven.
//
// "Near" is the side turned to us (the right of the card), "far" the other one.
import { curve, rnd, type Ink, type Inker, type Outline, type Pt } from "../ink.ts";
import { FLESH, PANEL, PAPER, RED, YELLOW, bubble, circle, number, rain, title, type Card } from "../kit.ts";

const NIGHT: Ink = [100, 100, 0];
const SHINE: Ink = [100, 0, 0]; // solid cyan: a blue with no dots in it
const EAR: Ink = [0, 50, 50];

type P = [number, number];

/** A contour: one pressure all the way, a little less where it starts and ends. */
const line = (w: number, ...pts: P[]): Pt[] => pts.map((p, i) => [p[0], p[1], i === 0 || i === pts.length - 1 ? w * 0.8 : w] as Pt);
/** A mark inside a shape: it starts and ends on nothing. */
const flick = (w: number, ...pts: P[]): Pt[] => pts.map((p, i) => [p[0], p[1], i === 0 || i === pts.length - 1 ? 0 : w] as Pt);
/** Starts firm, and lets go. */
const tail = (w: number, ...pts: P[]): Pt[] => pts.map((p, i) => [p[0], p[1], i === pts.length - 1 ? 0 : w * (1 - (0.3 * i) / pts.length)] as Pt);
const mix = (a: P, b: P, q: number): P => [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q];

const BODY = 6.9, FACE = 5.6, INNER = 4.2, HATCH = 2.5;

// --- background ------------------------------------------------------------

/** One flat colour. The lines growing in from the frame do the rest. */
function background(k: Inker) {
  k.flat(PANEL, NIGHT);
  const w = 3.4;
  rain(k, 700, 330, { n: 6, len: 78, dx: 0, dy: 14, deg: 205, w });
  rain(k, 50, 300, { n: 6, len: 74, dx: 0, dy: 14, deg: 205, flip: true, w });
  rain(k, 60, 800, { n: 7, len: 104, dx: 14, dy: 0, deg: 112, flip: true, w });
  rain(k, 606, 800, { n: 7, len: 96, dx: 14, dy: 0, deg: 68, flip: true, w });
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

const DOME: P[] = [[292, 214], [306, 178], [343, 156], [396, 150], [443, 163], [479, 199], [496, 252], [492, 309], [470, 353], [448, 378]];
const HAIRLINE: P[] = [[422, 214], [392, 202], [350, 199], [316, 202], [292, 214]];
const TEMPLE: P[] = [[422, 214], [430, 254], [437, 290], [439, 322], [441, 342]];

/** How far up a lock its light starts and stops. The same distance on every lock, so together they make one ring. */
const ring = (from: P, tip: P, to: P, root: number): [number, number] => {
  const len = Math.hypot(tip[0] - (from[0] + to[0]) / 2, tip[1] - (from[1] + to[1]) / 2);
  return [(root + 4) / len, (root + 72) / len];
};
const lock = (k: Inker, from: P, tip: P, to: P, bend: number, root = 12) => spike(k, from, tip, to, { bend, dark: ring(from, tip, to, root) });

function hairBack(k: Inker) {
  const mass: Outline = [DOME, [DOME.at(-1)!, [430, 380], [400, 300]], [[400, 300], DOME[0]!]];
  k.flat(mass, SHINE);
  k.black(...mass);
  lock(k, [352, 170], [415, 65], [408, 164], 0.05);
  lock(k, [402, 164], [490, 74], [450, 178], 0.05);
  lock(k, [468, 330], [532, 412], [444, 372], -0.06);
  lock(k, [484, 292], [590, 358], [462, 356], -0.06);
  lock(k, [440, 176], [572, 112], [482, 222], 0.07);
  lock(k, [486, 244], [616, 280], [484, 318], -0.05);
  lock(k, [474, 200], [608, 190], [494, 272], 0.05);
}

function hairFront(k: Inker) {
  // solid at the roots, all the way round the face
  const cap: Outline = [HAIRLINE, DOME.slice(0, 9), [DOME[8]!, TEMPLE.at(-1)!], [...TEMPLE].reverse()];
  k.flat(cap, SHINE, false);
  k.black(...cap);
  // cover the joins, or paper shows where the plates don't line up
  const low: P[] = [...HAIRLINE.slice(0, -1).map(([x, y]) => [x, y + 2] as P), [299, 211]];
  k.stroke(line(8, ...low), { ink: SHINE });
  k.stroke(line(9, ...low));
  k.stroke(line(9, ...TEMPLE.map(([x, y]) => [x + 5, y] as P)), { ink: SHINE });
  k.stroke(line(5, ...TEMPLE));
  const nape: Outline = [[[437, 326], [440, 341]], [[440, 341], [449, 366]], [[449, 366], [464, 368], [478, 340]], [[478, 340], [437, 326]]];
  k.flat(nape, SHINE);
  k.black(...nape);
  k.stroke([[439, 336, 3], [444, 350, 5], [450, 368, 5]]);
  k.feather([[424, 224], [431, 256], [437, 290], [439, 318], [441, 338]], { deg: 158, len: 14, n: 13, w: 2.2, vary: 0.5, to: 0.62 });
  // the fringe: a few loose bundles of hair, no two alike, with forehead between them
  const tuft = (a: P, b: P, tip: P, n: number, bow: number) => {
    for (let i = 0; i < n; i++) {
      const s = n === 1 ? 0.5 : i / (n - 1), p = mix(a, b, s), len = 0.7 + rnd() * 0.36;
      const q: P = [p[0] + (tip[0] + (s - 0.5) * 9 - p[0]) * len, p[1] + (tip[1] - p[1]) * len];
      const dx = q[0] - p[0], dy = q[1] - p[1];
      const c: P = [p[0] + dx * 0.45 - dy * bow, p[1] + dy * 0.45 + dx * bow];
      // blue under each strand, or black over skin prints brown next to the rest of the hair
      k.stroke([[p[0], p[1] - 3, 4], [c[0], c[1], 2.8], [q[0], q[1], 0]], { ink: SHINE });
      k.stroke([[p[0], p[1] - 3, 4.6], [c[0], c[1], 3.6], [q[0], q[1], 0]]);
    }
  };
  tuft([295, 212], [313, 203], [300, 247], 5, 0.1);
  tuft([318, 202], [328, 200], [330, 226], 3, 0.1);
  tuft([342, 199], [374, 200], [350, 258], 8, 0.12);
  tuft([378, 201], [386, 202], [378, 230], 2, 0.1);
  tuft([396, 204], [428, 224], [420, 272], 8, 0.08);
  const chip: Outline = [[[418, 222], [420, 246], [426, 264]], [[426, 264], [436, 268], [430, 226]], [[430, 226], [418, 222]]];
  k.flat(chip, SHINE);
  k.black(...chip);

  lock(k, [294, 211], [322, 106], [343, 199], 0.04, 24);
  lock(k, [411, 210], [514, 82], [446, 236], 0.07, 28);
  lock(k, [335, 203], [381, 57], [388, 201], 0.05, 28);
  lock(k, [377, 203], [451, 60], [424, 214], 0.06, 28);
}

// --- ears ------------------------------------------------------------------

function farEar(k: Inker) {
  const o: Outline = [[[300, 200], [286, 148], [284, 88]], [[284, 88], [320, 125], [352, 172]], [[352, 172], [300, 200]]];
  k.flat(o, SHINE);
  k.black(...o);
  k.flat([[[306, 184], [295, 150], [294, 112]], [[294, 112], [308, 130], [318, 152]], [[318, 152], [306, 184]]], EAR);
}

function nearEar(k: Inker) {
  const o: Outline = [[[436, 246], [464, 186], [521, 129]], [[521, 129], [532, 197], [492, 300]], [[492, 300], [462, 286], [436, 246]]];
  k.flat(o, SHINE);
  k.black(...o);
  for (const run of o) k.stroke(line(3, ...(run as P[])));
  // light on the back of the rim
  k.strands([[524, 156], [523, 202], [494, 280]], [[517, 164], [515, 204], [488, 274]], { n: 3, t0: 0.12, t1: 0.9, ragged: 0.12, w: 2.4, white: true });
  const inside: Outline = [[[450, 244], [474, 199], [511, 155]], [[511, 155], [512, 203], [482, 278]], [[482, 278], [464, 268], [450, 244]]];
  k.flat(inside, EAR);
  k.clip(inside, () => k.feather([[448, 242], [464, 270], [484, 282]], { deg: -62, len: 62, n: 9, w: 3.4, vary: 0.5, fan: 14 }));
}

// --- face ------------------------------------------------------------------

function face(k: Inker) {
  const far: P[] = [[302, 196], [291, 226], [287, 254], [293, 278], [285, 306], [289, 338], [297, 366], [308, 390], [324, 406]];
  const near: P[] = [[372, 410], [402, 394], [431, 368], [446, 339], [450, 311]];
  k.flat([[...far, [340, 413], [356, 414], ...near], [near.at(-1)!, [440, 200], [370, 180], far[0]!]], FLESH);
  k.stroke([[302, 196, 3], [291, 226, FACE], [287, 254, FACE], [293, 278, FACE * 0.8], [285, 306, FACE], [289, 338, FACE], [297, 366, FACE * 1.05], [308, 390, FACE * 1.1], [324, 406, FACE * 1.15], [340, 413, FACE * 1.2], [356, 414, FACE * 1.2], [372, 410, FACE * 1.2], [402, 394, FACE * 1.15], [431, 368, FACE * 1.1], [446, 339, FACE], [450, 314, 4]]);

  // Three marks make a nose. None of the reference cards draws the bridge.
  k.stroke([[322, 324, 0], [318, 331, 3], [321, 338, 3.4], [328, 340, 0]]);
  k.black([[328, 342], [337, 339], [346, 341]], [[346, 341], [337, 345.5], [328, 342]]);
  k.stroke([[350, 318, 0], [359, 327, 4], [357, 337, 4.4], [348, 341, 0]]);

  eyes(k);
  mouth(k);
  k.strokes(flick(3.2, [429, 304], [420, 324], [408, 342]), flick(3.6, [432, 311], [425, 327], [414, 344]), flick(2.8, [432, 322], [427, 334], [420, 344]));
}

function eyes(k: Inker) {
  // A heavy lid, a yellow iris half hidden under it, a wedge of white behind.
  const near: Outline = [[[359, 290], [369, 284.5], [384, 282], [399, 283.5], [409, 288.5]], [[409, 288.5], [397, 293.5], [379, 295], [359, 290]]];
  const far: Outline = [[[297, 287], [304, 283], [314, 282.2], [323, 285], [330, 290]], [[330, 290], [318, 294], [306, 292.5], [297, 287]]];
  for (const [eye, x, y, r] of [[near, 377, 285.4, 8.4], [far, 309, 285, 7.4]] as const) {
    k.flat(eye, PAPER);
    k.clip(eye, () => {
      k.black(...circle(x, y, r + 2.2, 14));
      k.flat(circle(x, y, r, 14), YELLOW);
      k.black(...circle(x - 0.4, y + 0.8, 3.7, 10));
    });
  }
  k.stroke([[351, 296, 0], [359, 289, 4.6], [369, 282, 8], [385, 279, 9.4], [401, 281.5, 7.4], [420, 292, 0]]);
  k.stroke([[337, 296, 0], [330, 289, 4.4], [323, 282.5, 7.4], [312, 279, 8.4], [302, 281, 6.4], [293, 287, 1.4]]);
  k.stroke(flick(2.6, [370, 300], [382, 302], [395, 298]));
  // the brows are solid and sit close: low at the nose, high outside
  k.stroke([[348, 276, 5], [358, 272, 9.6], [380, 264, 12], [403, 258.5, 10], [420, 260, 5.4], [433, 267, 0]]);
  k.stroke([[337, 276, 4.8], [329, 271.5, 9.4], [316, 265, 10.4], [303, 261, 7.6], [292, 263, 2.4]]);
  k.stroke(flick(3, [342, 281], [345, 288], [343, 297]));
}

function mouth(k: Inker) {
  // the grin goes up on one side, and shows a fang at each end
  const o: Outline = [[[312, 358], [320, 363], [337, 366.5], [356, 363], [377, 349]], [[377, 349], [361, 372], [340, 380], [323, 374], [312, 358]]];
  k.flat(o, PAPER);
  k.black([[377, 349], [366, 358], [357, 362]], [[357, 362], [358, 372]], [[358, 372], [368, 362], [377, 349]]);
  k.stroke([[304, 352, 0], [312, 358, 4], [320, 363, 4.4], [337, 366.5, 4.6], [356, 363, 4.8], [374, 351, 4.4], [383, 341, 0]]);
  k.stroke([[314, 361, 2.4], [323, 374, 4], [340, 380, 4.8], [361, 372, 4], [375, 352, 2]]);
  k.stroke([[333, 366, 1.8], [333.5, 378, 1.4]]);
  k.stroke([[343, 366, 1.8], [343.5, 379, 1.4]]);
  const fang = (x: number, y: number, s: number): Outline => [[[x - 6 * s, y], [x - 3.4 * s, y + 10 * s], [x - 1 * s, y + 20 * s]], [[x - 1 * s, y + 20 * s], [x + 3.4 * s, y + 10 * s], [x + 5.4 * s, y - 1]], [[x + 5.4 * s, y - 1], [x - 6 * s, y]]];
  for (const f of [fang(324, 363.5, 0.94), fang(357, 362, 1)]) {
    k.flat(f, PAPER);
    k.stroke(f[0]!.map((p, i) => [p[0], p[1], [2.8, 2.6, 0.8][i]!] as Pt));
    k.stroke(f[1]!.map((p, i) => [p[0], p[1], [0.8, 2.6, 2.8][i]!] as Pt));
  }
  k.stroke([[304, 352, 0], [312, 358, 4], [320, 363, 4.6], [337, 366, 4.8], [356, 362.5, 5], [374, 351, 4.4], [383, 341, 0]]);
  k.stroke(flick(3.6, [329, 391], [343, 394], [357, 389]));
  k.stroke(flick(3, [381, 331], [391, 339], [394, 352]));
}

// --- body ------------------------------------------------------------------

const NECK_FAR: P[] = [[333, 402], [331, 414], [319, 428], [296, 441], [255, 458], [212, 474]];
const ARM_FAR: P[] = [[182, 489], [160, 518], [149, 556], [150, 600], [145, 642], [136, 684], [134, 716], [143, 742], [160, 754], [184, 758]];
const NECK_NEAR: P[] = [[451, 360], [448, 390], [456, 412], [480, 431], [520, 448], [556, 461]];
const ARM_NEAR: P[] = [[590, 477], [612, 508], [619, 546], [615, 588], [622, 628], [634, 668], [641, 702], [636, 730], [620, 745], [598, 750]];
const UNDER_LOWER: P[] = [[228, 761], [290, 753], [356, 741], [420, 729], [462, 723]];
const UNDER_TOP: P[] = [[568, 752], [520, 743], [460, 723], [400, 698], [345, 671]];
const OVER_TOP: P[] = [[345, 613], [395, 626], [450, 637], [500, 650], [526, 662]];

function torso(k: Inker) {
  // Both arms and the trunk in one silhouette. There has to be background
  // between the elbows and the waist, or the lower arm reads as a belly.
  k.flat([
    [...NECK_FAR, ...ARM_FAR, [228, 761], [240, 760]],
    [[240, 760], [248, 780], [252, 812]],
    [[252, 812], [517, 812]],
    [[517, 812], [522, 772], [530, 745]],
    [[530, 745], [568, 752], ...[...ARM_NEAR].reverse(), ...[...NECK_NEAR].reverse()],
    [NECK_NEAR[0]!, [466, 330], [400, 330], NECK_FAR[0]!],
  ], FLESH);
  k.stroke(line(BODY * 0.92, [240, 760], [248, 780], [252, 806]));
  k.stroke(line(BODY * 0.92, [531, 744], [522, 772], [518, 806]));

  // the cord of the neck, from behind the ear down to the notch
  k.stroke([[441, 392, 0], [422, 432, INNER], [399, 463, INNER * 1.15], [383, 481, INNER]]);
  k.stroke(flick(INNER * 0.8, [343, 446], [350, 466], [359, 480]));
  k.stroke(tail(INNER * 1.1, [385, 488], [420, 475], [468, 470], [526, 466]));
  k.stroke(tail(INNER * 1.1, [355, 489], [318, 481], [274, 482], [228, 488]));
  k.drybrush([[428, 400], [418, 418], [404, 438]], { n: 5, w: HATCH, gap: 5 });

  // where the arms fold over the chest, one pec, the breastbone. That's all.
  k.stroke([[518, 506, 0], [532, 544, INNER], [535, 588, INNER * 1.2], [528, 630, INNER * 1.1], [523, 660, INNER]]);
  k.stroke([[227, 510, 0], [237, 532, INNER * 0.9], [242, 557, 0]]);
  k.stroke([[531, 598, INNER], [510, 620, INNER], [474, 631, 0]]);
  k.stroke(flick(INNER * 0.8, [368, 560], [365, 588], [367, 616]));
  k.drybrush([[582, 508], [595, 540], [599, 580]], { n: 4, w: HATCH, gap: 4.8, rag: 0.24 });
  k.drybrush([[186, 508], [173, 538], [168, 574]], { n: 4, w: HATCH, gap: 4.8, rag: 0.24 });

  necklace(k);
}

/** On both cards, so you know who it is. It hangs from behind the neck. */
function necklace(k: Inker) {
  k.stroke([[330, 416, 3.2], [335, 460, 3.2], [350, 506, 3.2], [363, 529, 3.2]]);
  k.stroke([[452, 404, 3.2], [444, 446, 3.2], [416, 492, 3.2], [376, 529, 3.2]]);
  const bone: Outline = [[[355, 542], [345, 546], [338, 538], [344, 532], [339, 525], [347, 519], [355, 526], [383, 528], [392, 522], [400, 528], [394, 535], [399, 542], [390, 548], [382, 542]]];
  k.flat(bone, YELLOW);
  k.stroke(bone[0]!.map((p) => [p[0], p[1], 4.4] as Pt), { closed: true });
}

// --- arms ------------------------------------------------------------------

function arms(k: Inker) {
  // the shadow both arms throw on the belly
  k.black(
    [[242, 760], [290, 753], [356, 741], [420, 729], [462, 723]],
    [[462, 723], [500, 737], [531, 746]],
    [[531, 746], [525, 766]],
    [[525, 766], [474, 752], [420, 752], [350, 762], [290, 773], [247, 777]],
    [[247, 777], [242, 760]],
  );

  // the far arm: outline, elbow, and the forearm that goes under the other one
  k.stroke([[333, 402, 4], ...[...NECK_FAR.slice(1), ...ARM_FAR, ...UNDER_LOWER].map((p) => [p[0], p[1], BODY] as Pt)]);
  k.stroke(flick(INNER, [166, 692], [198, 702], [230, 694]));
  k.drybrush([[212, 740], [246, 737], [284, 729]], { n: 4, w: HATCH, gap: 5 });
  const cast: Outline = [[[268, 668], [306, 672], [345, 668]], [[345, 668], [400, 696], [462, 724]], [[462, 724], [410, 722], [350, 709], [306, 690], [268, 668]]];
  k.black(...cast);

  // the near arm lies on top of it
  k.flat([OVER_TOP, [[526, 662], [560, 676], [606, 700], [622, 730]], [[622, 730], [606, 746], ...UNDER_TOP], [[345, 671], [345, 613]]], FLESH);
  k.stroke([[451, 360, 4], ...[...NECK_NEAR.slice(1), ...ARM_NEAR, ...UNDER_TOP].map((p) => [p[0], p[1], BODY] as Pt)]);
  k.stroke([...OVER_TOP.map((p) => [p[0], p[1], BODY * 0.92] as Pt), [550, 677, INNER], [580, 679, 0]]);
  k.stroke(flick(INNER, [496, 677], [536, 688], [576, 709]));
  k.drybrush([[506, 722], [540, 730], [576, 732]], { n: 4, w: HATCH, gap: 5 });

  hand(k);
  fur(k);
}

/** Fur from the middle of the forearm to the wrist: short strokes, lying toward the hand. */
function fur(k: Inker) {
  const top: P[] = [[490, 647], [450, 637], [395, 626], [350, 614]], bottom: P[] = [[494, 735], [460, 723], [400, 698], [346, 671]];
  const along = (c: P[], s: number): P => {
    const f = Math.max(0, Math.min(0.9999, s)) * (c.length - 1), i = Math.floor(f);
    return s > 1 ? mix(c.at(-2)!, c.at(-1)!, 1 + (s - 1) * 3) : s < 0 ? mix(c[0]!, c[1]!, s * 3) : mix(c[i]!, c[i + 1]!, f - i);
  };
  const at = (s: number, t: number) => mix(along(top, s), along(bottom, s), t);
  // blue underneath, torn at both ends so no edge of it is straight
  const torn = (s0: number, s1: number): P[] => Array.from({ length: 13 }, (_, i) => at(i % 2 ? s0 : s1 + rnd() * 0.05, i / 12));
  const left = torn(0.09, 0.16), right = torn(1.12, 0.98);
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
  // tufts break the top edge, or the fur is a sleeve
  for (let c = 0; c < 9; c++) {
    const s = 0.06 + c * 0.105 + (rnd() - 0.5) * 0.04, up = 15 + rnd() * 7;
    for (let h = 0; h < 4; h++) {
      const [x, y] = at(s + h * 0.022, 0.03);
      k.stroke([[x, y + 3, 4.4], [x - 10, y - up * 0.42, 3.4], [x - 22 - h * 2, y - up * (1 - h * 0.22), 0]]);
    }
  }
}

/** The hand holds the far arm: the fingers go round it, and the claws stay on it. */
function hand(k: Inker) {
  // little finger first, so each lies over the next
  digit(k, [[284, 655], [232, 655], [202, 670]], 20, 21);
  digit(k, [[278, 636], [218, 632], [184, 646]], 22, 23);
  digit(k, [[278, 614], [216, 606], [178, 618]], 23, 24);
  digit(k, [[290, 594], [232, 583], [190, 590]], 22, 23);

  const back: Outline = [[[350, 610], [322, 600], [300, 591], [284, 584]], [[284, 584], [272, 600], [266, 628], [276, 664]], [[276, 664], [306, 673], [350, 673]], [[350, 673], [350, 610]]];
  k.flat(back, FLESH);
  k.stroke([[276, 665, 4], [306, 673, BODY * 0.85], [345, 672, BODY * 0.85]]);
  // knuckles, the webs between them, and the cords running back to the wrist
  for (const [x, y] of [[286, 592], [276, 613], [274, 634], [281, 654]] as const) k.stroke(flick(3, [x + 4, y - 8], [x - 1, y - 1], [x + 3, y + 7]));
  for (const [x, y] of [[270, 600], [262, 622], [264, 645]] as const) k.stroke([[x - 8, y - 1.6, 3], [x, y - 1, 4.4], [x + 10, y, 3.8], [x + 28, y + 3, 0]]);
  k.stroke(flick(2.6, [300, 606], [316, 612], [334, 618]));
  k.stroke(flick(2.6, [294, 632], [314, 634], [334, 638]));

  // the thumb lies along the top
  digit(k, [[350, 626], [320, 595], [288, 576], [258, 573]], 25, 21, true);
}

/** One finger along its centre line, from the knuckle to the claw. The joints are wider than what's between them. */
function digit(k: Inker, spine: P[], w: number, nail: number, thumb = false) {
  const c = curve(spine), at = (t: number) => {
    const i = Math.min(c.length - 2, Math.floor(t * (c.length - 1))), a = c[i]!, b = c[i + 1]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return { x: a[0], y: a[1], dx: (b[0] - a[0]) / l, dy: (b[1] - a[1]) / l };
  };
  // everything points left, so (dy, -dx) is down the page
  const off = (t: number, s: number): P => { const p = at(t); return [p.x + p.dy * s * (w / 2), p.y - p.dx * s * (w / 2)]; };
  const e = at(0.97), h = w * 0.33;
  const tip: P = [e.x + e.dx * nail, e.y + e.dy * nail + 5];
  const up: P = [e.x - e.dy * -h, e.y + e.dx * h], down: P = [e.x + e.dy * h, e.y - e.dx * h];
  const claw: Outline = [[up, [(up[0] + tip[0]) / 2, (up[1] + tip[1]) / 2 - 4], tip], [tip, [(down[0] + tip[0]) / 2 + 2, (down[1] + tip[1]) / 2 - 0.5], down], [down, up]];
  k.flat(claw, PAPER);
  k.stroke(claw[0]!.map((p, i) => [p[0], p[1], [3.6, 4, 1.4][i]!] as Pt));
  k.stroke(claw[1]!.map((p, i) => [p[0], p[1], [1.4, 4, 3.6][i]!] as Pt));

  const T = [0, 0.24, 0.46, 0.66, 0.82, 0.95], W = thumb ? [1.3, 1.08, 1, 0.9, 0.96, 0.78] : [1.02, 0.94, 1.08, 0.92, 0.96, 0.76];
  const a = T.map((t, i) => off(t, -W[i]!)), b = T.map((t, i) => off(t, W[i]!));
  k.flat([[...a, off(0.995, 0), ...[...b].reverse()], [b[0]!, a[0]!]], FLESH);
  const n = 4.6;
  k.stroke([...a.map((p, i) => [p[0], p[1], i ? n : n * 0.6] as Pt), [...off(0.995, 0), n * 0.85] as Pt, ...[...b].reverse().map((p, i) => [p[0], p[1], i === 5 ? (thumb ? 0 : n * 0.6) : n * 1.08] as Pt)]);
  k.stroke(flick(2.8, off(0.45, -0.6), off(0.42, 0), off(0.46, 0.5)));
  if (!thumb) k.stroke(flick(2.2, off(0.78, -0.5), off(0.755, 0), off(0.79, 0.4)));
}

// ---------------------------------------------------------------------------

export const vela: Card = {
  id: "vela",
  name: "Vela",
  alt: "A worn retro comic trading card, number 15: Vela, a werewolf bare-chested with a bone necklace, with spiky blue-black hair, pointed ears, half-shut yellow eyes, claws and one furry forearm, arms crossed and grinning with fangs. He says: Awoo.",
  crops: { face: [262, 262, 220], tint: [284, 340, 84], cyan: [345, 110, 84], line: [372, 235, 84], solid: [500, 292, 110], overprint: [100, 590, 220] },
  creep: 0.45,
  soft: 0.85,
  black: 0.5,
  grain: 0.6,
  draw(k) {
    background(k);
    farEar(k);
    hairBack(k);
    torso(k);
    // the jaw's shadow: deepest under the chin, gone at the corner
    k.black([[330, 402], [360, 404], [400, 384], [447, 344]], [[447, 344], [434, 376], [409, 400], [383, 421], [358, 430], [341, 425], [331, 412]], [[331, 412], [330, 402]]);
    arms(k);
    face(k);
    hairFront(k);
    nearEar(k);
    bubble(k, [
      [[236, 140], [246, 112], [222, 82], [158, 70], [94, 82], [66, 114], [88, 148], [152, 160], [196, 155]],
      [[196, 155], [218, 180], [246, 200]],
      [[246, 200], [240, 170], [236, 140]],
    ], [["AWOO.", 158, 99, 30]], 5);
    number(k, "15", 5.4);
    title(k, "VELA", RED, YELLOW);
  },
};
