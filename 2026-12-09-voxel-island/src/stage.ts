import * as THREE from "three";
import { PixelPass } from "./pixelPass";

/**
 * The shared "3D pixel art" stage both pages use: a low-res WebGL canvas,
 * a true-isometric orthographic camera, a toon gradient map, a hard-shadowed
 * sun, and the outline post-process. A page only adds its own meshes.
 */
export interface StageOptions {
  /** Scene background colour. */
  background: THREE.ColorRepresentation;
  /** World-space size the view should always fit (diorama width). */
  fit: number;
  /** World-space height the view should always fit. Defaults to fit * 0.75. */
  fitHeight?: number;
  /** Point the camera looks at. */
  target?: THREE.Vector3Tuple;
  /** Half-size of the sun's shadow camera box, in world units. */
  shadowExtent: number;
  sunColor: THREE.ColorRepresentation;
  sunPosition?: THREE.Vector3Tuple;
  sky: THREE.ColorRepresentation;
  ground: THREE.ColorRepresentation;
}

export function createStage(opts: StageOptions) {
  // How many screen pixels one "art" pixel covers. Try ?px=2 or ?px=6.
  const PIXEL = Math.max(1, Number(new URLSearchParams(location.search).get("px")) || 4);
  const pxLabel = document.getElementById("px");
  if (pxLabel) pxLabel.textContent = `${PIXEL}× pixels`;

  const canvas = document.getElementById("scene") as HTMLCanvasElement;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
  renderer.setPixelRatio(1); // we control resolution ourselves
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.BasicShadowMap; // hard, unfiltered shadow edges

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(opts.background);

  // ---------------------------------------------------------------- lighting
  // A 3-texel gradient map turns smooth N·L lighting into 3 flat bands.
  const gradient = new THREE.DataTexture(new Uint8Array([90, 170, 255]), 3, 1, THREE.RedFormat);
  gradient.minFilter = gradient.magFilter = THREE.NearestFilter;
  gradient.needsUpdate = true;

  const sun = new THREE.DirectionalLight(opts.sunColor, 2.6);
  sun.position.set(...(opts.sunPosition ?? [14, 22, 5]));
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  const s = sun.shadow.camera;
  s.left = s.bottom = -opts.shadowExtent;
  s.right = s.top = opts.shadowExtent;
  s.near = 1;
  s.far = 100;
  sun.shadow.bias = -0.002;
  scene.add(sun);
  scene.add(new THREE.HemisphereLight(opts.sky, opts.ground, 1.1));

  /** Toon material that snaps lighting to the 3 bands. */
  const toon = (color: THREE.ColorRepresentation) =>
    new THREE.MeshToonMaterial({ color, gradientMap: gradient });

  // ---------------------------------------------------------------- camera
  // True isometric: look down the (1,1,1) diagonal with no perspective.
  const target = new THREE.Vector3(...(opts.target ?? [0, 0, 0]));
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
  camera.position.copy(target).add(new THREE.Vector3(50, 50, 50));
  camera.lookAt(target);
  // The camera isn't in the scene graph, so bake its matrix now: a click
  // raycaster reads camera.matrixWorld and would otherwise see an identity.
  camera.updateMatrixWorld();

  let pass: PixelPass | null = null;
  const fitH = opts.fitHeight ?? opts.fit * 0.75;

  function resize() {
    const w = Math.ceil(innerWidth / PIXEL);
    const h = Math.ceil(innerHeight / PIXEL);
    renderer.setSize(w, h, false);
    canvas.style.width = `${w * PIXEL}px`;
    canvas.style.height = `${h * PIXEL}px`;

    const aspect = w / h;
    const viewH = Math.max(fitH, opts.fit / aspect);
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

  /** Start the render loop; `update` runs each frame with elapsed seconds. */
  function run(update: (t: number) => void) {
    const clock = new THREE.Clock();
    renderer.setAnimationLoop(() => {
      update(clock.getElapsedTime());
      pass!.render(renderer, scene, camera);
    });
  }

  /** Normalised device coords of a pointer event over the (CSS-scaled) canvas. */
  function pointerNdc(e: PointerEvent, out = new THREE.Vector2()) {
    const rect = canvas.getBoundingClientRect();
    return out.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1,
    );
  }

  return { canvas, renderer, scene, camera, gradient, sun, toon, run, pointerNdc };
}
