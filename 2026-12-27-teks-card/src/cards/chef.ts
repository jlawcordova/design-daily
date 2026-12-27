// No. 86: Chef. In a kitchen, "86" means a dish has run out, and that's exactly
// what he's saying: "Ubos na!"
//
// The jacket is the costume that makes him: dark denim, a pale front panel, big
// turned-back cuffs. Dark cloth can't have black folds, so its folds are shine
// and its seams are orange thread.
import { curve, type Ink, type Inker, type Outline, type Pt } from "../ink.ts";
import { BLUE, LIP, PANEL, PAPER, RED, SHADE, SKIN, YELLOW, bubble, circle, number, title, type Card } from "../kit.ts";
import { fist } from "./heidi.ts";

const MINT: Ink = [50, 0, 25];
const MINT_PALE: Ink = [25, 0, 25];
const DENIM: Ink = [100, 50, 50];
const CHAMBRAY: Ink = [50, 25, 0];
const THREAD: Ink = [0, 50, 100];
const WOOD: Ink = [0, 50, 100];
const NOSE: Ink = [0, 50, 50];
const SKIN_SHADE: Ink = [0, 50, 75];

/** A row of stitches, in the colour plates only, a little inside a seam. */
function stitch(k: Inker, pts: Pt[], ink: Ink = THREAD) {
  const line = curve(pts, false, 3);
  let run: Pt[] = [], d = 0;
  for (let i = 1; i < line.length; i++) {
    const [x, y] = line[i]!, [px, py] = line[i - 1]!;
    d += Math.hypot(x - px, y - py);
    if (d % 13 < 8) run.push([x, y, 2.8]);
    else {
      if (run.length > 1) k.stroke(run, { ink, rough: 0 });
      run = [];
    }
  }
}

// --- background ------------------------------------------------------------

/** Kitchen tiles, two tints of one ink so they stay behind him. */
function tiles(k: Inker) {
  k.flat(PANEL, MINT);
  const s = 76;
  for (let j = 0; j < 11; j++)
    for (let i = j % 2; i < 9; i += 2) {
      const x = 52 + i * s - 19, y = 52 + j * s - 10;
      k.flat([[[x, y], [x + s, y]], [[x + s, y], [x + s, y + s]], [[x + s, y + s], [x, y + s]], [[x, y + s], [x, y]]], MINT_PALE);
    }
}

// --- jacket ----------------------------------------------------------------

function jacket(k: Inker) {
  const o: Outline = [
    [[326, 462], [262, 482], [192, 510], [140, 578], [110, 668], [100, 750], [108, 830]],
    [[108, 830], [654, 830]],
    [[654, 830], [662, 760], [652, 676], [624, 588], [574, 514], [506, 484], [442, 462]],
    [[442, 462], [326, 462]],
  ];
  k.flat(o, DENIM);

  // the pale front panel
  const panel: Outline = [[[318, 478], [306, 560], [312, 660], [306, 830]], [[306, 830], [442, 830]], [[442, 830], [448, 660], [444, 560], [428, 478]], [[428, 478], [318, 478]]];
  k.flat(panel, CHAMBRAY);
  k.stroke([[318, 484, 5], [306, 560, 6], [312, 660, 6], [306, 830, 6]]);
  k.stroke([[428, 484, 5], [444, 560, 6], [448, 660, 6], [442, 830, 6]]);
  stitch(k, [[329, 500], [317, 562], [323, 660], [317, 800]]);
  stitch(k, [[421, 500], [433, 562], [437, 660], [431, 800]]);
  k.stroke([[352, 566, 0], [366, 600, 4], [364, 640, 0]]);
  k.stroke([[338, 590, 0], [346, 622, 4], [340, 656, 0]]);

  // shoulders and side, where the light doesn't get
  const far: Outline = [[[520, 830], [534, 740], [546, 660], [536, 590], [518, 556]], [[518, 556], [556, 596], [586, 660], [600, 700]], [[600, 700], [600, 830]], [[600, 830], [520, 830]]];
  k.black(...far);
  k.feather([[522, 566], [540, 620], [544, 680]], { deg: 186, len: 34, n: 8, w: 10, vary: 0.4 });
  const near: Outline = [[[250, 830], [244, 740], [232, 660], [238, 596], [252, 552]], [[252, 552], [214, 606], [192, 660], [196, 700]], [[196, 700], [200, 830]], [[200, 830], [250, 830]]];
  k.black(...near);
  k.feather([[250, 562], [236, 610], [234, 664]], { deg: -6, len: 30, n: 7, w: 9, vary: 0.4 });

  // seams, and light catching the tops of the sleeves
  k.stroke([[262, 482, 4], [226, 520, 5], [216, 570, 4], [222, 604, 0]]);
  k.stroke([[506, 484, 4], [540, 520, 5], [552, 566, 4], [548, 596, 0]]);
  stitch(k, [[253, 496], [217, 528], [206, 574]]);
  stitch(k, [[516, 498], [551, 530], [563, 574]]);
  for (const pts of [
    [[182, 540], [150, 590], [134, 640], [138, 650], [160, 606], [190, 556], [182, 540]],
    [[590, 556], [618, 606], [632, 656], [626, 660], [604, 616], [584, 572], [590, 556]],
  ] as Pt[][]) k.flat([pts], CHAMBRAY);
  k.stroke([[326, 462, 6], [262, 482, 9], [192, 510, 10], [140, 578, 11], [110, 668, 11], [100, 750, 10], [108, 830, 9]]);
  k.stroke([[442, 462, 6], [506, 484, 9], [574, 514, 10], [624, 588, 11], [652, 676, 11], [662, 760, 10], [654, 830, 9]]);

  // breast pocket
  const welt: Outline = [[[540, 590], [612, 608]], [[612, 608], [609, 628]], [[609, 628], [537, 610]], [[537, 610], [540, 590]]];
  k.flat(welt, CHAMBRAY);
  for (const run of welt) k.stroke(run.map((p) => [p[0], p[1], 5] as Pt));

  for (const [x, y] of [[276, 540], [274, 606], [402, 540], [406, 606]] as const) knot(k, x, y);
}

/** A cloth knot button. */
function knot(k: Inker, x: number, y: number) {
  const o = circle(x, y, 10, 12);
  k.flat(o, CHAMBRAY);
  k.stroke(o[0]!.map((p) => [p[0], p[1], 5] as Pt), { closed: true });
  k.stroke([[x - 5, y + 2, 0], [x + 1, y - 1, 3.4], [x + 5, y - 4, 0]]);
  k.stroke([[x - 1, y + 6, 0], [x + 4, y + 3, 3], [x + 6, y, 0]]);
}

function collar(k: Inker) {
  const skin: Outline = [[[328, 396], [326, 446], [350, 486], [378, 514]], [[378, 514], [410, 484], [434, 444], [432, 396]], [[432, 396], [328, 396]]];
  k.flat(skin, SKIN);
  k.flat([[[328, 396], [328, 440], [352, 462], [388, 470], [418, 462], [434, 444]], [[434, 444], [432, 396]], [[432, 396], [328, 396]]], SKIN_SHADE);
  k.stroke([[352, 474, 0], [364, 488, 4], [374, 506, 0]]);
  const l: Outline = [[[322, 432], [306, 470]], [[306, 470], [336, 506], [376, 534]], [[376, 534], [382, 506]], [[382, 506], [354, 480], [334, 436]], [[334, 436], [322, 432]]];
  const r: Outline = [[[440, 430], [456, 470]], [[456, 470], [424, 508], [378, 534]], [[378, 534], [374, 506]], [[374, 506], [406, 478], [428, 434]], [[428, 434], [440, 430]]];
  for (const o of [r, l]) {
    k.flat(o, CHAMBRAY);
    for (const run of o) k.stroke(run.map((p) => [p[0], p[1], 7] as Pt));
  }
  stitch(k, [[316, 470], [340, 496], [370, 518]]);
  stitch(k, [[447, 470], [420, 497], [388, 517]]);
}

function sleeves(k: Inker) {
  // forearms, coming in to the spoon
  const l: Outline = [[[176, 640], [240, 652], [330, 668]], [[330, 668], [300, 772]], [[300, 772], [210, 790], [122, 786]], [[122, 786], [100, 750], [120, 680], [176, 640]]];
  k.flat(l, DENIM);
  k.black([[122, 786], [210, 790], [300, 772]], [[300, 772], [308, 742]], [[308, 742], [220, 762], [150, 756], [116, 730]], [[116, 730], [104, 760], [122, 786]]);
  k.feather([[290, 748], [220, 762], [146, 754]], { deg: 276, len: 28, n: 8, w: 9, vary: 0.4 });
  k.stroke([[166, 650, 0], [192, 644, 8], [250, 654, 8], [330, 668, 6]]);
  k.stroke([[102, 756, 8], [122, 786, 10], [210, 790, 9], [300, 772, 7]]);
  k.flat([[[214, 668], [270, 680], [292, 688], [286, 696], [240, 688], [208, 678], [214, 668]]], CHAMBRAY);

  const r: Outline = [[[540, 660], [600, 676], [646, 700]], [[646, 700], [662, 760], [656, 830]], [[656, 830], [560, 830]], [[560, 830], [514, 768]], [[514, 768], [540, 660]]];
  k.flat(r, DENIM);
  k.black([[514, 768], [560, 830]], [[560, 830], [600, 830]], [[600, 830], [566, 780], [522, 742]], [[522, 742], [514, 768]]);
  k.feather([[532, 752], [566, 782], [590, 816]], { deg: -42, len: 26, n: 6, w: 9, vary: 0.4 });
  k.stroke([[540, 660, 6], [580, 666, 8], [612, 684, 6], [630, 704, 0]]);
  k.stroke([[514, 768, 7], [540, 798, 9], [564, 834, 9]]);
  k.flat([[[566, 688], [600, 704], [626, 732], [616, 734], [590, 714], [560, 700], [566, 688]]], CHAMBRAY);
}

/** A big turned-back cuff. `deg` points from the hand up the arm. */
function cuff(k: Inker, x: number, y: number, deg: number) {
  k.within((both) => {
    both((c) => {
      c.translate(x, y);
      c.rotate((deg * Math.PI) / 180);
    });
    const o: Outline = [[[-2, -48], [-8, 0], [-2, 48]], [[-2, 48], [66, 60]], [[66, 60], [60, 0], [66, -60]], [[66, -60], [-2, -48]]];
    k.flat(o, CHAMBRAY);
    k.clip(o, () => {
      k.black([[-10, 42], [30, 46], [70, 50]], [[70, 50], [70, 74]], [[70, 74], [-10, 60]], [[-10, 60], [-10, 42]]);
      k.feather([[2, 44], [30, 48], [62, 50]], { deg: 268, len: 26, n: 7, w: 7, vary: 0.4 });
      stitch(k, [[9, -56], [3, 0], [9, 56]]);
    });
    for (const run of o) k.stroke(run.map((p) => [p[0], p[1], 8] as Pt));
    k.stroke([[22, -36, 0], [34, -28, 4], [52, -32, 0]]);
  });
}

// --- the spoon -------------------------------------------------------------

const GRIP = { x: 432, y: 672, tilt: 20 };

/** A wooden rice paddle, held like a sword. Nothing left on it but a few grains. */
function sandok(k: Inker) {
  k.within((both) => {
    both((c) => {
      c.translate(GRIP.x, GRIP.y);
      c.rotate((GRIP.tilt * Math.PI) / 180);
    });
    const o: Outline = [
      [[-12, 180], [-11, -200], [-14, -258], [-40, -300], [-50, -352], [-42, -408], [-20, -438], [0, -442]],
      [[0, -442], [20, -438], [42, -408], [50, -352], [40, -300], [14, -258], [11, -200], [12, 180]],
      [[12, 180], [-12, 180]],
    ];
    k.flat(o, WOOD);
    k.clip(o, () => {
      k.stroke([[-36, -330, 0], [-22, -290, 6], [-7, -250, 5], [-5, -120, 5], [-5, 180, 5]], { ink: YELLOW, rough: 0 });
      const dark: Outline = [[[56, -440], [30, -400], [36, -350], [27, -300], [8, -256], [7, 180]], [[7, 180], [20, 180]], [[20, 180], [70, -300], [56, -440]]];
      k.black(...dark);
      k.feather([[32, -404], [36, -350], [27, -304]], { deg: 180, len: 24, n: 7, w: 8, vary: 0.4 });
      // grain
      k.stroke([[-36, -392, 0], [-39, -356, 3], [-33, -318, 0]]);
      k.stroke([[-8, -300, 0], [-3, -250, 3], [-4, -150, 0]]);
    });
    for (const run of o.slice(0, 2)) k.stroke(run.map((p) => [p[0], p[1], 7.5] as Pt));
    for (const [x, y, a] of [[-16, -384, 30], [4, -404, -40], [-4, -352, 80], [12, -372, 10], [-24, -340, -20]] as const) {
      const r = (a * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
      const at = (u: number, v: number): Pt => [x + u * c - v * s, y + u * s + v * c];
      const g: Outline = [[at(-10, 0), at(-4, -5), at(5, -4), at(10, 0), at(5, 5), at(-4, 5), at(-10, 0)]];
      k.flat(g, PAPER);
      k.stroke(g[0]!.map((p) => [p[0], p[1], 3] as Pt), { closed: true });
    }
  });
}

function hands(k: Inker) {
  const grip = (along: number, flip: boolean) =>
    k.within((both) => {
      both((c) => {
        const a = (GRIP.tilt * Math.PI) / 180;
        c.translate(GRIP.x - along * Math.sin(a), GRIP.y + along * Math.cos(a));
        c.rotate(((flip ? 90 : -90) + GRIP.tilt) * (Math.PI / 180));
        c.scale(flip ? -1.12 : 1.12, 1.12);
        c.translate(-176, -248);
      });
      fist(k);
    });
  grip(84, true);
  grip(0, false);
}

// --- head ------------------------------------------------------------------
// Drawn facing right around its own centre, then flipped.

function head(k: Inker) {
  const o: Outline = [
    [[70, -96], [80, -60], [74, -40], [88, -10], [93, 22], [84, 64], [62, 100]],
    [[62, 100], [28, 118], [-14, 110]],
    [[-14, 110], [-56, 82], [-80, 38], [-86, -6]],
    [[-86, -6], [-86, -90], [70, -96]],
  ];
  k.flat(o, SKIN);
  k.flat([[[-86, -6], [-80, 38], [-56, 82], [-14, 110]], [[-14, 110], [28, 118], [62, 100]], [[62, 100], [18, 106], [-30, 72], [-58, 34], [-66, -10]], [[-66, -10], [-86, -6]]], SKIN_SHADE);
  k.stroke([[76, -78, 5], [80, -60, 8], [74, -40, 7], [88, -10, 8], [93, 22, 9], [84, 64, 9], [62, 100, 10], [28, 118, 12], [-14, 110, 12], [-56, 82, 11], [-80, 38, 9], [-85, 8, 5]]);

  // short black sides under the hat
  const side: Outline = [[[-90, -92], [-104, -58], [-104, -26], [-92, 10]], [[-92, 10], [-80, -14], [-68, -20], [-62, 6]], [[-62, 6], [-52, -20], [-50, -52], [-40, -92]], [[-40, -92], [-90, -92]]];
  k.flat(side, BLUE);
  k.black(...side);
  k.strands([[-46, -86], [-54, -50], [-60, -18]], [[-90, -86], [-94, -50], [-94, -22]], { n: 7, t0: 0.2, t1: 0.75, ragged: 0.16, w: 5, white: true });

  const ear: Outline = [[[-66, -18], [-82, -34], [-100, -24], [-100, 4], [-88, 26], [-68, 22]], [[-68, 22], [-66, -18]]];
  k.flat(ear, SKIN);
  k.stroke([[-66, -20, 4], [-82, -34, 7], [-100, -24, 7], [-100, 4, 7], [-88, 26, 7], [-69, 22, 4]]);
  k.stroke([[-74, -18, 0], [-88, -16, 4.5], [-86, 0, 4], [-78, 10, 0]]);

  // eyes squeezed by the grin
  const near: Outline = [[[-14, -30], [2, -43], [20, -44], [38, -30]], [[38, -30], [14, -26], [-14, -30]]];
  const far: Outline = [[[50, -31], [57, -43], [66, -44], [72, -33]], [[72, -33], [61, -27], [50, -31]]];
  for (const [eye, x] of [[near, 18], [far, 61]] as const) {
    k.flat(eye, PAPER);
    k.clip(eye, () => {
      k.black(...circle(x, -35, 10, 12));
      k.stroke([[x - 4, -39, 4.4], [x - 3, -38.6, 4.4]], { white: true });
    });
  }
  k.stroke([[-24, -26, 0], [-12, -33, 6], [4, -45, 8], [20, -46, 9], [40, -29, 3]]);
  k.stroke([[48, -30, 3], [57, -45, 8], [67, -46, 7], [75, -35, 2]]);
  k.stroke([[-14, -27, 0], [12, -22, 5], [36, -26, 0]]);
  k.stroke([[52, -26, 0], [62, -22, 4], [73, -28, 0]]);
  // crow's feet, from laughing
  k.stroke([[-28, -34, 0], [-38, -40, 4], [-48, -42, 0]]);
  k.stroke([[-28, -26, 0], [-40, -26, 4], [-50, -22, 0]]);
  k.stroke([[-16, -12, 0], [4, -8, 3.6], [26, -12, 0]]);
  // brows like two more moustaches
  k.stroke([[-24, -54, 0], [-8, -70, 12], [16, -74, 16], [42, -60, 5]]);
  k.stroke([[52, -60, 5], [62, -71, 12], [73, -69, 9], [80, -58, 0]]);

  // a proper nose
  const nose: Outline = [[[52, -28], [62, -8], [76, 6], [74, 24], [58, 30], [40, 28], [32, 16], [40, 4]], [[40, 4], [52, -28]]];
  k.flat(nose, SKIN);
  k.flat([[[34, 22], [58, 24], [75, 16], [72, 26], [58, 30], [40, 28], [34, 22]]], NOSE);
  k.stroke([[52, -30, 0], [62, -8, 5], [76, 6, 7], [74, 24, 7], [58, 30, 5]]);
  k.stroke([[42, 2, 0], [32, 14, 6], [38, 27, 5], [48, 28, 0]]);

  // the grin, then the moustache over it
  const mouth: Outline = [[[-12, 48], [20, 52], [50, 52], [77, 44]], [[77, 44], [71, 70], [48, 87], [16, 84], [-12, 48]]];
  k.flat(mouth, PAPER);
  k.black(...mouth);
  k.clip(mouth, () => {
    k.stroke([[-10, 50, 10], [22, 59, 21], [50, 60, 22], [76, 48, 12]], { white: true });
    k.flat([[[8, 90], [24, 77], [44, 77], [60, 88]], [[60, 88], [8, 90]]], LIP);
  });
  k.stroke([[-24, 38, 0], [-13, 47, 6], [16, 84, 6], [48, 88, 6], [71, 70, 5], [78, 44, 4]]);
  k.stroke([[-24, 6, 0], [-40, 32, 6], [-34, 64, 0]]);

  const tash: Outline = [
    [[56, 30], [36, 24], [10, 32], [-12, 48], [-34, 46]],
    [[-34, 46], [-24, 62], [2, 64], [32, 54], [56, 50]],
    [[56, 50], [74, 54], [92, 50], [104, 36]],
    [[104, 36], [88, 38], [74, 28], [56, 30]],
  ];
  k.flat(tash, BLUE);
  k.black(...tash);
  k.strands([[50, 31], [24, 32], [0, 46], [-18, 54]], [[50, 46], [28, 50], [4, 60], [-14, 60]], { n: 5, t0: 0.16, t1: 0.8, ragged: 0.2, w: 4.5, white: true });
}

function toque(k: Inker) {
  const puff: Outline = [
    [[-88, -98], [-124, -124], [-134, -168], [-108, -204], [-72, -208]],
    [[-72, -208], [-58, -244], [-16, -260], [28, -250], [46, -222]],
    [[46, -222], [84, -236], [118, -210], [120, -170], [102, -134], [82, -110]],
    [[82, -110], [0, -130], [-88, -98]],
  ];
  k.flat(puff, PAPER);
  k.clip(puff, () => {
    k.flat([[[-140, -190], [-104, -150], [-72, -122], [-40, -112]], [[-40, -112], [-100, -80]], [[-100, -80], [-150, -110], [-140, -190]]], SHADE);
    k.flat([[[-64, -214], [-50, -190], [-28, -176], [-46, -178], [-70, -196], [-64, -214]]], SHADE);
    k.flat([[[50, -226], [44, -200], [28, -184], [48, -190], [62, -212], [50, -226]]], SHADE);
  });
  for (const run of puff.slice(0, 3)) k.stroke(run.map((p, i, a) => [p[0], p[1], i === 0 || i === a.length - 1 ? 6 : 10] as Pt));
  k.stroke([[-72, -208, 6], [-58, -190, 6], [-32, -178, 0]]);
  k.stroke([[46, -222, 6], [44, -198, 6], [28, -182, 0]]);
  // pleats rising out of the band
  k.stroke([[-62, -112, 9], [-76, -140, 6], [-82, -168, 0]]);
  k.stroke([[-34, -120, 9], [-42, -146, 5], [-40, -166, 0]]);
  k.stroke([[-6, -124, 9], [-8, -152, 6], [-2, -184, 0]]);
  k.stroke([[24, -124, 9], [30, -146, 5], [30, -160, 0]]);
  k.stroke([[52, -118, 9], [66, -144, 6], [72, -172, 0]]);

  const band: Outline = [[[-98, -64], [-96, -112]], [[-96, -112], [-10, -134], [86, -118]], [[86, -118], [86, -72]], [[86, -72], [0, -90], [-98, -64]]];
  k.flat(band, PAPER);
  k.clip(band, () => {
    k.flat([[[-100, -60], [-100, -120]], [[-100, -120], [-70, -120]], [[-70, -120], [-74, -60]], [[-74, -60], [-100, -60]]], SHADE);
    k.stroke([[-100, -72, 8], [0, -98, 8], [90, -80, 8]], { ink: RED, rough: 0 });
  });
  for (const run of band) k.stroke(run.map((p) => [p[0], p[1], 8] as Pt));
}

// ---------------------------------------------------------------------------

export const chef: Card = {
  id: "chef",
  name: "Chef",
  alt: "A worn retro comic trading card, number 86: Chef, a cheerful cook with a big black moustache and a tall white hat, in a dark denim chef's jacket with pale cuffs, holding a wooden rice paddle in both hands like a sword. He says: Ubos na!",
  crops: { face: [290, 270, 210], tint: [330, 400, 84], cyan: [150, 560, 84], line: [310, 280, 84], solid: [540, 640, 110], overprint: [330, 620, 200] },
  draw(k) {
    tiles(k);
    jacket(k);
    sandok(k);
    sleeves(k);
    cuff(k, 480, 694, GRIP.tilt);
    cuff(k, 356, 732, 180 + GRIP.tilt);
    hands(k);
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
    ], [["UBOS NA!", 153, 94, 22]]);
    number(k, "86");
    title(k, "CHEF", RED, YELLOW);
  },
};
