import type { Card } from "../kit.ts";
import { superBagyo } from "./super-bagyo.ts";
import { taongLobo } from "./taong-lobo.ts";

/** Newest first: the first one is on the table when the page opens. */
export const CARDS: Card[] = [taongLobo, superBagyo];
