// Procedural food materials: MeshPhysicalMaterial with its colour, roughness,
// normal, clearcoat and a subsurface term rewritten per pixel from 3D noise.
//
// Why patch the standard material instead of writing a ShaderMaterial: three's
// physical shading (GGX specular, image-based light from the environment,
// shadows, clearcoat, sheen, tone mapping) is the hard part of looking real.
// We keep all of it and only swap in where the *inputs* come from.
import * as THREE from "three";
import { NOISE_GLSL } from "./noise.ts";

export type Kind = "topBun" | "bottomBun" | "patty" | "sauce";
const KIND_ID: Record<Kind, number> = { topBun: 0, bottomBun: 1, patty: 2, sauce: 3 };

/** Stage switches, shared by every material (1 = on). */
export const stages = {
  maillard: { value: 1 }, // crust browning gradient
  crumb: { value: 1 }, // pores in the cut faces
  meat: { value: 1 }, // ground-meat chunks, crevices, fat specks
  bump: { value: 1 }, // per-pixel height → normal
  gloss: { value: 1 }, // grease / dressing clearcoat, egg-wash sheen
  sss: { value: 1 }, // light bleeding through the surface
  gapAO: { value: 1 }, // dark seams where the layers press together
};
export const shared = {
  bumpScale: { value: 1 },
  sssStrength: { value: 1 },
  brown: { value: 1 }, // how far the crust is baked
  sauceColor: { value: new THREE.Color("#ea9263") },
  explode: { value: 0 },
};

export const TOP_BUN_H = { value: 2.55 };

const HEADER = /* glsl */ `
varying vec3 vObj;
varying vec3 vObjN;
varying vec3 vAx; varying vec3 vAy; varying vec3 vAz;
uniform float uKind;
uniform float uCut;    // local y of this part's cut face (buns)
uniform float uCutDir; // +1 cut face looks up, -1 looks down
uniform float uH;      // part height
uniform vec2 uGaps;    // local y of faces pressed against a neighbour
uniform float sMaillard, sCrumb, sMeat, sBump, sGloss, sSss, sGapAO;
uniform float uBumpScale, uSssStrength, uBrown, uExplode;
uniform vec3 uSauce;
${NOISE_GLSL}

// ---------------------------------------------------------------- bun -----
float cutMask(vec3 p, vec3 n) {
  float r = length(p.xz);
  float face = smoothstep(0.55, 0.85, n.y * uCutDir);
  float onPlane = 1.0 - smoothstep(0.06, 0.16, abs(p.y - uCut));
  // The crust is a skin ~1-2 mm thick around the crumb; wobble its inner edge.
  float rim = 4.62 + 0.05 * snoise(p * 3.0);
  return face * onPlane * (1.0 - smoothstep(rim - 0.08, rim, r));
}

float crumbHeight(vec3 p) {
  // Two scales of gas cells: Worley F1 is small near a cell's centre,
  // so 1 - F1 turned into a pit gives round, irregular pores.
  vec3 w1 = worley(p * vec3(5.5, 4.0, 5.5));
  vec3 w2 = worley(p * 13.0 + 3.1);
  float pores = smoothstep(0.42, 0.15, w1.x) * 0.9 + smoothstep(0.38, 0.12, w2.x) * 0.45;
  float tear = 0.25 * fbm(p * 7.0, 3);
  return (tear * 0.015 - pores * 0.035) * sCrumb;
}

float crustHeight(vec3 p) {
  float wrinkle = fbm(p * vec3(1.4, 2.2, 1.4), 3) * 0.006;
  float skin = fbm(p * 18.0, 3) * 0.0008;
  return wrinkle + skin;
}

float bunHeight(vec3 p, vec3 n) {
  float m = cutMask(p, n);
  return mix(crustHeight(p), crumbHeight(p), m);
}

void bunSurface(vec3 p, vec3 n, out vec3 col, out float rough, out float coat, out vec3 sss) {
  float m = cutMask(p, n);
  float r = length(p.xz);
  // Crust: Maillard browning follows heat, and in an oven heat comes from
  // above and from the tray. The crown bakes darkest, the sides where buns
  // touched in the tray stay pale, the bottom gets a medium tan.
  float yh = clamp(p.y / uH, 0.0, 1.0);
  vec3 pale = vec3(0.94, 0.82, 0.62);
  vec3 gold = vec3(0.71, 0.50, 0.27);
  vec3 deep = vec3(0.40, 0.24, 0.10);
  vec3 crust;
  if (uKind < 0.5) {
    float b = smoothstep(0.06, 0.5, yh);
    float d = smoothstep(0.35, 0.95, yh) * (0.75 + 0.25 * snoise(p * 0.7));
    crust = mix(mix(pale, gold, b), deep, d * uBrown);
  } else {
    float underside = smoothstep(-0.3, -0.85, n.y);
    crust = mix(pale, mix(gold, deep, 0.35), underside * 0.85 * uBrown);
  }
  // Blotchy, uneven colour: no oven bakes evenly.
  float blot = fbm(p * 0.9 + 5.0, 3);
  crust *= 1.0 + 0.12 * blot;
  if (sMaillard < 0.5) crust = vec3(0.86, 0.72, 0.52);

  // Crumb: cream, pores shadowed inside, a faint golden ring near the crust.
  vec3 cw1 = worley(p * vec3(5.5, 4.0, 5.5));
  vec3 cw2 = worley(p * 13.0 + 3.1);
  float pore = smoothstep(0.42, 0.12, cw1.x) * 0.8 + smoothstep(0.38, 0.1, cw2.x) * 0.4;
  vec3 crumb = vec3(0.93, 0.87, 0.74) * (1.0 + 0.03 * fbm(p * 9.0, 2));
  crumb *= 1.0 - 0.14 * pore * sCrumb;
  crumb = mix(crumb, vec3(0.88, 0.74, 0.52), smoothstep(4.2, 4.7, r) * 0.6);
  // The dressing soaks into the crumb near the edge of the top half.
  if (uKind < 0.5) crumb = mix(crumb, pow(uSauce, vec3(1.0 / 2.2)) * 0.95, smoothstep(3.4, 4.3, r) * 0.25 * (0.6 + 0.4 * snoise(p * 2.0)));

  col = mix(crust, crumb, m);
  // Egg-washed crust is satin, crumb is dead matte.
  rough = mix(0.56 + 0.08 * blot - 0.1 * smoothstep(0.35, 1.0, yh), 0.9, m);
  // Egg wash is a thin glaze: strongest on the crown, gone on the tray band.
  coat = (1.0 - m) * mix(0.1, 0.45, smoothstep(0.2, 0.8, yh)) * (uKind < 0.5 ? 1.0 : 0.3);
  sss = mix(vec3(1.0, 0.8, 0.6), vec3(1.0, 0.9, 0.75), m) * mix(0.3, 0.4, m);
}

// ---------------------------------------------------------------- meat ----
// Ground beef is small crumbs of meat pressed together. Model it as many
// round nubs (Worley F1, inverted) on a domain-warped lattice so no cell
// outline is ever straight; the spaces between nubs become dark crevices.
vec3 meatWarp(vec3 p) {
  return p + 0.2 * vec3(snoise(p * 0.9), snoise(p * 0.9 + 7.0), snoise(p * 0.9 + 13.0));
}
float meatNubs(vec3 q, out float id) {
  vec3 a = worley(q * 10.0);
  vec3 b = worley(q * 22.0 + 4.0);
  id = a.z;
  float na = 1.0 - smoothstep(0.1, 0.75, a.x); // big crumbs
  float nb = 1.0 - smoothstep(0.1, 0.7, b.x); // small crumbs between
  return max(na, nb * 0.7);
}
float meatHeight(vec3 p, vec3 n) {
  vec3 q = meatWarp(p);
  float id;
  float nub = meatNubs(q, id);
  float lump = fbm(p * 2.2, 3);
  float fine = fbm(q * 30.0, 2);
  return (nub * 0.014 + lump * 0.02 + id * 0.004 + fine * 0.004) * sMeat;
}

void meatSurface(vec3 p, vec3 n, out vec3 col, out float rough, out float coat, out vec3 sss) {
  vec3 q = meatWarp(p);
  float id;
  float nub = meatNubs(q, id);
  float face = smoothstep(0.5, 0.85, abs(n.y)); // griddled top & bottom
  // Flat-top griddle: the faces sear dark brown, the rim cooks grey-brown.
  vec3 seared = vec3(0.30, 0.17, 0.09);
  vec3 browned = vec3(0.42, 0.26, 0.15);
  vec3 grey = vec3(0.44, 0.35, 0.29);
  float sear = smoothstep(-0.3, 0.6, fbm(p * 1.3 + 2.0, 3));
  vec3 base = mix(grey, mix(browned, seared, sear), face);
  // Each crumb browns a little differently: some redder, some greyer.
  base *= 0.82 + 0.36 * id;
  base = mix(base, base * vec3(1.12, 0.92, 0.85), smoothstep(0.6, 0.9, fract(id * 7.3)) * 0.6);
  base *= mix(0.55, 1.05, smoothstep(0.0, 0.5, nub)); // crevices fall into shadow
  // Specks of rendered fat on the crumbs.
  float fat = smoothstep(0.6, 0.75, snoise(q * 11.0 + 11.0)) * smoothstep(0.3, 0.7, nub);
  base = mix(base, vec3(0.66, 0.55, 0.42), fat * 0.6);
  if (sMeat < 0.5) base = mix(vec3(0.45, 0.33, 0.25), vec3(0.34, 0.2, 0.11), face);
  col = base;
  float grease = smoothstep(-0.2, 0.5, fbm(p * 1.8 + 3.0, 3));
  rough = mix(0.75, 0.5, grease) + (1.0 - nub) * 0.15;
  coat = grease * 0.3 * smoothstep(0.2, 0.6, nub);
  sss = vec3(0.7, 0.25, 0.12) * 0.15;
}

// ---------------------------------------------------------------- sauce ---
float sauceHeight(vec3 p) {
  return fbm(p * vec3(1.5, 3.0, 1.5), 3) * 0.012 + snoise(p * 12.0) * 0.0015;
}

void sauceSurface(vec3 p, out vec3 col, out float rough, out float coat, out vec3 sss) {
  // Ketchup-mayo: an emulsion, so it's opaque and creamy but scatters light
  // a long way. It is never fully mixed: faint streaks of redder ketchup and
  // paler mayo swirl through it, and tiny flecks keep it from reading as paint.
  vec3 base = pow(uSauce, vec3(1.0 / 2.2));
  float swirl = fbm(p * vec3(1.2, 4.0, 1.2) + vec3(snoise(p * 0.8) * 2.0), 3);
  vec3 ketchup = base * vec3(0.95, 0.72, 0.62);
  vec3 mayo = mix(base, vec3(0.97, 0.86, 0.72), 0.45);
  col = mix(base, swirl > 0.0 ? ketchup : mayo, smoothstep(0.15, 0.6, abs(swirl)) * 0.18);
  float fleck = smoothstep(0.8, 0.88, snoise(p * 14.0));
  col = mix(col, col * vec3(0.7, 0.55, 0.45), fleck * 0.5);
  rough = 0.26;
  coat = 1.0;
  sss = vec3(1.0, 0.6, 0.45) * 0.35;
}

float foodHeight(vec3 p, vec3 n) {
  if (uKind < 1.5) return bunHeight(p, n);
  if (uKind < 2.5) return meatHeight(p, n);
  return sauceHeight(p);
}

vec3 fSss; float fRough; float fCoat;
`;

export function foodMaterial(kind: Kind, part: { cut: number; cutDir: number; h: number; gaps: [number, number] }) {
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.6,
    metalness: 0,
    clearcoat: kind === "sauce" ? 1 : 0.4,
    clearcoatRoughness: kind === "sauce" ? 0.07 : kind === "patty" ? 0.25 : 0.32,
    sheen: kind === "topBun" || kind === "bottomBun" ? 0.15 : 0,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color("#efe0c6"),
    envMapIntensity: kind === "sauce" ? 1.6 : 1,
  });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uKind: { value: KIND_ID[kind] },
      uCut: { value: part.cut },
      uCutDir: { value: part.cutDir },
      uH: { value: part.h },
      uGaps: { value: new THREE.Vector2(...part.gaps) },
      sMaillard: stages.maillard,
      sCrumb: stages.crumb,
      sMeat: stages.meat,
      sBump: stages.bump,
      sGloss: stages.gloss,
      sSss: stages.sss,
      sGapAO: stages.gapAO,
      uBumpScale: shared.bumpScale,
      uSssStrength: shared.sssStrength,
      uBrown: shared.brown,
      uExplode: shared.explode,
      uSauce: shared.sauceColor,
    });

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
varying vec3 vObj; varying vec3 vObjN;
varying vec3 vAx; varying vec3 vAy; varying vec3 vAz;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
vObj = position; vObjN = normal;
// Object axes in view space: lets the fragment shader turn an object-space
// height gradient into a view-space normal tilt.
vAx = normalize(normalMatrix * vec3(1.0, 0.0, 0.0));
vAy = normalize(normalMatrix * vec3(0.0, 1.0, 0.0));
vAz = normalize(normalMatrix * vec3(0.0, 0.0, 1.0));`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${HEADER}`)
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
{
  vec3 n0 = normalize(vObjN);
  vec3 c; float rr; float cc; vec3 ss;
  if (uKind < 1.5) bunSurface(vObj, n0, c, rr, cc, ss);
  else if (uKind < 2.5) meatSurface(vObj, n0, c, rr, cc, ss);
  else sauceSurface(vObj, c, rr, cc, ss);
  // Colours above are picked by eye in sRGB; shading happens in linear light.
  diffuseColor.rgb = pow(max(c, 0.0), vec3(2.2));
  fRough = rr; fCoat = cc * sGloss; fSss = ss * sSss * uSssStrength;
}`,
      )
      .replace(
        "#include <roughnessmap_fragment>",
        `#include <roughnessmap_fragment>
roughnessFactor = sGloss > 0.5 ? fRough : max(fRough, 0.8);`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
if (sBump > 0.5) {
  // Height gradient by finite differences in object space (in cm, so the
  // slope is physical), then tilt the view-space normal by it.
  vec3 n0 = normalize(vObjN);
  float e = 0.006;
  float h0 = foodHeight(vObj, n0);
  vec3 g = vec3(
    foodHeight(vObj + vec3(e, 0.0, 0.0), n0) - h0,
    foodHeight(vObj + vec3(0.0, e, 0.0), n0) - h0,
    foodHeight(vObj + vec3(0.0, 0.0, e), n0) - h0) / e;
  vec3 gv = g.x * vAx + g.y * vAy + g.z * vAz;
  normal = normalize(normal - uBumpScale * (gv - dot(gv, normal) * normal));
}`,
      )
      .replace(
        "#include <lights_physical_fragment>",
        `#include <lights_physical_fragment>
material.clearcoat *= fCoat;
#ifdef USE_SHEEN
material.sheenColor *= sGloss;
#endif`,
      )
      .replace(
        "#include <lights_fragment_end>",
        `#include <lights_fragment_end>
// Subsurface, the cheap way: "wrap" lighting lets light reach a little past
// the terminator, tinted by the colour light picks up inside the material.
#if NUM_DIR_LIGHTS > 0
for (int i = 0; i < NUM_DIR_LIGHTS; i++) {
  vec3 L = directionalLights[i].direction;
  float ndl = dot(normal, L);
  float w = 0.6;
  float wrap = max(0.0, (ndl + w) / (1.0 + w)) - max(0.0, ndl);
  reflectedLight.directDiffuse += fSss * wrap * directionalLights[i].color * diffuseColor.rgb * RECIPROCAL_PI;
}
#endif
// Shadowed bread and sauce stay warm: light that went in comes back out tinted.
reflectedLight.indirectDiffuse += fSss * (fSss.r - fSss.b) * 1.5 * reflectedLight.indirectDiffuse;`,
      )
      .replace(
        "#include <aomap_fragment>",
        `#include <aomap_fragment>
{
  // Contact occlusion: where two layers press together, the seam sees
  // almost none of the sky. Strongest right at the shared face.
  float d = min(abs(vObj.y - uGaps.x), abs(vObj.y - uGaps.y));
  float ao = 1.0 - 0.75 * exp(-d / 0.12) * sGapAO * (1.0 - uExplode);
  reflectedLight.indirectDiffuse *= ao;
  reflectedLight.indirectSpecular *= ao;
  reflectedLight.directDiffuse *= mix(1.0, ao, 0.5);
}`,
      );
  };
  // Every part compiles its own program (uniform values differ, code doesn't).
  mat.customProgramCacheKey = () => `food-${kind}`;
  return mat;
}
