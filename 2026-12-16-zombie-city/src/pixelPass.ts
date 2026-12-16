import * as THREE from "three";

/**
 * Day 1's "pixel art with 3D lighting" pipeline, plus a smog stage:
 *
 *   1. render the scene's colours  -> low-res target (+ depth texture)
 *   2. render the scene's normals  -> low-res target
 *   3. full-screen quad:
 *        outlines from depth/normal discontinuities (as Day 1)
 *        + low street mist (depth → world height), in Bayer-dithered bands
 *        + a desaturating "dead city" grade
 *        + where nothing was drawn: banded dusk sky and a distant skyline
 *        + a desaturating "dead city" grade
 *      -> low-res canvas, upscaled by CSS with `image-rendering: pixelated`
 */
export class PixelPass {
  private color: THREE.WebGLRenderTarget;
  private normal: THREE.WebGLRenderTarget;
  private normalMaterial = new THREE.MeshNormalMaterial();
  private quadScene = new THREE.Scene();
  private quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  readonly material: THREE.ShaderMaterial;

  constructor(width: number, height: number) {
    const opts = {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      generateMipmaps: false,
    };
    this.color = new THREE.WebGLRenderTarget(width, height, opts);
    this.color.depthTexture = new THREE.DepthTexture(width, height);
    this.normal = new THREE.WebGLRenderTarget(width, height, opts);

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        tColor: { value: this.color.texture },
        tDepth: { value: this.color.depthTexture },
        tNormal: { value: this.normal.texture },
        uResolution: { value: new THREE.Vector2(width, height) },
        uDepthRange: { value: 1 },
        uDepthThreshold: { value: 0.3 },
        uOutlineStrength: { value: 0.55 },
        uHighlightStrength: { value: 0.3 },
        uGrade: { value: 0.2 },
        uInvViewProj: { value: new THREE.Matrix4() },
        uSkyHigh: { value: new THREE.Color() },
        uSkyLow: { value: new THREE.Color() },
        uSkyGlow: { value: new THREE.Color() },
        uSkylineFar: { value: new THREE.Color() },
        uSkylineNear: { value: new THREE.Color() },
        uWindow: { value: new THREE.Color() },
        uMistColor: { value: new THREE.Color() },
        uMistTop: { value: 3 },
        uMistAmount: { value: 0.4 },
        uTint: { value: new THREE.Color() },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D tColor, tDepth, tNormal;
        uniform vec2 uResolution;
        uniform float uDepthRange, uDepthThreshold, uOutlineStrength, uHighlightStrength;
        uniform float uGrade;
        uniform vec3 uTint, uMistColor;
        uniform vec3 uSkyHigh, uSkyLow, uSkyGlow, uSkylineFar, uSkylineNear, uWindow;
        uniform mat4 uInvViewProj;
        uniform float uMistTop, uMistAmount;
        varying vec2 vUv;

        // Orthographic camera => depth buffer is already linear in [0,1].
        float depthAt(vec2 uv) { return texture2D(tDepth, uv).r * uDepthRange; }
        vec3 normalAt(vec2 uv) { return texture2D(tNormal, uv).rgb * 2.0 - 1.0; }

        // 4x4 Bayer matrix, 0..15 / 16. Ordered dithering: each pixel gets a
        // fixed threshold, so a smooth ramp becomes a stable checker pattern.
        float bayer4(vec2 p) {
          vec2 q = mod(floor(p), 4.0);
          int i = int(q.x + q.y * 4.0);
          int m[16] = int[](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
          return (float(m[i]) + 0.5) / 16.0;
        }

        float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }

        // Backdrop: a banded dusk sky and two rows of distant skyline,
        // drawn only where nothing in the scene covered the pixel. All of it
        // is in art pixels (gl_FragCoord), so it stays as chunky as the city.
        vec3 sky(vec2 uv, float dither) {
          float t = clamp((uv.y - 0.25) / 0.75, 0.0, 1.0);
          float band = floor(t * 5.0 + dither * 0.999) / 5.0;
          vec3 c = mix(uSkyLow, uSkyHigh, band);
          if (uv.y < 0.42) c = mix(uSkyGlow, c, floor(clamp((uv.y - 0.2) / 0.22, 0.0, 1.0) * 3.0 + dither) / 3.0);

          vec2 px = gl_FragCoord.xy;
          float base = uResolution.y * 0.34;
          // Far row: narrow, tall, with lit windows. Near row: wide and squat.
          // Below the rows the city mass just continues down off-screen.
          for (int layer = 0; layer < 2; layer++) {
            float w = layer == 0 ? 7.0 : 13.0;
            float col = floor(px.x / w) + float(layer) * 57.0;
            float hgt = uResolution.y * (layer == 0 ? 0.05 + hash(col) * 0.16 : 0.0 + hash(col) * 0.09);
            float inCol = mod(px.x, w);
            bool spire = hash(col + 3.0) > 0.9;
            if (spire && inCol > w * 0.3 && inCol < w * 0.7) hgt += uResolution.y * 0.05;
            float top = base + hgt - float(layer) * uResolution.y * 0.06;
            if (px.y < top && (layer == 1 || inCol >= 1.0 || px.y < base)) {
              c = layer == 0 ? uSkylineFar : uSkylineNear;
              vec2 cell = floor(px / vec2(2.0, 3.0));
              if (layer == 0 && mod(px.x, 2.0) < 1.0 && mod(px.y, 3.0) < 1.0 && hash(cell.x * 13.0 + cell.y * 7.1) > 0.94) c = uWindow;
            }
          }
          return c;
        }

        void main() {
          vec2 texel = 1.0 / uResolution;
          vec2 offsets[4] = vec2[](vec2(0, 1), vec2(0, -1), vec2(1, 0), vec2(-1, 0));

          float d = depthAt(vUv);
          vec3 n = normalAt(vUv);

          float depthDiff = 0.0;
          float normalSum = 0.0;
          for (int i = 0; i < 4; i++) {
            vec2 uv2 = vUv + offsets[i] * texel;
            float dn = depthAt(uv2);
            vec3 nn = normalAt(uv2);
            depthDiff += clamp(dn - d, 0.0, 1.0);
            float nDiff = dot(n - nn, vec3(1.0, 1.0, 1.0));
            float nIndicator = smoothstep(-0.01, 0.01, nDiff);
            float dIndicator = clamp(sign((dn - d) * 0.25 + 0.0025), 0.0, 1.0);
            normalSum += (1.0 - dot(n, nn)) * dIndicator * nIndicator;
          }

          float depthEdge = step(uDepthThreshold, depthDiff);
          float normalEdge = step(0.15, normalSum);

          vec3 rgb = texture2D(tColor, vUv).rgb;
          bool isSky = texture2D(tDepth, vUv).r > 0.9999;
          if (!isSky) {
            if (depthEdge > 0.0) rgb *= 1.0 - uOutlineStrength;
            else if (normalEdge > 0.0) rgb *= 1.0 + uHighlightStrength;

            // Smog: further from the camera = more fog. Snap the amount to
            // 4 flat bands, and dither between neighbouring bands so the
            // steps read as hand-placed pixels, not a gradient.
            float dither = bayer4(gl_FragCoord.xy);

            // Street mist: rebuild this pixel's world position from depth,
            // and fog it by *height*, so the haze pools in the streets and
            // the rooftops stay clear.
            vec4 ndc = vec4(vUv * 2.0 - 1.0, texture2D(tDepth, vUv).r * 2.0 - 1.0, 1.0);
            vec4 wp = uInvViewProj * ndc;
            float y = wp.y / wp.w;
            float m = clamp(1.0 - y / uMistTop, 0.0, 1.0) * step(-0.3, y); // not the slab's cut faces
            rgb = mix(rgb, uMistColor, floor(m * 3.0 + dither) / 3.0 * uMistAmount);

            // Dead-city grade: pull saturation down and lean the result
            // towards a sickly tint.
            float luma = dot(rgb, vec3(0.299, 0.587, 0.114));
            rgb = mix(rgb, vec3(luma) * uTint * 1.6, uGrade);
          }

          else rgb = sky(vUv, bayer4(gl_FragCoord.xy));

          gl_FragColor = vec4(rgb, 1.0);
          #include <colorspace_fragment>
        }`,
    });

    this.quadScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material));
  }

  setSize(width: number, height: number) {
    this.color.setSize(width, height);
    this.normal.setSize(width, height);
    this.material.uniforms.uResolution!.value.set(width, height);
  }

  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.OrthographicCamera) {
    this.material.uniforms.uDepthRange!.value = camera.far - camera.near;
    this.material.uniforms.uInvViewProj!.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);

    renderer.setRenderTarget(this.color);
    renderer.render(scene, camera);

    const bg = scene.background;
    scene.background = null;
    scene.overrideMaterial = this.normalMaterial;
    renderer.setRenderTarget(this.normal);
    renderer.setClearColor(0x8080ff, 1);
    renderer.clear();
    renderer.render(scene, camera);
    scene.overrideMaterial = null;
    scene.background = bg;

    renderer.setRenderTarget(null);
    renderer.render(this.quadScene, this.quadCamera);
  }
}
