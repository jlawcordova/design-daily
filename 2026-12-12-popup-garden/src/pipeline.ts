// The pop-up pipeline as a Blender-style node graph, the same panel as
// Days 2 and 3 (press P). It mirrors the renderer rather than driving it:
// values come from the same state the controls write, the thumbnails are
// live, and clicking a node mutes that stage by flipping its checkbox.

export const STAGES = ["kinematics", "print", "grain", "edges", "shadows", "ao", "vignette"] as const;
export type Stage = (typeof STAGES)[number];

export type PipelineState = {
  spread: string;
  leaf: string;
  mode: string;
  phi: number; // radians, of the spread in view
  bed: { d: number; h: number; lift: number } | null;
  vfold: { name: string; alpha: number; beta: number; psi: number } | null;
  pieces: number;
  tris: number;
  thickness: number;
  grainScale: number;
  tone: number;
  relief: number;
  azimuth: number;
  elevation: number;
  aoRadius: number;
  stages: Record<Stage, boolean>;
};

type Link = { from: [string, string]; to: [string, string] };

const HEAD = {
  input: "#83314a",
  texture: "#79461d",
  converter: "#246283",
  geometry: "#00845a",
  shader: "#2b652b",
  filter: "#3c3c83",
  output: "#4d1f24",
};

const SOCK = {
  color: "#c7c729",
  float: "#a1a1a1",
  vector: "#6363c7",
  shader: "#4dd863",
  geometry: "#00d6a3",
};

const LINKS: Link[] = [
  { from: ["turn", "theta"], to: ["spread", "theta"] },
  { from: ["spread", "phi"], to: ["parallel", "phi"] },
  { from: ["spread", "phi"], to: ["vfold", "phi"] },
  { from: ["parallel", "crease"], to: ["vfold", "origin"] },
  { from: ["parallel", "basis"], to: ["diecut", "bases"] },
  { from: ["vfold", "basis"], to: ["diecut", "bases"] },
  { from: ["diecut", "geo"], to: ["paper", "geo"] },
  { from: ["art", "color"], to: ["paper", "color"] },
  { from: ["grain", "tone"], to: ["paper", "tone"] },
  { from: ["grain", "height"], to: ["paper", "height"] },
  { from: ["paper", "bsdf"], to: ["light", "bsdf"] },
  { from: ["light", "image"], to: ["ao", "in"] },
  { from: ["ao", "out"], to: ["vignette", "in"] },
  { from: ["vignette", "out"], to: ["output", "in"] },
];

const MUTABLE: Record<string, Stage> = {
  parallel: "kinematics",
  vfold: "kinematics",
  art: "print",
  grain: "grain",
  diecut: "edges",
  light: "shadows",
  ao: "ao",
  vignette: "vignette",
};

const row = (label: string, cls = "") => `<div class="pn-row ${cls}"><span>${label}</span><b data-v></b></div>`;
const sockIn = (id: string, label: string, color: string) =>
  `<div class="pn-row pn-in" data-sock-in="${id}"><i style="--sc:${color}"></i><span>${label}</span></div>`;
const sockOut = (id: string, label: string, color: string) =>
  `<div class="pn-row pn-out" data-sock-out="${id}"><span>${label}</span><i style="--sc:${color}"></i></div>`;
function node(id: string, title: string, kind: keyof typeof HEAD, x: number, y: number, w: number, body: string) {
  return `<div class="pn-node" data-node="${id}" style="left:${x}px;top:${y}px;width:${w}px">
    <header style="--hc:${HEAD[kind]}">${title}</header>${body}</div>`;
}

export function createPipeline(host: HTMLElement, onMute: (stage: Stage) => void) {
  host.innerHTML = `
    <div class="pn-bar"><span>Pop-up pipeline</span><span class="pn-hint">click a node to mute · <kbd>P</kbd> hides</span></div>
    <div class="pn-canvas">
      <svg class="pn-links"></svg>
      ${node("turn", "Page turn · Input", "input", 14, 20, 132, `
        ${row("Spread", "pn-spread")}
        ${row("Leaf t", "pn-leaf")}
        ${row("Driver", "pn-mode")}
        ${sockOut("theta", "Leaf angles θ", SOCK.float)}`)}
      ${node("art", "Print · Gouache", "texture", 14, 150, 132, `
        <canvas class="pn-thumb" data-thumb="art" width="128" height="48"></canvas>
        ${row("Inks", "pn-inks")}
        ${sockOut("color", "Color", SOCK.color)}`)}
      ${node("grain", "Paper fibre", "texture", 14, 290, 132, `
        <canvas class="pn-thumb" data-thumb="grain" width="128" height="48"></canvas>
        ${row("Scale", "pn-gscale")}
        ${row("Tone", "pn-tone")}
        ${row("Relief", "pn-relief")}
        ${sockOut("tone", "Mottle", SOCK.color)}
        ${sockOut("height", "Height", SOCK.float)}`)}
      ${node("spread", "Spread angle φ", "converter", 168, 20, 136, `
        ${sockIn("theta", "θ left, θ right", SOCK.float)}
        <canvas class="pn-gauge" width="128" height="64"></canvas>
        ${row("φ = θL − θR", "pn-phi")}
        ${sockOut("phi", "φ", SOCK.float)}`)}
      ${node("parallel", "Parallel fold", "converter", 168, 196, 136, `
        ${sockIn("phi", "φ", SOCK.float)}
        ${row("Glue d", "pn-d")}
        ${row("Wall h", "pn-h")}
        ${row("Platform", "pn-lift")}
        ${sockOut("crease", "Crease K", SOCK.vector)}
        ${sockOut("basis", "Bases", SOCK.vector)}`)}
      ${node("vfold", "V-fold solver", "converter", 168, 352, 136, `
        ${sockIn("phi", "φ", SOCK.float)}
        ${sockIn("origin", "Origin", SOCK.vector)}
        ${row("Piece", "pn-vname")}
        ${row("Glue α", "pn-alpha")}
        ${row("Card β", "pn-beta")}
        ${row("Crease ψ", "pn-psi")}
        ${sockOut("basis", "Bases", SOCK.vector)}`)}
      ${node("diecut", "Die-cut · Card", "geometry", 326, 20, 132, `
        ${sockIn("bases", "Bases", SOCK.vector)}
        ${row("Halves", "pn-pieces")}
        ${row("Triangles", "pn-tris")}
        ${row("Thickness", "pn-thick")}
        ${sockOut("geo", "Geometry", SOCK.geometry)}`)}
      ${node("paper", "Paper BSDF", "shader", 326, 170, 132, `
        ${sockIn("geo", "Geometry", SOCK.geometry)}
        ${sockIn("color", "Print", SOCK.color)}
        ${sockIn("tone", "Mottle", SOCK.color)}
        ${sockIn("height", "Bump", SOCK.float)}
        ${row("Roughness", "pn-rough")}
        ${row("Edge", "pn-edge")}
        ${sockOut("bsdf", "BSDF", SOCK.shader)}`)}
      ${node("light", "Key light · Shadow", "shader", 326, 352, 132, `
        ${sockIn("bsdf", "BSDF", SOCK.shader)}
        ${row("Azimuth", "pn-az")}
        ${row("Elevation", "pn-el")}
        ${row("Shadows", "pn-smap")}
        ${sockOut("image", "Image", SOCK.color)}`)}
      ${node("ao", "AO · GTAO", "filter", 480, 300, 122, `
        ${sockIn("in", "Image", SOCK.color)}
        ${row("Radius", "pn-ao")}
        ${sockOut("out", "Image", SOCK.color)}`)}
      ${node("vignette", "Vignette · Grain", "filter", 480, 392, 122, `
        ${sockIn("in", "Image", SOCK.color)}
        ${row("Amount", "pn-vig")}
        ${sockOut("out", "Image", SOCK.color)}`)}
      ${node("output", "Output · Screen", "output", 480, 476, 122, `
        ${sockIn("in", "Image", SOCK.color)}
        ${row("Tone map", "pn-tonemap")}`)}
    </div>`;

  const canvas = host.querySelector<HTMLElement>(".pn-canvas")!;
  const svg = host.querySelector<SVGSVGElement>(".pn-links")!;
  const $ = (sel: string) => host.querySelector<HTMLElement>(sel)!;
  const nodeEl = (id: string) => $(`[data-node="${id}"]`);
  const set = (cls: string, v: string) => ($(`.${cls} [data-v]`).textContent = v);
  const deg = (r: number) => `${((r * 180) / Math.PI).toFixed(1)}°`;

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

  // A little cross-section of the spread: the two pages, the bisector, and
  // (when there is one) the parallel fold's walls and platform.
  const gauge = $(".pn-gauge") as HTMLCanvasElement;
  function drawGauge(phi: number, bed: PipelineState["bed"]) {
    const g = gauge.getContext("2d")!;
    const w = gauge.width, h = gauge.height;
    g.fillStyle = "#1d1d1d";
    g.fillRect(0, 0, w, h);
    const ox = w / 2, oy = h - 8, L = 52;
    const r = [Math.sin(phi / 2), Math.cos(phi / 2)];
    const P = (x: number, y: number) => [ox + x * L, oy - y * L] as const;
    g.lineWidth = 2;
    g.strokeStyle = "#e8e0cc";
    g.beginPath();
    g.moveTo(...P(-r[0]!, r[1]!));
    g.lineTo(...P(0, 0));
    g.lineTo(...P(r[0]!, r[1]!));
    g.stroke();
    g.setLineDash([2, 3]);
    g.strokeStyle = "#666";
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(...P(0, 0));
    g.lineTo(...P(0, 1));
    g.stroke();
    g.setLineDash([]);
    if (bed) {
      const s = 1 / 1.05;
      const d = bed.d * s, hh = bed.h * s * 2.2;
      g.strokeStyle = "#e8742a";
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(...P(d * r[0]!, d * r[1]!));
      g.lineTo(...P(d * r[0]!, d * r[1]! + hh));
      g.lineTo(...P(0, hh));
      g.lineTo(...P(-d * r[0]!, d * r[1]! + hh));
      g.lineTo(...P(-d * r[0]!, d * r[1]!));
      g.stroke();
    }
    g.fillStyle = "#aaa";
    g.font = "10px system-ui";
    g.fillText(deg(phi), 4, 12);
  }

  function update(s: PipelineState) {
    set("pn-spread", s.spread);
    set("pn-leaf", s.leaf);
    set("pn-mode", s.mode);
    set("pn-inks", s.stages.print ? "gouache" : "white dummy");
    set("pn-gscale", `${s.grainScale.toFixed(1)}/u`);
    set("pn-tone", s.tone.toFixed(2));
    set("pn-relief", s.relief.toFixed(2));
    set("pn-phi", deg(s.phi));
    set("pn-d", s.bed ? s.bed.d.toFixed(2) : "–");
    set("pn-h", s.bed ? s.bed.h.toFixed(2) : "–");
    set("pn-lift", s.bed ? `y ${s.bed.lift.toFixed(3)}` : "–");
    set("pn-vname", s.vfold?.name ?? "–");
    set("pn-alpha", s.vfold ? deg(s.vfold.alpha) : "–");
    set("pn-beta", s.vfold ? deg(s.vfold.beta) : "–");
    set("pn-psi", s.vfold ? deg(s.vfold.psi) : "–");
    set("pn-pieces", String(s.pieces));
    set("pn-tris", s.tris.toLocaleString());
    // A page is 1.05 units wide; call it a 21 cm book to read thickness in mm.
    set("pn-thick", s.stages.edges ? `${((s.thickness * 210) / 1.05).toFixed(1)} mm` : "paper-thin");
    set("pn-rough", "0.92");
    set("pn-edge", "bare core");
    set("pn-az", `${s.azimuth.toFixed(0)}°`);
    set("pn-el", `${s.elevation.toFixed(0)}°`);
    set("pn-smap", s.stages.shadows ? "2048 PCF" : "off");
    set("pn-ao", s.stages.ao ? s.aoRadius.toFixed(2) : "off");
    set("pn-vig", s.stages.vignette ? "on" : "off");
    set("pn-tonemap", "Neutral");
    drawGauge(s.phi, s.bed);
    const muted = new Set(Object.entries(MUTABLE).filter(([, st]) => !s.stages[st]).map(([id]) => id));
    for (const id of Object.keys(MUTABLE)) nodeEl(id).classList.toggle("pn-muted", muted.has(id));
    if (!host.hidden) drawLinks(muted);
  }

  function thumbnails(art: HTMLCanvasElement, grain: HTMLCanvasElement) {
    const put = (name: string, src: HTMLCanvasElement, crop: [number, number, number, number]) => {
      const c = host.querySelector<HTMLCanvasElement>(`[data-thumb="${name}"]`)!;
      c.getContext("2d")!.drawImage(src, ...crop, 0, 0, c.width, c.height);
    };
    const band = art.width * (48 / 128);
    put("art", art, [0, (art.height - band) / 2, art.width, band]);
    put("grain", grain, [0, 0, 256, 96]);
  }

  return { update, thumbnails };
}
