import * as THREE from "three";
import { FLOOR_Y, GRID, MAX_SHORE_DIST, WATER_LEVEL } from "./island";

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
    uShallow: { value: new THREE.Color("#6fe3d2") },
    uDeep: { value: new THREE.Color("#1f7fa8") },
    uFoam: { value: new THREE.Color("#f4fffd") },
  };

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
        uniform vec3 uShallow, uDeep, uFoam;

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
          t = floor(t * 4.0 + 0.5) / 4.0;
          col = mix(uShallow, uDeep, t);
          alpha = mix(0.45, 0.92, t);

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
          col = mix(col, uFoam, foam);
          alpha = mix(alpha, 1.0, foam);
        } else {
          // ---------- glass-tank sides ----------
          float k = clamp((uWaterLevel - vWorldPos.y) / (uWaterLevel - uFloorY), 0.0, 1.0);
          k = floor(k * 5.0) / 5.0;
          col = mix(uShallow, uDeep, 0.35 + 0.65 * k);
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
  return { mesh, uniforms };
}
