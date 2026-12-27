# design-daily

A daily practice log for creative coding on the web: shaders, WebGL /
Three.js, 3D, CSS and whatever else looks fun.

**Browse the entries live: <https://jlawcordova.github.io/design-daily/>**

Each day gets its own folder, `YYYY-MM-DD-name/`, which is a standalone
**Bun + TypeScript** project with a README that explains the concepts and
techniques it uses.

```sh
cd 2026-12-09-voxel-island
bun install
bun run dev
```

## Entries

| Date | Entry | Concepts |
| --- | --- | --- |
| 2026-12-09 | [Voxel Island](./2026-12-09-voxel-island) | Isometric ortho camera, low-res render + nearest upscale, toon lighting, depth/normal outlines, `onBeforeCompile` water shader |
| 2026-12-09 | [Farm Tactics](./2026-12-09-farm-tactics) | 2:1 dimetric camera, object-id ink outlines, palette quantization, grid path-finding; `/jeepney` page: moving diorama with ease-out-back pop-in and alpha-hash dissolve, drag-to-seat combos, conductor fare loop |
| 2026-12-10 | [Print Magazine](./2026-12-10-print-magazine) | CMYK separation + UCR, threshold-array AM/FM halftone, screen angles, multiply overprint, misregistration, SVG ink bleed + paper grain, editorial CSS grid, riso spot inks |
| 2026-12-11 | [Glass Chess](./2026-12-11-glass-chess) | Lathe geometry, screen-space refraction, per-wavelength dispersion, back-face depth pass, Beer-Lambert absorption, Fresnel, bloom |
| 2026-12-12 | [Pop-up Garden](./2026-12-12-popup-garden) | Pop-up mechanisms as rigid linkages (V-fold, parallel fold), page-driven kinematics, die-cut extruded card, triplanar paper grain + derivative bump, shadow maps, GTAO; book two: alpha-skyline contour cuts, multi-book shelf |
| 2026-12-13 | [Velvet Flower](./2026-12-13-velvet-flower) | 2D SDF petals, painter's-algorithm layering, height field → finite-difference normals, wrap lighting with blue shade, thresholded-noise speckle, velvet rim sheen, Voronoi sparkle, flat full-page texture mode |
| 2026-12-14 | [Burger](./2026-12-14-burger) | Lathe + CPU noise bends, patched `MeshPhysicalMaterial`, object-space 3D Worley/fBm surfaces, height-gradient normals, Maillard colour ramp, wrap-lighting subsurface, sheen + clearcoat, seam AO, contact shadows on white |
| 2026-12-15 | [Glitter Stickers](./2026-12-15-glitter-stickers) | Hex-flake glitter as tilted micro-mirrors, narrow specular flashes, coloured glints on white, height map → normals for puffy stickers, room-reflection silver foil, diffraction-grating holographic foil, Canvas 2D print layers (foil, tint, ink, die-cut border), ransom-note DOM headline, pointer + device-tilt lighting |
| 2026-12-16 | [Zombie City](./2026-12-16-zombie-city) | Sparse voxel builder with hidden-voxel culling, mixed voxel scales, rule-based facades, noise cracks and vines, box-rigged 4-frame sprite walk cycles, grid steering, height mist from depth → world position, Bayer-dithered bands, screen-space dusk skyline, tap-to-lure; style switch (colour, noir pixel, charcoal hatching, comic halftone) with a single red channel for blood and flare light, toon spheres and capsules |
| 2026-12-27 | [Teks Card](./2026-12-27-teks-card) | Retro comic inking engine (pressure strokes, spotted blacks, feathering, scratched-out hair shine), flats as CMYK ink recipes, GPU tint dots on three screen angles, misregistration, blur + threshold ink spread, multiply overprint on cream board, wear, progressive print run, printer's loupe, three cards from one shared kit, card flip with a blank back |

[![Voxel Island](./2026-12-09-voxel-island/preview.png)](./2026-12-09-voxel-island)

[![Farm Tactics](./2026-12-09-farm-tactics/preview.png)](./2026-12-09-farm-tactics)

[![Print Magazine](./2026-12-10-print-magazine/preview.png)](./2026-12-10-print-magazine)

[![Glass Chess](./2026-12-11-glass-chess/preview.png)](./2026-12-11-glass-chess)

[![Pop-up Garden](./2026-12-12-popup-garden/preview.png)](./2026-12-12-popup-garden)

[![Velvet Flower](./2026-12-13-velvet-flower/preview.png)](./2026-12-13-velvet-flower)

[![Burger](./2026-12-14-burger/preview.png)](./2026-12-14-burger)

[![Glitter Stickers](./2026-12-15-glitter-stickers/preview.png)](./2026-12-15-glitter-stickers)

[![Zombie City](./2026-12-16-zombie-city/preview.png)](./2026-12-16-zombie-city)

## How I approach a look

Notes on the process behind each entry, so the thinking is as repeatable as
the code.

### Think of the pipeline as a production line

Raw material (vertices, textures) moves through fixed stations: vertex
shader, rasterizer, fragment shader, then post-processing passes. It comes out
as a finished frame, and the whole line runs again ~60 times a second.

- **Every station has thousands of workers in parallel, one per pixel, and
  they can't talk to each other.** A fragment shader only knows about its own
  pixel. That's why effects like outlines need a *separate pass*: one pass
  writes depth/normals to a texture, and the next one reads its neighbors
  from it.
- **Render targets are the conveyor belts between stations.** If an effect
  needs the result of an earlier step, that result has to live in a texture.
  Most post-processing design is deciding which buffers to write, in what
  order.

### Decompose the look, then pick methods

1. **Observe.** Collect 5–10 references and list concrete properties, not
   vibes ("dots get bigger in dark areas", not "magazine filter"). Write
   them down in the entry's README (see *Collect observations* below).
2. **Explain the cause.** Ask what physically produces each property. The
   cause usually names the technique (e.g. printing is ink-or-no-ink per spot
   → threshold against a pattern → halftone/dithering).
3. **Pick the stage.**
   - Same everywhere on screen → post-process (full-screen pass).
   - Depends on surface or light → material / lighting shader.
   - Changes shape → vertex shader.
   - Plain DOM content → try CSS/SVG first (`feTurbulence`, blend modes).
4. **Build layer by layer,** in physical order, toggling each layer to see
   what's actually selling the effect.
5. **Compare with the reference.** Squint for value and color, zoom in for
   texture. If it looks wrong, it's usually too clean, so add irregularity.

Rule of thumb: if you're writing a formula *per pixel*, it's shader work,
whether the scene is 2D or 3D.

### Collect observations

Observations are the raw material, and they're easy to lose. So every
entry's README **opens with an `## Observe` section**, written before the
code, in the same shape every time:

1. **Reference.** A photo or screenshot saved in the entry folder
   (`reference.png`), with a link to where it came from.
2. **What I noticed, and why it looks good.** A table with one row per
   property:

   | # | What I noticed | Why it looks good | Recreated by |
   | --- | --- | --- | --- |
   | 1 | Concrete and visible ("letters split into red/blue at the edges") | What it tells your eye ("that's real optics, not plastic") | Link to the pipeline stage / README section |

3. **Stage strip.** One frame with the stages switched on one at a time
   (a `stages.jpg`), so each row of the table can be seen in isolation.

Why this shape:

- **"Recreated by" closes the loop.** Every observation has to land on a
  stage, and every stage has to answer to an observation. A stage nobody
  noticed is a candidate to cut; an observation with no stage is the next
  thing to build.
- **Recall by property, not by day.** Because the rows are concrete, you
  can search the repo for a property later (`grep -ri "fringe" */README.md`)
  and find the entry and the code that made it.
- **Muting proves it.** The node graph's mute (or `?mute=` in the URL)
  lets you check a row: switch the stage off and the property should
  disappear.

### The toolbox

Most stylized looks reuse a small set of building blocks: noise (value,
Perlin, fbm, Voronoi), thresholds and quantization (`step`, `floor`,
dithering), UV manipulation, blending (multiply, screen, overlay),
screen-space data (depth, normals) and `smoothstep` falloffs.

Don't rebuild what already exists: Three.js, pmndrs `postprocessing`,
[LYGIA](https://lygia.xyz) for shader functions, and lil-gui/Tweakpane for
tuning uniforms.

### A shared kit (planned)

Personal glue that frameworks don't cover (renderer setup, full-screen quad,
palette/dither passes) can go in a `packages/kit` Bun workspace package:

- **Organize it by technique, not by style.** Styles are recipes; each day
  combines kit pieces.
- **Follow the rule of three.** Copy code the first two times, then extract
  it on the third.
- **Keep old days runnable.** Make kit changes backward-compatible, or
  snapshot the code into a day's folder once it's done.

### Learning resources

- [The Book of Shaders](https://thebookofshaders.com)
- [Shadertoy](https://www.shadertoy.com)

## Adding an entry

1. `mkdir YYYY-MM-DD-name && cd $_ && bun init`
2. Build the thing, keep it runnable with `bun run dev`.
3. Write a README that opens with an **Observe** section (reference,
   noticed properties, linked stages), then covers the *why* of every
   technique, plus a `preview.png`.
4. Add a row to the table above. The site's index reads the title and
   concepts from that row, and the description from the README's first
   paragraph.
5. Make it work on a phone held upright. Copy `src/mobile.ts` and
   `src/mobile.css` from the latest entry, link the CSS after `style.css`,
   and call `mobileDock({ panel, pipeline, togglePipeline })` after the
   panels are set up: on small screens the node graph and controls start
   closed behind a **Pipeline / Controls** dock (full-screen graph, bottom
   sheet controls), and desktop is unchanged. Give canvases you drag on
   `touch-action: none` and handle `pointer*` events, so touch works too.

## The site

Every push to `main` runs [`.github/workflows/pages.yml`](./.github/workflows/pages.yml),
which calls [`site/build.ts`](./site/build.ts): it finds every
`YYYY-MM-DD-name/` folder, runs `bun run build` in each, serves it at
`/design-daily/<folder>/`, and writes a searchable index page. Nothing to
register: a merged day shows up on its own.

Because each entry lives in a subfolder, link between an entry's pages
relatively (`./character`, not `/character`). `bun build` already writes
relative asset paths. To preview the site locally:

```sh
bun site/build.ts            # writes _site/
bun site/build.ts --no-build # index page and previews only (fast)
```
