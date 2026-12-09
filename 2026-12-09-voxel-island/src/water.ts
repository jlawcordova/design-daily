import * as THREE from "three";
import { FLOOR_Y, GRID, MAX_SHORE_DIST, WATER_LEVEL } from "./island";
import { TODAYLAND as P } from "./palette";

/** How many ripples can be alive at once (a ring buffer of shader uniforms). */
export const MAX_RIPPLES = 8;
/** Seconds a ripple lives before it has faded out. */
export const RIPPLE_LIFE = 2.4;

/**
 * Stylised water.
 *
 * Rather than writing a ShaderMaterial from scratch (and re-implementing
 * lights + shadows), we take three's MeshToonMaterial and *patch* its GLSL with
 * `onBeforeCompile`. We keep all of three's lighting/shadow code and only
 * replace the part that decides the surface colour.
 */
export function createWater(field: THREE.Texture, gradientMap: THREE.Texture) {
  const height = WATER_LEVEL - FLOOR_Y;
  const geometry = new THREE.BoxGeometry(GRID, height, GRID);
  geometry.translate(0, FLOOR_Y + height / 2, 0);

  const uniforms = {
    uTime: { value: 0 },
    uField: { value: field },
    uGrid: { value: GRID },
    uFloorY: { value: FLOOR_Y },
    uWaterLevel: { value: WATER_LEVEL },
    uMaxShore: { value: MAX_SHORE_DIST },
    // Four depth bands, each an exact TodayLand colour (shallow -> deep).
    uBand0: { value: new THREE.Color(P.aqua) },
    uBand1: { value: new THREE.Color(P.sky) },
    uBand2: { value: new THREE.Color(P.blue) },
    uBand3: { value: new THREE.Color(P.blue) }, // open sea stays blue, navy read too dark
    uFoam: { value: new THREE.Color(P.white) },
    // Click ripples: xy = world XZ of the click, z = start time (-1000 = unused).
    uRipples: {
      value: Array.from({ length: MAX_RIPPLES }, () => new THREE.Vector3(0, 0, -1000)),
    },
    uRippleLife: { value: RIPPLE_LIFE },
  };

  // Ring buffer: the newest click overwrites the oldest ripple.
  let nextRipple = 0;
  function addRipple(x: number, z: number) {
    uniforms.uRipples.value[nextRipple]!.set(x, z, uniforms.uTime.value);
    nextRipple = (nextRipple + 1) % MAX_RIPPLES;
  }

  const material = new THREE.MeshToonMaterial({
    color: 0xffffff,
    gradientMap,
    transparent: true,
  });

  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    // ---- vertex: pass world-space position & normal to the fragment shader
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;`,
      )
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `#include <begin_vertex>
        vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`,
      );

    // ---- fragment: compute the water colour, then hand it to toon lighting
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        uniform float uTime, uGrid, uFloorY, uWaterLevel, uMaxShore;
        uniform sampler2D uField;
        uniform vec3 uBand0, uBand1, uBand2, uBand3, uFoam;
        uniform vec3 uRipples[${MAX_RIPPLES}];
        uniform float uRippleLife;

        // Pick one of the four palette colours (no blending between them).
        vec3 band(float i) {
          return i < 0.5 ? uBand0 : i < 1.5 ? uBand1 : i < 2.5 ? uBand2 : uBand3;
        }

        // 0..1 strength of all click ripples at this point on the surface.
        float ripples(vec2 p) {
          float r = 0.0;
          for (int i = 0; i < ${MAX_RIPPLES}; i++) {
            float age = uTime - uRipples[i].z;
            if (age < 0.0 || age > uRippleLife) continue;
            float life = age / uRippleLife;           // 0 at the click, 1 when gone
            float d = distance(p, uRipples[i].xy);
            float radius = age * 2.6;                 // rings spread outwards
            // Two rings, the inner one trailing. Hard step() edges, so each
            // ring is a crisp 1-art-pixel-ish band instead of a soft blur.
            float width = mix(0.45, 0.2, life);
            float ring = step(abs(d - radius), width)
                       + step(abs(d - radius * 0.6), width * 0.8) * 0.75;
            // Fade in a few flat steps, like a hand-animated sprite.
            float fade = floor((1.0 - life) * 3.0 + 0.999) / 3.0;
            r = max(r, min(ring, 1.0) * fade);
          }
          return r;
        }

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        float vnoise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
                     mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
        }`,
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `#include <color_fragment>
        vec2 fieldUv = (vWorldPos.xz + uGrid * 0.5) / uGrid;
        vec4 field = texture2D(uField, fieldUv);
        float floorH = field.r * 10.0 + uFloorY;        // sea-floor height here
        float shore  = field.g * uMaxShore - 0.5;       // distance to the beach edge
        float depth  = uWaterLevel - floorH;            // water column above sand

        vec3 col;
        float alpha;
        if (vWorldNormal.y > 0.5) {
          // ---------- top surface ----------
          // 1. Depth bands: quantise depth into a few flat steps (pixel-art look).
          float t = clamp(depth / 4.0, 0.0, 1.0);
          float b = floor(t * 3.0 + 0.5);           // band index 0..3
          col = band(b);
          alpha = mix(0.5, 0.95, b / 3.0);

          // 2. Surface glints: two scrolling noise layers, thresholded hard.
          vec2 p = vWorldPos.xz;
          float n = vnoise(p * 2.3 + vec2(uTime * 0.35, uTime * 0.18))
                  + vnoise(p * 3.1 - vec2(uTime * 0.22, uTime * 0.31));
          col = mix(col, mix(col, uFoam, 0.45), step(1.5, n));

          // 3. Shoreline foam: a ring hugging the beach that wobbles...
          float wobble = 0.12 * sin(uTime * 2.0 + vWorldPos.x * 1.7 + vWorldPos.z * 1.3);
          float edgeFoam = 1.0 - step(0.28 + wobble, shore);
          // ...plus bands that travel *towards* the island and fade out.
          float waves = fract(shore * 0.55 + uTime * 0.28);
          float bandFoam = step(0.9, waves) * (1.0 - smoothstep(0.6, 3.2, shore));
          float foam = max(edgeFoam, bandFoam);
          // 4. Click ripples on top: lighten towards foam in flat steps.
          float rip = ripples(vWorldPos.xz);
          foam = max(foam, step(0.99, rip));           // fresh rings are pure foam
          col = mix(col, uFoam, foam);
          col = mix(col, band(max(b - 1.0, 0.0)), step(0.01, rip) * (1.0 - foam)); // fading rings: one band lighter
          alpha = mix(alpha, 1.0, max(foam, step(0.01, rip) * 0.5));
        } else {
          // ---------- glass-tank sides ----------
          float k = clamp((uWaterLevel - vWorldPos.y) / (uWaterLevel - uFloorY), 0.0, 1.0);
          col = band(floor(1.0 + k * 2.99));     // bands 1..3 down the glass
          alpha = 0.7;
          // thin bright lip right under the surface
          col = mix(col, uFoam, 0.6 * step(uWaterLevel - vWorldPos.y, 0.12));
        }
        diffuseColor = vec4(col, alpha);`,
      );
  };

  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.renderOrder = 1; // draw after the opaque sand
  return { mesh, uniforms, addRipple };
}
