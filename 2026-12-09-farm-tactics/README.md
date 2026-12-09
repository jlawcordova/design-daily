# Farm Tactics

A small tactics-game board, rendered as 3D and turned into pixel art in real
time: an 8×8 farm with wooden fences, a carrot patch, a pond and a few
chickens you can move around. The look is in the spirit of isometric tactics
games (chunky tiles, clean ink outlines on units, a limited palette) with its
own setting and art.

![Farm Tactics](./preview.png)

```sh
bun install
bun run dev        # open the printed URL
```

- **Click a chicken**, then a **blue tile** to hop it there (3 tiles, fences block).
- Press **1–4** (or use the buttons) to step through the pipeline.
- `?px=4` forces the pixel size; `?stage=2` opens on a given stage.

![The four pipeline stages](./pipeline.png)

_Left to right: raw 3D, low-res, + ink outlines, + palette._

## Why 3D for pixel art?

Hand-drawn isometric sprites need a separate drawing for every facing and
every animation frame, and lighting is painted in. Rendering a simple 3D model
instead gives you all four facings, hop animations and correct cast shadows
for free. The trick is to then throw away everything that makes it *look* 3D:
smooth shading, anti-aliasing, arbitrary colours and sub-pixel detail. Each
stage below removes one of those.

## The pipeline

### 1. Raw 3D: boxes, toon light, hard shadows

Everything is built from boxes (`board.ts`, `chicken.ts`). Flat faces matter:
a box face has one normal, so it receives one flat colour.

- **`MeshToonMaterial` + a 3-texel gradient map.** Normally lighting is a
  smooth ramp of `N·L`. The gradient map is a lookup with three entries and
  `NearestFilter`, so every face lands in one of three bands: the lit top, the
  mid-tone left wall and the dark right wall. That is the classic "three tones
  per material" rule of isometric pixel art, produced by a real light.
- **`BasicShadowMap`.** No PCF filtering, so shadow edges are hard. Soft
  shadows would turn into dithery mush once downscaled.
- **The key light sits to the camera's left** (`sun.position`) so the two
  visible walls of every box read differently.

### 2. Low-res: render small, scale up with nearest-neighbour

The canvas is rendered at `window / PIXEL` (3× on a laptop screen) and the
browser scales it back up with CSS `image-rendering: pixelated`. Each art
pixel becomes a crisp square block, and the GPU does a fraction of the work.

**The camera is dimetric, not isometric.** True isometric looks down at
35.26°, which makes tile edges step in an uneven 2-1-2-1-1 pattern. Pixel
artists use a 2:1 line instead (two pixels across, one down). For a camera
yawed 45°, that happens at a **30° pitch**: `sin(30°) = 0.5`, so a square tile
projects to a diamond exactly half as tall as it is wide.

**Pixels per world unit are fixed**, not "fit to screen". A tile's diagonal is
√2 units, so `ppu = 32 / √2` makes every tile a 32×16 diamond. A stable scale
stops tile edges from changing their step pattern when the window resizes.
Canvas sizes are rounded to even numbers so the board centre stays on a pixel
boundary.

### 3. Ink: outlines from an object-id buffer

A second render draws every mesh with a tiny shader that writes its view-space
normal into RGB and an **object id** into alpha (`pixelPass.ts`). A full-screen
pass then compares each pixel with its four neighbours:

- **Silhouette:** the neighbour has a *different* id **and** is further away.
  The outline goes on the nearer object's own pixels, so it is always exactly
  1px and sits inside the shape. Using ids instead of raw depth jumps means a
  chicken's head in front of its own body does not get a line, but a chicken
  in front of a fence does.
- **Unit readability:** ids ≥ 128 are units (chickens, the selection gem) and
  get pure ink. Terrain and props get a darkened version of their own colour,
  which is softer. Strong outlines on units and softer ones on scenery is what
  keeps the characters readable on a busy board.
- **Crease highlight:** same object, normals disagree, and this pixel is the
  nearer one: a convex edge. Brightening it gives the 1px light rim along the
  top of tiles, posts and hay bales.

The id pass swaps materials per mesh rather than using
`scene.overrideMaterial`, because each mesh needs its own id uniform. The
per-mesh `ShaderMaterial`s share one compiled program, so this is cheap.

UI overlays (hover frame, move range) are flagged `noOutline` and hidden
during the id pass, so they paint over tiles without creating edges.

### 4. Palette: snap every pixel to 36 colours

The last step converts the linear colour to sRGB in the shader, then replaces
it with the nearest entry of a hand-picked palette (`palette.ts`), grouped as
ramps per material: grass, dirt, soil, wood, water, feathers, carrot, comb.
Whatever the lighting does, the output can only contain colours an artist
chose. That is what unifies the look and makes it read as "pixel art" rather
than "small render".

Distances are weighted per channel (`0.55, 0.77, 0.33`, roughly the square
root of each channel's share of luminance). With plain RGB distance, dark
greens drift to dark blue because blue differences cost the same as green
ones even though we barely see them.

Because the shader writes sRGB itself, it skips three's
`colorspace_fragment` include, which would convert a second time.

## The tactics layer

- `map.ts` holds the board as data: a string grid of tile kinds and a list of
  fenced edges. Rendering and movement both read from it.
- Fences block **edges**, not tiles, so a fence between two tiles stops
  movement across it while both tiles stay walkable.
- Movement range is a breadth-first flood fill (`reachable`) that records the
  path to each tile, so a click can play back the hop sequence.
- Chickens claim their destination tile as soon as they start moving, so two
  never end up on the same tile. Idle chickens wander now and then, like an
  enemy turn.
- Idle animation is **stepped** (a two-frame bob, a 0.3 s peck) instead of a
  smooth sine, so it reads like sprite frames rather than tweening.

## Files

| File | What it does |
| --- | --- |
| `src/main.ts` | Renderer, light, dimetric camera, overlays, input, stage switch |
| `src/pixelPass.ts` | Colour + id/normal passes, ink and palette shader |
| `src/board.ts` | Flush cubic slab and tiles, fences, one carrot per soil tile, trees, hay; outline ids |
| `src/chicken.ts` | Chicken model, hop movement, idle animation |
| `src/map.ts` | Grid data, fences, path-finding |
| `src/palette.ts` | The 36-colour palette |
