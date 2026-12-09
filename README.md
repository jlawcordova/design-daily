# design-daily

A daily practice log for creative coding on the web: shaders, WebGL /
Three.js, 3D, CSS and whatever else looks fun.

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

[![Voxel Island](./2026-12-09-voxel-island/preview.png)](./2026-12-09-voxel-island)

## Adding an entry

1. `mkdir YYYY-MM-DD-name && cd $_ && bun init`
2. Build the thing, keep it runnable with `bun run dev`.
3. Write a README covering the *why* of every technique, plus a `preview.png`.
4. Add a row to the table above.
