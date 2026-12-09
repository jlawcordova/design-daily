import * as THREE from "three";
import { box, tagOutline } from "../board";
import { PixelPass } from "../pixelPass";
import { STREET_PALETTE } from "./palette";
import { createCity } from "./city";
import {
  createJeep, findPath, cellPos, seatPose, aisleFor, isSeat, isWalkable,
  cellKey, HANDOVER, FLOOR, type Cell,
} from "./jeep";
import { Person, randomLook } from "./people";

/**
 * Jeepney conductor: same pixel pipeline as the farm, new scene.
 * Kakay the conductor walks wherever you click. Passengers hop on, ride,
 * then call "Para po!" (stop, please). Reach them to collect the fare, then
 * bring it to the driver.
 */

const FARE = 13; // pesos, illustrative
const CRUISE = 3.5; // street scroll speed, tiles per second

// ------------------------------------------------------------------ renderer (as in the farm)
const TILE_PX = 32;
const params = new URLSearchParams(location.search);
const pixelFor = () =>
  Math.max(1, Number(params.get("px")) || Math.floor(Math.min(innerWidth / 300, innerHeight / 230)));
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
sc.left = sc.bottom = -14;
sc.right = sc.top = 14;
sc.near = 1;
sc.far = 50;
sun.shadow.bias = -0.001;
sun.shadow.normalBias = 0.02;
scene.add(sun);
scene.add(new THREE.HemisphereLight("#d6ecff", "#6a5a48", 1.2));

// ------------------------------------------------------------------ world
const city = createCity();
scene.add(city.street);

const { jeep, body, wheels, clickable } = createJeep();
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
const target = new THREE.Vector3(0, 0.6, 1.4);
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
  state: "boarding" | "riding" | "para" | "leaving" | "off";
  timer: number;
  coin: THREE.Mesh;
  bubble: HTMLElement;
};
const riders: Rider[] = [];
const bubbles = document.getElementById("bubbles")!;
let fares = 0;
let missed = 0;

const takenSeats = () => new Set(riders.filter((r) => r.state !== "off").map((r) => cellKey(r.seat)));
function freeSeat(): Cell | null {
  const taken = takenSeats();
  const free: Cell[] = [];
  for (let z = 0; z <= 6; z++) for (const x of [0, 3]) if (!taken.has(`${x},${z}`)) free.push({ x, z });
  return free.length ? free[Math.floor(Math.random() * free.length)]! : null;
}

function addRider(seat: Cell, boarding: boolean) {
  const person = new Person(randomLook());
  person.speed = 3;
  const coin = makeCoin();
  body.add(person.group, coin);
  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.textContent = "Para po!";
  bubbles.append(bubble);
  const r: Rider = { person, seat, state: "riding", timer: 6 + Math.random() * 10, coin, bubble };
  riders.push(r);

  const sitDown = () => {
    const pose = seatPose(seat);
    person.sit(pose.pos, pose.facing);
    r.state = "riding";
  };
  if (!boarding) return sitDown();

  r.state = "boarding";
  const start: Cell = { x: 1 + Math.floor(Math.random() * 2), z: -3 };
  person.setPosition(cellPos(start));
  const path = findPath(start, aisleFor(seat), true)!;
  person.walk(path.map(cellPos), sitDown);
}

function leave(r: Rider) {
  r.state = "leaving";
  r.person.wave(false);
  const from = aisleFor(r.seat);
  r.person.setPosition(cellPos(from));
  const exit: Cell = { x: from.x, z: -3 };
  r.person.walk(findPath(from, exit, true)!.map(cellPos), () => {
    // Off the jeep: from now on they belong to the street and slide away.
    r.state = "off";
    r.person.group.rotation.y = Math.PI / 2;
  });
}

// Start mid-trip with a few people already riding.
for (let i = 0; i < 5; i++) {
  const s = freeSeat();
  if (s) addRider(s, false);
}
riders.forEach((r, i) => (r.timer = 2 + i * 3.5));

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

/** Which tile Kakay should walk to for whatever is under the pointer. */
function pickTarget(e: PointerEvent): Cell | null {
  const r = canvas.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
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

canvas.addEventListener("pointermove", (e) => {
  const c = pickTarget(e);
  hover.visible = !!c;
  if (c) hover.position.copy(cellPos(c)).setY(cellPos(c).y + 0.01);
  canvas.style.cursor = c ? "pointer" : "default";
});
canvas.addEventListener("pointerleave", () => (hover.visible = false));
canvas.addEventListener("pointerdown", (e) => {
  const c = pickTarget(e);
  if (!c || !isWalkable(c, false)) return;
  const path = findPath(cellOf(kakay), c, false);
  if (path) kakay.walk(path.map(cellPos));
});

// ------------------------------------------------------------------ HUD
const hud = document.getElementById("score")!;
function updateHud() {
  hud.textContent = `fares ₱${fares * FARE} · missed ${missed}`;
}
updateHud();

function popup(text: string, at: THREE.Vector3) {
  const el = document.createElement("div");
  el.className = "popup";
  el.textContent = text;
  bubbles.append(el);
  const p = toScreen(at);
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
let spawnIn = 3;
let wantStop = false;

const timer = new THREE.Timer();
renderer.setAnimationLoop(() => {
  timer.update();
  const dt = Math.min(timer.getDelta(), 0.05);
  const t = timer.getElapsed();

  // --- traffic: stop while anyone is getting on or off
  const busyDoor = riders.some(
    (r) => r.state === "leaving" || (r.state === "boarding" && cellOf(r.person).z < 0),
  );
  spawnIn -= dt;
  if (spawnIn <= 0 && !riders.some((r) => r.state === "boarding")) {
    if (freeSeat()) wantStop = true;
    spawnIn = 5 + Math.random() * 4;
  }
  const targetSpeed = busyDoor || wantStop ? 0 : CRUISE;
  speed += (targetSpeed - speed) * Math.min(1, dt * 2.5);
  if (speed < 0.03 && targetSpeed === 0) speed = 0;
  if (wantStop && speed === 0) {
    wantStop = false;
    const s = freeSeat();
    if (s) addRider(s, true);
  }
  distance += speed * dt;
  city.setDistance(distance);
  for (const w of wheels) w.rotation.x += (speed * dt) / 0.4;
  // Engine judder: a stepped two-frame bounce, faster with speed.
  body.position.y = speed > 0.1 ? (Math.floor(distance * 2) % 2) * 0.03 : 0;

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
        popup(`+₱${FARE}`, r.person.group.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 1.2, 0)));
        leave(r);
      } else if (r.timer <= 0) {
        missed++;
        updateHud();
        leave(r);
      }
    } else if (r.state === "off") {
      r.person.group.position.z -= speed * dt; // the street carries them away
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
    if (r.state === "off" && r.person.group.position.z < -22) {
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
    popup("salamat!", driver.group.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 1.3, 0)));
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
