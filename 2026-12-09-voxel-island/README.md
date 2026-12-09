# 2026-12-09 · Voxel Island

![Voxel island preview](./preview.png)

A tiny sand island in a glass tank of water, drawn as **isometric pixel art but
lit like a 3D scene**. Everything is real geometry rendered with Three.js; the
pixel-art look comes entirely from *how* it is rendered.

Inspired by the "isometric pixel art with 3D lighting" experiments in Godot
(and t3ssel8r's work it builds on).

Colours come from GrafxKid's [Today Land Palette V2](https://lospec.com/palette-list/today-land-palette-v2),
made for his TodayLand project. **Click the water** to drop a ripple.

A second page, [`/character`](./character.html), uses the same renderer for an
alchemist's corner on a stone plinth.

![Alchemist preview](./preview-character.png)

```sh
bun install
bun run dev        # dev server with hot reload: / is the island, /character the alchemist
bun run build      # static build into ./dist
```

Add `?px=2` … `?px=8` to the URL to change how big one "art pixel" is.

## File tour

| File | What it does |
| --- | --- |
| `src/stage.ts` | Shared by both pages: renderer, isometric camera, toon lights, resize logic, render loop |
| `src/main.ts` | The island page: builds the island and water, handles clicks for ripples |
| `src/character.ts` | The `/character` page: plinth, props and the alchemist, built from boxes |
| `src/palette.ts` | The 25 TodayLand colours, by name |
| `src/island.ts` | Generates the voxel heightmap, builds one `InstancedMesh`, packs a data texture for the water |
| `src/water.ts` | Stylised water: a `MeshToonMaterial` patched with custom GLSL |
| `src/pixelPass.ts` | Low-res render targets + the outline post-process shader |
| `src/noise.ts` | Seeded value noise / fBm used to shape the island |

## Concepts

### 1. Orthographic "true isometric" camera

Pixel-art isometric games have no perspective: parallel lines stay parallel.
`OrthographicCamera` does exactly that. Placing it at `(d, d, d)` and looking at
the origin gives the classic angles: 45° around Y and ~35.26° down
(`atan(1/√2)`). Its frustum is sized in **world units**, so `resize()` picks a
view height that fits the diorama and derives the width from the aspect ratio.

### 2. Rendering at low resolution, upscaling with nearest-neighbour

The real trick behind "3D pixel art":

1. The WebGL canvas is sized to `window / PIXEL` (e.g. 320×200).
2. CSS stretches it back up to full size with `image-rendering: pixelated`, so
   the browser scales with nearest-neighbour instead of blurring.
3. `antialias: false` and `setPixelRatio(1)` keep the GPU from smoothing edges
   we *want* to be jagged.

Every internal render target also uses `NearestFilter`, so nothing gets
bilinearly blended along the way.

### 3. Toon (cel) lighting with a gradient map

`MeshToonMaterial` computes the usual `N · L` (how much a surface faces the
light), then looks the result up in a `gradientMap`. Our map is just **3
texels** (`[90, 170, 255]`) with `NearestFilter`, which snaps the lighting into
three flat bands: lit, half-lit, shade. That is what makes cube faces read as
flat pixel-art colours instead of smooth gradients.

`BasicShadowMap` gives hard, unfiltered shadow edges for the same reason.

### 4. Instanced voxels

The island is ~4,000 cubes but **one draw call**. `InstancedMesh` uploads one
box geometry plus a per-instance matrix (`setMatrixAt`) and colour
(`setColorAt`). Colour depends on height (deep / wet / dry / high sand) with a
small random lightness jitter on top voxels for texture.

### 5. Outlines from depth and normal buffers (post-processing)

`PixelPass` renders the scene twice into low-res targets:

* **Colour + depth** (`WebGLRenderTarget` with a `DepthTexture`).
* **Normals**, by temporarily setting `scene.overrideMaterial` to
  `MeshNormalMaterial`, which encodes each pixel's view-space normal as RGB.

Then a full-screen quad shader compares each pixel with its 4 neighbours:

* **Depth edge → dark outline.** If neighbours are much *further* away, this
  pixel is the rim of a closer object. Darken it. (With an orthographic camera
  the depth buffer is already linear, so we just scale by `far - near`.)
* **Normal edge → light highlight.** If neighbour normals differ *and* this
  pixel is the nearer one, it sits on a convex crease, like the top edge of a
  step. Brighten it. This is what gives the voxels their crisp "bevel".

Because this runs at low resolution, each line is exactly one art-pixel wide.

The final `#include <colorspace_fragment>` converts our linear colours to sRGB
for the screen, which three normally does for you but not inside a raw
`ShaderMaterial` blit.

### 6. Stylised water by patching a built-in material

Writing a lit, shadow-receiving material from scratch is a lot of GLSL. Instead
`water.ts` uses `material.onBeforeCompile` to **string-replace chunks** of
three's own toon shader:

* In the vertex shader, after `#include <begin_vertex>`, we export world
  position and normal as varyings.
* In the fragment shader, after `#include <color_fragment>`, we overwrite
  `diffuseColor`. Everything after that (toon lighting, shadows) still runs.

The colour logic:

* **Data texture as a lookup.** `island.ts` packs a 28×28 texture: R = sea-floor
  height, G = distance to the nearest dry voxel. With `LinearFilter`, sampling
  it at the fragment's world XZ gives smooth contours between voxel centres.
* **Quantised depth bands.** `depth = waterLevel - floorHeight`, mapped to
  shallow→deep colour and opacity, then `floor(t * 4) / 4` snaps it to 4 flat
  bands, like a hand-drawn palette.
* **Glints.** Two value-noise layers scrolling in different directions, summed
  and hard-thresholded with `step()`. Only rare peaks survive, so they twinkle.
* **Shore foam.** A ring where shore distance is small (wobbled with `sin`), plus
  `fract(shore * k + time)` bands. As time grows, each band's distance
  *shrinks*, so the waves roll towards the beach and fade out.
* **Tank sides** use the face normal to switch to a vertical, banded gradient.

The water is `transparent` with `renderOrder = 1`, so it draws after the opaque
sand and you can see the sea floor through the shallows.

### 7. A fixed palette (TodayLand)

Every colour the island page sets is one of the 25 in `palette.ts`: peach, tan
and brown for the sand, aqua, sky and blue for the water bands, white for foam,
deep teal for the background. The depth bands no longer `mix()` between two
colours: `band()` returns one exact palette entry per band, so the water is
never an in-between colour. The toon bands and outline pass still darken and
lighten those colours, which is how pixel artists shade within a palette too.

### 8. Click ripples (raycasting + shader uniforms)

Clicking the water takes three steps:

1. **Screen to ray.** `stage.pointerNdc()` turns the click into normalised
   device coordinates using the canvas's on-screen rect (the canvas itself is
   tiny and CSS-scaled). `Raycaster.setFromCamera()` turns that into a ray.
   With an orthographic camera every ray is parallel, just starting at a
   different point.
2. **What did we hit?** The ray is tested against the island *and* the water.
   Only a first hit on the water's *top* face counts, so sand in front of the
   water and the glass sides of the tank don't make ripples.
3. **Hand it to the shader.** `addRipple(x, z)` writes `(x, z, startTime)` into
   a fixed array uniform, `uRipples[8]`, as a ring buffer: the ninth click
   reuses the oldest slot. Nothing else happens on the CPU.

The water's fragment shader loops over those 8 slots. For each one it computes
`age = uTime - start` and draws two rings at `radius = age * speed` (the inner
ring trails at 60%). The rings use hard `step()` edges, so they stay crisp
pixel-art bands, and they fade in three flat steps instead of smoothly: fresh
rings are pure foam, older ones are just one water band lighter.

One gotcha: the camera isn't added to the scene, so its `matrixWorld` is not
up to date until the first render. The raycaster reads it, so `stage.ts` calls
`camera.updateMatrixWorld()` right after `lookAt()`.

### 9. The `/character` page: no physics, just boxes

The alchemist scene is static, so there's no physics engine: every object is a
`box()` placed by its corner and size, sharing one `BoxGeometry` and one toon
material per colour. The same stage gives it the bands, hard shadows and
outlines.

* **Grout lines for free.** Bricks and floor tiles are separate boxes with a
  0.3-unit gap over a darker mortar core. At the island's camera scale the gap is about
  one art pixel, so it reads as grout.
* **Round things from two boxes.** The cauldron and flask are two crossed
  boxes, which reads as an octagon once pixelated.
* **The floor is a texture.** The mint grid and sandy ripple lines are painted
  once into a `CanvasTexture` with `NearestFilter`. The lines run along
  constant `x + z`, which is horizontal on an isometric screen.
* **Sprite-style idle.** The alchemist's bob is two frames, not a sine wave:
  `Math.floor(t * 2) % 2` snaps him between two heights, the way a two-frame
  idle sprite would.

`bun --hot ./index.html ./character.html` serves each HTML file as a route
(`/` and `/character`), and `bun build` takes both as entry points.

## Things to try

* Change the gradient map to 2 or 5 texels and watch the lighting style change.
* Move the sun (`sun.position`) and see the outline/highlight shader react.
* Replace `step()` with `smoothstep()` in the water shader to see why hard
  thresholds matter for the pixel look.
* Add a palette-quantisation step in `pixelPass.ts` (snap every colour to the
  nearest of N colours).
* Make the camera slowly orbit, then fix the resulting "pixel crawl" by snapping
  the camera to the pixel grid.
