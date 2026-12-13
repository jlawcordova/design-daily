/**
 * A fixed 36-colour palette (sRGB). The final pass snaps every pixel to its
 * nearest entry, so the 3D lighting can only ever produce colours an artist
 * would have picked. Ramps are grouped by material, dark → light.
 */
export const PALETTE = [
  // ink + background
  "#14141c", "#232634", "#3a3f55", "#525870",
  // grass / leaves
  "#1f3a22", "#2f5a2e", "#3f7a34", "#5a9a3c", "#7fbf4a", "#a8d86a",
  // path dirt
  "#5c3d26", "#7a5432", "#9c7044", "#c09a62",
  // tilled soil / rock
  "#2e1f18", "#3d2a1f", "#4a3a3a", "#6a4830",
  // wood
  "#6b4428", "#8f5e34", "#b5814a",
  // water
  "#1d3d6b", "#2a5f9e", "#3f86c8", "#7ab8e6",
  // feathers
  "#8e8ea0", "#c4c2cc", "#ecebe4", "#ffffff",
  // carrots, beaks, hay
  "#a04a1a", "#e0741f", "#f4a640", "#d8b04a",
  // comb + UI
  "#8c1f24", "#d0383a", "#f8e070",
];

export function paletteVectors(palette: string[] = PALETTE): number[] {
  return palette.flatMap((hex) => {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  });
}
