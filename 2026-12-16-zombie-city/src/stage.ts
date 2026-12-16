import * as THREE from "three";
import { PixelPass } from "./pixelPass";
import { ink, STYLE } from "./mode";

/**
 * Day 1's stage (low-res canvas, true-isometric ortho camera, 3-band toon
 * lighting, hard shadows, outline pass), grown for a bigger diorama:
 *
 * - drag to pan, wheel / pinch to zoom, tap to "do the thing" (onTap)
 * - a portrait fit so the city still fills a phone held upright
 * - `?mute=light,shadow,outline,fog,grade,fx` switches stages off, which is
 *   how the README's stage strip was shot
 */
export interface StageOptions {
  background: THREE.ColorRepresentation;
  /** World-space width the view should fit (landscape). */
  fit: number;
  fitHeight: number;
  /** Width to fit when the screen is taller than wide. */
  fitPortrait: number;
  target: THREE.Vector3Tuple;
  shadowExtent: number;
  sunColor: THREE.ColorRepresentation;
  sunIntensity: number;
  sunPosition: THREE.Vector3Tuple;
  sky: THREE.ColorRepresentation;
  ground: THREE.ColorRepresentation;
  hemiIntensity: number;
  /** Starting zoom (1 = whole diorama). */
  zoom: number;
}

const params = new URLSearchParams(location.search);
const MUTED = new Set((params.get("mute") ?? "").split(",").filter(Boolean));
export const muted = (stage: string) => MUTED.has(stage);

export function createStage(opts: StageOptions) {
  const small = Math.min(innerWidth, innerHeight) < 600;
  // The drawn styles (sketch, comic) want full resolution for their strokes and dots.
  const drawn = STYLE === "sketch" || STYLE === "comic";
  const PIXEL = Math.max(1, Number(params.get("px")) || (drawn ? 1 : small ? 2 : 3));
  const pxLabel = document.getElementById("px");
  if (pxLabel) pxLabel.textContent = drawn ? STYLE : `${PIXEL}× pixels`;

  const canvas = document.getElementById("scene") as HTMLCanvasElement;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: params.has("still") });
  renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = !muted("shadow") && !muted("light");
  renderer.shadowMap.type = THREE.BasicShadowMap;

  const scene = new THREE.Scene();
  scene.background = ink(opts.background);

  // ---------------------------------------------------------------- lighting
  const gradient = new THREE.DataTexture(new Uint8Array([80, 165, 255]), 3, 1, THREE.RedFormat);
  gradient.minFilter = gradient.magFilter = THREE.NearestFilter;
  gradient.needsUpdate = true;

  const sun = new THREE.DirectionalLight(ink(opts.sunColor), opts.sunIntensity);
  sun.position.set(...opts.sunPosition).add(new THREE.Vector3(...opts.target));
  sun.target.position.set(...opts.target);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const s = sun.shadow.camera;
  s.left = s.bottom = -opts.shadowExtent;
  s.right = s.top = opts.shadowExtent;
  s.near = 1;
  s.far = 160;
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight(ink(opts.sky), ink(opts.ground), opts.hemiIntensity));

  const materials = new Map<string, THREE.Material>();
  /**
   * Toon material that snaps lighting to the 3 bands. Cached per colour so
   * every box of the same colour shares one material (and one shader).
   * With ?mute=light it is an unlit MeshBasicMaterial instead.
   */
  const toon = (color: THREE.ColorRepresentation = 0xffffff) => {
    const c = ink(color);
    const k = c.getHexString();
    let m = materials.get(k);
    if (!m) {
      color = c;
      m = muted("light")
        ? new THREE.MeshBasicMaterial({ color })
        : new THREE.MeshToonMaterial({ color, gradientMap: gradient });
      materials.set(k, m);
    }
    return m;
  };

  // ---------------------------------------------------------------- camera
  const target = new THREE.Vector3(...opts.target);
  const ISO = new THREE.Vector3(1, 1, 1).normalize().multiplyScalar(90);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 200);
  const pan = new THREE.Vector3();
  function placeCamera() {
    camera.position.copy(target).add(pan).add(ISO);
    camera.lookAt(target.clone().add(pan));
    camera.updateMatrixWorld();
  }
  placeCamera();
  camera.zoom = Number(params.get("zoom")) || (drawn ? 1.5 : opts.zoom); // strokes read better up close

  let pass: PixelPass | null = null;

  function resize() {
    const w = Math.ceil(innerWidth / PIXEL);
    const h = Math.ceil(innerHeight / PIXEL);
    renderer.setSize(w, h, false);
    canvas.style.width = `${w * PIXEL}px`;
    canvas.style.height = `${h * PIXEL}px`;

    const aspect = w / h;
    const fit = aspect < 1 ? opts.fitPortrait : opts.fit;
    const viewH = Math.max(aspect < 1 ? 0 : opts.fitHeight, fit / aspect);
    camera.top = viewH / 2;
    camera.bottom = -viewH / 2;
    camera.left = (-viewH * aspect) / 2;
    camera.right = (viewH * aspect) / 2;
    camera.updateProjectionMatrix();

    if (pass) pass.setSize(w, h);
    else pass = new PixelPass(w, h);
  }
  addEventListener("resize", resize);
  resize();

  // ---------------------------------------------------------------- pan / zoom / tap
  const right = new THREE.Vector3(1, 0, -1).normalize();
  const up = new THREE.Vector3(-1, 2, -1).normalize(); // screen-up, on the ISO view plane
  const pointers = new Map<number, { x: number; y: number }>();
  let downAt = { x: 0, y: 0, t: 0 };
  let moved = 0;
  let pinch = 0;
  let onTap: ((e: PointerEvent) => void) | null = null;

  const worldPerPx = () => (camera.top - camera.bottom) / camera.zoom / canvas.getBoundingClientRect().height;
  function clampPan() {
    const r = 22;
    pan.x = THREE.MathUtils.clamp(pan.x, -r, r);
    pan.y = THREE.MathUtils.clamp(pan.y, -r, r);
    pan.z = THREE.MathUtils.clamp(pan.z, -r, r);
  }
  function zoomBy(f: number) {
    camera.zoom = THREE.MathUtils.clamp(camera.zoom * f, 1, 4);
    camera.updateProjectionMatrix();
  }

  canvas.addEventListener("pointerdown", (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      downAt = { x: e.clientX, y: e.clientY, t: performance.now() };
      moved = 0;
    }
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()] as [{ x: number; y: number }, { x: number; y: number }];
      pinch = Math.hypot(a.x - b.x, a.y - b.y);
      moved = 999; // a pinch is never a tap
    }
  });
  canvas.addEventListener("pointermove", (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()] as [{ x: number; y: number }, { x: number; y: number }];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch > 0) zoomBy(dist / pinch);
      pinch = dist;
      return;
    }
    moved += Math.abs(dx) + Math.abs(dy);
    if (moved < 6) return;
    const k = worldPerPx();
    pan.addScaledVector(right, -dx * k).addScaledVector(up, dy * k);
    clampPan();
    placeCamera();
    canvas.style.cursor = "grabbing";
  });
  const end = (e: PointerEvent) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    if (pointers.size === 0) {
      canvas.style.cursor = "";
      if (moved < 6 && performance.now() - downAt.t < 600) onTap?.(e);
    }
    pinch = 0;
  };
  canvas.addEventListener("pointerup", end);
  canvas.addEventListener("pointercancel", end);
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      zoomBy(Math.exp(-e.deltaY * 0.0015));
    },
    { passive: false },
  );

  /** Start the render loop; `update` runs each frame with elapsed and delta seconds. */
  function run(update: (t: number, dt: number) => void) {
    if (params.has("still")) {
      // Screenshot mode: advance a fixed clock and render a handful of frames.
      const t0 = Number(params.get("still")) || 6;
      for (let t = 0; t < t0; t += 1 / 30) update(t, 1 / 30);
      pass!.render(renderer, scene, camera);
      document.body.dataset.ready = "1";
      return;
    }
    const clock = new THREE.Clock();
    let last = 0;
    renderer.setAnimationLoop(() => {
      const t = clock.getElapsedTime();
      update(t, Math.min(0.1, t - last));
      last = t;
      pass!.render(renderer, scene, camera);
    });
  }

  function pointerNdc(e: PointerEvent, out = new THREE.Vector2()) {
    const rect = canvas.getBoundingClientRect();
    return out.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
  }

  return {
    PIXEL,
    canvas,
    renderer,
    scene,
    camera,
    gradient,
    sun,
    toon,
    run,
    pointerNdc,
    get pass() {
      return pass!;
    },
    set onTap(f: ((e: PointerEvent) => void) | null) {
      onTap = f;
    },
  };
}
export type Stage = ReturnType<typeof createStage>;
