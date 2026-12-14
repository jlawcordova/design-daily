// The burger's pipeline as a column of nodes (press P). Each node is one
// stage of the look; clicking it mutes that stage, same as the checkboxes.

export const STAGES = [
  { id: "maillard", head: "#79461d", title: "Maillard crust", text: "Browning keyed to height: dark crown, pale tray band, tan base." },
  { id: "crumb", head: "#79461d", title: "Crumb pores", text: "3D Worley cells carved out of the cut faces, shaded inside." },
  { id: "meat", head: "#83314a", title: "Ground-meat chunks", text: "Warped Worley nubs for the crumbs, dark crevices, seared faces, grey rim, fat specks." },
  { id: "bump", head: "#246283", title: "Height → normal", text: "Finite-difference gradient of the same noise tilts every pixel's normal." },
  { id: "gloss", head: "#2b652b", title: "Gloss", text: "Egg-wash sheen on the crust, grease clearcoat on the meat, wet dressing." },
  { id: "sss", head: "#2b652b", title: "Subsurface", text: "Wrap lighting tinted by the material: light glows past the terminator." },
  { id: "gapAO", head: "#3c3c83", title: "Seam occlusion", text: "Dark contact seams where the layers press together." },
  { id: "shadow", head: "#4d1f24", title: "Shadow on white", text: "Soft key shadow plus a tight contact shadow under the bun." },
] as const;
export type StageId = (typeof STAGES)[number]["id"];

export function createPipeline(host: HTMLElement, onToggle: (id: StageId) => void) {
  host.innerHTML =
    `<div class="pn-bar"><span>Burger pipeline</span><span class="pn-hint">click a node to mute · <kbd>P</kbd> hides</span></div>` +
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
      for (const n of host.querySelectorAll<HTMLElement>(".pn-node")) {
        n.classList.toggle("pn-muted", !on.has(n.dataset.id!));
      }
    },
  };
}
