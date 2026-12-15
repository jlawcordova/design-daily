// GLSL for the page. Two programs share the COMMON block:
//
//   GLITTER  full-screen pass: white paper with metal glitter flakes glued in.
//   STICKER  one textured quad per sticker: silver / holographic foil,
//            printed ink, white die-cut border, laminate gloss, drop shadow.
//
// Everything is lit by the same two lights, in CSS pixels with y down and
// z towards the viewer:
//   - a small "lamp" hovering above the pointer (uLight), which is what makes
//     a flake flash or a sticker shine where the pointer is, and
//   - a fixed window to the upper left (WIN), so the page still sparkles a
//     little when the pointer is away.
// The viewer (uEye) sits far above the page centre and shifts a little with
// the pointer or the phone's tilt, which is what makes glitter twinkle as
// you move: the half vector between light and eye moves, so a different set
// of flakes lines up with it.

// Stage bits (keep in sync with pipeline.ts)
export const STAGE_BITS = {
  flakes: 1,
  flash: 2,
  glint: 4,
  foil: 8,
  holo: 16,
  emboss: 32,
  laminate: 64,
  shadow: 128,
} as const;

const COMMON = /* glsl */ `#version 300 es
precision highp float;

uniform vec2 uView;      // viewport, CSS px
uniform float uDpr;
uniform vec3 uLight;     // lamp above the pointer, CSS px
uniform vec3 uEye;       // viewer, CSS px
uniform vec2 uEnvShift;  // slides the room reflection with pointer / tilt
uniform int uStages;
uniform float uTime;

bool on(int bit) { return (uStages & bit) != 0; }

const vec3 WIN = normalize(vec3(-0.45, -0.6, 0.66));

// Dave Hoskins' hash without sine: stable on every GPU.
vec4 hash42(vec2 p) {
  vec4 p4 = fract(vec4(p.xyxy) * vec4(.1031, .1030, .0973, .1099));
  p4 += dot(p4, p4.wzxy + 33.33);
  return fract((p4.xxyz + p4.yzzw) * p4.zywx);
}
float hash21(vec2 p) { return hash42(p).x; }

float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  float a = hash21(i), b = hash21(i + vec2(1, 0)), c = hash21(i + vec2(0, 1)), d = hash21(i + vec2(1, 1));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float fbm(vec2 p) {
  float s = 0., a = .5;
  for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + 17.1; a *= .5; }
  return s;
}

// A rainbow that runs violet → red and back, smooth (no hard hue seams).
vec3 spectral(float x) {
  vec3 c = clamp(abs(fract(x + vec3(0., 2., 1.) / 3.) * 6. - 3.) - 1., 0., 1.);
  return c * c * (3. - 2. * c);
}

// The room the foil reflects. Metal only reads as metal when it mirrors
// something with contrast, so this is not a smooth sky: a bright window up
// and to the left, a strip light on the right, a dim ceiling, and the
// viewer's own dark silhouette straight overhead.
vec3 env(vec3 R) {
  vec2 d = R.xy / max(R.z, 0.12) + uEnvShift;
  float g = 0.66 + 0.2 * smoothstep(1.6, -1.6, d.y);
  vec2 w = (d - vec2(-0.75, -0.85)) / vec2(0.5, 0.36);
  g += 1.8 * smoothstep(1.0, 0.55, max(abs(w.x), abs(w.y)));
  g += 1.0 * smoothstep(0.16, 0.04, abs(d.x - 0.95)) * smoothstep(1.8, 0.9, abs(d.y + 0.2));
  // soft bands, like the edge of a desk and a far wall
  g -= 0.16 * smoothstep(0.25, 0.0, abs(d.y - 0.75)) + 0.12 * smoothstep(0.3, 0.0, abs(d.x + 0.6));
  vec2 m = d - vec2(0.05, 0.2);
  g *= 1. - 0.22 * exp(-dot(m, m) * 7.);
  return vec3(g) * vec3(1.0, 0.99, 0.97);
}

float sdHex(vec2 p, float r) {
  const vec3 k = vec3(-0.866025404, 0.5, 0.577350269);
  p = abs(p);
  p -= 2.0 * min(dot(k.xy, p), 0.0) * k.xy;
  p -= vec2(clamp(p.x, -k.z * r, k.z * r), r);
  return length(p) * sign(p.y);
}

// Glitter colours as a 90s craft-store tube mixes them.
vec3 flakeTint(float t, vec3 N, vec3 V, float h) {
  if (t < 0.34) return vec3(0.93, 0.94, 0.97);                 // silver
  if (t < 0.64) {                                             // iridescent
    float x = h + 2.2 * (1. - dot(N, V)) + 1.6 * dot(N.xy, vec2(0.7, 0.4));
    return mix(vec3(1.), spectral(x), 0.85);
  }
  if (t < 0.79) return vec3(1.0, 0.46, 0.76);                 // pink
  if (t < 0.88) return vec3(0.76, 0.62, 1.0);                 // lilac
  if (t < 0.95) return vec3(1.0, 0.82, 0.45);                 // gold
  return vec3(0.52, 0.9, 1.0);                                // aqua
}

// One flake's colour. A flake is a flat mirror, so the whole hexagon gets
// one colour: either the dim room (most of the time) or a flash of the lamp
// or the window when its normal sits right on the half vector.
vec3 shadeFlake(vec3 P, vec3 N, float tint, float h, float gain, out float I, out vec3 fc) {
  vec3 V = normalize(uEye - P);
  vec3 L = normalize(uLight - P);
  vec3 tc = flakeTint(tint, N, V, h);
  // The colour of a flash. On white paper a white flash is invisible, so
  // what you actually notice is colour: tinted flakes flash their own hue
  // at full strength, and silver flakes split the lamp into a rainbow
  // (their embossed surface is a tiny grating, like most craft glitter).
  fc = tint < 0.34 ? spectral(h * 3.7 + dot(N.xy, vec2(3.1, 2.3))) : tc;
  fc = fc / max(max(fc.r, max(fc.g, fc.b)), 1e-3);
  vec3 R = reflect(-V, N);
  // off-angle, a coloured flake looks like dull, darker metal of its colour
  vec3 off = mix(vec3(dot(tc, vec3(0.333))), tc, 0.7);
  vec3 col = off * max(env(R) * 0.95 - 0.22, 0.05);
  I = 0.;
  if (on(2)) {
    float nh = max(dot(N, normalize(L + V)), 0.);
    float nw = max(dot(N, normalize(WIN + V)), 0.);
    I = gain * (40. * pow(nh, 1400.) + 2.2 * pow(nh, 160.) + 10. * pow(nw, 1400.));
    col += fc * I;
  }
  return col;
}

// A field of hexagonal flakes on a jittered grid. Each cell may hold one
// flake; the 3x3 neighbourhood lets flakes (and their glints) cross cells.
// Returns colour in rgb, coverage in a, and lays star glints into glow
// (premultiplied colour + coverage, composited over everything after).
vec4 flakes(vec2 p, float cell, float seed, float density, float rMin, float rMax,
            float tiltMax, float gain, mat2 frame, vec2 origin, vec3 Nbase, float z, inout vec4 glow) {
  vec2 c = floor(p / cell);
  vec4 acc = vec4(0.);
  for (int j = -1; j <= 1; j++)
  for (int i = -1; i <= 1; i++) {
    vec2 id = c + vec2(i, j);
    vec4 h = hash42(id + seed);
    if (h.x > density) continue;
    vec4 h2 = hash42(id * 1.37 + seed + 91.7);
    vec2 ctr = (id + 0.15 + 0.7 * h.yz) * cell;
    float r = mix(rMin, rMax, h.w);
    float a = h2.w * 6.2832;
    vec2 q = p - ctr;
    vec2 qr = mat2(cos(a), -sin(a), sin(a), cos(a)) * q;
    float d = sdHex(qr, r);
    float aa = 0.7 / uDpr;
    float cover = 1. - smoothstep(-aa, aa, d);

    // random tilt inside a cone, around the surface normal it is glued to
    float tilt = tiltMax * sqrt(h2.x);
    float az = 6.2832 * h2.y;
    vec3 n = vec3(sin(tilt) * cos(az), sin(tilt) * sin(az), cos(tilt));
    n.xy = frame * n.xy;
    vec3 N = normalize(n + vec3(Nbase.xy, Nbase.z - 1.));

    if (cover <= 0. && !on(4)) continue;
    vec2 pc = origin + frame * ctr;   // flake centre in screen px
    float I;
    vec3 fc;
    vec3 col = shadeFlake(vec3(pc, z), N, h2.z, h.y + h2.x, gain, I, fc);
    acc.rgb += col * cover;
    acc.a += cover;

    // Star glint: a camera-like 4-point burst around bright flashes,
    // in screen axes (the "lens" does not rotate with the flake).
    if (on(4) && I > 1.2) {
      vec2 sq = frame * q;
      float s = min(I - 1.2, 40.);
      float len = min(cell * (0.45 + 0.05 * s), cell * 1.1);
      float w = 0.9 / uDpr + 0.35;
      float ray = exp(-abs(sq.y) / w) * exp(-abs(sq.x) / len) + exp(-abs(sq.x) / w) * exp(-abs(sq.y) / len);
      vec2 dq = mat2(0.7071, -0.7071, 0.7071, 0.7071) * sq;
      ray += 0.35 * (exp(-abs(dq.y) / w) * exp(-abs(dq.x) / (len * 0.5)) + exp(-abs(dq.x) / w) * exp(-abs(dq.y) / (len * 0.5)));
      float halo = exp(-length(sq) / (r * 1.4));
      float ga = clamp((ray * 0.09 + halo * 0.06) * s, 0., 0.92);
      // lens fringes: the rays shift hue along their length
      vec3 gc = mix(fc, spectral(length(sq) / len * 0.8 + h.y), 0.35);
      glow += vec4(gc * ga, ga);
    }
  }
  return acc;
}

// Soft tonemap that keeps paper white at exactly 1: over-bright flashes
// keep their hue at the core and bloom to white.
vec3 finish(vec3 c) {
  float m = max(c.r, max(c.g, c.b));
  if (m > 1.) c = mix(c / m, vec3(1.), clamp((m - 1.) * 0.06, 0., 0.6));
  return clamp(c, 0., 1.);
}
`;

export const FULL_VERT = /* glsl */ `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0., 1.); }
`;

export const GLITTER_FRAG =
  COMMON +
  /* glsl */ `
uniform float uDensity;   // overall amount of glitter
uniform float uSize;      // flake size multiplier
out vec4 fragColor;

void main() {
  vec2 p = vec2(gl_FragCoord.x, uView.y * uDpr - gl_FragCoord.y) / uDpr;   // CSS px, y down
  vec3 col = vec3(1.);
  if (!on(1)) { fragColor = vec4(1.); return; }

  // Glitter isn't even: it clumps where the glue was, and thins to stray
  // flakes elsewhere. A slow fBm decides how much glue each area got.
  float glue = fbm(p / 240. + 3.7);
  float dens = uDensity * (0.08 + 0.95 * smoothstep(0.5, 0.78, glue));

  vec4 glow = vec4(0.);
  mat2 I2 = mat2(1.);
  vec3 Nup = vec3(0., 0., 1.);
  float s = uSize;
  vec4 a = flakes(p, 3.6 * s, 0., dens * 0.5, 0.65 * s, 1.1 * s, 0.6, 1.0, I2, vec2(0.), Nup, 0., glow);
  vec4 b = flakes(p, 7. * s, 17., dens * 0.4, 1.2 * s, 2.0 * s, 0.5, 1.0, I2, vec2(0.), Nup, 0., glow);
  vec4 c = flakes(p, 15. * s, 41., dens * 0.16, 2.0 * s, 3.0 * s, 0.45, 1.0, I2, vec2(0.), Nup, 0., glow);

  // composite the layers over paper (flakes rarely overlap; when they do,
  // the bigger one sits on top)
  col = mix(col, a.rgb / max(a.a, 1e-3), clamp(a.a, 0., 1.));
  col = mix(col, b.rgb / max(b.a, 1e-3), clamp(b.a, 0., 1.));
  col = mix(col, c.rgb / max(c.a, 1e-3), clamp(c.a, 0., 1.));
  col = finish(col);
  col = mix(col, glow.rgb / max(glow.a, 1e-3), clamp(glow.a, 0., 1.));
  fragColor = vec4(finish(col), 1.);
}
`;

export const STICKER_VERT = /* glsl */ `#version 300 es
in vec2 aPos;            // unit quad, -0.5..0.5
uniform vec2 uView;
uniform vec2 uCenter;    // CSS px
uniform vec2 uSize;      // quad size, CSS px
uniform float uRot;
uniform float uScale;
uniform vec2 uOffset;    // shadow offset
out vec2 vUv;
out vec2 vPx;
void main() {
  vec2 p = aPos * uSize * uScale;
  float c = cos(uRot), s = sin(uRot);
  p = mat2(c, s, -s, c) * p + uCenter + uOffset;
  vPx = p;
  vUv = aPos + 0.5;
  gl_Position = vec4((p / uView * 2. - 1.) * vec2(1., -1.), 0., 1.);
}
`;

export const STICKER_FRAG =
  COMMON +
  /* glsl */ `
uniform sampler2D uA;    // rgb: ink / tint colour, a: sticker shape (with border)
uniform sampler2D uB;    // r: height, g: foil, b: unused, a: blurred shape (shadow)
uniform vec2 uTexel;
uniform vec2 uSize;
uniform float uRot;
uniform float uLift;     // 0 resting, 1 lifted under the pointer
uniform vec2 uTilt;      // lean towards the pointer while hovered
uniform int uPattern;    // 0 prism mosaic, 1 rings, 2 glitter, 3 brushed
uniform float uHolo;
uniform float uSeed;
uniform float uHeight;   // puffiness in CSS px
uniform int uShadow;     // 1: draw the drop shadow instead
uniform float uShadowAmt;
in vec2 vUv;
in vec2 vPx;
out vec4 fragColor;

void main() {
  if (uShadow == 1) {
    float s = texture(uB, vUv).a;
    float a = s * uShadowAmt;
    fragColor = vec4(0., 0., 0., a);
    return;
  }
  vec4 A = texture(uA, vUv);
  if (A.a < 0.003) discard;
  vec4 B = texture(uB, vUv);

  // --- emboss: height map → normal, rotated into screen space -------------
  float c = cos(uRot), s = sin(uRot);
  mat2 toScreen = mat2(c, s, -s, c);
  vec3 N = vec3(0., 0., 1.);
  if (on(32)) {
    float hx = texture(uB, vUv + vec2(uTexel.x, 0.)).r - texture(uB, vUv - vec2(uTexel.x, 0.)).r;
    float hy = texture(uB, vUv + vec2(0., uTexel.y)).r - texture(uB, vUv - vec2(0., uTexel.y)).r;
    vec2 pxPerTexel = uSize * uTexel;
    vec2 grad = vec2(hx / pxPerTexel.x, hy / pxPerTexel.y) * 0.5 * uHeight;
    N = normalize(vec3(-toScreen * grad, 1.));
  }
  N = normalize(N + vec3(uTilt, 0.));

  vec3 P = vec3(vPx, 3. + uLift * 10. + B.r * uHeight);
  vec3 V = normalize(uEye - P);
  vec3 L = normalize(uLight - P);
  vec3 H = normalize(L + V);
  float nh = max(dot(N, H), 0.);
  float nw = max(dot(N, normalize(WIN + V)), 0.);
  vec3 R = reflect(-V, N);
  vec2 lp = (vUv - 0.5) * uSize;      // sticker-local px (pattern space)

  // --- silver foil: a mirror of the room, plus the lamp's hotspot ---------
  vec3 silver;
  float spec = 7. * pow(nh, 260.) + 0.9 * pow(nh, 28.) + 3. * pow(nw, 400.);
  if (on(8)) silver = vec3(0.93, 0.94, 0.97) * (env(R) * 1.1 + spec);
  else silver = vec3(0.78) * (0.85 + 0.15 * N.z);

  vec3 foil = silver;

  // --- holographic: an embossed diffraction grating ------------------------
  // A grating with direction g sends each wavelength off at its own angle,
  // so the colour you see depends on where the light and your eye are,
  // projected on g. Change either and the rainbow slides across.
  if (on(16) && uHolo > 0.) {
    vec2 g = vec2(1., 0.);
    float phase = 0.;
    float mask = 1.;
    if (uPattern == 0) {
      // prism mosaic: triangles, each pressed with its own grating angle
      vec2 q = lp / 13.;
      vec2 id = floor(q);
      vec2 f = fract(q);
      float tri = step(f.x, f.y);
      vec4 h = hash42(id * 2. + tri + uSeed);
      float ang = h.x * 3.1416;
      g = vec2(cos(ang), sin(ang));
      phase = h.y * 0.6;
      mask = 0.75 + 0.25 * h.z;
    } else if (uPattern == 1) {
      // concentric rings around the sticker centre
      vec2 r = lp - vec2(0., uSize.y * 0.18);
      g = normalize(r + 1e-4);
      phase = length(r) * 0.004;
    } else if (uPattern == 3) {
      // brushed: one direction, faint
      g = vec2(0.94, 0.34);
      mask = 0.5;
    }
    g = toScreen * g;
    vec2 tang = (L + V - N * (dot(L, N) + dot(V, N))).xy;
    float u = dot(tang, g);
    vec3 rainbow = spectral(u * 2.4 + phase + uSeed);
    // pastel away from the lamp, saturated where the light is diffracted
    // straight at you
    float lum = dot(silver, vec3(0.333));
    float sat = 0.28 + 0.6 * pow(nh, 5.);
    vec3 holo = mix(vec3(lum), rainbow * (0.55 + 0.7 * lum), sat) + spec * 0.85;
    if (uPattern == 2) {
      // glitter-filled foil: tiny flakes tilted every which way
      vec4 glow = vec4(0.);
      vec4 fl = flakes(lp, 3.6, uSeed * 13., 0.95, 1.1, 1.8, 0.5, 0.7, toScreen, vPx - toScreen * lp, N, P.z, glow);
      vec3 base = silver * 0.85;
      holo = mix(base, fl.rgb / max(fl.a, 1e-3) * 1.4, clamp(fl.a, 0., 1.));
      holo = mix(holo, glow.rgb / max(glow.a, 1e-3) * 1.6, clamp(glow.a, 0., 1.) * 0.8);
      mask = 1.;
    }
    foil = mix(silver, holo, clamp(uHolo * mask, 0., 1.));
  }

  // Transparent inks printed over the foil let it shine through, tinted.
  vec3 tint = A.rgb;
  foil *= tint;

  // --- the white paper border and opaque ink lines -------------------------
  float lam = clamp(dot(N, normalize(vec3(-0.3, -0.45, 0.84))), 0., 1.);
  vec3 paper = A.rgb * (0.9 + 0.1 * lam);
  // the die-cut edge: a hairline of paper thickness catching less light
  paper *= 0.9 + 0.1 * smoothstep(0.05, 0.3, B.r);

  vec3 col = mix(paper, foil, B.g);

  // --- laminate: a clear glossy coat over everything ----------------------
  if (on(64)) {
    float fres = 0.04 + 0.96 * pow(1. - max(dot(N, V), 0.), 5.);
    col += vec3(1.) * (0.9 * pow(nh, 140.) + 0.14 * pow(nh, 14.)) + env(R) * fres * 0.25;
  }

  fragColor = vec4(finish(col) * A.a, A.a);
}
`;
