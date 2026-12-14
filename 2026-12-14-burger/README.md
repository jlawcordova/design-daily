# 2026-12-14 · Burger

One plain, snack-sized Philippine burger-stand burger, alone on white: a soft
domed bun, a thin griddled beef patty, and the orange-pink ketchup-mayo
dressing squeezing out between them. It is in the spirit of Minute Burger's
regular burger, with no logos or wrapper. Every texture is procedural. There
are no image files: the bun's pores, the meat's crumbs and the dressing's
streaks are all 3D noise evaluated per pixel inside three.js's physical material.

![Burger](./preview.png)

```sh
bun install
bun run dev      # http://localhost:3000
bun run build    # static build in dist/
```

Drag to orbit, scroll or pinch to zoom. <kbd>H</kbd> toggles the controls,
<kbd>P</kbd> the pipeline, and <kbd>Space</kbd> stops the slow turntable.
**Explode** lifts the layers apart so you can see the cut faces and the
dressing sheet. URL switches: `?mute=crumb,sss` turns stages off,
`?az=20&el=15` fixes the camera, `?ui=0` hides everything but the burger.

## Observe

**Reference:** Minute Burger's plain "Minute Burger" from the value (Sulit)
menu. Descriptions and menu photos are on
[Yummy.ph](https://www.yummy.ph/news-trends/minute-burger-buy-1-take-1-burgers-a00249-20220722),
[outoftownblog](https://outoftownblog.com/minute-burger-menu/) and
[jontotheworld](https://jontotheworld.com/minute-burger-menu/). Yummy.ph
calls it a "classic burger patty with the signature dressing between the
halves of its super soft burger bun", and another menu site calls the dressing
the chain's "super dressing". There's no official name beyond that. It's a
sweet ketchup-mayo mix, close to Thousand Island.
*(No photo saved here: image hosts are blocked in the build sandbox. Save one
as `reference.jpg` and link it in this spot.)*

What makes a cheap, good burger read as real, and why it looks good:

| # | What I noticed | Why it looks good | Recreated by |
| --- | --- | --- | --- |
| 1 | The bun is a **low, soft dome**, wider than it is tall, with a rounded shoulder rather than a hemisphere. It's slightly **out of round** and pressed flat in one spot by the wrapper. | Perfect symmetry is the first thing that gives a CG bun away. A little squash says "soft, and someone handled it". | [Shape](#shape-lathe-then-bend) |
| 2 | The crust **browns from the top**: a darker amber crown, golden shoulders, a **pale band** around the sides where buns touched on the tray, and a tan base. | The colour gradient shows how the bun was baked, so it reads as food, not as a painted object. | [Maillard crust](#maillard-crust-colour-from-heat) |
| 3 | The crust has a **satin sheen** from egg wash, but it isn't wet. | A broad soft highlight is what makes it look fresh. A sharp one looks plastic, and none at all looks stale. | [Gloss](#gloss-three-kinds-of-shine) |
| 4 | Light **glows through** the edges of the bun and the dressing, and the shadow side is warm, not grey. | Bread and emulsions scatter light inside. That warm glow past the terminator is the "subsurface" look. | [Subsurface](#subsurface-wrap-lighting) |
| 5 | The cut faces are **cream crumb full of pores**, and that's the only place you see them. | The pores are a 3D foam cut open. They have to be consistent with the solid, or the crumb looks printed on. | [Crumb pores](#crumb-pores-a-3d-foam-cut-open) |
| 6 | The patty is **thin and flat-top griddled**: the faces are seared dark brown, the rim is a crumbly grey-brown, and the outline is ragged. No grill marks. | Ground meat is crumbs pressed together. Its edge is the most telling detail, and a clean cylinder reads as rubber. | [Ground meat](#ground-meat-crumbs-and-crevices) |
| 7 | The **dressing squeezes out** in a few rounded tongues and slumps down over the patty's edge. It's glossy, **orange-pink**, and streaky where ketchup and mayo didn't fully mix. | The oozing sauce is the most appetising part of a burger photo. It shows the burger was pressed and that it's moist. | [Dressing](#dressing-a-sheet-that-slumps) |
| 8 | **Dark seams** where the layers touch, and a tight **contact shadow** where the bun meets the table, under a soft key shadow. | Without contact darkness the layers float, and on pure white that is all you'd see. | [Seams and shadow](#seams-and-shadow-on-white) |

**Stage strip.** The same frame with stages muted (`?mute=` in the URL, or
click a node in the pipeline):

![Stages](./stages.jpg)

The "shape only" tile shows how much the surface does: the shape is the same,
but with flat colour it reads as a toy. Muting **subsurface** is subtle in a
still but obvious when you orbit: the bun's shadow side turns grey and dead.

## The build

Four meshes, stacked: bottom bun, patty, dressing, top bun. Each one is a
`MeshPhysicalMaterial` whose inputs are rewritten in `onBeforeCompile`
(`src/food.ts`). Nothing is a texture.

### Shape: lathe, then bend

*Why it matters:* the outline is what you read first. A burger is roughly a
solid of revolution, so start there, then break the symmetry.

*In three.js:* each part is a 2D profile turned on a `LatheGeometry`
(`src/shapes.ts`):

- **Top bun:** a flat cut face, a rounded lip, then a superellipse dome
  (`x = R·cos(t)^(2/n)`, `y = H·sin(t)^(2/n)`, n ≈ 2.1).
- **Bottom bun:** a puck with a soft bottom corner and a slight belly.
- **Patty and dressing:** rounded slabs.

`mergeVertices` welds the lathe seam and poles. Then every vertex is moved on
the CPU with Perlin noise:

- the outline goes slightly out of round;
- a broad dent from the wrapper;
- shallow wrinkles on the crown;
- the patty's rim crumbles in and out by ±1–2 mm, and its edge curls up as it
  shrinks on the griddle.

Normals are recomputed after the bend. The top bun is also set down slightly
off-centre and tilted, and the patty slid a little.

### Patching the physical material

*Why it matters:* the hard part of looking real is the light: GGX specular,
image-based reflections from the environment, clearcoat, sheen, shadows and
tone mapping. three.js already does all of that well.

*In three.js:* `onBeforeCompile` keeps the whole shader and swaps a few
chunks:

| Chunk | What it now does |
| --- | --- |
| `map_fragment` | Sets the base colour from the food's procedural surface. |
| `roughnessmap_fragment` | Sets roughness per pixel. |
| `normal_fragment_maps` | Tilts the normal by the height gradient (see below). |
| `lights_physical_fragment` | Scales clearcoat by a per-pixel mask (grease, egg wash). |
| `lights_fragment_end` | Adds the subsurface term. |
| `aomap_fragment` | Applies seam occlusion. |

All noise is sampled at the **object-space position**. That makes each
material a solid block that the mesh is carved out of, so there's no UV
seam, no stretching at the lathe poles, and a cut face shows exactly what a
knife would.

### Height → normal

The per-pixel detail is a height field `h(p)` in centimetres. The shader
takes forward differences in object space,

```glsl
g = (h(p + e·x) − h0, h(p + e·y) − h0, h(p + e·z) − h0) / e
```

turns the object-space gradient `g` into view space with the object's axes
(passed from the vertex shader as `normalMatrix · axis`), and removes the
part that runs along the normal before tilting:

```glsl
normal = normalize(normal − (g − dot(g, n)·n))
```

Because `h` is in real units, a scale of 1 is physically right: a 0.3 mm pore
tilts the light by exactly as much as a 0.3 mm pore would. The `Bump` slider
exaggerates or flattens it.

### Maillard crust: colour from heat

*Why it matters:* browning (the Maillard reaction) tracks how hot the surface
got. In an oven that's the top, and the bottom where it touches the tray.
Where rolls touched each other, the sides stay pale.

*In three.js:* the top bun's colour is a three-stop ramp keyed to
`height / bunHeight`, from pale to gold to deep amber at the crown. The deep
stop is modulated by low-frequency noise so the browning is blotchy. The
bottom bun ramps from pale sides to a tan underside by `normal.y`. Low-octave
fBm adds ±10% value variation and a faint red/yellow hue drift. The `Bake`
slider scales the deep stop.

Colours are picked in sRGB and converted with `pow(c, 2.2)`. That keeps them
correct in linear light. Skipping it was the first bug: every colour came out
two shades too pale.

### Crumb pores: a 3D foam cut open

*Why it matters:* the crumb is the foam left by gas bubbles in the dough. A
cut slices through bubbles of random size and position.

*In three.js:* a **3D Worley (cellular) noise** returns the distance to the
nearest random feature point (F1). Near a feature point F1 is small, so
`smoothstep(0.42, 0.15, F1)` gives a round pit there. Two scales are summed:
big pores (cells about 2 mm across, a little taller than wide, as dough rises)
and small ones. The pits are lowered in `h` and darkened in colour, because
light doesn't reach inside them. The cut-face mask is
`normal.y · cutDir > 0.7`, near the cut plane, inside a noisy crust radius.
Near the crust the crumb gets a faint golden ring, and on the top half the
dressing soaks into the crumb near the edge.

### Ground meat: crumbs and crevices

*Why it matters:* minced beef is thousands of small pieces pressed into a
disc. What you see is lumps with dark gaps between them, each lump browned a
little differently.

*In three.js:* the position is domain-warped first (`p + 0.2·snoise(p)`), so
no cell has straight edges. Then two Worley scales give "nubs"
(`1 − smoothstep(F1)`): the crumbs are high and the gaps are crevices.

- **Colour:** the faces are seared dark brown and the rim is grey-brown,
  split by `|normal.y|`, because a flat-top griddle sears only what touches it.
- **Variation:** each crumb's cell id shifts its value, and some go redder.
- **Crevices** drop to about half brightness.
- **Fat specks** are thresholded noise, but only on top of crumbs.
- **Grease:** a low-frequency mask lowers roughness and adds a little
  clearcoat, so the meat glints unevenly instead of looking evenly wet.

### Dressing: a sheet that slumps

*Why it matters:* the sauce sells "pressed, fresh, moist". It has to come out
where the bun pressed it and sag under gravity.

*In three.js:* the dressing is a thin rounded slab. Its outline radius is
pushed out by six "tongues". Each tongue uses a **semicircular** angular
profile, `√(1 − u²)`, so the tips are round instead of spiky (a Gaussian gave
triangles). Any part that reaches past the patty's edge is pulled back in to
hug the side and dropped by 0.7 cm per cm of overhang, so it hangs over the
edge. A thicker bead forms at the rim, and the slab's corner radius is half its
thickness, so the visible edge is a rounded bead that catches a highlight
rather than a flat cut wall. The dressing gets no seam occlusion (it would kill
its gloss) and a stronger environment reflection (`envMapIntensity` 1.6).

The surface is the `Dressing` colour (default `#ea9263`), mixed with redder
ketchup and paler mayo along a warped, stretched fBm swirl, plus a few dark
flecks. It has roughness 0.26 and a full clearcoat (roughness 0.07): wet
and creamy.

### Gloss: three kinds of shine

| Surface | Base roughness | Extra layer | Reads as |
| --- | --- | --- | --- |
| Crust | 0.46–0.64, glossier at the crown | `sheen` 0.15, clearcoat 0.1 at the sides → 0.45 on the crown | egg-wash glaze |
| Crumb | 0.9 | none | dry, matte |
| Meat | 0.5–0.9 | clearcoat × grease mask | patchy grease |
| Dressing | 0.26 | clearcoat 1.0 | creamy wet |

`sheen` is three's cloth/velvet lobe. A little of it gives the soft rim of
brightness at grazing angles that dusty, fine-textured surfaces like bread
crust have. The `Gloss` stage mutes all of these at once.

### Subsurface: wrap lighting

*Why it matters:* light enters bread and sauce, bounces around and leaves
somewhere else, tinted by what it passed through. The visible result is that
light wraps a little past the shadow line and the shadow side glows warm.

*In three.js:* real subsurface scattering needs extra passes. The cheap
version adds, for each directional light, the part of a "wrapped" Lambert
term that the normal Lambert term misses:

```glsl
wrap = max(0, (N·L + w) / (1 + w)) − max(0, N·L)   // w = 0.6
directDiffuse += sssColour · wrap · lightColour · albedo / π
```

It's zero where the surface faces the light and positive just past the
terminator. The tint per material:

- **crust:** orange
- **crumb:** pale gold
- **dressing:** red-orange
- **meat:** almost none

The same tint, weighted by how warm it is (red minus blue), is also added
to the environment light, so shadowed bread stays warm instead of going
olive-grey. The `Subsurface` slider scales it.

### Seams and shadow on white

*Why it matters:* where layers press together, almost no light gets in. On a
pure-white background, the contact shadow is the only thing that puts the
burger *on* something.

*In three.js:*

- **Seams:** each part knows the local heights of its faces that touch a
  neighbour. In `aomap_fragment`, indirect light is multiplied by
  `1 − 0.75·exp(−d / 1.2 mm)` (`d` = distance to the seam), and direct light
  gets half that. It fades out as you explode the layers.
- **Clean white:** the canvas is transparent over a CSS `#fff` page, so the
  background stays exactly white. If the background is rendered, tone mapping
  turns it grey. Neutral tone mapping keeps the food's colours true.
- **Three shadow layers:**
  - a `ShadowMaterial` ground plane catches the key light's soft PCF shadow at
    20% opacity;
  - a tight radial-gradient disc gives the dark **contact shadow** right
    under the bun;
  - a wider, fainter disc gives the ambient occlusion of the table.

  A burger is round, so radial gradients are nearly exact.
- **Light:** `RoomEnvironment` through PMREM is the studio fill and gives
  reflections. A warm key from the upper left casts the shadows, and a weak
  rim light from behind adds an edge glow on the crust. `Key light` rotates
  the key around the burger.

## Realism pass

The first version read as "nice CG". What changed to make it read as food:

- **Darker, browner crown.** The ramp now reaches a deep brown (`#73401a`-ish)
  over the top half instead of a light orange. The key light came down from
  2.6 to 2.2 and exposure to 0.95: the crown was blowing out, and a
  hue-preserving tone map turns over-bright brown into orange.
- **Egg-wash glaze where it belongs.** Clearcoat follows height (strong on the
  crown, almost none on the tray band), and the crust's bump got smaller. A
  strong bump under a glossy coat looked like cling film.
- **Warm shadows.** The subsurface tint is added to the indirect light too, so
  the bun's shadow side stays golden rather than turning olive-grey.
- **Dressing as a bead, not flaps.** It sits closer to the patty's edge with
  short tongues, its rim is a full rounded bead, and it skips seam occlusion so
  it keeps its gloss.
- **A lower bottom bun** (1.5 → 1.3 cm). It had looked like a cake.

Things that made it *worse* and were removed: fine dark freckles and pinholes
in the crust albedo (they read as mould or a stipple) and mixing ketchup and
mayo streaks at high contrast (it looked like salmon).

## Textures I looked for

The brief was to match the real thing as closely as possible, so I first
looked for real scanned textures. Here's what's out there:

- **[ambientCG](https://ambientcg.com) (CC0):** bread-roll scans
  `3DBread001` (about 11 × 11 × 7 cm, the closest to a bun) and
  `3DBread013`, plus `FoodCrossSectionSet004` for the cut crumb. It has no
  ground-meat material.
- **Poly Haven:** nothing for burgers, bread or meat.
- **Sketchfab:** CC-BY burger models, e.g. by Myrtille and Limónarts3D. They
  need attribution.
- **textures.com, Poliigon, CGTrader, TurboSquid, Fab:** licences that don't
  allow redistributing the files in a public repo.

The build sandbox blocks all of these hosts, so everything here is
procedural. A good next step is to drop in the `3DBread001` albedo as the
crust's base colour and keep the procedural crumb, meat and dressing.

## Files

| File | What it does |
| --- | --- |
| `src/shapes.ts` | Lathe profiles and the CPU bends for the four parts |
| `src/food.ts` | The four procedural surfaces and the material patch |
| `src/noise.ts` | GLSL simplex / fBm / 3D Worley, and JS Perlin for the bends |
| `src/main.ts` | Scene, lights, shadow layers, camera framing, controls |
| `src/pipeline.ts` | The stage list (<kbd>P</kbd>) |
| `src/mobile.ts`, `src/mobile.css` | The phone dock (shared with other days) |
