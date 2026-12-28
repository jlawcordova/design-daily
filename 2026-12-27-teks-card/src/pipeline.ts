// The print pipeline as a column of nodes (press P). Every thumbnail is the
// real press shader run on a small crop of the card with only the stages up to
// that point switched on, so the column reads top to bottom like a proof.
// Clicking a node mutes that stage on the card.
import type { Card, Crop } from "./kit.ts";
import { STAGE_BITS } from "./shaders.glsl.ts";

const B = STAGE_BITS;
/** `crop` is a spot on every card, or the name of one that each card picks for itself. */
export type Shot = { crop: keyof Card["crops"] | Crop; stages: number; inked: [c: number, m: number, y: number, k: number] };
export type Node = { id: string; head: string; title: string; text: string; shots: Shot[] };

const ALL: Shot["inked"] = [1, 1, 1, 1];
const PROOF = B.spread | B.screen | B.paper;

export const NODES: Node[] = [
  { id: "key", head: "#3a3a3a", title: "Key: the line art", text: "Brush strokes with a pressure at every point, solid blacks, and feathering. Canvas 2D, drawn once.", shots: [{ crop: "face", stages: 0, inked: [0, 0, 0, 1] }] },
  { id: "flats", head: "#8a6a1c", title: "Flats: ink recipes", text: "Flat shapes filled with C, M, Y percentages, not RGB. Red is M100 Y100, green is C100 Y100.", shots: [{ crop: "face", stages: 0, inked: [1, 1, 1, 0] }] },
  {
    id: "screen", head: "#246283", title: "Tint dots", text: "Each plate turns its percentage into dots on its own angle: Y 0°, M 45°, C 75°.",
    shots: [
      { crop: "tint", stages: B.screen, inked: [0, 0, 1, 0] },
      { crop: "tint", stages: B.screen, inked: [0, 1, 0, 0] },
      { crop: "cyan", stages: B.screen, inked: [1, 0, 0, 0] },
    ],
  },
  { id: "register", head: "#a3366b", title: "Misregistration", text: "Each colour plate lands a little off, so paper and stray colour peek out beside the line.", shots: [{ crop: "tint", stages: PROOF | B.register, inked: ALL }] },
  { id: "spread", head: "#6b4a9c", title: "Ink spread", text: "Blur the key plate, then threshold it again: corners round off, tight gaps fill in.", shots: [{ crop: "line", stages: PROOF | B.register, inked: [0, 0, 0, 1] }] },
  { id: "grain", head: "#6b4a9c", title: "Ink on rough board", text: "Blotches thin the ink. Pits in the paper stay bare and show as pale specks.", shots: [{ crop: "solid", stages: PROOF | B.register | B.grain, inked: ALL }] },
  { id: "paper", head: "#7a6a4a", title: "Paper and overprint", text: "Inks are transparent: colour = paper × yellow × magenta × cyan. Black goes on last.", shots: [{ crop: "overprint", stages: PROOF | B.register | B.grain, inked: ALL }] },
  { id: "wear", head: "#7a4a2a", title: "Wear", text: "Yellowed rim, rubbed corners, scuffs and a pocket crease lift the ink off.", shots: [{ crop: [560, 880, 190], stages: PROOF | B.register | B.grain | B.wear, inked: ALL }] },
  { id: "light", head: "#2b652b", title: "Card in the light", text: "The finished print becomes a texture on a tilting card with a weak sheen and a soft shadow.", shots: [] },
];

export const MUTABLE = NODES.map((n) => n.id);

export function createPipeline(host: HTMLElement, onToggle: (id: string) => void) {
  host.innerHTML =
    `<div class="pn-bar"><span>Print pipeline</span><span class="pn-hint">click a node to mute · <kbd>P</kbd> hides</span></div>` +
    `<div class="pn-list">` +
    NODES.map(
      (s, i) =>
        `<button type="button" class="pn-node" data-id="${s.id}" style="--hc:${s.head}">` +
        `<header>${i + 1}. ${s.title}</header>` +
        (s.shots.length ? `<div class="pn-shots">${s.shots.map(() => `<canvas width="4" height="4"></canvas>`).join("")}</div>` : "") +
        `<p>${s.text}</p></button>`,
    ).join(`<i class="pn-link"></i>`) +
    `</div>`;
  host.addEventListener("click", (e) => {
    const node = (e.target as HTMLElement).closest<HTMLElement>(".pn-node");
    if (node) onToggle(node.dataset.id!);
  });
  return {
    update(on: Set<string>) {
      for (const n of host.querySelectorAll<HTMLElement>(".pn-node")) {
        n.classList.toggle("pn-muted", !on.has(n.dataset.id!));
        n.setAttribute("aria-pressed", String(on.has(n.dataset.id!)));
      }
    },
    /** Fill the thumbnails. `shoot` prints one crop and returns its pixels. */
    render(shoot: (shot: Shot, w: number, h: number) => Uint8ClampedArray<ArrayBuffer>) {
      for (const node of NODES) {
        const cs = host.querySelectorAll<HTMLCanvasElement>(`.pn-node[data-id="${node.id}"] canvas`);
        node.shots.forEach((shot, i) => {
          const w = Math.round(480 / node.shots.length), h = 180;
          const c = cs[i]!;
          c.width = w;
          c.height = h;
          c.getContext("2d")!.putImageData(new ImageData(shoot(shot, w, h), w, h), 0, 0);
        });
      }
    },
  };
}
