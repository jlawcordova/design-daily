// The flower shader as a Blender-style node graph, the same panel as the
// earlier days (press P). It mirrors the shader rather than driving it: the
// rows show live uniform values, the thumbnails are the shader itself run in
// its debug views, and clicking a node mutes that stage.

export const STAGES = ["folds", "speckle", "throat", "veins", "sheen", "sparkle", "transl", "shadow", "grain"] as const;
export type Stage = (typeof STAGES)[number];
/** Bit for each stage, matching the S_* defines in flower.glsl.ts. */
export const STAGE_BIT: Record<Stage, number> = {
  folds: 1, speckle: 2, throat: 4, veins: 8, sheen: 16, sparkle: 32, transl: 64, shadow: 128, grain: 256,
};

export type PipelineState = {
  light: [number, number];
  density: number;
  dotSize: number;
  sheen: number;
  sparkle: number;
  veins: number;
  transl: number;
  ruffle: number;
  grain: number;
  backdrop: string;
  fps: number;
  stages: Record<Stage, boolean>;
};

type Link = { from: [string, string]; to: [string, string] };

const HEAD = {
  input: "#83314a",
  texture: "#79461d",
  converter: "#246283",
  shader: "#2b652b",
  filter: "#3c3c83",
  output: "#4d1f24",
};
const SOCK = { color: "#c7c729", float: "#a1a1a1", vector: "#6363c7", shader: "#4dd863" };

const LINKS: Link[] = [
  { from: ["coords", "p"], to: ["sdf", "p"] },
  { from: ["noise", "fac"], to: ["sdf", "fac"] },
  { from: ["sdf", "dist"], to: ["folds", "dist"] },
  { from: ["noise", "fac"], to: ["folds", "fac"] },
  { from: ["sdf", "uv"], to: ["speckle", "uv"] },
  { from: ["noise", "cells"], to: ["speckle", "cells"] },
  { from: ["sdf", "uv"], to: ["throat", "uv"] },
  { from: ["sdf", "uv"], to: ["veins", "uv"] },
  { from: ["folds", "normal"], to: ["base", "normal"] },
  { from: ["speckle", "color"], to: ["base", "color"] },
  { from: ["throat", "color"], to: ["base", "color"] },
  { from: ["veins", "color"], to: ["base", "color"] },
  { from: ["coords", "light"], to: ["base", "light"] },
  { from: ["folds", "normal"], to: ["sheen", "normal"] },
  { from: ["noise", "cells"], to: ["sparkle", "cells"] },
  { from: ["coords", "light"], to: ["sparkle", "light"] },
  { from: ["sdf", "dist"], to: ["transl", "dist"] },
  { from: ["base", "bsdf"], to: ["stack", "a"] },
  { from: ["sheen", "bsdf"], to: ["stack", "b"] },
  { from: ["sparkle", "bsdf"], to: ["stack", "c"] },
  { from: ["transl", "bsdf"], to: ["stack", "d"] },
  { from: ["sdf", "dist"], to: ["stack", "mask"] },
  { from: ["stack", "image"], to: ["grain", "in"] },
  { from: ["grain", "out"], to: ["output", "in"] },
];

const MUTABLE: Record<string, Stage> = {
  folds: "folds",
  speckle: "speckle",
  throat: "throat",
  veins: "veins",
  sheen: "sheen",
  sparkle: "sparkle",
  transl: "transl",
  stack: "shadow",
  grain: "grain",
};

/** Which debug view and crop each thumbnail renders (see uView in the shader). */
export const THUMBS: { name: string; view: number; center: [number, number]; span: number; stages?: number }[] = [
  { name: "sdf", view: 1, center: [-0.15, -0.3], span: 4.3 },
  { name: "folds", view: 2, center: [-0.15, -0.3], span: 4.3 },
  { name: "speckle", view: 3, center: [0.12, -0.9], span: 1.3 },
  { name: "throat", view: 0, center: [0.0, 0.0], span: 0.9 },
  { name: "sparkle", view: 0, center: [-0.9, 0.6], span: 0.7 },
  { name: "output", view: 0, center: [-0.15, -0.3], span: 4.3 },
];

const row = (label: string, cls = "") => `<div class="pn-row ${cls}"><span>${label}</span><b data-v></b></div>`;
const sockIn = (id: string, label: string, color: string) =>
  `<div class="pn-row pn-in" data-sock-in="${id}"><i style="--sc:${color}"></i><span>${label}</span></div>`;
const sockOut = (id: string, label: string, color: string) =>
  `<div class="pn-row pn-out" data-sock-out="${id}"><span>${label}</span><i style="--sc:${color}"></i></div>`;
const thumb = (name: string) => `<canvas class="pn-thumb" data-thumb="${name}" width="128" height="48"></canvas>`;
function node(id: string, title: string, kind: keyof typeof HEAD, x: number, y: number, w: number, body: string) {
  return `<div class="pn-node" data-node="${id}" style="left:${x}px;top:${y}px;width:${w}px">
    <header style="--hc:${HEAD[kind]}">${title}</header>${body}</div>`;
}

export function createPipeline(host: HTMLElement, onMute: (stage: Stage) => void) {
  const C = [14, 172, 330, 488, 646];
  host.innerHTML = `
    <div class="pn-bar"><span>Flower shader</span><span class="pn-hint">click a node to mute · <kbd>P</kbd> hides</span></div>
    <div class="pn-canvas">
      <svg class="pn-links"></svg>
      ${node("coords", "Coords · Input", "input", C[0]!, 20, 136, `
        ${row("Space", "pn-space")}
        ${row("Light", "pn-light")}
        ${sockOut("p", "Position", SOCK.vector)}
        ${sockOut("light", "Light dir", SOCK.vector)}`)}
      ${node("noise", "Noise · fbm + Voronoi", "texture", C[0]!, 150, 136, `
        ${row("Octaves", "pn-oct")}
        ${row("Cells / unit", "pn-cells")}
        ${sockOut("fac", "Fac", SOCK.float)}
        ${sockOut("cells", "Cells", SOCK.vector)}`)}
      ${node("sdf", "Petal SDF ×5", "converter", C[1]!, 20, 136, `
        ${sockIn("p", "Position", SOCK.vector)}
        ${sockIn("fac", "Ruffle", SOCK.float)}
        ${thumb("sdf")}
        ${row("Petals", "pn-petals")}
        ${row("Ruffle", "pn-ruffle")}
        ${sockOut("dist", "Distance", SOCK.float)}
        ${sockOut("uv", "Petal UV", SOCK.vector)}`)}
      ${node("folds", "Height → Normal", "converter", C[1]!, 210, 136, `
        ${sockIn("dist", "Distance", SOCK.float)}
        ${sockIn("fac", "Undulation", SOCK.float)}
        ${thumb("folds")}
        ${row("Derivative", "pn-diff")}
        ${sockOut("normal", "Normal", SOCK.vector)}`)}
      ${node("speckle", "Speckle · Voronoi dots", "texture", C[2]!, 20, 136, `
        ${sockIn("uv", "Petal UV", SOCK.vector)}
        ${sockIn("cells", "Cells", SOCK.vector)}
        ${thumb("speckle")}
        ${row("Density", "pn-density")}
        ${row("Dot size", "pn-dot")}
        ${sockOut("color", "Color", SOCK.color)}`)}
      ${node("throat", "Throat · Anthers", "texture", C[2]!, 222, 136, `
        ${sockIn("uv", "Petal UV", SOCK.vector)}
        ${thumb("throat")}
        ${sockOut("color", "Color", SOCK.color)}`)}
      ${node("veins", "Veins · Fan stripes", "texture", C[2]!, 362, 136, `
        ${sockIn("uv", "Petal UV", SOCK.vector)}
        ${row("Strength", "pn-veins")}
        ${sockOut("color", "Color", SOCK.color)}`)}
      ${node("base", "Base white · Wrap", "shader", C[3]!, 20, 136, `
        ${sockIn("normal", "Normal", SOCK.vector)}
        ${sockIn("color", "Albedo", SOCK.color)}
        ${sockIn("light", "Light", SOCK.vector)}
        ${row("Wrap", "pn-wrap")}
        ${row("Shadow tint", "pn-tint")}
        ${sockOut("bsdf", "BSDF", SOCK.shader)}`)}
      ${node("sheen", "Velvet sheen", "shader", C[3]!, 156, 136, `
        ${sockIn("normal", "Normal", SOCK.vector)}
        ${row("(1 − N·V)^1.6 ×", "pn-sheen")}
        ${sockOut("bsdf", "BSDF", SOCK.shader)}`)}
      ${node("sparkle", "Sugar sparkle", "shader", C[3]!, 250, 136, `
        ${sockIn("cells", "Cells", SOCK.vector)}
        ${sockIn("light", "Light", SOCK.vector)}
        ${thumb("sparkle")}
        ${row("Strength", "pn-sparkle")}
        ${sockOut("bsdf", "BSDF", SOCK.shader)}`)}
      ${node("transl", "Edge translucency", "shader", C[3]!, 410, 136, `
        ${sockIn("dist", "Distance", SOCK.float)}
        ${row("Amount", "pn-transl")}
        ${sockOut("bsdf", "BSDF", SOCK.shader)}`)}
      ${node("stack", "Layer stack · Shadows", "converter", C[4]!, 20, 136, `
        ${sockIn("a", "Base", SOCK.shader)}
        ${sockIn("b", "Sheen", SOCK.shader)}
        ${sockIn("c", "Sparkle", SOCK.shader)}
        ${sockIn("d", "Edges", SOCK.shader)}
        ${sockIn("mask", "Coverage", SOCK.float)}
        ${row("Order", "pn-order")}
        ${row("Backdrop", "pn-backdrop")}
        ${sockOut("image", "Image", SOCK.color)}`)}
      ${node("grain", "Grain · Vignette", "filter", C[4]!, 214, 136, `
        ${sockIn("in", "Image", SOCK.color)}
        ${row("Grain", "pn-grain")}
        ${sockOut("out", "Image", SOCK.color)}`)}
      ${node("output", "Output · Screen", "output", C[4]!, 316, 136, `
        ${sockIn("in", "Image", SOCK.color)}
        ${thumb("output")}
        ${row("FPS", "pn-fps")}`)}
    </div>`;

  const canvas = host.querySelector<HTMLElement>(".pn-canvas")!;
  const svg = host.querySelector<SVGSVGElement>(".pn-links")!;
  const $ = (sel: string) => host.querySelector<HTMLElement>(sel)!;
  const nodeEl = (id: string) => $(`[data-node="${id}"]`);
  const set = (cls: string, v: string) => ($(`.${cls} [data-v]`).textContent = v);

  for (const [id, stage] of Object.entries(MUTABLE)) {
    const el = nodeEl(id);
    el.classList.add("pn-mutable");
    el.addEventListener("click", () => onMute(stage));
  }

  function socketPos(nodeId: string, sock: string, dir: "in" | "out") {
    const el = nodeEl(nodeId).querySelector(`[data-sock-${dir}="${sock}"] i`)!;
    const r = el.getBoundingClientRect();
    const c = canvas.getBoundingClientRect();
    return [r.left + r.width / 2 - c.left, r.top + r.height / 2 - c.top] as const;
  }

  function drawLinks(muted: Set<string>) {
    svg.innerHTML = LINKS.map(({ from, to }) => {
      const [ax, ay] = socketPos(from[0], from[1], "out");
      const [bx, by] = socketPos(to[0], to[1], "in");
      const dx = Math.max(30, Math.abs(bx - ax) * 0.5);
      const color = nodeEl(from[0]).querySelector<HTMLElement>(`[data-sock-out="${from[1]}"] i`)!.style.getPropertyValue("--sc");
      const dead = muted.has(from[0]) || muted.has(to[0]);
      return `<path d="M${ax} ${ay} C${ax + dx} ${ay} ${bx - dx} ${by} ${bx} ${by}" stroke="${color}" class="${dead ? "dead" : ""}"/>`;
    }).join("");
  }

  function update(s: PipelineState) {
    const st = s.stages;
    set("pn-space", "5 u tall");
    set("pn-light", `${s.light[0].toFixed(2)}, ${s.light[1].toFixed(2)}`);
    set("pn-oct", "4");
    set("pn-cells", "48");
    set("pn-petals", "egg × 5");
    set("pn-ruffle", s.ruffle.toFixed(2));
    set("pn-diff", st.folds ? "finite diff" : "flat");
    set("pn-density", st.speckle ? s.density.toFixed(2) : "off");
    set("pn-dot", s.dotSize.toFixed(2));
    set("pn-veins", st.veins ? s.veins.toFixed(2) : "off");
    set("pn-wrap", "0.55");
    set("pn-tint", "sky blue");
    set("pn-sheen", st.sheen ? s.sheen.toFixed(2) : "off");
    set("pn-sparkle", st.sparkle ? s.sparkle.toFixed(2) : "off");
    set("pn-transl", st.transl ? s.transl.toFixed(2) : "off");
    set("pn-order", "back → front");
    set("pn-backdrop", s.backdrop);
    set("pn-grain", st.grain ? s.grain.toFixed(2) : "off");
    set("pn-fps", s.fps.toFixed(0));
    const muted = new Set(Object.entries(MUTABLE).filter(([, k]) => !st[k]).map(([id]) => id));
    for (const id of Object.keys(MUTABLE)) nodeEl(id).classList.toggle("pn-muted", muted.has(id));
    if (!host.hidden) drawLinks(muted);
  }

  const thumbCanvas = (name: string) => host.querySelector<HTMLCanvasElement>(`[data-thumb="${name}"]`)!;
  return { update, thumbCanvas };
}
