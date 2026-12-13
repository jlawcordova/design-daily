// Thick, grainy paper as a material.
//
// Real board and card are a mat of cellulose fibres pressed flat. Up close
// that gives two things you can see:
//   - tone: the fibres clump, so the sheet is faintly mottled, with a few
//     darker flecks (recycled board has more);
//   - relief: the surface is not flat, and a low light rakes across the
//     tooth. That relief is what makes paper look like paper and not plastic.
//
// Both come from one tileable "fibre height" texture, generated here once.
// It's sampled *triplanar* in world space, so every piece shares one grain
// size no matter how its UVs are stretched, like cutting every piece from
// the same sheet. The relief is a bump map: we never move vertices, we tilt
// the shading normal by the slope of the height (its screen-space
// derivatives), which is the trick three's own bumpMap uses.

import * as THREE from "three";

// ---------------------------------------------------------------------------
// Fibre texture (tileable)
// ---------------------------------------------------------------------------
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fibreTexture(size = 512) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  const rand = rng(7);

  // 1. Tileable value-noise fbm for the cloudy "formation" of the sheet.
  const img = ctx.createImageData(size, size);
  const octave = (period: number) => {
    const g = Array.from({ length: period * period }, rand);
    return (x: number, y: number) => {
      const fx = (x / size) * period, fy = (y / size) * period;
      const x0 = Math.floor(fx), y0 = Math.floor(fy);
      const tx = fx - x0, ty = fy - y0;
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const at = (i: number, j: number) => g[((j % period) * period + (i % period))]!;
      const a = at(x0, y0), b = at(x0 + 1, y0), cc = at(x0, y0 + 1), d = at(x0 + 1, y0 + 1);
      return a + (b - a) * sx + (cc - a) * sy + (a - b - cc + d) * sx * sy;
    };
  };
  const oct = [octave(4), octave(8), octave(16), octave(32), octave(64), octave(128)];
  const amp = [0.3, 0.22, 0.16, 0.12, 0.1, 0.1];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let n = 0;
      for (let o = 0; o < oct.length; o++) n += oct[o]!(x, y) * amp[o]!;
      const v = 255 * (0.18 + n * 0.75);
      const i = (y * size + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  // 2. Fibres: short curved strokes, drawn 9 times shifted so they wrap.
  const strokes = Array.from({ length: 1400 }, () => ({
    x: rand() * size, y: rand() * size,
    a: rand() * Math.PI * 2, len: 4 + rand() ** 2 * 26, bend: (rand() - 0.5) * 0.6,
    light: rand() < 0.6, w: 0.5 + rand() * 1.1, alpha: 0.08 + rand() * 0.22,
  }));
  for (const s of strokes) {
    ctx.strokeStyle = s.light ? `rgba(255,255,255,${s.alpha})` : `rgba(0,0,0,${s.alpha * 0.8})`;
    ctx.lineWidth = s.w;
    for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) {
      ctx.beginPath();
      const x = s.x + ox, y = s.y + oy;
      const ex = x + Math.cos(s.a) * s.len, ey = y + Math.sin(s.a) * s.len;
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(
        (x + ex) / 2 + Math.cos(s.a + 1.57) * s.len * s.bend, (y + ey) / 2 + Math.sin(s.a + 1.57) * s.len * s.bend, ex, ey);
      ctx.stroke();
    }
  }
  // 3. A few dark flecks (inclusions) — alpha carries them separately.
  const fl = ctx.getImageData(0, 0, size, size);
  for (let i = 0; i < 260; i++) {
    const x = Math.floor(rand() * size), y = Math.floor(rand() * size);
    const r = rand() < 0.85 ? 1 : 2;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy > r * r) continue;
      const j = ((((y + dy) % size) + size) % size * size + ((((x + dx) % size) + size) % size)) * 4;
      fl.data[j + 3] = 255 - Math.floor(120 + rand() * 120);
    }
  }
  ctx.putImageData(fl, 0, 0);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  tex.premultiplyAlpha = false;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  return { tex, canvas: c };
}

// ---------------------------------------------------------------------------
// Shared uniforms + material factory
// ---------------------------------------------------------------------------
const fibre = fibreTexture();
export const fibreCanvas = fibre.canvas;

export const paperUniforms = {
  uFibre: { value: fibre.tex },
  uGrainScale: { value: 2.2 }, // tiles per world unit (one page ≈ 1 unit wide)
  uTone: { value: 1 }, // mottling + flecks
  uRelief: { value: 1 }, // bump strength
  uPrint: { value: 1 }, // 0 = white dummy (no printed art)
};

const vertexPars = /* glsl */ `
  varying vec3 vPaperPos;
  varying vec3 vPaperNrm;
`;
const vertexMain = /* glsl */ `
  vPaperPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
  vPaperNrm = normalize(mat3(modelMatrix) * objectNormal);
`;
const fragmentPars = /* glsl */ `
  uniform sampler2D uFibre;
  uniform float uGrainScale, uTone, uRelief, uPrint;
  uniform vec3 uDummy;
  varying vec3 vPaperPos;
  varying vec3 vPaperNrm;

  // Triplanar: three planar projections blended by how much the surface
  // faces each axis. No UVs needed, and the grain size is the same everywhere.
  vec4 fibreTri(vec3 p, vec3 n) {
    vec3 w = pow(abs(n), vec3(6.0));
    w /= (w.x + w.y + w.z);
    p *= uGrainScale;
    return texture2D(uFibre, p.zy) * w.x + texture2D(uFibre, p.xz + 0.37) * w.y + texture2D(uFibre, p.xy + 0.71) * w.z;
  }

  // Bump mapping from a height that varies across the screen: the
  // derivatives of the height (dFdx/dFdy) are its slope, and the slope tilts
  // the normal. Same maths as three's perturbNormalArb.
  vec3 paperBump(vec3 surfPos, vec3 surfNorm, vec2 dHdxy, float faceDir) {
    vec3 vSigmaX = normalize(dFdx(surfPos.xyz));
    vec3 vSigmaY = normalize(dFdy(surfPos.xyz));
    vec3 vN = surfNorm;
    vec3 R1 = cross(vSigmaY, vN);
    vec3 R2 = cross(vN, vSigmaX);
    float fDet = dot(vSigmaX, R1) * faceDir;
    vec3 vGrad = sign(fDet) * (dHdxy.x * R1 + dHdxy.y * R2);
    return normalize(abs(fDet) * surfNorm - vGrad);
  }
`;

/** One onBeforeCompile for every paper surface. `kind` 0 = printed face,
 *  1 = cut edge (the core of the card shows, no ink). */
function patch(mat: THREE.MeshStandardMaterial, kind: 0 | 1) {
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, paperUniforms);
    shader.uniforms.uDummy = { value: new THREE.Color(kind ? "#ece6d8" : "#f4efe4") };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\n" + vertexPars)
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\n" + vertexMain);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\n" + fragmentPars)
      .replace(
        "#include <map_fragment>",
        /* glsl */ `
        #include <map_fragment>
        // White dummy: fade the print away to bare card.
        diffuseColor.rgb = mix(uDummy, diffuseColor.rgb, uPrint);
        vec4 fib = fibreTri(vPaperPos, normalize(vPaperNrm));
        float formation = fib.r - 0.5;
        float fleck = 1.0 - fib.a;
        // Ink sits on the fibres, so print shows the mottling less than bare card.
        float tone = ${kind ? "0.42" : "0.22"};
        diffuseColor.rgb *= 1.0 + uTone * (formation * tone - fleck * 0.45);
        `,
      )
      .replace(
        "#include <normal_fragment_maps>",
        /* glsl */ `
        #include <normal_fragment_maps>
        {
          float h = fibreTri(vPaperPos, normalize(vPaperNrm)).r;
          vec2 dH = vec2(dFdx(h), dFdy(h)) * uRelief * ${kind ? "1.6" : "0.9"};
          normal = paperBump(-vViewPosition, normal, dH, faceDirection);
        }
        `,
      );
  };
  mat.customProgramCacheKey = () => "paper" + kind;
}

export function paperMaterial(opts: { map?: THREE.Texture | null; color?: THREE.ColorRepresentation; roughness?: number } = {}) {
  const m = new THREE.MeshStandardMaterial({
    map: opts.map ?? null,
    color: opts.color ?? "#ffffff",
    roughness: opts.roughness ?? 0.92,
    metalness: 0,
  });
  patch(m, 0);
  return m;
}

/** Cut edge of a card piece: uncoated, slightly warmer core. */
export function edgeMaterial(color: THREE.ColorRepresentation = "#efe7d6") {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 1, metalness: 0 });
  patch(m, 1);
  return m;
}

/** Edge of a laminated page board: printed paper / grey board core / paper. */
export function boardEdgeMaterial(core = "#9a907f", skin = "#f1ebdf") {
  const c = document.createElement("canvas");
  c.width = 4;
  c.height = 64;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = skin;
  ctx.fillRect(0, 0, 4, 64);
  ctx.fillStyle = core;
  ctx.fillRect(0, 9, 4, 46);
  ctx.fillStyle = "rgba(0,0,0,0.18)"; // glue lines
  ctx.fillRect(0, 8, 4, 1.5);
  ctx.fillRect(0, 54.5, 4, 1.5);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 1 });
  patch(m, 1);
  return m;
}
