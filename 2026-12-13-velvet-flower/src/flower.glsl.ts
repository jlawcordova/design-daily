// The whole flower is one full-screen fragment shader. Every pixel asks:
// "which petals am I inside, and what does each one look like here?"
// then stacks the answers back to front. No meshes, no textures.
//
// Units: one "unit" is roughly a fifth of the flower's width. The throat
// sits near the origin, +y is up.

export const VERT = /* glsl */ `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

export const FRAG = /* glsl */ `#version 300 es
precision highp float;
out vec4 outColor;

uniform vec2  uRes;
uniform float uTime;
uniform vec2  uLight;      // 2D direction toward the light, in flower space
uniform int   uStages;     // bitmask, see S_* below
uniform int   uView;       // 0 final, 1 distance, 2 normals, 3 speckle mask, 4 light only
uniform vec2  uCenter;     // flower-space point at the middle of the screen
uniform float uSpan;       // flower-space units across the screen's height
uniform float uDensity;    // speckle density
uniform float uDotSize;    // speckle dot size
uniform float uSheen;      // velvet rim strength
uniform float uSparkle;    // sugar sparkle strength
uniform float uVeins;      // vein strength
uniform float uTransl;     // edge translucency
uniform float uRuffle;     // petal edge wobble
uniform float uGrain;      // film grain
uniform int   uBackdrop;   // 0 sage, 1 paper

#define S_FOLDS    1
#define S_SPECKLE  2
#define S_THROAT   4
#define S_VEINS    8
#define S_SHEEN    16
#define S_SPARKLE  32
#define S_TRANSL   64
#define S_SHADOW   128
#define S_GRAIN    256
bool on(int s) { return (uStages & s) != 0; }

// ---------------------------------------------------------------- noise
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
  for (int i = 0; i < 4; i++) {
    s += a * vnoise(p);
    p = mat2(1.6, 1.2, -1.2, 1.6) * p;
    a *= 0.5;
  }
  return s;
}
// Voronoi: x = distance to the nearest feature point, yz = that cell's id.
vec3 voronoi(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  float best = 8.0;
  vec2 id = vec2(0);
  for (int y = -1; y <= 1; y++)
  for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(x, y);
    vec2 r = g + hash22(i + g) * 0.9 + 0.05 - f;
    float d = dot(r, r);
    if (d < best) { best = d; id = i + g; }
  }
  return vec3(sqrt(best), id);
}
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }

// ---------------------------------------------------------------- petals
// Draw order, back to front: right lateral, left lateral, upper right,
// (throat), upper left, lower lip. Each petal is an egg: an ellipse whose
// width is pinched toward the base (taper) and toward the tip (pinch).
const int NP = 5;
const vec2  BASE[NP]  = vec2[NP](vec2( 0.12, 0.06), vec2(-0.10,-0.22), vec2( 0.40, 0.02), vec2(-0.22, 0.20), vec2( 0.00,-0.04));
const vec2  TIP[NP]   = vec2[NP](vec2( 1.74,-0.98), vec2(-2.12,-0.62), vec2( 0.80, 1.48), vec2(-0.84, 1.47), vec2( 0.30,-2.05));
const float WID[NP]   = float[NP](0.56, 0.68, 0.70, 0.88, 0.80);
const float TAPER[NP] = float[NP](0.40, 0.45, 0.20, 0.12, 0.15);
const float PINCH[NP] = float[NP](0.20, 0.05, 0.08, 0.05, 0.38);
const float SKEW[NP]  = float[NP](0.12,-0.10, 0.10,-0.10, 0.05);
const int LIP = 4;

struct Hit { float d; float h; vec2 uv; };   // uv = (across -1..1, along 0..1)

Hit petal(int i, vec2 p) {
  vec2 b = BASE[i];
  vec2 ax = TIP[i] - b;
  float L = length(ax);
  // a slow, small flutter so the flower breathes
  vec2 dir = rot(0.012 * sin(uTime * 0.8 + float(i) * 1.9)) * (ax / L);
  vec2 q = p - b;
  float y = dot(q, dir);
  float x = dot(q, vec2(dir.y, -dir.x));
  float v = y / L;
  float W = WID[i];
  // asymmetric petals: shift the centre line sideways as it grows
  x -= SKEW[i] * W * v * v;
  float ws = mix(1.0 - TAPER[i], 1.0, smoothstep(0.0, 0.55, v))
           * (1.0 - PINCH[i] * smoothstep(0.45, 1.05, v));
  vec2 e = vec2(x / ws, y - 0.5 * L);
  vec2 r = vec2(W, 0.5 * L);
  float k0 = length(e / r), k1 = length(e / (r * r));
  float d = k0 * (k0 - 1.0) / k1 * ws;        // iq's cheap ellipse distance

  // ruffled rim: noise sampled on the ellipse's angle (as a unit vector, so
  // there's no seam where atan wraps)
  vec2 a = normalize(e / r);
  float s = float(i) * 7.31;
  d += uRuffle * (0.045 * (vnoise(a * 1.6 + s) - 0.5) + 0.012 * (vnoise(a * 6.0 + s * 2.0) - 0.5));

  Hit H;
  H.d = d;
  H.uv = vec2(x / (W * ws), v);

  // height field: a dome that rolls over at the rim, a soft groove down the
  // middle, slow undulations, and a dip at the base where it enters the throat
  float inside = clamp(-d / (0.55 * W), 0.0, 1.0);
  float h = 0.16 * (1.0 - pow(1.0 - inside, 3.0));
  float groove = i == LIP ? 0.09 : 0.04;
  h -= groove * exp(-pow(x / (0.11 * W), 2.0)) * smoothstep(0.03, 0.3, v) * (1.0 - smoothstep(0.65, 1.0, v));
  h += 0.10 * (fbm(vec2(x, y) * 1.3 + s) - 0.5);
  h -= 0.22 * (1.0 - smoothstep(0.0, 0.35, v));
  H.h = h;
  return H;
}

vec3 petalNormal(int i, vec2 p, float h0) {
  const float e = 0.006;
  float hx = petal(i, p + vec2(e, 0)).h;
  float hy = petal(i, p + vec2(0, e)).h;
  return normalize(vec3(-(hx - h0) / e, -(hy - h0) / e, 1.0));
}

// ---------------------------------------------------------------- backdrop
vec3 backdrop(vec2 p) {
  if (uBackdrop == 0) {
    // out-of-focus sage, lighter behind the flower, with soft blotches
    float r = length((p - vec2(-0.1, -0.2)) * vec2(0.5, 0.42));
    vec3 c = mix(vec3(0.47, 0.55, 0.43), vec3(0.15, 0.21, 0.16), smoothstep(0.0, 1.5, r));
    c *= 0.86 + 0.28 * fbm(p * 0.35 + 3.0);
    c += vec3(0.10, 0.09, 0.01) * smoothstep(0.55, 0.85, fbm(p * 0.28 + 11.0));
    return c;
  }
  vec3 c = mix(vec3(0.95, 0.93, 0.89), vec3(0.80, 0.80, 0.78), smoothstep(0.5, 3.2, length(p - vec2(-0.1, -0.2))));
  c *= 0.985 + 0.03 * fbm(p * 9.0) + 0.012 * (vnoise(vec2(p.x * 2.0, p.y * 70.0)) - 0.5);
  return c;
}

// ---------------------------------------------------------------- speckle
// The purple on the lip: Voronoi dots whose radius grows with a smooth mask,
// so the dots merge into solid colour where the mask is strong and break up
// into loose freckles where it fades.
float speckleMask(vec2 uv) {
  float u = uv.x, v = uv.y;
  float n = fbm(vec2(u * 2.5, v * 3.5) + 4.0);
  float m = smoothstep(0.13, 0.30, v) * (1.0 - smoothstep(0.42, 0.80, v + 0.35 * (n - 0.5)));
  m *= 1.0 - smoothstep(0.50, 0.95, abs(u - 0.08) + 0.35 * (n - 0.5));
  // blotchy: pigment pools unevenly, heavier on the right half
  m *= 0.45 + 0.75 * fbm(vec2(u * 4.0, v * 2.5) + 1.0) + 0.15 * u;
  return clamp(m, 0.0, 1.0);
}
float speckle(vec2 uv, float m, out float halo) {
  float u = uv.x, v = uv.y;
  // stretched along the petal (radial streaks), warped so they wander
  vec2 w = vec2(fbm(uv * 4.0 + 7.0), fbm(uv * 4.0 + 3.0)) - 0.5;
  vec2 dp = vec2(u * 24.0, v * 14.0) / uDotSize + w * 2.0;
  float nh = 0.5 * vnoise(dp) + 0.5 * vnoise(dp * 2.7 + 11.0);
  vec3 c1 = voronoi(dp * 1.4);
  vec3 c2 = voronoi(vec2(u * 40.0, v * 22.0) / uDotSize + w * 1.2 + 5.0);
  float k = clamp(m * uDensity, 0.0, 1.3);
  // a sparse scatter of fine streaks up in the yellow throat region
  float lead = smoothstep(0.03, 0.12, v) * (1.0 - smoothstep(0.16, 0.32, v)) * (1.0 - smoothstep(0.3, 0.7, abs(u)));
  float kf = max(k, 0.55 * lead * uDensity);
  // mottle: purple wherever the noise sits below the mask, so blobs grow
  // and fuse into a net as the mask rises
  float r2 = 0.6 * smoothstep(0.0, 0.45, kf) * step(0.35, hash12(c2.yz + 3.0)) * (0.6 + 0.8 * hash12(c2.yz));
  float d1 = smoothstep(-0.035, 0.035, k * 0.78 - nh);
  float d2 = smoothstep(r2, r2 - 0.14, c2.x) * 0.9;
  // a few wandering white streaks along the veins, and the central groove
  float veinU = u * 3.2 + 0.7 * (vnoise(vec2(v * 5.0, 2.0)) - 0.5);
  float vein = smoothstep(0.80, 0.95, abs(fract(veinU) - 0.5) * 2.0) * smoothstep(0.3, 0.6, vnoise(vec2(u * 3.0, v * 8.0)));
  vein = max(vein, exp(-pow((u - 0.10 - 0.08 * v) / 0.045, 2.0)) * (1.0 - smoothstep(0.5, 0.75, v)));
  halo = smoothstep(1.5, 0.0, c1.x) * k;
  // tiny white flecks left inside even the densest patch
  float fleck = smoothstep(0.22, 0.12, c1.x) * step(0.45, hash12(c1.yz + 7.0));
  d1 *= 1.0 - 0.85 * fleck;
  return max(d1, d2) * (1.0 - 0.9 * vein);
}

// ---------------------------------------------------------------- throat
vec4 throat(vec2 p, vec3 L) {
  vec2 c = vec2(-0.05, 0.0), r = vec2(0.85, 0.48);
  vec2 e = p - c;
  float k = length(e / r);
  float a = smoothstep(1.0, 0.7, k + 0.12 * (vnoise(normalize(e) * 2.5 + 9.0) - 0.5));
  if (a <= 0.0) return vec4(0);
  vec3 col = mix(vec3(0.90, 0.94, 0.66), vec3(0.80, 0.88, 0.48), smoothstep(0.9, 0.2, k));
  // shadow under the upper lip
  col *= mix(1.0, 0.82, smoothstep(-0.05, 0.25, e.y) * smoothstep(1.0, 0.3, k));
  // green nectar guides converging on the opening
  vec2 o = p - vec2(0.02, 0.22);
  float ang = atan(o.x, -o.y);
  if (on(S_VEINS)) {
    float g = abs(fract(ang * 4.0 + 0.3 * vnoise(o * 6.0)) - 0.5) * 2.0;
    col = mix(col, col * vec3(0.82, 0.92, 0.70), uVeins * (1.0 - smoothstep(0.0, 0.25, g)) * smoothstep(0.1, 0.4, length(o)));
  }
  // anthers peeking out: two dark dashes just under the upper lip
  float an = smoothstep(1.0, 0.6, length((p - vec2(-0.08, 0.12)) / vec2(0.11, 0.016)));
  an = max(an, smoothstep(1.0, 0.6, length((p - vec2(0.09, 0.135)) / vec2(0.05, 0.018))));
  col = mix(col, vec3(0.10, 0.10, 0.07), an);
  // the first purple freckles leaking up from the lip
  if (on(S_SPECKLE)) {
    vec3 vr = voronoi(vec2(p.x * 9.0, p.y * 6.0) + 2.0);
    float m = smoothstep(0.0, -0.3, e.y) * smoothstep(0.9, 0.4, abs(e.x - 0.1) / r.x);
    col = mix(col, vec3(0.55, 0.45, 0.80), smoothstep(0.22, 0.12, vr.x) * m * clamp(uDensity, 0.0, 1.0) * 0.8);
  }
  return vec4(col, a);
}

// ---------------------------------------------------------------- shading
vec3 shadePetal(int i, vec2 p, Hit H, vec3 L, vec3 bg) {
  vec3 N = on(S_FOLDS) ? petalNormal(i, p, H.h) : vec3(0, 0, 1);
  if (uView == 2) return N * 0.5 + 0.5;

  float u = H.uv.x, v = H.uv.y;
  vec3 albedo = vec3(0.93, 0.925, 0.91);
  // the base of every petal catches the throat's yellow-green
  float baseTint = i == LIP ? 1.0 - smoothstep(0.1, 0.32, v) : 1.0 - smoothstep(0.0, 0.3, v);
  if (on(S_THROAT)) albedo = mix(albedo, vec3(0.86, 0.92, 0.60), baseTint * 0.8);

  if (on(S_VEINS)) {
    float fan = u * 5.0 + 0.35 * vnoise(vec2(v * 3.0, float(i) * 5.0));
    float line = smoothstep(0.86, 0.97, abs(fract(fan) - 0.5) * 2.0);
    line *= smoothstep(0.05, 0.3, v) * (1.0 - smoothstep(0.55, 0.95, v));
    albedo = mix(albedo, albedo * vec3(0.90, 0.93, 0.97), line * uVeins);
  }

  float purple = 0.0;
  if (i == LIP && on(S_SPECKLE)) {
    float m = speckleMask(H.uv), halo;
    purple = speckle(H.uv, m, halo);
    if (uView == 3) return vec3(1.0 - purple);
    vec3 deep = vec3(0.40, 0.25, 0.76), mid = vec3(0.50, 0.37, 0.85), lav = vec3(0.70, 0.62, 0.93);
    vec3 pc = mix(lav, mix(mid, deep, smoothstep(0.6, 1.0, m)), smoothstep(0.1, 0.6, m));
    // a lavender wash bleeds out around the dots, the way pigment does
    albedo = mix(albedo, vec3(0.80, 0.75, 0.95), clamp(halo * 0.45 + smoothstep(0.0, 0.6, m) * 0.25, 0.0, 0.6) * min(uDensity, 1.0));
    pc *= 0.9 + 0.2 * vnoise(H.uv * vec2(40.0, 25.0));
    albedo = mix(albedo, pc, purple);
  }
  if (uView == 3) return vec3(1);

  // wrap lighting; shadows turn blue-grey (sky fill), not grey
  float wrap = clamp((dot(N, L) + 0.55) / 1.55, 0.0, 1.0);
  vec3 light = mix(vec3(0.76, 0.81, 0.91), vec3(1.05, 1.03, 0.99), smoothstep(0.2, 0.85, wrap));

  // contact shadow from petals stacked above this one
  float occ = 0.0;
  if (on(S_SHADOW)) {
    for (int j = i + 1; j < NP; j++) {
      Hit o = petal(j, p + uLight * 0.07);
      occ = max(occ, smoothstep(0.08, -0.04, o.d));
    }
  }
  light = mix(light, vec3(0.62, 0.68, 0.82), occ * 0.55);
  if (uView == 4) return light * 0.9;

  vec3 c = albedo * light;

  // velvet: brightest where the surface turns away from you, the rolled rims
  if (on(S_SHEEN)) {
    float rim = pow(1.0 - clamp(N.z, 0.0, 1.0), 1.6);
    c += uSheen * rim * vec3(0.80, 0.84, 0.98) * (0.35 + 0.65 * wrap) * (1.0 - 0.5 * purple);
  }

  // sugar: each epidermal cell is a tiny dome with its own facet; a few of
  // them line up with the light and glint
  if (on(S_SPARKLE)) {
    vec3 vr = voronoi(p * 48.0);
    float dome = 1.0 - smoothstep(0.0, 0.75, vr.x);
    c *= 0.975 + 0.035 * dome;
    vec2 tilt = hash22(vr.yz) * 2.0 - 1.0;
    vec3 fN = normalize(N + vec3(tilt * 0.4, 0.0));
    vec3 Hv = normalize(L + vec3(0, 0, 1));
    float g = pow(max(dot(fN, Hv), 0.0), 400.0) * smoothstep(0.5, 0.1, vr.x);
    c += uSparkle * g * vec3(1.0, 0.99, 0.96) * 0.4 * (1.0 - occ) * (1.0 - 0.7 * purple);
  }

  // thin petal rims let the background through
  if (on(S_TRANSL)) {
    float edge = smoothstep(-0.10, 0.0, H.d);
    c = mix(c, c * 0.78 + bg * 0.22 + vec3(0.03), edge * uTransl * 0.8);
  }
  return c;
}

void main() {
  vec2 frag = gl_FragCoord.xy;
  float px = uSpan / uRes.y;
  vec2 p = (frag - 0.5 * uRes) * px + uCenter;
  // the whole stem sways a little about a pivot below the flower
  vec2 pivot = vec2(0.0, -3.5);
  p = rot(0.012 * sin(uTime * 0.45)) * (p - pivot) + pivot;

  vec3 L = normalize(vec3(uLight, 0.85));
  vec3 bg = backdrop(p);
  vec3 col = bg;

  bool near = uView == 1 || length((p - vec2(-0.15, -0.3)) * vec2(0.48, 0.52)) < 1.3;

  Hit hs[NP];
  float dU = 1e3;
  for (int i = 0; i < NP; i++) {
    if (near) hs[i] = petal(i, p);
    else hs[i] = Hit(1e3, 0.0, vec2(0));
    dU = min(dU, hs[i].d);
  }

  if (uView == 1) {
    // the distance field itself: bands every 0.1 units, red inside
    float d = dU;
    vec3 c = d < 0.0 ? vec3(0.85, 0.45, 0.35) : vec3(0.35, 0.55, 0.85);
    c *= 0.75 + 0.25 * cos(d * 62.8);
    c = mix(c, vec3(1), smoothstep(px * 2.0, 0.0, abs(d)));
    outColor = vec4(c * (1.0 - exp(-6.0 * abs(d)) * 0.4), 1.0);
    return;
  }

  // soft drop shadow on the backdrop
  if (on(S_SHADOW) && uView == 0) {
    float ds = 1e3;
    vec2 sp = p + uLight * 0.28;
    if (length((sp - vec2(-0.15, -0.3)) * vec2(0.48, 0.52)) < 1.3)
      for (int i = 0; i < NP; i++) ds = min(ds, petal(i, sp).d);
    col *= 1.0 - (uBackdrop == 0 ? 0.45 : 0.3) * smoothstep(0.35, -0.25, ds);
  }
  if (uView != 0) col = uView == 3 ? vec3(0.5) : vec3(0.12);

  // the throat is the mouth of the corolla tube: it sits behind every petal
  // and shows through the gap between the upper lip and the lower lip
  if (on(S_THROAT)) {
    vec4 t = throat(p, L);
    if (uView == 0) col = mix(col, t.rgb, t.a);
    else if (uView == 4 || uView == 2) col = mix(col, uView == 2 ? vec3(0.5, 0.5, 1.0) : vec3(0.8), t.a);
  }
  for (int i = 0; i < NP; i++) {
    Hit H = hs[i];
    float a = smoothstep(px, -px, H.d);
    if (a <= 0.0) continue;
    col = mix(col, shadePetal(i, p, H, L, bg), a);
  }

  if (uView == 0 && on(S_GRAIN)) {
    vec2 q = frag / uRes - 0.5;
    col *= 1.0 - 0.55 * dot(q, q);
    col += (hash12(frag + fract(uTime * 7.3) * 517.0) - 0.5) * 0.07 * uGrain;
  }
  outColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;
