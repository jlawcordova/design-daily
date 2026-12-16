import * as THREE from "three";
import { TODAYLAND as P } from "./palette";

/**
 * Styles. `color` is the original pixel look. The other three (`noir` pixel,
 * `sketch` charcoal, `comic` ink) are the same city in black and white, where
 * the only colour left is red: blood, and the light of the survivor's flare.
 *
 * How the one-colour trick works: every colour the scene asks for goes
 * through `ink()`. In the black-and-white styles that turns it into its grey (luma), *except*
 * BLOOD, which becomes pure red (1, 0, 0). Lighting multiplies albedo, so a
 * pure-red surface stays green- and blue-free under any light, and a grey
 * surface only gains "redness" (r − max(g, b)) where red light falls on it.
 * The post pass then turns everything to grey and adds back exactly that
 * redness. See pixelPass.ts.
 */
export type Style = "color" | "noir" | "sketch" | "comic";
export const STYLES: { id: Style; label: string }[] = [
  { id: "color", label: "colour" },
  { id: "noir", label: "noir" },
  { id: "sketch", label: "charcoal" },
  { id: "comic", label: "comic" },
];
const q = new URLSearchParams(location.search);
const asked = (q.get("style") ?? (q.get("mode") === "noir" ? "noir" : "color")) as Style;
/** `?style=color | noir | sketch | comic`. */
export const STYLE: Style = STYLES.some((s) => s.id === asked) ? asked : "color";
/** Every style but colour is black and white with red blood, and uses the round shapes. */
export const MONO = STYLE !== "color";
/** Index the post shader switches on. */
export const STYLE_INDEX = STYLES.findIndex((s) => s.id === STYLE);

/** Blood: wine in colour mode, the one pure red in noir. */
export const BLOOD = MONO ? "#ff0000" : P.wine;
const BLOOD_HEX = new THREE.Color(BLOOD).getHex();

const tmp = new THREE.Color();
/** Pass every scene colour through here. */
export function ink(c: THREE.ColorRepresentation): THREE.Color {
  const col = new THREE.Color(c);
  if (!MONO || col.getHex() === BLOOD_HEX) return col;
  // Luma of the *display* (sRGB) values, so greys keep the palette's lightness order.
  col.getRGB(tmp, THREE.SRGBColorSpace);
  const l = 0.299 * tmp.r + 0.587 * tmp.g + 0.114 * tmp.b;
  return col.setRGB(l, l, l, THREE.SRGBColorSpace);
}
