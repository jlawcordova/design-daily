import type { Card } from "../kit.ts";
import { chef } from "./chef.ts";
import { heidi } from "./heidi.ts";
import { superBagyo } from "./super-bagyo.ts";
import { velaWolf } from "./vela-wolf.ts";
import { vela } from "./vela.ts";
import { zumba } from "./zumba.ts";

/** The first one is on the table when the page opens. */
export const CARDS: Card[] = [chef, zumba, heidi, vela, velaWolf, superBagyo];
