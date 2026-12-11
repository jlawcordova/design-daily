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
    vec3 col = mix(vec3(0.015), vec3(0.09, 0.09, 0.1), smoothstep(-0.3, 0.6, d.y));
    float phi = atan(d.z, d.x);
    float boxA = smoothstep(0.32, 0.26, abs(phi - 0.7)) * smoothstep(0.75, 0.6, abs(d.y - 0.05));
    float boxB = smoothstep(0.12, 0.08, abs(phi + 2.3)) * smoothstep(0.9, 0.7, abs(d.y));
    float top = smoothstep(0.82, 0.95, d.y);
    return col + vec3(1.0, 0.97, 0.92) * (boxA * 3.2 + boxB * 2.0 + top * 1.2);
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

  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

  // Where on screen does a ray bent by refract() land? We take the bend
  // (refracted direction minus the straight-through view direction), move
  // it into view space and use its x/y as a UV offset.
  vec2 refractOffset(vec3 V, vec3 N, float eta) {
    vec3 R = refract(V, N, eta);
    if (dot(R, R) < 1e-4) return vec2(0.0); // total internal reflection
    vec3 bend = (viewMatrix * vec4(R - V, 0.0)).xyz;
    return bend.xy * uThickness * 0.12 * uRefractOn;
  }

  // Spectral weights for a sample at t ∈ [0,1] (red → violet).
  vec3 spectrum(float t) {
    return clamp(vec3(1.5 - abs(t - 0.1) * 4.0, 1.5 - abs(t - 0.5) * 4.0, 1.5 - abs(t - 0.9) * 4.0), 0.0, 1.0);
  }

  // Refraction + dispersion + frost in one loop. Each sample is one
  // wavelength with its own IOR (Cauchy: shorter wavelengths bend more),
  // and a small rotated jitter that blurs the lookup like frosted glass.
  vec3 transmitted(vec3 V, vec3 N, bool entering) {
    vec2 uv = gl_FragCoord.xy / uRes;
    const int SAMPLES = 12;
    vec3 sum = vec3(0.0), wsum = vec3(0.0);
    float jitter = hash(gl_FragCoord.xy);
    for (int i = 0; i < SAMPLES; i++) {
      float t = (float(i) + jitter) / float(SAMPLES);
      float ior = uIor + uDispersion * uDispersionOn * (t - 0.5) * 2.0;
      float eta = entering ? 1.0 / ior : ior;
      vec2 off = refractOffset(V, N, eta);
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
        vec3 N = -normalize(vNormal);
        vec3 col = transmitted(V, N, false);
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
      uniform float uAbsorb, uFresnel;
      uniform float uAbsorbOn, uFresnelOn, uSpecOn, uBackOn;

      void main() {
        vec3 V = normalize(vWorldPos - cameraPosition);
        vec3 N = normalize(vNormal);
        vec2 uv = gl_FragCoord.xy / uRes;

        // Refraction (+ dispersion, frost) of whatever is behind: the
        // back-face pass if it's on, else the bare background.
        vec3 col = transmitted(V, N, true);

        // Beer-Lambert: light fades exponentially with distance travelled
        // in the glass, faster for the colours the glass absorbs. The
        // thickness is back-wall depth minus front-wall depth.
        float frontDist = length(vWorldPos - cameraPosition);
        float backDist = texture2D(uScene, uv).a;
        float thick = (uBackOn > 0.5 && backDist > 0.0) ? max(backDist - frontDist, 0.0) : 0.35;
        vec3 absorbCoef = (1.0 - uTint) * uAbsorb * 2.5;
        col *= mix(vec3(1.0), exp(-absorbCoef * thick), uAbsorbOn);

        // Fresnel: glass reflects more at grazing angles. Schlick's
        // approximation, with F0 from the IOR (≈4% for ior 1.5).
        float cosT = clamp(dot(-V, N), 0.0, 1.0);
        float f0 = pow((uIor - 1.0) / (uIor + 1.0), 2.0);
        float F = (f0 + (1.0 - f0) * pow(1.0 - cosT, 5.0)) * uFresnel * uFresnelOn;
        col = mix(col, studioEnv(reflect(V, N)), clamp(F, 0.0, 1.0));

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
