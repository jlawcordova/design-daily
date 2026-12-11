// A Blender-style node editor that draws the glass pipeline as a graph.
// Same idea as Day 2's: it mirrors the renderer rather than driving it.
// Values come from the same state the controls write, the two thumbnails
// are read back from the real render targets, and clicking a node mutes
// that stage (Blender's M key) by flipping its checkbox.

import type { Stage } from "./glass.ts";

export type PipelineState = {
  piece: string;
  background: string;
  verts: number;
  ior: number;
  dispersion: number;
  thickness: number;
  frost: number;
  tint: string;
  absorb: number;
  fresnel: number;
  metal: number;
  flow: number;
  bloom: number;
  stages: Record<Stage, boolean>;
};

type Link = { from: [string, string]; to: [string, string] };

// Node categories, coloured like Blender's header bars.
const HEAD = {
  input: "#83314a",
  texture: "#79461d",
  converter: "#246283",
  color: "#6c6c3a",
  shader: "#2b652b",
  filter: "#3c3c83",
  output: "#4d1f24",
};

const SOCK = {
  color: "#c7c729",
  float: "#a1a1a1",
  vector: "#6363c7",
  shader: "#4dd863",
};

const LINKS: Link[] = [
  { from: ["background", "color"], to: ["back", "bg"] },
  { from: ["lathe", "normal"], to: ["flow", "normal"] },
  { from: ["flow", "normal"], to: ["back", "normal"] },
  { from: ["back", "color"], to: ["refraction", "color"] },
  { from: ["flow", "normal"], to: ["refraction", "normal"] },
  { from: ["refraction", "color"], to: ["dispersion", "color"] },
  { from: ["dispersion", "color"], to: ["absorption", "color"] },
  { from: ["back", "depth"], to: ["absorption", "depth"] },
  { from: ["flow", "normal"], to: ["fresnel", "normal"] },
  { from: ["back", "color"], to: ["fresnel", "room"] },
  { from: ["flow", "normal"], to: ["specular", "normal"] },
  { from: ["absorption", "color"], to: ["mix", "transmit"] },
  { from: ["fresnel", "color"], to: ["mix", "reflect"] },
  { from: ["fresnel", "fac"], to: ["mix", "fac"] },
  { from: ["specular", "color"], to: ["mix", "spec"] },
  { from: ["mix", "out"], to: ["bloom", "in"] },
  { from: ["bloom", "out"], to: ["grain", "in"] },
  { from: ["grain", "out"], to: ["output", "in"] },
];

const row = (label: string, cls = "") =>
  `<div class="pn-row ${cls}"><span>${label}</span><b data-v></b></div>`;
const sockIn = (id: string, label: string, color: string) =>
  `<div class="pn-row pn-in" data-sock-in="${id}"><i style="--sc:${color}"></i><span>${label}</span></div>`;
const sockOut = (id: string, label: string, color: string) =>
  `<div class="pn-row pn-out" data-sock-out="${id}"><span>${label}</span><i style="--sc:${color}"></i></div>`;

function node(id: string, title: string, kind: keyof typeof HEAD, x: number, y: number, w: number, body: string) {
  return `<div class="pn-node" data-node="${id}" style="left:${x}px;top:${y}px;width:${w}px">
    <header style="--hc:${HEAD[kind]}">${title}</header>${body}</div>`;
}

// Which node mutes which stage.
const MUTABLE: Record<string, Stage> = {
  background: "motion",
  flow: "flow",
  back: "back",
  refraction: "refraction",
  dispersion: "dispersion",
  absorption: "absorption",
  fresnel: "fresnel",
  specular: "specular",
  bloom: "bloom",
  grain: "grain",
};

export function createPipeline(host: HTMLElement, onMute: (stage: Stage) => void) {
  host.innerHTML = `
    <div class="pn-bar"><span>Glass pipeline</span><span class="pn-hint">click a node to mute · <kbd>P</kbd> hides</span></div>
    <div class="pn-canvas">
      <svg class="pn-links"></svg>
      ${node("background", "Background · RT", "input", 14, 20, 128, `
        <canvas class="pn-thumb" data-thumb="background" width="128" height="80"></canvas>
        ${row("Scene", "pn-bg")}
        ${row("Motion", "pn-motion")}
        ${sockOut("color", "Color", SOCK.color)}`)}
      ${node("lathe", "Lathe · Geometry", "input", 14, 222, 128, `
        ${row("Piece", "pn-piece")}
        ${row("Verts", "pn-verts")}
        ${row("Sweep", "pn-sweep")}
        ${sockOut("normal", "Normal", SOCK.vector)}`)}
      ${node("flow", "Flow · Noise", "texture", 14, 362, 128, `
        ${sockIn("normal", "Normal", SOCK.vector)}
        ${row("Amount", "pn-flow")}
        ${row("Field", "pn-field")}
        ${sockOut("normal", "Normal", SOCK.vector)}`)}
      ${node("back", "Back faces · RT", "texture", 166, 20, 132, `
        <canvas class="pn-thumb" data-thumb="back" width="128" height="80"></canvas>
        ${sockIn("bg", "Background", SOCK.color)}
        ${sockIn("normal", "Normal (flipped)", SOCK.vector)}
        ${row("Side", "pn-side")}
        ${sockOut("color", "Color", SOCK.color)}
        ${sockOut("depth", "Depth (alpha)", SOCK.float)}`)}
      ${node("refraction", "Refraction", "converter", 166, 266, 132, `
        ${sockIn("color", "Scene", SOCK.color)}
        ${sockIn("normal", "Normal", SOCK.vector)}
        ${row("IOR", "pn-ior")}
        ${row("Thickness", "pn-thick")}
        ${row("Frost", "pn-frost")}
        ${sockOut("color", "Color", SOCK.color)}`)}
      ${node("dispersion", "Dispersion", "converter", 166, 412, 132, `
        ${sockIn("color", "Color", SOCK.color)}
        ${row("Δ IOR", "pn-disp")}
        ${row("Samples", "pn-samples")}
        <div class="pn-spectrum"></div>
        ${sockOut("color", "Color", SOCK.color)}`)}
      ${node("absorption", "Absorption · Beer", "color", 322, 20, 132, `
        ${sockIn("color", "Color", SOCK.color)}
        ${sockIn("depth", "Thickness", SOCK.float)}
        <div class="pn-row"><span>Tint</span><i class="pn-swatch"></i></div>
        ${row("Density", "pn-absorb")}
        ${sockOut("color", "Color", SOCK.color)}`)}
      ${node("fresnel", "Fresnel · Metal", "shader", 322, 158, 132, `
        ${sockIn("normal", "Normal", SOCK.vector)}
        ${sockIn("room", "Room (SSR)", SOCK.color)}
        ${row("F0", "pn-f0")}
        ${row("Metal", "pn-metal")}
        ${row("Strength", "pn-fresnel")}
        ${sockOut("fac", "Fac", SOCK.float)}
        ${sockOut("color", "Reflection", SOCK.color)}`)}
      ${node("specular", "Specular", "shader", 322, 322, 132, `
        ${sockIn("normal", "Normal", SOCK.vector)}
        ${row("Lights", "pn-lights")}
        ${row("Shininess", "pn-shine")}
        ${sockOut("color", "Color", SOCK.color)}`)}
      ${node("mix", "Mix · Glass", "shader", 322, 432, 132, `
        ${sockIn("transmit", "Transmitted", SOCK.color)}
        ${sockIn("reflect", "Reflected", SOCK.color)}
        ${sockIn("fac", "Fac", SOCK.float)}
        ${sockIn("spec", "+ Specular", SOCK.color)}
        ${sockOut("out", "Color", SOCK.color)}`)}
      ${node("bloom", "Bloom", "filter", 478, 260, 124, `
        ${sockIn("in", "Image", SOCK.color)}
        ${row("Strength", "pn-bloom")}
        ${row("Threshold", "pn-thresh")}
        ${sockOut("out", "Image", SOCK.color)}`)}
      ${node("grain", "Grain · Vignette", "filter", 478, 372, 124, `
        ${sockIn("in", "Image", SOCK.color)}
        ${row("Noise", "pn-grain")}
        ${sockOut("out", "Image", SOCK.color)}`)}
      ${node("output", "Output · Screen", "output", 478, 466, 124, `
        ${sockIn("in", "Image", SOCK.color)}
        ${row("Tone map", "pn-tone")}`)}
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
      return `<path d="M${ax} ${ay} C${ax + dx} ${ay} ${bx - dx} ${by} ${bx} ${by}"
        stroke="${color}" class="${dead ? "dead" : ""}"/>`;
    }).join("");
  }

  function update(s: PipelineState) {
    set("pn-bg", s.background);
    set("pn-motion", s.stages.motion ? "on" : "paused");
    set("pn-piece", s.piece);
    set("pn-verts", s.verts.toLocaleString());
    set("pn-sweep", "256 seg");
    set("pn-side", "Back");
    set("pn-ior", s.ior.toFixed(2));
    set("pn-thick", s.thickness.toFixed(2));
    set("pn-frost", s.frost.toFixed(2));
    set("pn-disp", `±${s.dispersion.toFixed(3)}`);
    set("pn-samples", "12");
    $(".pn-swatch").style.background = s.tint;
    set("pn-absorb", s.absorb.toFixed(2));
    const f0 = ((s.ior - 1) / (s.ior + 1)) ** 2;
    set("pn-f0", `${((f0 + (0.7 - f0) * s.metal) * 100).toFixed(1)}%`);
    set("pn-metal", s.metal.toFixed(2));
    set("pn-flow", s.stages.flow ? s.flow.toFixed(2) : "off");
    set("pn-field", "simplex 3D");
    set("pn-fresnel", s.fresnel.toFixed(2));
    set("pn-lights", "2 + env");
    set("pn-shine", "220 / 120");
    set("pn-bloom", s.bloom.toFixed(2));
    set("pn-thresh", "0.92");
    set("pn-grain", s.stages.grain ? "6%" : "off");
    set("pn-tone", "Neutral");
    const muted = new Set(Object.entries(MUTABLE).filter(([, st]) => !s.stages[st]).map(([id]) => id));
    // The background still feeds the graph when paused, so its links stay live.
    muted.delete("background");
    nodeEl("background").classList.toggle("pn-muted", !s.stages.motion);
    for (const id of Object.keys(MUTABLE)) if (id !== "background") nodeEl(id).classList.toggle("pn-muted", muted.has(id));
    if (!host.hidden) drawLinks(muted);
  }

  function thumbnails(imgs: { background: ImageData; back: ImageData | null }) {
    const put = (name: string, img: ImageData | null) => {
      const c = host.querySelector<HTMLCanvasElement>(`[data-thumb="${name}"]`)!;
      const ctx = c.getContext("2d")!;
      if (img) ctx.putImageData(img, 0, 0);
      else {
        ctx.fillStyle = "#222";
        ctx.fillRect(0, 0, c.width, c.height);
      }
    };
    put("background", imgs.background);
    put("back", imgs.back);
  }

  return { update, thumbnails };
}
