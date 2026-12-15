// The page's pipeline as a column of nodes (press P). Each node is one stage
// of the look; clicking it mutes that stage, same as the checkboxes.
import { STAGE_BITS } from "./shaders.glsl.ts";

export const STAGES = [
  { id: "flakes", head: "#6b4a9c", title: "Glitter flakes", text: "Jittered hex grid, 3 sizes, clumped by an fBm 'glue' map. Each flake is a tilted flat mirror." },
  { id: "flash", head: "#6b4a9c", title: "Flash", text: "Very sharp specular lobes: a flake lights up only when its normal sits on the lamp's half vector." },
  { id: "glint", head: "#6b4a9c", title: "Star glints", text: "A 4-point lens burst around the brightest flashes, in screen axes." },
  { id: "emboss", head: "#246283", title: "Puffy emboss", text: "Blurred shape masks → height map → finite-difference normals: domed sticker, bevelled foil, pressed-in lines." },
  { id: "foil", head: "#5a5f6e", title: "Silver foil", text: "Mirror of a contrasty room (window, strip light, your silhouette) plus the lamp's hotspot." },
  { id: "holo", head: "#a3366b", title: "Holographic", text: "Diffraction grating: colour from the light + eye directions projected on each tile's grating." },
  { id: "laminate", head: "#2b652b", title: "Laminate", text: "Clear gloss over ink and paper: a soft highlight that follows the pointer, Fresnel at grazing angles." },
  { id: "shadow", head: "#4d1f24", title: "Shadow", text: "Blurred shape offset away from the lamp; grows while a sticker is lifted." },
] as const;
export type StageId = (typeof STAGES)[number]["id"];

export function stageMask(on: Set<string>) {
  let m = 0;
  for (const s of STAGES) if (on.has(s.id)) m |= STAGE_BITS[s.id];
  return m;
}

export function createPipeline(host: HTMLElement, onToggle: (id: StageId) => void) {
  host.innerHTML =
    `<div class="pn-bar"><span>Sticker pipeline</span><span class="pn-hint">click a node to mute · <kbd>P</kbd> hides</span></div>` +
    `<div class="pn-list">` +
    STAGES.map(
      (s, i) =>
        `<button type="button" class="pn-node" data-id="${s.id}" style="--hc:${s.head}">` +
        `<header>${i + 1}. ${s.title}</header><p>${s.text}</p></button>`,
    ).join(`<i class="pn-link"></i>`) +
    `</div>`;
  host.addEventListener("click", (e) => {
    const node = (e.target as HTMLElement).closest<HTMLElement>(".pn-node");
    if (node) onToggle(node.dataset.id as StageId);
  });
  return {
    update(on: Set<string>) {
      for (const n of host.querySelectorAll<HTMLElement>(".pn-node")) n.classList.toggle("pn-muted", !on.has(n.dataset.id!));
    },
  };
}
