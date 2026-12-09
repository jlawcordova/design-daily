import * as THREE from "three";
import { box, tagOutline, newPropId } from "../board";

/**
 * The street the jeepney "drives" down. The jeepney never moves: the street
 * slides backwards under it and wraps around, like a treadmill.
 *
 * Everything is built from one PERIOD-long chunk repeated along z, so
 * shifting the whole street by exactly PERIOD looks identical. That makes the
 * wrap invisible: offset = distance mod PERIOD.
 */
export const PERIOD = 12;
const CHUNKS = 6; // enough repeats to cover the view at both ends

// Lateral layout (x): the jeep sits in a lane centred on x = 0.
const ROAD = 4.2; // half-width of the asphalt
const WALK = 2.2; // sidewalk width

export function createCity() {
  const street = new THREE.Group();
  for (let i = 0; i < CHUNKS; i++) {
    const chunk = createChunk(i);
    chunk.position.z = (i - CHUNKS / 2) * PERIOD;
    street.add(chunk);
  }

  // Ground under everything so no sky shows at the screen corners.
  const ground = box(60, 0.4, 80, "#3f7a34", 0, -0.42, 0);
  ground.castShadow = false;
  street.add(tagOutline(ground, 2));

  return {
    street,
    /**
     * Pixel-snapped scroll. Moving 1/8 of a unit along z shifts the image
     * exactly 2px across and 1px down with this camera, so snapping keeps the
     * whole street sliding in clean pixel steps instead of shimmering.
     */
    setDistance(d: number) {
      const off = d % PERIOD;
      street.position.z = -Math.round(off * 8) / 8;
    },
  };
}

function createChunk(seed: number) {
  const g = new THREE.Group();

  // Asphalt, slightly lighter centre lane where tyres polish it.
  g.add(tagOutline(box(ROAD * 2, 0.1, PERIOD, "#454852", 0, -0.05, 0), 1));
  // Lane markings: dashed lines either side of the jeep's lane.
  for (const x of [-3.1, 3.1]) {
    for (let z = -PERIOD / 2 + 1; z < PERIOD / 2; z += 3) {
      g.add(tagOutline(box(0.14, 0.02, 1.4, "#d8d6d0", x, 0.01, z), 1));
    }
  }
  // Curbs and sidewalks on both sides.
  for (const side of [-1, 1]) {
    const cx = side * (ROAD + 0.1);
    g.add(tagOutline(box(0.2, 0.26, PERIOD, "#e0b030", cx, 0.03, 0), 4)); // painted curb
    const wx = side * (ROAD + 0.2 + WALK / 2);
    // Sidewalk slabs: separate boxes so the seams read as paving tiles.
    for (let z = -PERIOD / 2 + 0.5; z < PERIOD / 2; z += 1) {
      const shade = (Math.floor(z + 10) % 2) ? "#b4b4ba" : "#a8a8b0";
      g.add(tagOutline(box(WALK - 0.04, 0.2, 0.96, shade, wx, 0.0, z), 5));
    }
  }

  // Trees on both sidewalks, offset so the two sides don't line up.
  g.add(tree(-(ROAD + 1.3), -3));
  g.add(tree(ROAD + 1.3, 3));
  g.add(lamp(-(ROAD + 0.6), 3));
  g.add(lamp(ROAD + 0.6, -3));

  // Far side (-x) gets low, colourful shopfronts. The near side (+x) stays
  // open so nothing taller than a tree stands between camera and jeepney.
  const colors = ["#e8a898", "#7ab8e6", "#f8e070", "#2a9a8a", "#c060a0"];
  for (let i = 0; i < 3; i++) {
    const c = colors[(seed * 3 + i) % colors.length]!;
    const z = -PERIOD / 2 + 2 + i * 4;
    const h = 1.6 + ((seed + i) % 3) * 0.5;
    const shop = new THREE.Group();
    shop.add(box(3, h, 3.6, c, -(ROAD + WALK + 2), h / 2, z));
    shop.add(box(0.1, 0.9, 2.2, "#2a5f9e", -(ROAD + WALK + 0.45), 0.6, z)); // window
    shop.add(box(0.5, 0.12, 3.6, "#b02a30", -(ROAD + WALK + 0.35), 1.25, z)); // awning
    g.add(tagOutline(shop, newPropId()));
  }
  // Grass verge on the near side.
  g.add(tagOutline(box(8, 0.14, PERIOD, "#5a9a3c", ROAD + WALK + 4.2, 0, 0), 6));
  return g;
}

function tree(x: number, z: number) {
  const g = new THREE.Group();
  g.add(box(0.22, 0.9, 0.22, "#6b4428", x, 0.55, z));
  g.add(box(1.1, 0.6, 1.1, "#2f5a2e", x, 1.2, z));
  g.add(box(0.8, 0.4, 0.8, "#3f7a34", x, 1.65, z));
  return tagOutline(g, newPropId());
}

function lamp(x: number, z: number) {
  const g = new THREE.Group();
  g.add(box(0.1, 1.8, 0.1, "#454852", x, 1.0, z));
  g.add(box(0.5, 0.08, 0.14, "#454852", x - Math.sign(x) * 0.2, 1.9, z));
  g.add(box(0.2, 0.08, 0.14, "#f8e070", x - Math.sign(x) * 0.38, 1.85, z));
  return tagOutline(g, newPropId());
}
