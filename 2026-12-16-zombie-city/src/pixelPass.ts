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
 *        + the style: colour pixel, noir pixel, charcoal sketch or comic ink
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
        uNoir: { value: 0 },
        uStyle: { value: 0 },
        uLine: { value: 1 },
        uArt: { value: 1 },
        uRedInk: { value: new THREE.Color(0.85, 0.02, 0.02) },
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
        uniform float uGrade, uNoir, uStyle, uLine, uArt;
        uniform vec3 uRedInk;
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

          vec2 px = floor(gl_FragCoord.xy / uArt);
          vec2 res = uResolution / uArt;
          float base = res.y * 0.34;
          // Far row: narrow, tall, with lit windows. Near row: wide and squat.
          // Below the rows the city mass just continues down off-screen.
          for (int layer = 0; layer < 2; layer++) {
            float w = layer == 0 ? 7.0 : 13.0;
            float col = floor(px.x / w) + float(layer) * 57.0;
            float hgt = res.y * (layer == 0 ? 0.05 + hash(col) * 0.16 : 0.0 + hash(col) * 0.09);
            float inCol = mod(px.x, w);
            bool spire = hash(col + 3.0) > 0.9;
            if (spire && inCol > w * 0.3 && inCol < w * 0.7) hgt += res.y * 0.05;
            float top = base + hgt - float(layer) * res.y * 0.06;
            if (px.y < top && (layer == 1 || inCol >= 1.0 || px.y < base)) {
              c = layer == 0 ? uSkylineFar : uSkylineNear;
              vec2 cell = floor(px / vec2(2.0, 3.0));
              if (layer == 0 && mod(px.x, 2.0) < 1.0 && mod(px.y, 3.0) < 1.0 && hash(cell.x * 13.0 + cell.y * 7.1) > 0.94) c = uWindow;
            }
          }
          // Noir gets a full moon: a hard disc and a dithered halo.
          if (uNoir > 0.5) {
            float r = length(px - res * vec2(0.8, 0.8)) / (res.y * 0.07);
            if (r < 1.0) c = vec3(0.85);
            else if (r < 1.9 && dither < (1.9 - r) * 0.5) c = mix(c, vec3(0.5), 0.6);
          }
          return c;
        }

        // Smooth value noise, for the sketch style's hand wobble and paper.
        float vnoise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash(i.x + i.y * 57.0), b = hash(i.x + 1.0 + i.y * 57.0);
          float c = hash(i.x + (i.y + 1.0) * 57.0), d = hash(i.x + 1.0 + (i.y + 1.0) * 57.0);
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }
        // A band of parallel strokes: v is the coordinate across the strokes.
        float strokes(float v, float spacing, float width) {
          return step(fract(v / spacing), width);
        }
        // Halftone: a dot grid rotated 45 degrees, dot area ~ coverage.
        float halftone(vec2 p, float cell, float coverage) {
          vec2 q = mat2(0.7071, -0.7071, 0.7071, 0.7071) * p / cell;
          return step(length(fract(q) - 0.5), sqrt(coverage) * 0.62);
        }

        void main() {
          vec2 texel = uLine / uResolution;
          // Sketch: nudge where we look for edges by a slow noise, so the
          // contour lines wobble like a hand-drawn line instead of a ruler.
          vec2 wob = uStyle == 2.0 ? (vec2(vnoise(gl_FragCoord.xy * 0.05), vnoise(gl_FragCoord.yx * 0.05 + 9.0)) - 0.5) * 3.0 / uResolution : vec2(0.0);
          vec2 uv = vUv + wob;
          vec2 offsets[4] = vec2[](vec2(0, 1), vec2(0, -1), vec2(1, 0), vec2(-1, 0));

          float d = depthAt(uv);
          vec3 n = normalAt(uv);

          float depthDiff = 0.0;
          float normalSum = 0.0;
          for (int i = 0; i < 4; i++) {
            vec2 uv2 = uv + offsets[i] * texel;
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
          bool inked = uStyle >= 2.0; // sketch + comic draw their own lines
          if (!isSky) {
            if (!inked && depthEdge > 0.0) rgb *= 1.0 - uOutlineStrength;
            else if (!inked && normalEdge > 0.0) rgb *= 1.0 + uHighlightStrength;

            float dither = bayer4(gl_FragCoord.xy / uArt);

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

          else rgb = sky(vUv, bayer4(gl_FragCoord.xy / uArt));

          // Black-and-white styles: every scene colour is already grey except pure
          // red blood, and the only coloured light is the flare's red. So
          // "redness" r - max(g, b) is exactly blood + flare light. Split it
          // off, posterise the grey with ordered dithering, crush the blacks,
          // then paint the redness back in one red ink.
          float red = max(0.0, rgb.r - max(rgb.g, rgb.b));
          float l = dot(rgb - vec3(red, 0.0, 0.0), vec3(0.299, 0.587, 0.114));
          float edge = isSky ? 0.0 : max(depthEdge, normalEdge * 0.7);
          vec2 fc = gl_FragCoord.xy;
          vec2 q = vUv - 0.5;

          if (uStyle == 1.0) {
            float dither = bayer4(gl_FragCoord.xy / uArt);
            float p = clamp((sqrt(l) - 0.04) * 1.35, 0.0, 1.0);
            if (!isSky) p = floor(p * 6.0 + 0.5) / 6.0; // flat ink tones, no dither on surfaces
            vec3 grey = vec3(p * p);
            float k = floor(clamp(red * 4.0, 0.0, 1.0) * 3.0 + dither) / 3.0;
            vec3 ink = uRedInk * (0.5 + 0.7 * clamp(red * 2.5, 0.0, 1.0));
            rgb = mix(grey, ink, k);
            // Banded vignette, like an old print darkening at the corners.
            vec2 q = vUv - 0.5;
            rgb *= 1.0 - floor(smoothstep(0.15, 0.5, dot(q, q)) * 3.0 + dither) / 3.0 * 0.45;
          } else if (uStyle == 2.0) {
            // Charcoal sketch: off-white paper, a grey wash for the big
            // shapes, then hatching that adds a stroke direction for each
            // step darker (diagonal, cross, horizontal), all wobbling.
            vec2 p = fc + (vec2(vnoise(fc * 0.02), vnoise(fc * 0.02 + 5.0)) - 0.5) * 8.0;
            float tone = 1.0 - clamp(sqrt(l) * 1.8, 0.0, 1.0);
            if (isSky) tone *= 0.55; // night sky as a light wash, so the city reads against it
            float grain = vnoise(fc * 0.7) * 0.5 + vnoise(fc * 0.13) * 0.5;
            vec3 paper = vec3(0.80, 0.78, 0.74) * (0.9 + 0.1 * grain);
            vec3 charcoal = vec3(0.012, 0.012, 0.014);
            float h = 0.0;
            h = max(h, strokes(p.x + p.y, 6.0, clamp((tone - 0.2) * 1.4, 0.0, 0.7)));
            h = max(h, strokes(p.x - p.y, 6.0, clamp((tone - 0.45) * 1.4, 0.0, 0.7)));
            h = max(h, strokes(p.y + 0.3 * p.x, 4.0, clamp((tone - 0.7) * 1.8, 0.0, 0.8)));
            h *= 0.75 + 0.25 * grain; // charcoal skips over the paper's tooth
            vec3 col = paper * (1.0 - tone * 0.45);
            col = mix(col, charcoal, h * 0.85);
            col = mix(col, charcoal, (isSky ? 0.0 : depthEdge) * (0.7 + 0.3 * grain));
            col = mix(col, uRedInk * (0.75 + 0.25 * grain), smoothstep(0.02, 0.18, red) * 0.9);
            col *= 1.0 - smoothstep(0.12, 0.55, dot(q, q)) * 0.5;
            rgb = col;
          } else if (uStyle == 3.0) {
            // Comic: three inks only. Solid black for the shadows, halftone
            // dots for the midtones, bare paper for the lights, and heavy
            // black contours over everything. Red prints as its own plate:
            // solid where it's blood, a red dot screen where the flare glows.
            float p = sqrt(l) * 1.25;
            vec3 paper = vec3(0.93, 0.91, 0.86);
            vec3 col = paper;
            if (p < 0.12) col = vec3(0.002);
            else if (p < 0.5) col = mix(paper, vec3(0.002), halftone(fc, 5.0, (0.5 - p) / 0.38));
            float kr = clamp(red * 3.0, 0.0, 1.0);
            col = mix(col, uRedInk, kr > 0.85 ? 1.0 : halftone(fc + 2.0, 5.0, kr));
            col = mix(col, vec3(0.002), edge);
            rgb = col;
          }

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
