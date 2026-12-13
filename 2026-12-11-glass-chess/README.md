# 2026-12-11 · Glass Chess

## Observe

**Reference:** the glass chess piece on
[levonaronian.com](https://levonaronian.com/). *(Screenshot to come: save
it here as `reference.png` and link it in this spot.)*

What makes glass read as glass, and why it looks good:

| # | What I noticed | Why it looks good | Recreated by |
| --- | --- | --- | --- |
| 1 | The background shows *through* the piece but bent: lines curve, the body works like a lens and flips or magnifies what's behind | Glass has almost no colour of its own. Its identity is the distortion, so the background is the material | [Refraction](#refraction) on [the background RT](#the-background) |
| 1b | Thick parts (base, head) bend much harder than the thin stem, and the image inside is a squeezed, flipped copy, not a slightly shifted one | That gradient of distortion is what says *solid*. A uniform shift reads as a hollow shell with something painted on it | [Refraction through the solid](#refraction) (exit point from real thickness) |
| 2 | Edges of letters split into red and blue fringes, strongest near the silhouette | Rainbow fringes are the fingerprint of real optics; a fake with no fringes looks like plastic | [Dispersion](#dispersion) |
| 3 | Thick parts (base, head) are darker and more tinted than the thin stem | It tells your eye the piece is *solid*, with volume, not a hollow shell | [Back faces + Beer-Lambert absorption](#back-faces-and-absorption) |
| 4 | The rim and silhouette turn mirror-like, catching the room, while the middle stays clear | That brighter outline separates the piece from the background without drawing a line | [Fresnel + environment](#fresnel-and-the-environment) |
| 4b | Pushed further, the whole surface mirrors the room's colours, like liquid chrome or mercury glass | A strong, coloured reflection everywhere reads as *metal*, and the background's type sliding over it adds motion | [Metal + screen-space reflection](#fresnel-and-the-environment) |
| 4c | The surface isn't perfectly turned: reflections and refractions swim in slow, smooth swirls | It reads as a poured, fluid skin instead of cut, solid glass | [Flow](#flow) |
| 5 | Inside thick parts there are dark and bright bands that don't match the background | Light that can't escape bounces around inside: total internal reflection. It adds depth | [Back faces (TIR)](#back-faces-and-absorption) |
| 6 | Small hot highlights that glow a little | Sharp highlights say "smooth, hard surface"; the soft halo says "very bright" | [Specular + bloom](#specular-bloom-grain) |
| 7 | It never sits still: the piece turns and the background slides | Refraction is subtle in a still image. Motion makes the bending obvious | [Motion](#the-background), auto-rotate |

The strip below switches the stages on one at a time on the same frame:
background only → refraction → back faces (the piece turns solid) →
dispersion → absorption and Fresnel → flow, specular and bloom.

![Stages switched on one at a time](./stages.jpg)

## The build

![Glass queen over sliding type, with the pipeline graph and controls](./preview.png)

A solid glass chess piece floating in front of moving type, rendered in
Three.js with a **hand-written refraction shader** instead of
`MeshPhysicalMaterial`'s `transmission`. It slowly orbits, you can drag to
orbit it yourself, and the background keeps sliding so you can watch the
glass bend it. Inspired by the glass piece on
[levonaronian.com](https://levonaronian.com/); this is an original take, with
none of that site's assets.

```sh
bun install
bun run dev        # dev server with hot reload, prints a localhost URL
bun run build      # static build into ./dist
```

<kbd>H</kbd> hides the controls, <kbd>P</kbd> toggles the pipeline graph,
<kbd>Space</kbd> pauses the spin, and dragging orbits the camera. Every
control also works as a URL parameter, plus `mute=` for stages, e.g.
`?piece=king&background=orbs&mute=bloom,grain&panel=0&pipeline=0`.

## The pipeline as a node graph

The left panel (<kbd>P</kbd>) draws the pipeline the way Blender's shader
editor would, like Day 2's. It mirrors the real renderer: values come from
the controls, the two thumbnails are read back from the real render
targets every 0.4 s, and clicking a node mutes that stage (its header gets
struck through and its links turn red).

```
Background RT ─┐
               ├─► Back faces RT ─► Refraction ─► Dispersion ─► Absorption ─┐
Lathe ─► Flow ┘     (colour + depth)                               ▲        ├─► Mix ─► Bloom ─► Grain ─► Screen
                                       Fresnel + metal + SSR ───────┼────────┤
                                       Specular ────────────────────┴────────┘
```

Per frame that is three draws into two render targets, then post:

1. **Background → `bgRT`.** One full-screen shader.
2. **Background + glass back faces → `backRT`.** Colour in RGB, distance to
   the back wall in alpha.
3. **Background + glass front faces → screen,** through `EffectComposer`:
   `RenderPass` → `UnrealBloomPass` → grain/vignette `ShaderPass` →
   `OutputPass` (tone mapping + sRGB).

## Concepts

### The background

*Why:* refraction only exists relative to something behind. Big type, a
checkerboard and stripes have hard, high-contrast edges, so every bend shows.
`orbs` is the opposite, soft and dark, which shows off tint and absorption.

*In Three.js:* `background.ts` is one `ShaderMaterial` on a 2×2 plane whose
vertex shader ignores the camera (`gl_Position = vec4(position.xy, 0, 1)`).
It renders into `bgRT`, a `WebGLRenderTarget` the size of the drawing
buffer. The type is drawn once into a canvas (one strip per line, scaled to
tile seamlessly) and becomes a `CanvasTexture` with `RepeatWrapping`, so
scrolling is just adding time to `u`. It writes alpha 0, which later means
"no glass here".

### The lathe

*Why:* a chess piece is a profile spun around an axis, which is the oldest
trick in 3D. It gives a closed, smooth mesh with good normals, and the
refraction is only as good as the normals.

*In Three.js:* `pieces.ts` doesn't use `LatheGeometry` (it has a seam and
no hooks). It resamples hand-placed `(radius, height)` points with a
chordal `CatmullRomCurve3` into 420 points (chordal rounds the plinth's
corners a little, so highlights roll smoothly over them instead of
breaking), sweeps them through 256 segments into a grid whose last column wraps to the first, and calls
`computeVertexNormals`. A per-vertex `deform(r, y, θ)` adds what isn't round:
the rook's notches, the queen's crown points and the bishop's mitre cut. The
king's cross is two `RoundedBoxGeometry`s merged in with `mergeGeometries`.

### Refraction

*Why:* light slows down in glass and bends at the surface (Snell's law). The
index of refraction (IOR) says how much: 1.0 is air, 1.5 window glass, 2.4
diamond.

*In Three.js:* GLSL has `refract(V, N, eta)` built in, with `eta = 1/ior`
going into glass. Real ray tracing would follow that ray through the scene.
This does a short version of it in screen space:

1. **Front face:** bend the view ray into the glass, walk along it for the
   measured thickness (`backDist - frontDist`, see below) to get the exit
   point, and project that point back to screen UV with the camera's
   projection (passed in as `uProj`, since fragment shaders don't get
   `projectionMatrix`).
2. **Back face:** the back-face pass has already bent the ray a second time
   at that spot (glass → air) and looked up the background, so the front
   pass just reads `backRT` at the exit UV.

Because the walk is as long as the glass is thick, the base and head
behave like strong lenses (the image flips and squeezes) while the thin
stem only nudges it. An earlier version shifted every pixel by the bend
times a constant, which looked like a hollow shell. **Thickness** scales the
walk. **Frost** adds a small rotated jitter to each lookup, which blurs it
like ground glass.

### Dispersion

*Why:* the IOR is slightly different for each wavelength (blue bends more
than red), so white light fans out into colours. That's a prism.

*In Three.js:* the refraction runs in a 12-sample loop. Each sample is one
"wavelength" with its own IOR (`ior ± dispersion`), walks its own path
through the solid, and adds its lookup weighted by a tiny spectrum (red →
green → blue). Since the paths diverge the further they travel, thick parts
split colour the most, as in a real prism. Twelve samples instead of
three (R, G, B) give smooth rainbow fringes instead of three hard copies.

### Back faces and absorption

*Why:* a solid piece has two walls. Light bends going in *and* coming out,
and on the way it travels through glass, which absorbs some colours more
than others. That's the **Beer-Lambert law**: `T = exp(-σ · d)`, where `d`
is distance travelled and `σ` the absorption per colour. Thick parts get
darker and more tinted, exponentially.

*In Three.js:* the first glass pass draws the same mesh with
`side: THREE.BackSide` into `backRT`, after copying the background into it.
It refracts the background once (normal flipped, `eta = ior` going out) and
stores the distance from the camera in alpha. Where the angle is too steep
to escape, `refract` returns zero (total internal reflection) and it picks
up the environment instead. The front pass then samples `backRT` instead of
`bgRT`, so the light has bent twice, and reads `backRT.a` at its own pixel:
`backDist - frontDist` is the thickness for Beer-Lambert. The tint sets
`σ = (1 - tint) · density`, so a blue tint absorbs red first.

### Flow

*Why:* real glass from a lathe is perfect, and perfect reads as *solid*.
Liquids and molten metal never are: their surface carries slow, smooth
undulations, and because reflections and refractions follow the normals,
those undulations make the whole image swim.

*In Three.js:* `flowNormal()` in `glass.ts` samples 3D simplex noise at the
fragment's world position (drifting upward with time), takes its gradient
with four lookups (finite differences), keeps only the part along the
surface and tilts the normal by it. The mesh doesn't move; only the
normals do, so the silhouette stays clean while the inside flows. Both
glass passes use it, so the back faces flow too.

### Fresnel and the environment

*Why:* every transparent surface reflects more at grazing angles. Look at a
lake straight down and you see the bottom; look across it and you see the
sky. For glass, about 4% at head-on and close to 100% at the rim.

*In Three.js:* Schlick's approximation,
`F = F0 + (1 - F0)(1 - cos θ)^5` with `F0 = ((ior - 1)/(ior + 1))^2`, mixes
the refracted colour with a reflection. There's no HDR file: `studioEnv()`
is a few lines of maths (dark floor, soft sky, a horizon band and two
Gaussian softboxes). Wide, soft gradients rather than hard boxes, because
polished liquid metal reflects long smooth bands.

**Metal** raises F0 from glass's ~4% towards a metal's ~70%, so the surface
mirrors everywhere, not just at the rim, and tints the reflection by the
glass tint (metals colour their reflections; glass doesn't). The reflection
also includes the **room**: the background itself, looked up in screen
space along the reflected ray (a cheap screen-space reflection), so the
moving type slides across the chrome.

### Specular, bloom, grain

*Why:* two sharp lights give the hot spots that say "polished". Values above
1.0 are what bloom picks up, so only the highlights glow. Grain and a light
vignette take the clean CG edge off.

*In Three.js:* Blinn-Phong (`pow(dot(N, H), shininess)`) added on top,
`UnrealBloomPass` with a high threshold (0.92), then a `ShaderPass` with
per-frame hash noise. The renderer uses `NeutralToneMapping`, which keeps
the paper colour of the background close to what was asked for.

## Controls

| Control | What it changes |
| --- | --- |
| Piece | Pawn, rook, bishop, queen, king (rebuilds the lathe) |
| Behind | Type, board, stripes, orbs |
| IOR | 1.0 (no bending) to 2.4 (diamond) |
| Dispersion | Spread of IOR between red and violet |
| Thickness | How far refracted rays are pushed on screen |
| Frost | Blur of the refracted lookup |
| Tint, Absorption | Beer-Lambert colour and density |
| Fresnel | Strength of rim reflections |
| Metal | Glass (0) to liquid chrome (1): reflectivity and reflection tint |
| Flow | How much the slow noise field bends the surface |
| Bloom | Glow strength on highlights |
| Background speed, Auto-rotate | Motion |
| Stages | Mute any pipeline stage (same as clicking its node) |

## File tour

| File | What it does |
| --- | --- |
| `index.html` | Canvas, controls panel, pipeline host |
| `src/main.ts` | Renderer, orbit controls, render targets, the three-pass frame loop, post-processing, URL params |
| `src/background.ts` | Type texture and the four animated backgrounds |
| `src/pieces.ts` | Lathe builder (420 profile samples × 256 segments, chordal spline for soft corners) with per-vertex deforms, the five piece profiles |
| `src/glass.ts` | Back-face and front-face glass shaders, studio environment, flow noise |
| `src/pipeline.ts` | The Blender-style node graph panel |
| `src/style.css` | Panel and node graph styles |

## Gallery

| King, orbs, amber tint (copper-like with Metal) | Bishop, board, frosted | Rook, stripes, high dispersion |
| --- | --- | --- |
| ![King](./detail-king.jpg) | ![Bishop](./detail-bishop.jpg) | ![Rook](./detail-rook.jpg) |
