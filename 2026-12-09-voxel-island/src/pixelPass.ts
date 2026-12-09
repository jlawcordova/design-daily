import * as THREE from "three";

/**
 * The "pixel-art with 3D lighting" pipeline:
 *
 *   1. render the scene's colours  -> low-res target (+ depth texture)
 *   2. render the scene's normals  -> low-res target
 *   3. full-screen quad: colour + outlines from depth/normal discontinuities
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
        uHighlightStrength: { value: 0.35 },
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
        varying vec2 vUv;

        // Orthographic camera => depth buffer is already linear in [0,1].
        float depthAt(vec2 uv) { return texture2D(tDepth, uv).r * uDepthRange; }
        vec3 normalAt(vec2 uv) { return texture2D(tNormal, uv).rgb * 2.0 - 1.0; }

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

            // Silhouette: a neighbour much *further* away means this pixel is
            // the outer rim of a closer object. Outline goes on the near side.
            depthDiff += clamp(dn - d, 0.0, 1.0);

            // Crease: normals differ, and we are the nearer pixel of the pair,
            // i.e. a convex edge facing the camera (a cube's top rim).
            float nDiff = dot(n - nn, vec3(1.0, 1.0, 1.0));
            float nIndicator = smoothstep(-0.01, 0.01, nDiff);
            float dIndicator = clamp(sign((dn - d) * 0.25 + 0.0025), 0.0, 1.0);
            normalSum += (1.0 - dot(n, nn)) * dIndicator * nIndicator;
          }

          float depthEdge = step(uDepthThreshold, depthDiff);
          float normalEdge = step(0.15, normalSum);

          vec4 col = texture2D(tColor, vUv);
          vec3 rgb = col.rgb;
          if (depthEdge > 0.0) rgb *= 1.0 - uOutlineStrength;        // darken rims
          else if (normalEdge > 0.0) rgb *= 1.0 + uHighlightStrength; // light creases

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

    // 1. colours + depth
    renderer.setRenderTarget(this.color);
    renderer.render(scene, camera);

    // 2. normals (same geometry, every object drawn with MeshNormalMaterial)
    const bg = scene.background;
    scene.background = null;
    scene.overrideMaterial = this.normalMaterial;
    renderer.setRenderTarget(this.normal);
    renderer.setClearColor(0x8080ff, 1); // "facing the camera" normal for empty sky
    renderer.clear();
    renderer.render(scene, camera);
    scene.overrideMaterial = null;
    scene.background = bg;

    // 3. composite to the (tiny) canvas
    renderer.setRenderTarget(null);
    renderer.render(this.quadScene, this.quadCamera);
  }
}
