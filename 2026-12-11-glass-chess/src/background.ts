// The thing behind the glass. Glass has no colour of its own, so what
// sells it is how it bends whatever is behind it; a background with strong
// edges, lettering and motion makes every bend visible.
//
// It's drawn by one full-screen shader into a render target (`bgRT`), so
// the glass shader can later look it up at any screen position: that
// lookup, at a *shifted* position, is the refraction.

import * as THREE from "three";

export const BACKGROUNDS = ["type", "board", "stripes", "orbs"] as const;
export type Background = (typeof BACKGROUNDS)[number];

const LINES = [
  "ZUGZWANG · EN PASSANT · FIANCHETTO · ",
  "GAMBIT · CASTLE LONG · DESPERADO · ",
  "OPPOSITION · TEMPO · SKEWER · ZWISCHENZUG · ",
];

/** One long strip per line of type, white on transparent; the shader tints it. */
function typeTexture() {
  const rows = LINES.length;
  const c = document.createElement("canvas");
  c.width = 4096;
  c.height = 256 * rows;
  const ctx = c.getContext("2d")!;
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  const draw = () => {
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = "#fff";
    ctx.textBaseline = "middle";
    LINES.forEach((line, i) => {
      // Fit the line to exactly the strip width so it tiles seamlessly.
      ctx.font = `400 210px Anton, Impact, "Arial Narrow", sans-serif`;
      const w = ctx.measureText(line).width;
      ctx.save();
      ctx.translate(0, 256 * i + 136);
      ctx.scale(c.width / w, 1);
      ctx.fillText(line, 0, 0);
      ctx.restore();
    });
    tex.needsUpdate = true;
  };
  draw();
  document.fonts?.load("400 210px Anton").then(draw, () => {});
  return { tex, rows };
}

const lin = (hex: string) => new THREE.Color(hex); // Color() converts sRGB hex to linear

export function createBackground() {
  const { tex, rows } = typeTexture();
  const uniforms = {
    uTime: { value: 0 },
    uMode: { value: 0 },
    uAspect: { value: 1 },
    uType: { value: tex },
    uTypeRows: { value: rows },
    uPaper: { value: lin("#ece6da") },
    uInk: { value: lin("#141414") },
    uAccent: { value: lin("#e0452b") },
    uBlue: { value: lin("#2f5bd3") },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uAspect, uTypeRows;
      uniform int uMode;
      uniform sampler2D uType;
      uniform vec3 uPaper, uInk, uAccent, uBlue;
      varying vec2 vUv;

      mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

      // Rows of big condensed type sliding in alternating directions.
      vec3 typeBg(vec2 p) {
        float rows = 4.5;
        float y = p.y * rows + 0.25;
        float row = floor(y);
        float line = mod(row, uTypeRows);
        float dir = mod(row, 2.0) < 1.0 ? 1.0 : -1.0;
        float stripAspect = 4096.0 / 256.0;
        float u = (p.x * uAspect * rows) / stripAspect + dir * uTime * 0.035 + row * 0.37;
        float v = (line + fract(y)) / uTypeRows;
        float ink = texture2D(uType, vec2(u, v)).a;
        vec3 col = mod(row, 3.0) == 1.0 ? uAccent : uInk;
        return mix(uPaper, col, ink);
      }

      // A checkerboard tilted 45° and drifting, like a board seen from above.
      vec3 boardBg(vec2 p) {
        vec2 q = rot(0.785) * ((p - 0.5) * vec2(uAspect, 1.0)) * 7.0;
        q += vec2(uTime * 0.25, uTime * 0.1);
        vec2 cell = floor(q);
        float check = mod(cell.x + cell.y, 2.0);
        vec2 f = abs(fract(q) - 0.5);
        float edge = smoothstep(0.47, 0.5, max(f.x, f.y));
        vec3 col = mix(uPaper, uInk, check);
        return mix(col, uAccent, edge * 0.6);
      }

      // Bold vertical bars: the best test for dispersion, every edge splits.
      vec3 stripesBg(vec2 p) {
        float x = p.x * uAspect * 9.0 + uTime * 0.6 + sin(p.y * 3.0 + uTime * 0.4) * 0.6;
        float i = mod(floor(x), 4.0);
        vec3 col = i < 1.0 ? uInk : i < 2.0 ? uPaper : i < 3.0 ? uAccent : uPaper;
        float thin = smoothstep(0.05, 0.0, abs(fract(x * 4.0) - 0.5) - 0.42);
        return mix(col, uBlue, thin * step(1.0, i) * step(i, 1.5));
      }

      // Soft coloured lights drifting on dark: shows tint and absorption best.
      vec3 orbsBg(vec2 p) {
        vec2 q = (p - 0.5) * vec2(uAspect, 1.0);
        vec3 col = vec3(0.012, 0.012, 0.02);
        for (int i = 0; i < 5; i++) {
          float fi = float(i);
          vec2 c = vec2(sin(uTime * 0.21 * (1.0 + fi * 0.3) + fi * 2.1) * 0.6 * uAspect,
                        cos(uTime * 0.17 * (1.0 + fi * 0.2) + fi * 1.3) * 0.38);
          float d = length(q - c);
          vec3 tint = i == 0 ? uAccent : i == 1 ? uBlue : i == 2 ? vec3(1.0, 0.75, 0.2) : i == 3 ? vec3(0.1, 0.8, 0.6) : uPaper;
          col += tint * 0.9 * smoothstep(0.28, 0.0, d) + tint * 0.08 / (d * 6.0 + 0.4);
        }
        // Thin grid lines so the bending reads even where the colour is flat.
        vec2 g = abs(fract(q * 9.0) - 0.5);
        col += 0.03 * smoothstep(0.47, 0.5, max(g.x, g.y));
        return col;
      }

      void main() {
        vec3 c = uMode == 0 ? typeBg(vUv) : uMode == 1 ? boardBg(vUv) : uMode == 2 ? stripesBg(vUv) : orbsBg(vUv);
        gl_FragColor = vec4(c, 0.0); // alpha 0 = "no glass here" for the back-face pass
      }`,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(quad);
  return { scene, uniforms };
}
