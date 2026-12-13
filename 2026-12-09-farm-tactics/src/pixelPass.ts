import * as THREE from "three";
import { paletteVectors, PALETTE } from "./palette";

/**
 * The 3D → pixel-art pipeline, in three renders per frame:
 *
 *   1. COLOUR  scene with toon lighting + shadows  -> low-res target (+ depth)
 *   2. ID/NRM  every mesh drawn as (view normal, object id) -> low-res target
 *   3. INK     full-screen quad reads both targets:
 *                - outline where a pixel's neighbour is a different object
 *                  and further away (silhouettes, never interior seams)
 *                - brighten convex creases (normals differ)
 *                - snap the result to a fixed palette
 *              -> tiny canvas, upscaled by CSS `image-rendering: pixelated`
 */

// Pass 2 material: writes the view-space normal in RGB and the object's
// outline id in alpha. One instance per mesh (they share a GPU program) so
// each can carry its own id.
const idVertex = /* glsl */ `
  varying vec3 vNormal;
  void main() {
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const idFragment = /* glsl */ `
  uniform float uId;
  varying vec3 vNormal;
  void main() {
    gl_FragColor = vec4(normalize(vNormal) * 0.5 + 0.5, uId / 255.0);
  }`;

export class PixelPass {
  private color: THREE.WebGLRenderTarget;
  private ids: THREE.WebGLRenderTarget;
  private quadScene = new THREE.Scene();
  private quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private idMats = new WeakMap<THREE.Mesh, THREE.ShaderMaterial>();
  readonly material: THREE.ShaderMaterial;

  constructor(width: number, height: number, paletteHex: string[] = PALETTE) {
    const opts = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false };
    this.color = new THREE.WebGLRenderTarget(width, height, opts);
    this.color.depthTexture = new THREE.DepthTexture(width, height);
    this.ids = new THREE.WebGLRenderTarget(width, height, opts);

    const pal = paletteVectors(paletteHex);
    const palette = paletteHex.map((_, i) => new THREE.Vector3(pal[i * 3], pal[i * 3 + 1], pal[i * 3 + 2]));

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        tColor: { value: this.color.texture },
        tDepth: { value: this.color.depthTexture },
        tIds: { value: this.ids.texture },
        uResolution: { value: new THREE.Vector2(width, height) },
        uDepthRange: { value: 1 },
        uOutlines: { value: 1 },
        uQuantize: { value: 1 },
        uPalette: { value: palette },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        #define PALETTE_SIZE ${paletteHex.length}
        uniform sampler2D tColor, tDepth, tIds;
        uniform vec2 uResolution;
        uniform float uDepthRange, uOutlines, uQuantize;
        uniform vec3 uPalette[PALETTE_SIZE];
        varying vec2 vUv;

        // Orthographic camera => the depth buffer is already linear.
        float depthAt(vec2 uv) { return texture2D(tDepth, uv).r * uDepthRange; }
        float idAt(vec2 uv) { return floor(texture2D(tIds, uv).a * 255.0 + 0.5); }
        vec3 normalAt(vec2 uv) { return texture2D(tIds, uv).rgb * 2.0 - 1.0; }

        vec3 linearToSrgb(vec3 c) {
          return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
        }

        // Nearest palette entry. Weighting the channels (roughly the square
        // root of their luminance share) keeps dark greens from sliding to blue.
        vec3 quantize(vec3 c) {
          vec3 best = uPalette[0];
          float bestD = 1e9;
          for (int i = 0; i < PALETTE_SIZE; i++) {
            vec3 diff = (c - uPalette[i]) * vec3(0.55, 0.77, 0.33);
            float dd = dot(diff, diff);
            if (dd < bestD) { bestD = dd; best = uPalette[i]; }
          }
          return best;
        }

        void main() {
          vec2 texel = 1.0 / uResolution;
          vec2 offsets[4] = vec2[](vec2(0, 1), vec2(0, -1), vec2(1, 0), vec2(-1, 0));

          float d = depthAt(vUv);
          float id = idAt(vUv);
          vec3 n = normalAt(vUv);
          vec3 rgb = texture2D(tColor, vUv).rgb;

          float edge = 0.0;
          float crease = 0.0;
          for (int i = 0; i < 4; i++) {
            vec2 uv2 = vUv + offsets[i] * texel;
            float dn = depthAt(uv2);
            // Silhouette: neighbour is another object AND further away, so the
            // ink lands on the near object's own pixels (1px, inside edge).
            if (idAt(uv2) != id && dn > d + 0.02) edge = 1.0;
            // Crease: same object, normals disagree, we're the nearer pixel.
            vec3 nn = normalAt(uv2);
            if (dn >= d - 0.001) crease += max(0.0, 1.0 - dot(n, nn));
          }

          if (uOutlines > 0.5 && id > 0.5) {
            if (edge > 0.0) {
              // Units get pure ink; terrain and props get a darker own colour.
              rgb = id >= 128.0 ? vec3(0.007, 0.007, 0.012) : rgb * 0.35;
            } else if (crease > 0.2) {
              rgb *= 1.3;
            }
          }

          vec3 srgb = linearToSrgb(clamp(rgb, 0.0, 1.0));
          if (uQuantize > 0.5) srgb = quantize(srgb);
          // Written as-is: we did the colour-space conversion ourselves.
          gl_FragColor = vec4(srgb, 1.0);
        }`,
    });

    this.quadScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material));
  }

  setSize(width: number, height: number) {
    this.color.setSize(width, height);
    this.ids.setSize(width, height);
    this.material.uniforms.uResolution!.value.set(width, height);
  }

  private idMaterial(mesh: THREE.Mesh) {
    let m = this.idMats.get(mesh);
    if (!m) {
      m = new THREE.ShaderMaterial({
        uniforms: { uId: { value: mesh.userData.oid ?? 1 } },
        vertexShader: idVertex,
        fragmentShader: idFragment,
      });
      this.idMats.set(mesh, m);
    }
    return m;
  }

  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.OrthographicCamera) {
    this.material.uniforms.uDepthRange!.value = camera.far - camera.near;

    // 1. colour + depth
    renderer.setRenderTarget(this.color);
    renderer.render(scene, camera);

    // 2. normals + ids: swap every mesh's material, hide UI overlays.
    const swapped: [THREE.Mesh, THREE.Material | THREE.Material[]][] = [];
    const hidden: THREE.Object3D[] = [];
    scene.traverse((o) => {
      if (o.userData.noOutline && o.visible) {
        o.visible = false;
        hidden.push(o);
      } else if ((o as THREE.Mesh).isMesh) {
        const mesh = o as THREE.Mesh;
        swapped.push([mesh, mesh.material]);
        mesh.material = this.idMaterial(mesh);
      }
    });
    const bg = scene.background;
    scene.background = null;
    renderer.setRenderTarget(this.ids);
    renderer.setClearColor(0x8080ff, 0); // id 0 = empty sky
    renderer.clear();
    renderer.render(scene, camera);
    scene.background = bg;
    for (const [mesh, mat] of swapped) mesh.material = mat;
    for (const o of hidden) o.visible = true;

    // 3. ink + palette to the (tiny) canvas
    renderer.setRenderTarget(null);
    renderer.render(this.quadScene, this.quadCamera);
  }
}
