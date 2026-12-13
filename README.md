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

[![Voxel Island](./2026-12-09-voxel-island/preview.png)](./2026-12-09-voxel-island)

[![Farm Tactics](./2026-12-09-farm-tactics/preview.png)](./2026-12-09-farm-tactics)

[![Print Magazine](./2026-12-10-print-magazine/preview.png)](./2026-12-10-print-magazine)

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
   vibes ("dots get bigger in dark areas", not "magazine filter").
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
3. Write a README covering the *why* of every technique, plus a `preview.png`.
4. Add a row to the table above. The site's index reads the title and
   concepts from that row, and the description from the README's first
   paragraph.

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
