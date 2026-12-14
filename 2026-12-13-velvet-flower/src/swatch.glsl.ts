// Flat mode: no petal, no lighting. The flower's surface is enlarged and
// spread across the whole page like a printed fabric: warm white tissue,
// lilac-violet blotches cut by white veins and rows of white flecks, a
// lavender haze around them, and patches of the yellow-green throat with
// its grey-violet "ladder" dashes.
//
// Colours were sampled from the reference photo (median-cut over the lip).

export const SWATCH_FRAG = /* glsl */ `#version 300 es
precision highp float;
out vec4 outColor;

uniform vec2  uRes;
uniform float uTime;
uniform int   uView;      // 0 final, 3 violet mask
uniform float uSpan;      // pattern units across the screen's height
uniform float uCoverage;  // how much of the page is violet
uniform float uFleckSize; // size of the white flecks and dashes
uniform float uFlecks;    // how many white flecks
uniform float uVeins;     // vein strength
uniform float uSoft;      // edge softness
uniform float uYellow;    // how much throat yellow
uniform float uGrain;
uniform vec2  uCenter;
uniform int   uMirror;    // 1: mirror left/right about the page's centre, like a folded ink blot
uniform float uBlot;      // 0: pattern fills the page, 1: one blot on white paper

// ---- palette (median-cut clusters measured on the photo)
const vec3 WHITE    = vec3(0.949, 0.941, 0.922);  // #f2f0eb
const vec3 WHITE_HI = vec3(0.980, 0.973, 0.961);  // #faf8f5
const vec3 WHITE_LO = vec3(0.941, 0.925, 0.902);  // #f0ece6
const vec3 HAZE     = vec3(0.918, 0.871, 0.937);  // #eadeef
const vec3 LILAC    = vec3(0.839, 0.753, 0.886);  // #d6c0e2
const vec3 VIOLET_L = vec3(0.784, 0.659, 0.925);  // #c8a8ec
const vec3 VIOLET   = vec3(0.651, 0.475, 0.824);  // #a679d2
const vec3 VIOLET_D = vec3(0.561, 0.365, 0.690);  // #8f5db0
const vec3 VIOLET_X = vec3(0.494, 0.298, 0.620);  // #7e4c9e deepest crease streaks
const vec3 FLECK    = vec3(0.847, 0.769, 0.918);  // #d8c4ea
const vec3 FLECK_HI = vec3(0.937, 0.906, 0.957);  // #efe7f4
const vec3 YELLOW   = vec3(0.925, 0.910, 0.769);  // #ece8c4
const vec3 YELLOW_G = vec3(0.867, 0.851, 0.651);  // #ddd9a6
const vec3 YELLOW_S = vec3(0.890, 0.878, 0.600);  // #e3e099
const vec3 RUNG     = vec3(0.659, 0.596, 0.722);  // #a898b8 grey-violet dashes

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), u.x),
             mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 5; i++) {
    s += a * vnoise(p);
    p = mat2(1.6, 1.2, -1.2, 1.6) * p;
    a *= 0.5;
  }
  return s;
}
float voronoi(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  float best = 8.0;
  for (int y = -1; y <= 1; y++)
  for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(x, y);
    vec2 r = g + hash22(i + g) - f;
    best = min(best, dot(r, r));
  }
  return sqrt(best);
}

// How much the violet "wants" to be at a point: very large, slow blotches.
float vField(vec2 p) {
  float f = fbm(p * 0.36 + 11.0) - 0.08 + (uCoverage - 1.0) * 0.16;
  // ink-blot envelope: dense toward the middle, fading to bare paper at the
  // edges, with a noisy rim so it splits into lobes and stray spatters
  vec2 half_ = 0.5 * uSpan * vec2(uRes.x / uRes.y, 1.0);
  vec2 pe = p - vec2(0.0, uTime * 0.01);    // the blot stays put while the texture drifts
  float r = length(pe / (half_ * vec2(0.92, 0.94))) + 0.35 * (fbm(p * 0.9 + 21.0) - 0.5);
  // ink pools along the fold, so the middle runs densest
  float fold = 1.0 - smoothstep(0.0, 0.55, abs(pe.x) / half_.x);
  f += uBlot * (0.16 * (1.0 - smoothstep(0.1, 0.75, r)) + 0.08 * fold - 0.40 * smoothstep(0.66, 1.1, r));
  return f;
}

void main() {
  vec2 frag = gl_FragCoord.xy;
  float px = uSpan / uRes.y;
  vec2 p = (frag - 0.5 * uRes) * px + uCenter;
  // fold the page: the right half is the left half seen in a mirror, so every
  // mark has its twin, like ink pressed between a folded sheet
  if (uMirror == 1) p.x = -abs(p.x);
  p.y += uTime * 0.01;                       // a very slow drift
  float soft = 0.03 + 0.05 * uSoft;          // edge softness (the photo is a touch out of focus)

  // ---- flow: veins run top to bottom, bending slowly, like the lip unrolled
  vec2 w = vec2(fbm(p * 0.25 + 1.7), fbm(p * 0.25 + 8.3)) - 0.5;
  vec2 q = p + w * 0.8;
  float s = q.x + 0.15 * sin(q.y * 0.8);     // across the veins
  float t = q.y;                             // along the veins

  // ---- where things go. Along the flow the flower runs throat (yellow) →
  // violet → lavender haze → white, so look a little up and down the page:
  // violet just below = this is throat; violet just above = this is haze.
  float here = vField(p);
  float below = vField(p - vec2(0.0, 0.85));
  float above = vField(p + vec2(0.0, 0.50));
  float breakup = 0.7 * (vnoise(vec2(s * 3.0, t * 4.0)) - 0.5) + 0.3 * (vnoise(vec2(s * 9.0, t * 7.0)) - 0.5);
  float violet = smoothstep(0.5 - soft, 0.5 + soft, here + 0.14 * breakup);
  float yel = smoothstep(0.32, 0.46, below + 0.20 * (vnoise(vec2(s * 2.0, t * 3.0)) - 0.5))
            * (1.0 - smoothstep(0.36, 0.46, here)) * clamp(uYellow, 0.0, 2.0) * 0.9;
  yel = clamp(yel, 0.0, 1.0) * (1.0 - violet);
  float haze = smoothstep(0.46, 0.54, above) * (1.0 - violet) * (1.0 - yel);

  if (uView == 3) { outColor = vec4(vec3(1.0 - violet), 1.0); return; }

  // ---- white tissue: warm-neutral white, a soft cloud and fine cells
  float cloud = fbm(p * 2.2 + 3.0);
  vec3 col = mix(WHITE_HI, WHITE, smoothstep(0.35, 0.65, cloud));
  col = mix(col, WHITE_LO, smoothstep(0.5, 0.85, fbm(p * 3.5 + 9.0)) * 0.35);
  col *= 0.988 + 0.02 * smoothstep(0.0, 0.7, voronoi(p * 34.0));

  // ---- haze: a thin lavender fringe trailing below the violet, streaked along the veins
  float wisp = vnoise(vec2(s * 10.0, t * 1.3)) * 0.6 + vnoise(vec2(s * 25.0, t * 2.5)) * 0.4;
  col = mix(col, mix(HAZE, LILAC, wisp * smoothstep(0.42, 0.55, above)), haze * smoothstep(0.3, 0.75, wisp) * 0.6);

  // ---- throat: yellow-green with green ridges and a ladder of grey-violet bars
  if (yel > 0.0) {
    float yn = fbm(p * 1.6 + 2.0);
    vec3 y = mix(YELLOW, mix(YELLOW_G, YELLOW_S, smoothstep(0.4, 0.7, yn)), smoothstep(0.25, 0.6, yn));
    float ridge = smoothstep(0.78, 0.97, abs(fract(s * 2.4 + 0.25 * vnoise(vec2(t * 2.0, 4.0))) - 0.5) * 2.0);
    y = mix(y, y * vec3(0.90, 0.96, 0.82), ridge * uVeins * 0.9);
    // rounded bars in rows across the ridges, thickest right above the violet
    vec2 dq = vec2(s * 1.5, t * 3.2) / uFleckSize + 0.25 * vec2(vnoise(vec2(s, t) * 3.0), vnoise(vec2(s, t) * 3.0 + 7.0));
    vec2 dc = fract(dq) - 0.5;
    float bar = smoothstep(0.40, 0.10, length(dc * vec2(1.6, 1.0)));
    bar *= step(0.4, hash12(floor(dq)));
    bar *= smoothstep(0.40, 0.49, below) * (1.0 - smoothstep(0.47, 0.5, here));
    y = mix(y, RUNG, bar * 0.85);
    col = mix(col, y, yel);
  }

  // ---- violet: a dense mass with darker crease streaks, soft pale flecks
  // in rows across the veins, and white grooves along them
  if (violet > 0.0) {
    float core = smoothstep(0.5, 0.62, here);
    // blotches: deeper violet lumps, a little longer along the veins
    float n = vnoise(vec2(s * 6.0, t * 5.0) / uFleckSize) * 0.7 + vnoise(vec2(s * 2.6, t * 2.0) / uFleckSize + 4.0) * 0.3;
    float inner = smoothstep(0.35, 0.7, vnoise(vec2(s * 2.6, t * 2.0) / uFleckSize + 4.0));
    vec3 v = mix(VIOLET_L, VIOLET, smoothstep(0.0, 0.6, core + 0.3));
    v = mix(v, VIOLET_D, smoothstep(0.35, 0.75, n * 0.7 + inner * 0.4) * (0.7 + 0.3 * core));

    float crease = vnoise(vec2(s * 5.0, t * 1.8)) * 0.6 + vnoise(vec2(s * 12.0, t * 3.5)) * 0.4;
    v = mix(v, VIOLET_X, smoothstep(0.62, 0.88, crease) * inner * core * 0.7);
    // thinning toward the haze side (bottom edge)
    v = mix(v, VIOLET_L, (1.0 - smoothstep(0.45, 0.6, vField(p - vec2(0.0, 0.25)))) * 0.45);

    float fleck = 0.0;
    float fn = vnoise(vec2(s * 9.0, t * 7.0));
    // and a few soft pale patches inside the lumps, stretched across the veins
    float patchN = vnoise(vec2(s * 6.0, t * 7.0) / uFleckSize) * 0.65 + vnoise(vec2(s * 14.0, t * 12.0) / uFleckSize) * 0.35;
    float pth = 0.70 - 0.06 * (uFlecks - 1.0);
    fleck = max(fleck, smoothstep(pth - 0.16, pth + 0.18, patchN));
    v = mix(v, mix(FLECK, FLECK_HI, fn), clamp(fleck, 0.0, 1.0) * 0.95);

    // grooves: wide white veins every so often, tapering and wandering
    float sv = s / 1.7;
    float gid = floor(sv + 0.5);
    float gx = (fract(sv + 0.5) - 0.5) * 1.7 + 0.05 * sin(t * 2.0 + gid);
    float open_ = step(0.55, hash12(vec2(gid, 7.0)));
    float gw = (0.045 + 0.04 * vnoise(vec2(t * 0.8, gid * 3.0))) * open_;
    float groove = smoothstep(gw + 0.09, gw - 0.01, abs(gx)) * smoothstep(0.05, 0.25, vnoise(vec2(t * 0.6, gid * 5.0)));
    float near = smoothstep(gw + 0.16, gw + 0.03, abs(gx)) * (1.0 - groove) * open_;
    v = mix(v, VIOLET_D, near * 0.5);
    v = mix(v, vec3(0.95, 0.94, 0.97), groove * clamp(uVeins * 2.2, 0.0, 1.0));
    col = mix(col, v, violet);
  }

  // ---- film grain
  col += (hash12(frag + fract(uTime * 7.3) * 517.0) - 0.5) * 0.035 * uGrain;
  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;
