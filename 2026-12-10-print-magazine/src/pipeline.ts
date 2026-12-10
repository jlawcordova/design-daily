// A Blender-style node editor that draws the print pipeline as a graph.
// It doesn't drive the rendering; it mirrors it: values come from the same
// state the controls write, thumbnails are cropped from the real plates, and
// clicking a node "mutes" it by flipping the matching control.

import { PLATES, SCREEN_ANGLES, type Plate } from "./halftone.ts";

export type PipelineState = {
  press: "cmyk" | "riso";
  screen: "am" | "fm" | "contone";
  cell: number;
  mis: number;
  ucr: number;
  plates: Record<Plate, boolean>;
  grain: boolean;
  bleed: boolean;
};

type Socket = { node: string; id: string; color: string };
type Link = { from: [string, string]; to: [string, string] };

// Node categories, coloured like Blender's header bars.
const HEAD = {
  input: "#83314a",
  texture: "#79461d",
  converter: "#246283",
  color: "#6c6c3a",
  filter: "#3c3c83",
  output: "#4d1f24",
};

const SOCK = {
  color: "#c7c729",
  float: "#a1a1a1",
  shader: "#4dd863",
};

const INK_SOCK: Record<Plate, string> = { c: "#29b7ef", m: "#ef2994", y: "#efe329", k: "#d0d0d0" };

const LINKS: Link[] = [
  { from: ["source", "rgb"], to: ["separate", "rgb"] },
  ...PLATES.flatMap((p): Link[] => [
    { from: ["separate", p], to: [`screen-${p}`, "cov"] },
    { from: ["press", "inks"], to: [`screen-${p}`, "ink"] },
    { from: [`screen-${p}`, "plate"], to: ["overprint", p] },
  ]),
  { from: ["overprint", "out"], to: ["bleed", "in"] },
  { from: ["bleed", "out"], to: ["paper", "in"] },
  { from: ["paper", "out"], to: ["output", "in"] },
];

const row = (label: string, value = "", cls = "") =>
  `<div class="pn-row ${cls}"><span>${label}</span><b data-v>${value}</b></div>`;
const sockIn = (id: string, label: string, color: string) =>
  `<div class="pn-row pn-in" data-sock-in="${id}"><i style="--sc:${color}"></i><span>${label}</span></div>`;
const sockOut = (id: string, label: string, color: string) =>
  `<div class="pn-row pn-out" data-sock-out="${id}"><span>${label}</span><i style="--sc:${color}"></i></div>`;

function node(id: string, title: string, kind: keyof typeof HEAD, x: number, y: number, w: number, body: string) {
  return `<div class="pn-node" data-node="${id}" style="left:${x}px;top:${y}px;width:${w}px">
    <header style="--hc:${HEAD[kind]}">${title}</header>${body}</div>`;
}

export function createPipeline(
  host: HTMLElement,
  onMute: (what: "grain" | "bleed" | Plate) => void,
) {
  host.innerHTML = `
    <div class="pn-bar"><span>Print pipeline</span><span class="pn-hint">click a node to mute · <kbd>P</kbd> hides</span></div>
    <div class="pn-canvas">
      <svg class="pn-links"></svg>
      ${node("source", "Image · Source art", "input", 14, 24, 122, `
        <canvas class="pn-thumb" data-thumb="source" width="200" height="260"></canvas>
        ${row("sRGB, contone")}
        ${sockOut("rgb", "Color", SOCK.color)}`)}
      ${node("press", "Press · Inks", "input", 14, 300, 122, `
        ${row("Press", "", "pn-press")}
        <div class="pn-swatches"></div>
        ${sockOut("inks", "Inks", SOCK.color)}`)}
      ${node("separate", "Separate CMYK", "converter", 160, 110, 116, `
        ${sockIn("rgb", "Color", SOCK.color)}
        ${row("UCR", "", "pn-ucr")}
        ${PLATES.map((p) => sockOut(p, p.toUpperCase() + " coverage", INK_SOCK[p])).join("")}`)}
      ${PLATES.map((p, i) => node(`screen-${p}`, `Screen · ${p.toUpperCase()}`, "texture", 302, 14 + i * 128, 136, `
        <div class="pn-split">
          <canvas class="pn-thumb pn-thumb--sq" data-thumb="${p}" width="96" height="96"></canvas>
          <div>${row("", "", "pn-kind")}${row("∠", `${SCREEN_ANGLES[p]}°`, "pn-angle")}</div>
        </div>
        ${sockIn("cov", "Coverage", SOCK.float)}
        ${sockIn("ink", "Ink", SOCK.color)}
        ${sockOut("plate", "Plate", INK_SOCK[p])}`)).join("")}
      ${node("overprint", "Overprint", "color", 464, 40, 128, `
        <canvas class="pn-thumb pn-thumb--sq" data-thumb="overprint" width="96" height="96"></canvas>
        ${row("Blend", "Multiply")}
        ${row("Misreg.", "", "pn-mis")}
        ${PLATES.map((p) => sockIn(p, p.toUpperCase(), INK_SOCK[p])).join("")}
        ${sockOut("out", "Sheet", SOCK.color)}`)}
      ${node("bleed", "Ink Bleed · SVG", "filter", 464, 306, 128, `
        ${sockIn("in", "Sheet", SOCK.color)}
        ${row("Displace", "2.2")}
        ${row("Blur → thresh.", "0.6")}
        ${sockOut("out", "Sheet", SOCK.color)}`)}
      ${node("paper", "Paper · Grain", "filter", 464, 420, 128, `
        ${sockIn("in", "Sheet", SOCK.color)}
        ${row("Turbulence", "×3")}
        ${row("Blend", "Multiply")}
        ${sockOut("out", "Sheet", SOCK.color)}`)}
      ${node("output", "Output · Page", "output", 464, 532, 128, `
        ${sockIn("in", "Sheet", SOCK.color)}
        ${row("Spread", "1360×880")}`)}
    </div>`;

  const canvas = host.querySelector<HTMLElement>(".pn-canvas")!;
  const svg = host.querySelector<SVGSVGElement>(".pn-links")!;
  const $ = (sel: string) => host.querySelector<HTMLElement>(sel)!;
  const nodeEl = (id: string) => $(`[data-node="${id}"]`);

  // Muting: click a node's header or body (Blender's M key).
  const mutable: Record<string, "grain" | "bleed" | Plate> = {
    bleed: "bleed",
    paper: "grain",
    ...Object.fromEntries(PLATES.map((p) => [`screen-${p}`, p])),
  };
  for (const [id, what] of Object.entries(mutable)) {
    const el = nodeEl(id);
    el.classList.add("pn-mutable");
    el.addEventListener("click", () => onMute(what));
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
    $(".pn-press [data-v]").textContent = s.press === "cmyk" ? "Offset" : "Riso";
    $(".pn-ucr [data-v]").textContent = `${Math.round(s.ucr * 100)}%`;
    $(".pn-mis [data-v]").textContent = `${(s.mis * (s.press === "riso" ? 1.8 : 1)).toFixed(2)} px`;
    $(".pn-swatches").innerHTML = PLATES.map(
      (p) => `<i class="${s.press === "riso" && p === "k" ? "off" : ""}" style="background:var(--${p})"></i>`,
    ).join("");
    const kind = s.screen === "am" ? `AM ${Math.round(96 / s.cell)} lpi` : s.screen === "fm" ? "FM grain" : "Contone";
    for (const p of PLATES) {
      nodeEl(`screen-${p}`).querySelector(".pn-kind [data-v]")!.textContent = kind;
      nodeEl(`screen-${p}`).querySelector<HTMLElement>(".pn-angle")!.style.visibility =
        s.screen === "am" ? "" : "hidden";
    }
    const muted = new Set<string>();
    if (!s.bleed) muted.add("bleed");
    if (!s.grain) muted.add("paper");
    for (const p of PLATES) if (!s.plates[p] || (s.press === "riso" && p === "k")) muted.add(`screen-${p}`);
    host.querySelectorAll<HTMLElement>("[data-node]").forEach((el) =>
      el.classList.toggle("pn-muted", muted.has(el.dataset.node!)),
    );
    if (!host.hidden) drawLinks(muted);
  }

  /** Crop the live plate canvases into the node previews. */
  function thumbnails(source: ImageData | undefined, plates: Record<Plate, HTMLCanvasElement>, paper: string) {
    if (source) {
      const tmp = new OffscreenCanvas(source.width, source.height);
      tmp.getContext("2d")!.putImageData(source, 0, 0);
      const t = host.querySelector<HTMLCanvasElement>('[data-thumb="source"]')!;
      t.getContext("2d")!.drawImage(tmp, 0, 0, t.width, t.height);
    }
    // A crop of the sea, where every plate has mid-tones: big enough
    // to see the dots and their screen angle.
    const ref = plates.c;
    const size = Math.round(ref.width * 0.09);
    const sx = Math.round(ref.width * 0.84);
    const sy = Math.round(ref.height * 0.53);
    const draw = (t: HTMLCanvasElement, ps: Plate[]) => {
      const ctx = t.getContext("2d")!;
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = paper;
      ctx.fillRect(0, 0, t.width, t.height);
      ctx.globalCompositeOperation = "multiply";
      for (const p of ps) {
        if (plates[p].hidden || plates[p].style.display === "none") continue;
        ctx.drawImage(plates[p], sx, sy, size, size, 0, 0, t.width, t.height);
      }
    };
    for (const p of PLATES) draw(host.querySelector(`[data-thumb="${p}"]`)!, [p]);
    draw(host.querySelector('[data-thumb="overprint"]')!, PLATES);
  }

  return { update, thumbnails };
}
