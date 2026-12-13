import * as THREE from "three";
import { box, tagOutline } from "../board";
import { PixelPass } from "../pixelPass";
import { STREET_PALETTE } from "./palette";
import { createCity, edgeFade, ownMaterials, CENTER, Z_FRONT, Z_BACK } from "./city";
import {
  createJeep, findPath, cellPos, seatPose, aisleFor, isSeat, isWalkable,
  cellKey, HANDOVER, FLOOR, type Cell,
} from "./jeep";
import { Person, randomLook } from "./people";
import { createStop, type Party } from "./stop";

/**
 * Jeepney conductor: same pixel pipeline as the farm, new scene.
 *
 * Two loops, Diner Dash style:
 *  - Boarding: the jeepney pulls up at a stop with a queue of colour-coded
 *    groups. Drag a group onto free seats; seating the same colour twice in
 *    a row builds a combo, and same-colour neighbours earn a bonus.
 *  - Fares: Kakay the conductor walks wherever you click. Riders call
 *    "Para po!" (stop, please); reach them to collect, then bring the fare
 *    to the driver.
 */

const FARE = 13; // pesos, illustrative
const CRUISE = 3.5; // street scroll speed, tiles per second

// ------------------------------------------------------------------ renderer (as in the farm)
const TILE_PX = 32;
const params = new URLSearchParams(location.search);
/** CSS pixels per art pixel. A phone held upright is narrower than the street,
 *  so there an art pixel may be smaller than a CSS pixel: a whole number of
 *  device pixels, which keeps the squares crisp. */
const pixelFor = () => {
  if (params.has("px")) return Math.max(1, Number(params.get("px")));
  const fit = Math.min(innerWidth / 560, innerHeight / 340);
  if (fit >= 1) return Math.floor(fit);
  const dpr = Math.min(3, devicePixelRatio || 1);
  return Math.max(1, Math.floor(fit * dpr)) / dpr;
};
let PIXEL = pixelFor();
let stage = Number(params.get("stage")) || 4;

const canvas = document.getElementById("scene") as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.BasicShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color("#232634");

const sun = new THREE.DirectionalLight("#fff3dc", 2.4);
sun.position.set(6, 12, 8);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
const sc = sun.shadow.camera;
sc.left = sc.bottom = -13;
sc.right = sc.top = 13;
sc.near = 1;
sc.far = 50;
sun.shadow.bias = -0.001;
sun.shadow.normalBias = 0.02;
scene.add(sun);
scene.add(new THREE.HemisphereLight("#d6ecff", "#6a5a48", 1.2));

// ------------------------------------------------------------------ world
const city = createCity();
scene.add(city.board);

const { jeep, body, wheels, clickable, tintSeat } = createJeep();
scene.add(jeep);

// Driver, seated in the cab facing forward.
const driver = new Person({ shirt: "#ecebe4", pants: "#454852", skin: "#8a5636", hair: "#1b1720" });
body.add(tagOutline(box(0.8, 0.36, 0.7, "#6e1820", 1.5, FLOOR + 0.18, 4.55), 120));
driver.sit(new THREE.Vector3(1.5, FLOOR + 0.36 - 0.44, 4.55), 0);
driver.group.userData.driver = true;
body.add(driver.group);

// Kakay: teal shirt, yellow cap, long hair, belt pouch for the fares.
const kakay = new Person({
  shirt: "#2a9a8a", pants: "#1d3d6b", skin: "#b67a50", hair: "#1b1720", longHair: true, cap: "#f8e070",
});
kakay.speed = 5;
kakay.group.add(box(0.2, 0.14, 0.1, "#6b4428", 0.12, 0.44, 0.12)); // pouch
tagOutline(kakay.group, 250);
kakay.setPosition(cellPos({ x: 2, z: 5 }));
body.add(kakay.group);

// A spinning coin shown over whoever is holding or owes a fare.
function makeCoin() {
  const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.05, 8), new THREE.MeshToonMaterial({ color: "#e0b030" }));
  coin.rotation.x = Math.PI / 2;
  coin.userData.oid = 251;
  coin.visible = false;
  return coin;
}
const kakayCoin = makeCoin();
body.add(kakayCoin);

const cellOf = (p: Person): Cell => ({
  x: Math.round(p.group.position.x + 1.5),
  z: Math.round(p.group.position.z + 3.5),
});

// ------------------------------------------------------------------ camera
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
const pitch = THREE.MathUtils.degToRad(30);
const yaw = THREE.MathUtils.degToRad(45);
const target = CENTER.clone().setY(0.2);
camera.position
  .set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
  .multiplyScalar(40)
  .add(target);
camera.lookAt(target);

let pass: PixelPass | null = null;
function resize() {
  PIXEL = pixelFor();
  const px = stage === 1 ? 1 : PIXEL;
  const w = Math.ceil(innerWidth / px / 2) * 2;
  const h = Math.ceil(innerHeight / px / 2) * 2;
  renderer.setSize(w, h, false);
  canvas.style.width = `${w * px}px`;
  canvas.style.height = `${h * px}px`;
  const ppu = (TILE_PX / Math.SQRT2) * (stage === 1 ? PIXEL : 1);
  camera.left = -w / 2 / ppu;
  camera.right = w / 2 / ppu;
  camera.top = h / 2 / ppu;
  camera.bottom = -h / 2 / ppu;
  camera.updateProjectionMatrix();
  if (pass) pass.setSize(w, h);
  else pass = new PixelPass(w, h, STREET_PALETTE);
  pass.material.uniforms.uOutlines!.value = stage >= 3 ? 1 : 0;
  pass.material.uniforms.uQuantize!.value = stage >= 4 ? 1 : 0;
  updateStages();
}
addEventListener("resize", resize);

// ------------------------------------------------------------------ passengers
type Rider = {
  person: Person;
  seat: Cell;
  color: string | null; // party colour, tints the seat while they ride
  state: "boarding" | "riding" | "para" | "leaving" | "off";
  timer: number;
  coin: THREE.Mesh;
  bubble: HTMLElement;
};
const riders: Rider[] = [];
const bubbles = document.getElementById("bubbles")!;
let fares = 0;
let missed = 0;
let points = 0;
let combo = 0;
let lastColor: string | null = null;
let leftBehind = 0;

const takenSeats = () => new Set(riders.filter((r) => r.state !== "off" && r.state !== "leaving").map((r) => cellKey(r.seat)));
function freeSeats(): Cell[] {
  const taken = takenSeats();
  const free: Cell[] = [];
  for (let z = 0; z <= 6; z++) for (const x of [0, 3]) if (!taken.has(`${x},${z}`)) free.push({ x, z });
  return free;
}

/**
 * Put a person on the jeep. Without `from`, they start already seated.
 * With `from` (a body-local position on the sidewalk), they walk to the
 * road behind the jeep, up the step, along the aisle and sit down.
 */
function addRider(seat: Cell, person: Person, color: string | null, from?: THREE.Vector3, delay = 0) {
  person.speed = 3;
  const coin = makeCoin();
  body.add(person.group, coin);
  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.textContent = "Para po!";
  bubbles.append(bubble);
  const r: Rider = { person, seat, color, state: "riding", timer: 12 + Math.random() * 14, coin, bubble };
  riders.push(r);
  if (color) tintSeat(seat, color);

  const sitDown = () => {
    const pose = seatPose(seat);
    person.sit(pose.pos, pose.facing);
    r.state = "riding";
  };
  if (!from) return sitDown();

  r.state = "boarding";
  const door: Cell = { x: seat.x === 0 ? 1 : 2, z: -2 };
  person.setPosition(from);
  person.group.rotation.y = -Math.PI / 2;
  const path = findPath(door, aisleFor(seat), true)!;
  setTimeout(() => person.walk([cellPos(door), ...path.map(cellPos)], sitDown), delay);
}

function leave(r: Rider) {
  r.state = "leaving";
  r.person.wave(false);
  if (r.color) tintSeat(r.seat, null);
  const from = aisleFor(r.seat);
  r.person.setPosition(cellPos(from));
  const exit: Cell = { x: from.x, z: -2 };
  r.person.walk(findPath(from, exit, true)!.map(cellPos), () => {
    // Off the jeep: from now on they belong to the street and slide away.
    r.state = "off";
    r.person.group.rotation.y = Math.PI / 2;
    ownMaterials(r.person.group); // so they can dissolve at the board edge
  });
}

// Start mid-trip with a few people already riding.
for (let i = 0; i < 3; i++) {
  const free = freeSeats();
  addRider(free[Math.floor(Math.random() * free.length)]!, new Person(randomLook()), null);
}
riders.forEach((r, i) => (r.timer = 3 + i * 5));

// ------------------------------------------------------------------ jeepney stops
// Cycle: cruise -> approach (a stop scrolls in, the jeep brakes) -> stopped
// (drag groups aboard until the queue is empty or time runs out) -> cruise.
type Phase = "cruise" | "approach" | "stopped";
let phase: Phase = "cruise";
let nextStopIn = 4;
let stopTimer = 0;
const STOP_TIME = 20;
const BRAKE = 1.4; // deceleration, tiles/s²
const STOP_AT = 2; // queue lines up alongside the jeep
let stop: (ReturnType<typeof createStop> & { z: number }) | null = null;
const oldStops: { group: THREE.Group; z: number }[] = [];

function arriveAtStop() {
  phase = "approach";
  stop = { ...createStop(freeSeats().length), z: Z_FRONT + 5 }; // queue starts off-board
  scene.add(stop.group);
}

function departStop() {
  if (!stop) return;
  // Anyone still queuing is left behind, and slides away with the street.
  for (const p of stop.parties) leftBehind += p.members.length;
  if (stop.parties.length) updateHud();
  oldStops.push(stop);
  stop = null;
  phase = "cruise";
  nextStopIn = 10 + Math.random() * 6;
}

/** Each piece of a stop (sign, mats, people) pops in/out on its own. */
function fadeStop(g: THREE.Group) {
  for (const c of g.children) edgeFade(c, g.position.z + c.position.z);
}

// ------------------------------------------------------------------ seat overlays (drag preview)
const seatOverlays = new Map<string, THREE.Mesh>();
const overlayGeo = new THREE.PlaneGeometry(0.72, 0.9).rotateX(-Math.PI / 2);
for (let z = 0; z <= 6; z++) {
  for (const x of [0, 3]) {
    const m = new THREE.Mesh(overlayGeo, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false }));
    const p = cellPos({ x, z });
    m.position.set(p.x + (x === 0 ? -0.1 : 0.1), FLOOR + 0.31, p.z);
    m.userData.noOutline = true;
    m.visible = false;
    body.add(m);
    seatOverlays.set(cellKey({ x, z }), m);
  }
}

/**
 * Seats for a party of `n` dropped on `seat`: a contiguous run on the same
 * bench that includes the hovered seat, preferring to start at it.
 */
function seatRun(seat: Cell, n: number): Cell[] | null {
  const taken = takenSeats();
  for (let shift = 0; shift < n; shift++) {
    const start = seat.z - shift;
    if (start < 0 || start + n - 1 > 6) continue;
    const run = Array.from({ length: n }, (_, i) => ({ x: seat.x, z: start + i }));
    if (run.every((c) => !taken.has(cellKey(c)))) return run;
  }
  return null;
}

function showPreview(run: Cell[] | null, hovered: Cell | null, color: string) {
  seatOverlays.forEach((m) => (m.visible = false));
  if (run) {
    for (const c of run) {
      const m = seatOverlays.get(cellKey(c))!;
      (m.material as THREE.MeshBasicMaterial).color.set(color);
      m.visible = true;
    }
  } else if (hovered && isSeat(hovered)) {
    const m = seatOverlays.get(cellKey(hovered))!;
    (m.material as THREE.MeshBasicMaterial).color.set("#14141c"); // no room
    m.visible = true;
  }
}

/** Drop a party onto seats: score it, then walk everyone aboard. */
function seatParty(party: Party, run: Cell[]) {
  combo = party.color === lastColor ? combo + 1 : 1;
  lastColor = party.color;
  const n = party.members.length;
  let gain = 10 * n * combo;
  // Bonus for each same-colour neighbour on the bench (outside the party).
  const inRun = new Set(run.map(cellKey));
  let neighbours = 0;
  for (const c of run) {
    for (const dz of [-1, 1]) {
      const k = cellKey({ x: c.x, z: c.z + dz });
      if (inRun.has(k)) continue;
      if (riders.some((r) => r.state !== "off" && r.state !== "leaving" && r.color === party.color && cellKey(r.seat) === k)) neighbours++;
    }
  }
  gain += neighbours * 15;
  points += gain;
  const label = `+${gain}` + (combo > 1 ? ` combo ×${combo}` : "") + (neighbours ? " match!" : "");
  popup(label, cellPos(run[0]!).add(new THREE.Vector3(0, 1.5, 0)), party.color);

  stop!.parties.splice(stop!.parties.indexOf(party), 1);
  stop!.group.remove(party.mat);
  party.members.forEach((p, i) => {
    const world = p.group.getWorldPosition(new THREE.Vector3());
    stop!.group.remove(p.group);
    const local = body.worldToLocal(world.clone());
    edgeFade(p.group, CENTER.z); // fully opaque, full size, outlined again
    local.y = 0;
    // Stagger the group so they file in one behind the other.
    addRider(run[i]!, p, party.color, local, i * 300);
  });
  updateHud();
}

// ------------------------------------------------------------------ input
const hover = new THREE.Group();
for (const [w, d, x, z] of [
  [0.98, 0.07, 0, -0.455], [0.98, 0.07, 0, 0.455], [0.07, 0.98, -0.455, 0], [0.07, 0.98, 0.455, 0],
] as const) {
  const bar = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: "#f8e070", transparent: true, depthWrite: false }),
  );
  bar.position.set(x, 0, z);
  hover.add(bar);
}
hover.userData.noOutline = true;
hover.visible = false;
body.add(hover);

const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
function aim(e: PointerEvent) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
}

/** Which tile Kakay should walk to for whatever is under the pointer. */
function pickTarget(): Cell | null {
  const objs = [...clickable, driver.group, ...riders.filter((x) => x.state === "riding" || x.state === "para").map((x) => x.person.group)];
  const hit = raycaster.intersectObjects(objs, true)[0];
  if (!hit) return null;
  let o: THREE.Object3D | null = hit.object;
  while (o) {
    if (o.userData.driver) return HANDOVER;
    const rider = riders.find((x) => x.person.group === o);
    if (rider) return aisleFor(rider.seat);
    if (o.userData.cell) {
      const c = o.userData.cell as Cell;
      return isSeat(c) ? aisleFor(c) : c;
    }
    o = o.parent;
  }
  return null;
}

/** The seat cell under the pointer (bench cushions only). */
function pickSeat(): Cell | null {
  const hit = raycaster.intersectObjects(clickable, false).find((h) => isSeat(h.object.userData.cell));
  return hit ? (hit.object.userData.cell as Cell) : null;
}

function pickParty(): Party | null {
  if (!stop || phase !== "stopped") return null;
  const groups = stop.parties.flatMap((p) => p.members.map((m) => m.group));
  const hit = raycaster.intersectObjects(groups, true)[0];
  let o: THREE.Object3D | null = hit?.object ?? null;
  while (o && !o.userData.party) o = o.parent;
  return (o?.userData.party as Party) ?? null;
}

// Drag state: the party being dragged and an HTML chip under the cursor.
let dragging: Party | null = null;
const chip = document.getElementById("chip")!;

canvas.addEventListener("pointerdown", (e) => {
  aim(e);
  const party = pickParty();
  if (party) {
    dragging = party;
    canvas.setPointerCapture(e.pointerId);
    party.members.forEach((m) => (m.group.position.y = 0.35)); // lifted
    chip.style.display = "block";
    chip.style.background = party.color;
    chip.textContent = `party of ${party.members.length}`;
    moveChip(e);
    return;
  }
  const c = pickTarget();
  if (!c || !isWalkable(c, false)) return;
  const path = findPath(cellOf(kakay), c, false);
  if (path) kakay.walk(path.map(cellPos));
});

function moveChip(e: PointerEvent) {
  chip.style.left = `${e.clientX + 14}px`;
  chip.style.top = `${e.clientY + 14}px`;
}

canvas.addEventListener("pointermove", (e) => {
  aim(e);
  if (dragging) {
    moveChip(e);
    hover.visible = false;
    const seat = pickSeat();
    showPreview(seat ? seatRun(seat, dragging.members.length) : null, seat, dragging.color);
    return;
  }
  const overParty = !!pickParty();
  const c = overParty ? null : pickTarget();
  hover.visible = !!c;
  if (c) hover.position.copy(cellPos(c)).setY(cellPos(c).y + 0.01);
  canvas.style.cursor = overParty ? "grab" : c ? "pointer" : "default";
});

canvas.addEventListener("pointerup", (e) => {
  if (!dragging) return;
  aim(e);
  const party = dragging;
  dragging = null;
  chip.style.display = "none";
  showPreview(null, null, "");
  const seat = pickSeat();
  const run = seat && stop && phase === "stopped" ? seatRun(seat, party.members.length) : null;
  if (run) seatParty(party, run);
  else party.members.forEach((m) => (m.group.position.y = 0.1)); // put them back
});
canvas.addEventListener("pointerleave", () => (hover.visible = false));

// ------------------------------------------------------------------ HUD
const hud = document.getElementById("score")!;
function updateHud() {
  const stopInfo = phase === "stopped" ? ` · leaving in ${Math.ceil(stopTimer)}s` : "";
  hud.innerHTML =
    `₱${fares * FARE} fares · ${points} pts` +
    (combo > 1 ? ` · <b style="color:${lastColor}">combo ×${combo}</b>` : "") +
    `<br><small>${missed} unpaid · ${leftBehind} left behind${stopInfo}</small>`;
}
updateHud();

function popup(text: string, at: THREE.Vector3, color = "#f8e070") {
  const el = document.createElement("div");
  el.className = "popup";
  el.textContent = text;
  el.style.color = color;
  bubbles.append(el);
  const world = body.localToWorld(at.clone());
  const p = toScreen(world);
  el.style.left = `${p.x}px`;
  el.style.top = `${p.y}px`;
  setTimeout(() => el.remove(), 1200);
}

const tmp = new THREE.Vector3();
function toScreen(world: THREE.Vector3) {
  tmp.copy(world).project(camera);
  const r = canvas.getBoundingClientRect();
  // Snap to the art-pixel grid so labels don't sit between pixels.
  const snap = (v: number) => Math.round(v / PIXEL) * PIXEL;
  return { x: snap(r.left + ((tmp.x + 1) / 2) * r.width), y: snap(r.top + ((1 - tmp.y) / 2) * r.height) };
}

const stagesEl = document.getElementById("stages")!;
const LABELS = ["raw 3D", "low-res", "+ ink", "+ palette"];
function updateStages() {
  stagesEl.innerHTML = LABELS.map(
    (l, i) => `<button data-stage="${i + 1}" class="${stage === i + 1 ? "on" : ""}">${i + 1} ${l}</button>`,
  ).join("");
}
stagesEl.addEventListener("click", (e) => {
  const s = (e.target as HTMLElement).dataset.stage;
  if (s) ((stage = Number(s)), resize());
});
addEventListener("keydown", (e) => {
  if (e.key >= "1" && e.key <= "4") ((stage = Number(e.key)), resize());
});

resize();

// ------------------------------------------------------------------ loop
let speed = CRUISE;
let distance = 0;
let kakayCoins = 0;
let hudTick = 0;

const timer = new THREE.Timer();
renderer.setAnimationLoop(() => {
  timer.update();
  const dt = Math.min(timer.getDelta(), 0.05);
  const t = timer.getElapsed();

  // --- stops
  if (phase === "cruise") {
    nextStopIn -= dt;
    if (nextStopIn <= 0 && !stop) arriveAtStop();
  } else if (phase === "approach" && stop && stop.z - STOP_AT < 0.02) {
    stop.z = STOP_AT;
    speed = 0;
    phase = "stopped";
    stopTimer = STOP_TIME;
    updateHud();
  } else if (phase === "stopped") {
    stopTimer -= dt;
    const boarding = riders.some((r) => r.state === "boarding");
    if ((stop!.parties.length === 0 && !boarding && !dragging) || stopTimer <= 0) departStop();
    if ((hudTick += dt) > 0.25) ((hudTick = 0), updateHud());
  }

  // --- speed: hold still for doors and stops, brake smoothly into a stop
  const busyDoor = riders.some(
    (r) => r.state === "leaving" || (r.state === "boarding" && cellOf(r.person).z < 0),
  );
  const targetSpeed = busyDoor || phase === "stopped" ? 0 : CRUISE;
  speed += (targetSpeed - speed) * Math.min(1, dt * 2.5);
  if (speed < 0.03 && targetSpeed === 0) speed = 0;
  if (phase === "approach" && stop) {
    // v = sqrt(2·a·d): the speed from which constant braking stops exactly
    // at the mark. Cruise until that drops below cruising speed.
    speed = Math.min(speed, Math.sqrt(2 * BRAKE * Math.max(stop.z - STOP_AT, 0)) + 0.05);
  }
  distance += speed * dt;
  city.setDistance(distance);
  for (const w of wheels) w.rotation.x += (speed * dt) / 0.4;
  // Engine judder: a stepped two-frame bounce, faster with speed.
  body.position.y = speed > 0.1 ? (Math.floor(distance * 2) % 2) * 0.03 : 0;

  // Stops ride on the street, pixel-snapped like it.
  if (stop) {
    if (phase === "approach") stop.z -= speed * dt;
    stop.group.position.z = Math.round(stop.z * 8) / 8;
    fadeStop(stop.group);
    stop.parties.forEach((p) => p.members.forEach((m) => m.update(dt, t)));
  }
  for (let i = oldStops.length - 1; i >= 0; i--) {
    const s = oldStops[i]!;
    s.z -= speed * dt;
    s.group.position.z = Math.round(s.z * 8) / 8;
    fadeStop(s.group);
    if (s.z + 1 < Z_BACK) (scene.remove(s.group), oldStops.splice(i, 1));
  }

  // --- passengers
  const kc = cellOf(kakay);
  for (const r of riders) {
    r.person.update(dt, t);
    if (r.state === "riding") {
      r.timer -= dt;
      if (r.timer <= 0) {
        r.state = "para";
        r.timer = 12; // patience
        r.person.wave(true);
      }
    } else if (r.state === "para") {
      r.timer -= dt;
      const a = aisleFor(r.seat);
      if (!kakay.moving && kc.x === a.x && kc.z === a.z) {
        kakayCoins++;
        popup(`+₱${FARE}`, r.person.group.position.clone().add(new THREE.Vector3(0, 1.2, 0)));
        leave(r);
      } else if (r.timer <= 0) {
        missed++;
        updateHud();
        leave(r);
      }
    } else if (r.state === "off") {
      r.person.group.position.z -= speed * dt; // the street carries them away
      edgeFade(r.person.group, r.person.group.position.z);
    }
    // Coin + speech bubble over anyone calling for a stop.
    const asking = r.state === "para";
    r.coin.visible = asking;
    r.bubble.style.display = asking ? "block" : "none";
    if (asking) {
      const head = r.person.group.position;
      r.coin.position.set(head.x, head.y + 1.25 + (Math.floor(t * 3) % 2) * 0.05, head.z);
      r.coin.rotation.z = Math.floor(t * 6) * 0.5;
      const p = toScreen(r.person.group.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 1.55, 0)));
      r.bubble.style.left = `${p.x}px`;
      r.bubble.style.top = `${p.y}px`;
    }
  }
  // Forget riders who have slid off screen.
  for (let i = riders.length - 1; i >= 0; i--) {
    const r = riders[i]!;
    if (r.state === "off" && r.person.group.position.z < Z_BACK) {
      body.remove(r.person.group, r.coin);
      r.bubble.remove();
      riders.splice(i, 1);
    }
  }

  // --- Kakay
  kakay.update(dt, t);
  if (!kakay.moving && kakayCoins > 0 && kc.x === HANDOVER.x && kc.z === HANDOVER.z) {
    fares += kakayCoins;
    kakayCoins = 0;
    updateHud();
    driver.wave(true);
    setTimeout(() => driver.wave(false), 600);
    popup("salamat!", driver.group.position.clone().add(new THREE.Vector3(0, 1.3, 0)));
  }
  kakayCoin.visible = kakayCoins > 0;
  kakayCoin.position.copy(kakay.group.position).setY(kakay.group.position.y + 1.3);
  kakayCoin.rotation.z = Math.floor(t * 6) * 0.5;
  driver.update(dt, t);

  if (stage === 1) {
    renderer.setRenderTarget(null);
    renderer.render(scene, camera);
  } else {
    pass!.render(renderer, scene, camera);
  }
});
