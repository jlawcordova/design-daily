/**
 * Today Land Palette V2 by GrafxKid, made for his TodayLand project.
 * https://lospec.com/palette-list/today-land-palette-v2
 *
 * Every colour the island scene sets comes from this list. Toon shading and
 * the outline pass then darken or lighten them, the way a pixel artist would
 * shade with the same hue.
 */
export const TODAYLAND = {
  // greys
  black: "#141414",
  charcoal: "#31383d",
  slate: "#5a676c",
  silver: "#94a8aa",
  white: "#edefef",
  // reds / warm
  wine: "#5e1632",
  red: "#ae2432",
  orange: "#e37017",
  yellow: "#f4bf42",
  // browns / skin
  darkBrown: "#452323",
  brown: "#7e423a",
  tan: "#c67742",
  peach: "#f0b784",
  // greens
  deepTeal: "#1b3845",
  teal: "#21675f",
  green: "#34b06f",
  mint: "#98e88a",
  // blues
  navy: "#212363",
  blue: "#264ba4",
  sky: "#1e8fde",
  aqua: "#6cd5e4",
  // purples / pinks
  plum: "#441c5c",
  magenta: "#8e307f",
  pink: "#e4629a",
  blush: "#f2b4b7",
} as const;
