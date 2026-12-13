import * as THREE from "three";
import { box, tagOutline, newPropId } from "../board";
import { ownMaterials } from "./city";
import { Person, randomLook } from "./people";

/**
 * A jeepney stop on the near sidewalk with a queue of waiting groups
 * ("parties", as in Diner Dash). Each party has a colour: matching shirts
 * and a coloured mat under their feet, so you can read the groups at a
 * glance. You drag a whole party onto the seats.
 */

export const PARTY_COLORS = ["#e04a44", "#3f86c8", "#5a9a3c", "#7a4a9e"];

export type Party = {
  color: string;
  members: Person[];
  mat: THREE.Mesh;
};

const QUEUE_X = 5.4; // sidewalk centre on the near side
const SPACING = 0.5;

export function createStop(freeSeats: number) {
  const group = new THREE.Group();

  // Sign post with a yellow board, and a bench.
  // Each piece is built around its own base point so it can scale from the
  // ground when it pops in.
  const sign = new THREE.Group();
  sign.add(box(0.1, 2.0, 0.1, "#454852", 0, 1.0, 0));
  sign.add(box(0.1, 0.5, 0.7, "#f8e070", 0, 1.9, 0));
  sign.add(box(0.11, 0.14, 0.5, "#2a5f9e", 0, 1.9, 0));
  sign.position.set(QUEUE_X + 0.8, 0, 0.8);
  group.add(tagOutline(sign, newPropId()));
  const bench = new THREE.Group();
  bench.add(box(0.5, 0.1, 1.6, "#6b4428", 0, 0.45, 0));
  for (const z of [-0.6, 0.6]) bench.add(box(0.4, 0.35, 0.1, "#454852", 0, 0.22, z));
  bench.position.set(QUEUE_X + 0.75, 0, 1.9);
  group.add(tagOutline(bench, newPropId()));

  // 3–4 parties of 1–3 people. Colours repeat on purpose so combos happen.
  const parties: Party[] = [];
  const count = 3 + Math.floor(Math.random() * 2);
  let z = 0;
  let people = 0;
  let lastColor = PARTY_COLORS[Math.floor(Math.random() * PARTY_COLORS.length)]!;
  for (let i = 0; i < count; i++) {
    const size = 1 + Math.floor(Math.random() * 3);
    if (people + size > Math.min(freeSeats + 2, 8)) break; // a few more than fit: you must choose
    const color = Math.random() < 0.45 ? lastColor : PARTY_COLORS[Math.floor(Math.random() * PARTY_COLORS.length)]!;
    lastColor = color;

    const len = size * SPACING;
    const mat = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 0.03, len + 0.1),
      new THREE.MeshBasicMaterial({ color }),
    );
    mat.position.set(QUEUE_X, 0.12, z - len / 2 + SPACING / 2);
    mat.userData.oid = 5; // same as the sidewalk: reads as paint, no outline
    group.add(mat);

    const members: Person[] = [];
    for (let m = 0; m < size; m++) {
      const p = new Person({ ...randomLook(), shirt: color });
      p.setPosition(new THREE.Vector3(QUEUE_X, 0.1, z - m * SPACING));
      p.group.rotation.y = -Math.PI / 2; // face the road
      group.add(p.group);
      members.push(p);
    }
    const party: Party = { color, members, mat };
    for (const p of members) p.group.userData.party = party;
    parties.push(party);
    z -= len + 0.3;
    people += size;
  }

  ownMaterials(group);
  return { group, parties };
}
