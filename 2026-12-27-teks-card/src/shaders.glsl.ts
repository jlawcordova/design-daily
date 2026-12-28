// The print shop. Four programs:
//
//   STOCK   once        paper tooth, blotches, fibres, specks -> tiling texture
//   SPREAD  on change   two blurs that let the ink creep into the paper
//   PRESS   on change   plates -> dots -> inks -> paper, in card units
//   SCENE   every frame the printed card as an object: tilt, light, shadow
//
// All positions on the card are in "card units": 750 x 1000, y down.

export const CARD_W = 750;
export const CARD_H = 1000;

export const STAGE_BITS = {
  spread: 1,
  screen: 2,
  register: 4,
  grain: 8,
  paper: 16,
  wear: 32,
  light: 64,
} as const;

export const VERT = /* glsl */ `#version 300 es
in vec2 aPos;
out vec2 vUv; // 0..1, y down
void main() {
  vUv = vec2(aPos.x * .5 + .5, .5 - aPos.y * .5);
  gl_Position = vec4(aPos, 0., 1.);
}`;

/** Off-screen targets are written so that row 0 is the top of the card. */
export const VERT_RT = /* glsl */ `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * .5 + .5;
  gl_Position = vec4(aPos, 0., 1.);
}`;

// ---------------------------------------------------------------------------
// STOCK: one tile of paper, 256 x 256 card units, that repeats seamlessly.
//   r  tooth: the fine bumps ink has to bridge
//   g  blotches: slow drifts in how much ink the paper drinks
//   b  fibres
//   a  specks: single points the ink misses
// ---------------------------------------------------------------------------
export const STOCK_TILE = 256;
export const STOCK_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
// value noise that wraps every "per" cells
float vnoise(vec2 p, float per) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  vec2 a = mod(i, per), b = mod(i + 1., per);
  return mix(mix(hash(a), hash(vec2(b.x, a.y)), f.x), mix(hash(vec2(a.x, b.y)), hash(b), f.x), f.y);
}
float fbm(vec2 uv, float cells, int oct) {
  float s = 0., a = .5, n = 0.;
  for (int i = 0; i < oct; i++) {
    s += a * vnoise(uv * cells + float(i) * 17.3, cells);
    n += a;
    a *= .5;
    cells *= 2.;
  }
  return s / n;
}
float fibres(vec2 uv, float cells, float seed) {
  vec2 p = uv * cells, id = floor(p);
  float best = 0.;
  for (int y = -1; y <= 1; y++)
  for (int x = -1; x <= 1; x++) {
    vec2 c = id + vec2(x, y), w = mod(c, cells) + seed;
    float a = hash(w) * 6.283, len = .25 + .5 * hash(w + 7.);
    vec2 q = p - c - vec2(hash(w + 3.), hash(w + 5.));
    vec2 d = vec2(cos(a), sin(a));
    float t = clamp(dot(q, d), -len, len);
    // a little curl, so they look like hairs and not needles
    q -= vec2(-d.y, d.x) * (t * t) * (hash(w + 11.) - .5) * 1.4;
    float r = length(q - d * t) * ${STOCK_TILE}. / cells;
    best = max(best, smoothstep(.55, .1, r) * (.4 + .6 * hash(w + 13.)));
  }
  return best;
}
void main() {
  float tooth = .6 * vnoise(vUv * 170., 170.) + .4 * vnoise(vUv * 340. + 9., 340.);
  float blotch = fbm(vUv, 10., 5);
  float fib = max(fibres(vUv, 22., 0.), fibres(vUv, 31., 50.));
  float speck = vnoise(vUv * 256. + 3., 256.) * .7 + .3 * vnoise(vUv * 96. + 31., 96.);
  o = vec4(tooth, blotch, fib, speck);
}`;

// ---------------------------------------------------------------------------
// SPREAD: a separable Gaussian over all four plates. On its own a blur looks
// soft; the press pass thresholds it again, and blur + threshold = corners
// that round off and crotches that fill in, which is what wet ink does.
// ---------------------------------------------------------------------------
export const SPREAD_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
uniform sampler2D uSrc;
uniform vec2 uStep; // one tap, in uv
void main() {
  vec4 s = texture(uSrc, vUv) * .2270270270;
  s += (texture(uSrc, vUv + uStep * 1.3846153846) + texture(uSrc, vUv - uStep * 1.3846153846)) * .3162162162;
  s += (texture(uSrc, vUv + uStep * 3.2307692308) + texture(uSrc, vUv - uStep * 3.2307692308)) * .0702702703;
  o = s;
}`;

// ---------------------------------------------------------------------------
// PRESS
// ---------------------------------------------------------------------------
export const PRESS_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o; // rgb = the printed card, a = surface height

uniform sampler2D uFlats;  // artwork as drawn:  C, M, Y, K coverage
uniform sampler2D uSpread; // the same, blurred by the spread pass
uniform sampler2D uStock;
uniform vec4 uCrop;        // x, y, w, h of the area to print, card units
uniform float uPx;         // card units per output pixel
uniform int uStages;
uniform vec4 uInked;       // how far down the sheet each plate has printed, 0..1
uniform float uPitch;      // dot spacing, card units
uniform float uRegister;   // misregistration amount
uniform float uSpreadAmt;
uniform float uGrain;
uniform float uSoft;       // light scattered around the dots
uniform float uBlack;      // light let through by the key ink
uniform float uWear;

const vec2 CARD = vec2(${CARD_W}., ${CARD_H}.);
const float PI = 3.14159265;

// What each solid ink lets through, measured off the reference cards.
const vec3 INK_C = vec3(.25, .54, .745);
const vec3 INK_M = vec3(.77, .30, .74);
const vec3 INK_Y = vec3(.985, .925, .37);
const vec3 INK_K = vec3(.125, .115, .12);
const vec3 PAPER = vec3(.905, .87, .795);

bool on(int bit) { return (uStages & bit) != 0; }
mat2 rot(float deg) { float a = radians(deg); return mat2(cos(a), sin(a), -sin(a), cos(a)); }
vec4 stock(vec2 p) { return texture(uStock, p / ${STOCK_TILE}.); }

// 1. Where this plate's image really landed: a shift and a hair of rotation.
vec2 plateAt(int i, vec2 p) {
  if (!on(${STAGE_BITS.register})) return p;
  vec2 shift = i == 0 ? vec2(1.7, -.9) : i == 1 ? vec2(-1.5, 1.2) : i == 2 ? vec2(.7, 1.8) : vec2(0.);
  float turn = i == 0 ? .10 : i == 1 ? -.08 : i == 2 ? .05 : 0.;
  return rot(turn * uRegister) * (p - CARD * .5) + CARD * .5 - shift * uRegister;
}

// 2. Coverage -> dots. The press can only print ink or no ink, so a 25% tint
//    is a grid of dots that fill 25% of the area. Past half, it flips: the
//    paper becomes the dots.
float halftone(float a, vec2 p, float deg, float rough) {
  vec2 u = rot(deg) * p / uPitch;
  float aa = max(uPx / uPitch * .75, .02);
  float r, d, ink;
  if (a < .5) {
    r = sqrt(a / PI) * (1. + rough);
    d = length(fract(u) - .5);
    ink = smoothstep(r + aa, r - aa, d);
  } else {
    r = sqrt((1. - a) / PI) * (1. - rough);
    d = length(fract(u + .5) - .5);
    ink = smoothstep(r - aa, r + aa, d);
  }
  ink *= smoothstep(.02, .08, a);
  ink = mix(ink, 1., smoothstep(.86, .95, a));
  // Light scatters sideways inside the paper, so a printed dot never looks as
  // hard as the dot on the plate (printers call it optical dot gain).
  ink = mix(ink, a, uSoft);
  // too small to resolve on this screen: fall back to the average, not moire
  return mix(ink, a, smoothstep(.22, .45, uPx / uPitch));
}

float sdCard(vec2 p, float r) {
  vec2 q = abs(p - CARD * .5) - CARD * .5 + r;
  return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r;
}

void main() {
  vec2 p = uCrop.xy + vUv * uCrop.zw;
  vec4 st = stock(p);
  vec4 st2 = stock(p.yx * .37 + 61.);
  float grain = on(${STAGE_BITS.grain}) ? uGrain : 0.;
  float spread = on(${STAGE_BITS.spread}) ? uSpreadAmt : 0.;

  // --- the four plates -----------------------------------------------------
  // Wet edges follow the tooth of the paper, so nudge the lookup by it.
  vec2 creep = (vec2(st.r, stock(p + 91.).r) - .5) * .9 * spread;
  vec3 cmy;
  float K;
  {
    for (int i = 0; i < 3; i++) {
      vec2 q = plateAt(i, p);
      float a = texture(uFlats, (q + creep) / CARD)[i];
      if (on(${STAGE_BITS.screen})) a = halftone(a, q, i == 0 ? 75. : i == 1 ? 45. : 0., (st.r - .5) * .5 * grain);
      cmy[i] = a * step(vUv.y * uCrop.w + uCrop.y, uInked[i] * CARD.y);
    }
    // The key plate is solid line art, no dots. Threshold the blurred plate:
    // a lower threshold means the ink spread further.
    float kSoft = texture(uSpread, (p + creep) / CARD).a;
    float kRaw = texture(uFlats, p / CARD).a;
    float cut = .5 - .16 * min(spread, 1.6) + (st.r - .5) * .24 * spread;
    float aa = clamp(uPx * .22, .03, .4);
    K = spread > 0. ? smoothstep(cut - aa, cut + aa, kSoft) : kRaw;
    K *= step(p.y, uInked.w * CARD.y);
  }

  // --- how well each ink took to the paper ---------------------------------
  // Blotches thin the ink out, and the deepest pits in the paper stay bare.
  float thin = grain * (.115 * smoothstep(.3, .8, st.g) + .20 * (st.r - .4));
  float bare = grain * smoothstep(.7, .86, st.a) * (.35 + .65 * smoothstep(.4, .7, st2.g));
  vec3 lay = cmy * (1. - vec3(.9, 1., .8) * thin) * (1. - .55 * bare);
  float layK = K * (1. - .3 * thin) * (1. - .28 * bare);

  // --- wear ----------------------------------------------------------------
  float edge = -sdCard(p, 26.);
  float dirt = 0., lift = 0., crease = 0.;
  if (on(${STAGE_BITS.wear})) {
    float n = st2.g;
    dirt = uWear * smoothstep(44., 0., edge + (n - .5) * 60.);
    // rubbed edges and corners, where the ink and the top layer are gone
    vec2 c = min(p, CARD - p);
    float corner = length(max(vec2(64.) - c, 0.)) / 64.;
    lift = uWear * smoothstep(.55, .95, st.a * .5 + corner * .55 + .22 * smoothstep(9., 0., edge));
    // scuffs: long thin runs of missing ink
    vec2 s = rot(24.) * p;
    float scuff = smoothstep(.72, .8, stock(vec2(s.x * .06, s.y * .55) + 13.).g);
    lift = max(lift, uWear * .22 * scuff * smoothstep(.45, .7, st.r));
    // one soft crease across a corner, from a pocket
    vec2 a = vec2(612., 1000.), b = vec2(750., 846.);
    vec2 d = normalize(b - a);
    float line = dot(p - a, vec2(-d.y, d.x)) + (n - .5) * 8.;
    crease = uWear * smoothstep(2.2, 0., abs(line));
    lift = max(lift, crease * smoothstep(.35, .6, st.r));
  }
  lay *= 1. - lift;
  layK *= 1. - lift;

  // --- paper, then ink over ink --------------------------------------------
  // Inks are transparent: each one multiplies what's under it. That's the
  // whole colour model. Red is magenta over yellow, green is cyan over yellow.
  vec3 col = on(${STAGE_BITS.paper}) ? PAPER : vec3(1.);
  if (on(${STAGE_BITS.paper})) {
    col *= 1. + (st.g - .5) * .07 + (st.r - .5) * .06;
    col = mix(col, col * vec3(.80, .72, .60), st.b * .30);              // fibres
    col = mix(col, vec3(.45, .36, .26), smoothstep(.93, .97, stock(p * .7 + 40.).a) * .5); // chaff
  }
  col *= mix(vec3(1.), vec3(.90, .83, .68), dirt * .5);
  col = mix(col, vec3(.95, .92, .86), lift * .35);
  col *= mix(vec3(1.), INK_Y, lay.z);
  col *= mix(vec3(1.), INK_M, lay.y);
  col *= mix(vec3(1.), INK_C, lay.x);
  col = mix(col, col * INK_K * uBlack + .02, layK);

  // height for the lighting pass: tooth, a bead of ink, the crease
  float h = .5 + (st.r - .5) * .22 + (st.b) * .10 + K * .10 - crease * .5;
  o = vec4(col, h);
}`;

// ---------------------------------------------------------------------------
// SCENE
// ---------------------------------------------------------------------------
export const SCENE_FRAG = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;

uniform sampler2D uCard;
uniform sampler2D uTable;
uniform sampler2D uLoupe;
uniform vec2 uView;     // CSS px
uniform vec2 uCenter;   // card centre, CSS px
uniform float uScale;   // CSS px per card unit
uniform mat3 uRot;      // card -> world
uniform float uSpin;    // in-plane angle, for the shadow
uniform vec3 uLight;
uniform float uTurn;    // how much of its width shows mid-flip, for the shadow
uniform float uLiftH;
uniform int uStages;
uniform vec4 uLens;     // x, y, radius (CSS px), strength
uniform float uZoom;

const vec2 CARD = vec2(${CARD_W}., ${CARD_H}.);

float sdCard(vec2 p, float r) {
  vec2 q = abs(p) - CARD * .5 + r;
  return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r;
}

void main() {
  vec2 px = vUv * uView;
  vec3 col = texture(uTable, vUv).rgb;
  bool lit = (uStages & ${STAGE_BITS.light}) != 0;

  // Card units on the table plane, centred on the card.
  vec2 s = (px - uCenter) / uScale;

  // --- shadow on the table -------------------------------------------------
  float cs = cos(uSpin), sn = sin(uSpin);
  mat2 back = mat2(cs, -sn, sn, cs);
  if (lit) {
    vec2 far = vec2(10., 20.) + vec2(18., 34.) * uLiftH;
    float soft = 34. + 40. * uLiftH;
    vec2 thin = vec2(1. / uTurn, 1.);
    float d = sdCard(back * ((s - far) * thin), 26.);
    float sh = .34 * smoothstep(soft, -soft, d);
    float d2 = sdCard(back * ((s - vec2(3., 6.)) * thin), 26.);
    sh += .28 * smoothstep(12., -6., d2);
    col *= 1. - sh * vec3(.92, .97, 1.);
  }

  // --- the card: where does the eye's ray meet its plane? ------------------
  vec3 eye = vec3(0., 0., 2600.);
  vec3 ray = vec3(s, 0.) - eye;
  vec3 X = uRot[0], Y = uRot[1], N = uRot[2];
  float t = -dot(eye, N) / dot(ray, N);
  vec3 hit = eye + ray * t;
  vec2 q = vec2(dot(hit, X), dot(hit, Y));
  // and the back face, a card's thickness behind, for the visible edge
  float t2 = (-5. - dot(eye, N)) / dot(ray, N);
  vec3 hit2 = eye + ray * t2;
  vec2 q2 = vec2(dot(hit2, X), dot(hit2, Y));

  float aa = .75 / uScale;
  float d = sdCard(q, 26.);
  float side = smoothstep(aa, -aa, sdCard(q2, 26.));
  float face = smoothstep(aa, -aa, d);
  col = mix(col, vec3(.66, .61, .52), side);

  if (face > 0.) {
    vec2 uv = q / CARD + .5;
    vec4 c = texture(uCard, uv);
    vec3 ink = c.rgb;
    if (lit) {
      vec2 e = vec2(1.2) / CARD;
      float hx = texture(uCard, uv + vec2(e.x, 0.)).a - texture(uCard, uv - vec2(e.x, 0.)).a;
      float hy = texture(uCard, uv + vec2(0., e.y)).a - texture(uCard, uv - vec2(0., e.y)).a;
      vec3 n = normalize(N - (X * hx + Y * hy) * .55);
      vec3 L = normalize(uLight);
      float diff = dot(n, L) / max(.2, L.z);
      ink *= .30 + .70 * diff;
      // Uncoated board: only a wide, weak sheen, a bit stronger on solid black.
      vec3 H = normalize(L + normalize(-ray));
      float sheen = pow(max(dot(n, H), 0.), 26.);
      float dark = 1. - smoothstep(.05, .4, dot(c.rgb, vec3(.33)));
      ink += vec3(1., .97, .9) * sheen * (.035 + .05 * dark);
      // the cut edge catches a thin line of light
      ink += .10 * smoothstep(3.5, .5, -d);
    }
    col = mix(col, ink, face);
  }

  // --- the printer's loupe -------------------------------------------------
  if (uLens.w > 0.) {
    vec2 l = (px - uLens.xy) / uLens.z;
    float r = length(l), a2 = 1.2 / uLens.z;
    vec2 sh = l - vec2(.06, .12);
    col *= 1. - .35 * uLens.w * smoothstep(1.3, .95, length(sh)) * step(1., r);
    // past the card's edge the glass shows the table, magnified the same
    vec2 at = back * l;
    vec3 glass = texture(uTable, (uLens.xy + l * uLens.z / uZoom) / uView).rgb;
    glass = mix(glass, texture(uLoupe, at * .5 + .5).rgb, smoothstep(aa, -aa, sdCard(q + (uLens.xy - px + l * uLens.z / uZoom) / uScale, 26.)));
    glass *= 1. - .35 * smoothstep(.7, 1., r);
    glass += .10 * smoothstep(.35, 0., length(l - vec2(-.45, -.55)));
    float ring = smoothstep(1. + a2, 1. - a2, r);
    float inner = smoothstep(.93 + a2, .93 - a2, r);
    vec3 metal = vec3(.10) + .25 * smoothstep(.02, 0., abs(r - .965)) * (.6 - l.y * .5);
    col = mix(col, mix(metal, glass, inner), ring * uLens.w);
  }

  o = vec4(col, 1.);
}`;
