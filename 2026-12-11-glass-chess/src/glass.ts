// The glass, hand-written instead of MeshPhysicalMaterial's `transmission`,
// so every stage of the look is a few visible lines you can switch off.
//
// Two passes:
//   1. BACK FACES → backRT. Draw only the inside of the far wall. Each pixel
//      refracts the background once (glass → air) and stores, in alpha, how
//      far that back wall is from the camera.
//   2. FRONT FACES → screen. Refract again (air → glass), now sampling
//      backRT, so light has bent at both walls. The distance to the back
//      wall minus the distance to the front wall is the thickness the light
//      travelled through, which drives Beer-Lambert absorption.
//
// Everything works in screen space: "refraction" means reading the
// background texture at a position shifted by the bent ray. It's a fake
// (no real ray tracing) but it's the same fake most real-time glass uses.

import * as THREE from "three";

export const STAGES = [
  "motion",
  "flow",
  "back",
  "refraction",
  "dispersion",
  "absorption",
  "fresnel",
  "specular",
  "bloom",
  "grain",
] as const;
export type Stage = (typeof STAGES)[number];

// A studio environment made of maths instead of an HDR file: dark floor,
// soft sky and two tall softboxes. Shared by both passes for reflections
// and for total internal reflection.
const ENV = /* glsl */ `
  vec3 studioEnv(vec3 d) {
    // Wide, soft gradients rather than hard-edged boxes: polished liquid
    // metal reflects long smooth bands, so the env should be made of them.
    float h = d.y;
    vec3 col = mix(vec3(0.02, 0.02, 0.025), vec3(0.12, 0.12, 0.14), smoothstep(-0.6, 0.9, h));
    col += vec3(0.9, 0.88, 0.85) * pow(smoothstep(-0.15, 0.05, h) * smoothstep(0.35, 0.05, h), 2.0) * 0.6; // horizon band
    float phi = atan(d.z, d.x);
    float boxA = exp(-pow((phi - 0.7) / 0.35, 2.0)) * smoothstep(0.95, 0.2, abs(h - 0.1));
    float boxB = exp(-pow((phi + 2.3) / 0.18, 2.0)) * smoothstep(1.0, 0.3, abs(h));
    float top = smoothstep(0.55, 1.0, h);
    return col + vec3(1.0, 0.97, 0.92) * (boxA * 2.6 + boxB * 1.6 + top * 1.1);
  }
`;

// "Flow": a slowly moving 3D noise field that bends the normals, so the
// surface reads like a liquid skin instead of cut glass. Simplex noise by
// Ian McEwan / Ashima Arts (MIT).
const FLOW = /* glsl */ `
  uniform float uTime, uFlow, uFlowOn;
  vec4 permute(vec4 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }
  vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
  float snoise(vec3 v) {
    const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    vec3 i = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + 2.0 * C.xxx;
    vec3 x3 = x0 - 1.0 + 3.0 * C.xxx;
    i = mod(i, 289.0);
    vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
    float n_ = 1.0 / 7.0;
    vec3 ns = n_ * D.wyz - D.xzx;
    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);
    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);
    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);
    vec4 s0 = floor(b0) * 2.0 + 1.0;
    vec4 s1 = floor(b1) * 2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);
    vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
    p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
    vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
    m = m * m;
    return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
  }
  // Tilt N by the noise gradient (finite differences), keeping only the
  // part tangent to the surface. Rising slowly, like a poured liquid.
  vec3 flowNormal(vec3 N, vec3 p) {
    if (uFlowOn < 0.5 || uFlow <= 0.0) return N;
    vec3 q = p * vec3(1.15, 0.7, 1.15) + vec3(0.0, -uTime * 0.35, uTime * 0.1);
    const float e = 0.04;
    float n0 = snoise(q);
    vec3 grad = vec3(snoise(q + vec3(e, 0, 0)) - n0, snoise(q + vec3(0, e, 0)) - n0, snoise(q + vec3(0, 0, e)) - n0) / e;
    grad -= dot(grad, N) * N;
    return normalize(N - grad * uFlow * 0.35);
  }
`;

const VERT = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vNormal;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const COMMON = /* glsl */ `
  uniform sampler2D uScene;
  uniform vec2 uRes;
  uniform float uIor, uDispersion, uThickness, uFrost;
  uniform float uRefractOn, uDispersionOn;
  varying vec3 vWorldPos;
  varying vec3 vNormal;
  ${ENV}
  ${FLOW}

  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

  // Where on screen does a ray bent by refract() land? We take the bend
  // (refracted direction minus the straight-through view direction), move
  // it into view space and use its x/y as a UV offset.
  vec2 refractOffset(vec3 V, vec3 N, float eta, float depth) {
    vec3 R = refract(V, N, eta);
    if (dot(R, R) < 1e-4) return vec2(0.0); // total internal reflection
    vec3 bend = (viewMatrix * vec4(R - V, 0.0)).xyz;
    return bend.xy * uThickness * 0.12 * depth * uRefractOn;
  }

  // Spectral weights for a sample at t ∈ [0,1] (red → violet).
  vec3 spectrum(float t) {
    return clamp(vec3(1.5 - abs(t - 0.1) * 4.0, 1.5 - abs(t - 0.5) * 4.0, 1.5 - abs(t - 0.9) * 4.0), 0.0, 1.0);
  }

  // Refraction + dispersion + frost in one loop. Each sample is one
  // wavelength with its own IOR (Cauchy: shorter wavelengths bend more),
  // and a small rotated jitter that blurs the lookup like frosted glass.
  //
  // depth scales the shift: a ray that crosses more glass before it
  // leaves has drifted further, so thick parts bend (and split colours)
  // more than thin ones. That gradient is what makes a piece read as a
  // solid lens rather than a thin shell with something painted on it.
  vec3 transmitted(vec3 V, vec3 N, bool entering, float depth) {
    vec2 uv = gl_FragCoord.xy / uRes;
    const int SAMPLES = 12;
    vec3 sum = vec3(0.0), wsum = vec3(0.0);
    float jitter = hash(gl_FragCoord.xy);
    for (int i = 0; i < SAMPLES; i++) {
      float t = (float(i) + jitter) / float(SAMPLES);
      float ior = uIor + uDispersion * uDispersionOn * (t - 0.5) * 2.0;
      float eta = entering ? 1.0 / ior : ior;
      vec2 off = refractOffset(V, N, eta, depth);
      float a = (float(i) * 2.39996 + jitter * 6.283);
      float rad = sqrt((float(i) + 0.5) / float(SAMPLES)) * uFrost * 0.035;
      vec2 frost = vec2(cos(a), sin(a)) * rad;
      vec3 w = uDispersionOn > 0.5 ? spectrum(t) : vec3(1.0);
      sum += texture2D(uScene, uv + off + frost).rgb * w;
      wsum += w;
    }
    return sum / wsum;
  }
`;

export type GlassUniforms = ReturnType<typeof createUniforms>;

function createUniforms() {
  return {
    uScene: { value: null as THREE.Texture | null },
    uRes: { value: new THREE.Vector2(1, 1) },
    uIor: { value: 1.5 },
    uDispersion: { value: 0.05 },
    uThickness: { value: 1 },
    uFrost: { value: 0 },
    uTint: { value: new THREE.Color("#bfe3ff") },
    uAbsorb: { value: 0.8 },
    uFresnel: { value: 1 },
    uMetal: { value: 0.5 },
    uTime: { value: 0 },
    uProj: { value: new THREE.Matrix4() },
    uFlow: { value: 0.4 },
    uFlowOn: { value: 1 },
    uRefractOn: { value: 1 },
    uDispersionOn: { value: 1 },
    uAbsorbOn: { value: 1 },
    uFresnelOn: { value: 1 },
    uSpecOn: { value: 1 },
    uBackOn: { value: 1 },
  };
}

export function createGlass() {
  const uniforms = createUniforms();

  // Pass 1: the far wall, seen from inside. Normals point outward, so we
  // flip them, and the ray leaves glass for air (eta = ior).
  const back = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    vertexShader: VERT,
    fragmentShader: /* glsl */ `
      ${COMMON}
      void main() {
        vec3 V = normalize(vWorldPos - cameraPosition);
        vec3 N = -flowNormal(normalize(vNormal), vWorldPos);
        vec3 col = transmitted(V, N, false, 1.0);
        // Rays that can't escape (total internal reflection) bounce back
        // in and pick up the environment instead: the dark/bright bands
        // you see inside thick glass.
        float ior = uIor;
        vec3 R = refract(V, N, ior);
        if (dot(R, R) < 1e-4 && uRefractOn > 0.5) col = mix(col, studioEnv(reflect(V, N)), 0.85);
        gl_FragColor = vec4(col, length(vWorldPos - cameraPosition));
      }`,
  });

  // Pass 2: the near wall, composited over the background on screen.
  const front = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.FrontSide,
    vertexShader: VERT,
    fragmentShader: /* glsl */ `
      ${COMMON}
      uniform vec3 uTint;
      uniform float uAbsorb, uFresnel, uMetal;
      uniform float uAbsorbOn, uFresnelOn, uSpecOn, uBackOn;
      uniform mat4 uProj; // fragment shaders don't get projectionMatrix

      void main() {
        vec3 V = normalize(vWorldPos - cameraPosition);
        vec3 N = flowNormal(normalize(vNormal), vWorldPos);
        vec2 uv = gl_FragCoord.xy / uRes;

        // Thickness: back-wall depth (from the back-face pass) minus
        // front-wall depth. It drives both the lens strength and absorption.
        float frontDist = length(vWorldPos - cameraPosition);
        float backDist = texture2D(uScene, uv).a;
        float thick = (uBackOn > 0.5 && backDist > 0.0) ? max(backDist - frontDist, 0.0) : 0.35;

        // Refraction through a solid: follow the bent ray *inside* the
        // glass for the thickness we measured, project where it comes out
        // back onto the screen, and read the back-face pass there (which
        // has already done the second bend, glass → air). Thick parts send
        // the ray far, so the base and head flip and squeeze the scene
        // like a real lens; the thin stem barely moves it. One ray per
        // wavelength, so the colours land in different places.
        vec3 col;
        {
          const int SAMPLES = 12;
          vec3 sum = vec3(0.0), wsum = vec3(0.0);
          float jitter = hash(gl_FragCoord.xy);
          for (int i = 0; i < SAMPLES; i++) {
            float t = (float(i) + jitter) / float(SAMPLES);
            float ior = uIor + uDispersion * uDispersionOn * (t - 0.5) * 2.0;
            vec3 Ri = refract(V, N, 1.0 / ior);
            vec3 travel = mix(V, Ri, uRefractOn) * thick * uThickness;
            vec4 clip = uProj * viewMatrix * vec4(vWorldPos + travel, 1.0);
            vec2 uvE = mix(uv, clip.xy / clip.w * 0.5 + 0.5, uRefractOn);
            float a = float(i) * 2.39996 + jitter * 6.283;
            vec2 frost = vec2(cos(a), sin(a)) * sqrt((float(i) + 0.5) / float(SAMPLES)) * uFrost * 0.035;
            vec3 w = uDispersionOn > 0.5 ? spectrum(t) : vec3(1.0);
            sum += texture2D(uScene, uvE + frost).rgb * w;
            wsum += w;
          }
          col = sum / wsum;
        }

        // Light that bounced off the inside of the far wall: the refracted
        // ray, mirrored by the back surface, picking up the studio. Faint,
        // and only where there's depth: it fills the volume.
        vec3 Rin = refract(V, N, 1.0 / uIor);
        col += studioEnv(reflect(Rin, N)) * 0.06 * thick * uRefractOn;

        // Beer-Lambert: light fades exponentially with distance travelled
        // in the glass, faster for the colours the glass absorbs.
        vec3 absorbCoef = (1.0 - uTint) * uAbsorb * 2.5;
        col *= mix(vec3(1.0), exp(-absorbCoef * thick), uAbsorbOn);

        // Fresnel: glass reflects more at grazing angles. Schlick's
        // approximation, with F0 from the IOR (≈4% for ior 1.5). "Metal"
        // raises F0 towards a metal's (~70%), so the surface mirrors more
        // everywhere, not just at the rim: that's the liquid-chrome look.
        float cosT = clamp(dot(-V, N), 0.0, 1.0);
        float f0 = mix(pow((uIor - 1.0) / (uIor + 1.0), 2.0), 0.7, uMetal);
        float F = (f0 + (1.0 - f0) * pow(1.0 - cosT, 5.0)) * uFresnel * uFresnelOn;

        // What does it reflect? The studio, plus the background itself,
        // looked up in screen space along the reflected ray: a liquid
        // metal picks up the colours of the room it's in.
        vec3 Rw = reflect(V, N);
        vec2 rOff = (viewMatrix * vec4(Rw, 0.0)).xy * 0.22;
        vec3 roomRefl = texture2D(uScene, uv + rOff).rgb;
        vec3 refl = mix(studioEnv(Rw), roomRefl * 0.95 + studioEnv(Rw) * 0.3, 0.55);
        refl *= mix(vec3(1.0), uTint, uMetal * 0.6); // metals tint their reflections
        col = mix(col, refl, clamp(F, 0.0, 1.0));

        // Specular: two sharp lights (Blinn-Phong), pushed above 1.0 so the
        // bloom pass catches them.
        vec3 L1 = normalize(vec3(0.6, 0.8, 0.5));
        vec3 L2 = normalize(vec3(-0.8, 0.3, -0.4));
        float s = pow(max(dot(N, normalize(L1 - V)), 0.0), 220.0) * 4.0
                + pow(max(dot(N, normalize(L2 - V)), 0.0), 120.0) * 1.5;
        col += s * uSpecOn;

        gl_FragColor = vec4(col, 1.0);
      }`,
  });

  return { uniforms, back, front };
}
