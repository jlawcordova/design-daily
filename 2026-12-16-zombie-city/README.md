# 2026-12-16 · Zombie City

![Zombie City preview](./preview.png)

A New York intersection a few months after the end of the world, built as
**isometric voxel pixel art with 3D lighting**, the same recipe as
[Day 1's voxel island](../2026-12-09-voxel-island). A ruined glass tower,
brownstones with water towers and fire escapes, a half-collapsed brick
walk-up, an overgrown park, a subway tunnel in the cutaway, wrecked cabs
and a crashed city bus with one survivor on the roof. Walkers shamble
through the streets towards anyone they can smell.

**Tap the street** and the survivor throws a road flare there; every walker
nearby turns and follows the light. **Drag** to pan, **scroll or pinch** to
zoom in on the horde.

![The horde following a flare](./horde.jpg)

```sh
bun install
bun run dev        # dev server with hot reload
bun run build      # static build into ./dist
```

URL switches: `?px=2` … `?px=6` sets the art-pixel size, `?zoom=2.5` the
starting zoom, `?mute=light,shadow,outline,fog,grade,fx` turns stages off,
`?style=noir|sketch|comic` picks a style, `?flare=30,20` throws a flare a second in, `?still=8` renders one frame after
8 simulated seconds (for screenshots).

## Observe

**Reference.** Day 1's island ([`preview.png`](../2026-12-09-voxel-island/preview.png))
for the rendering style. For mood, post-apocalyptic zombie films and TV in
general: shambling walkers, abandoned traffic, cities going green. Everything
here is an original design: no characters, logos or scenes from any of them.

| # | What I noticed | Why it looks good | Recreated by |
| --- | --- | --- | --- |
| 1 | Every surface is made of visible cubes, and the art pixel is bigger than a screen pixel | It reads as a handmade toy diorama, not a render | [Voxel builder](#1-a-sparse-voxel-builder), [low-res stage](#2-the-day-1-stage) |
| 2 | Each face is one flat tone: lit, half-lit or shade | Pixel artists shade with three values, not gradients | [Toon bands + hard shadows](#2-the-day-1-stage) |
| 3 | One-pixel dark rims round every object, light rims on top edges | Separates a crowded scene into readable shapes | [Outline pass](#2-the-day-1-stage) |
| 4 | Abandoned cities are mostly *repetition broken by damage*: window grids with panes missing, rows of brownstones with one lit window | The grid says "city"; the breaks say "something happened" | [Buildings](#3-a-new-york-block-from-a-few-rules) |
| 5 | Nature takes back the edges first: vines up the shaded walls, weeds in the asphalt cracks, grass on the roof | It tells you how long it has been, with no text | [Overgrowth](#4-overgrowth-and-decay) |
| 6 | Cars aren't parked, they're *left*: skewed across lanes, one flipped, one burnt to the frame | Frozen panic, the moment everyone ran | [Wrecks](#5-wrecks) |
| 7 | Walkers shuffle: hunched, arms out, one leg dragging, and they never quite walk straight | The rhythm is what makes them read as zombies at 20 pixels tall | [Walkers](#6-walkers-as-4-frame-sprites) |
| 8 | Haze sits low in the streets; the rooftops stay clear | Gives height and depth to a small block | [Street mist](#7-post-street-mist-grade-sky) |
| 9 | Colour is drained and slightly sick-green, except fire and the last lights | Your eye goes straight to the warm spots | [Grade](#7-post-street-mist-grade-sky), [fire](#8-fire-smoke-ash-flare) |

![Stage strip](./stages.jpg)

Muting proves it: `?mute=light,shadow,outline,fog,grade,fx` gives panel 1,
then each stage switched back on adds one row of the table.

## File tour

| File | What it does |
| --- | --- |
| `src/stage.ts` | Day 1's stage, grown: renderer, iso camera, toon lights, pan / zoom / tap, `?mute=` |
| `src/pixelPass.ts` | Low-res render targets, outlines (Day 1) + street mist, grade, dusk sky + skyline |
| `src/voxels.ts` | Sparse voxel grid you paint into, baked to one culled `InstancedMesh` |
| `src/city.ts` | The block: base slab and subway tunnel, the four lots, street furniture, road paint, the walkable grid |
| `src/vehicles.ts` | Sedan, cab, police car and bus as ⅓-unit voxel models, with rust / burn damage |
| `src/walkers.ts` | Box-rigged walkers with a 4-frame shamble, their steering, and the survivor |
| `src/fx.ts` | Fire, smoke, ash and the road flare, all stepped |
| `src/mode.ts` | `?style=`: the four styles; `ink()` greys every colour except pure-red blood |
| `src/main.ts` | Puts it together: places wrecks, throws flares, runs the loop |
| `src/palette.ts`, `src/noise.ts` | TodayLand palette and seeded value noise, copied from Day 1 |

## Concepts

### 1. A sparse voxel builder

Day 1 built its island from a heightmap. A city has overhangs, holes and
hollow rooms, so `Voxels` is a `Map` from `"x,y,z"` to a colour that you
paint into with `set`, `box` (with a per-cell colour function) and `carve`.

`build(material, size)` bakes it to **one `InstancedMesh`** and skips every
voxel whose six neighbours are all filled: no camera can ever see it. The
solid 40 × 40 × 8 base slab is 12,800 cells, but only its shell is drawn.
Each surviving voxel gets a tiny lightness jitter from a stable hash of its
cell, the way a pixel artist breaks up a flat fill.

Three builders at three scales share the scene:

* **1-unit** (≈ 1 m): base, buildings, rubble.
* **½-unit**: curbs, fire escapes, railings, lamps, trees, water towers.
* **⅓-unit**: vehicles, so a sedan is 13 × 6 × 5 voxels.

Mixing sizes is what Day 1's alchemist page did too: the art pixel stays the
same size on screen, so the eye reads fine voxels as "detail", not "a
different style".

### 2. The Day 1 stage

Unchanged ideas, explained in full in [Day 1](../2026-12-09-voxel-island#concepts):
render at `window / px` with `antialias: false`, upscale with
`image-rendering: pixelated`; a true isometric `OrthographicCamera`; a 3-texel
`gradientMap` so `MeshToonMaterial` snaps lighting into three bands;
`BasicShadowMap` for hard shadow edges; and a post pass that darkens
silhouettes (depth edges) and brightens convex creases (normal edges).

New here: `toon(colour)` caches one material per colour, because the walkers
are a few hundred little boxes and each colour should be one shader program.

### 3. A New York block from a few rules

Most of a city is a grid with exceptions, so each building is a loop with a
rule per cell:

* **Glass tower.** Every third column is a mullion, every third row a
  spandrel, the rest glass. A hash picks *which* glass: whole panes mirror
  the sky (blue tones), smashed ones show the black interior. The roofline is
  `height − fBm(x, z)`, so the crown is ragged, and two noisy ellipsoids
  carve blast holes that expose the floor slabs inside.
* **Brownstones.** Two windows per floor with pale lintels, a cornice, a stoop
  of three steps, a torn awning over a boarded shop, a lit window on the third
  floor. Wooden water towers on the roofs are voxelised cylinders
  (`hypot(x, z) < r`) with hoops every third row.
* **Brick walk-up, half collapsed.** The roof height falls off towards the
  front corner, and inside it is hollow with a wooden floor every four rows.
  Where the corner came down, the floors end in ragged edges, so you look
  into the rooms like a doll's house. The rubble spills onto the sidewalk.
* **Park + subway.** Fence, benches, lumpy-blob trees, a stair well with two
  green globe lamps, and the tunnel itself cut open at the edge of the slab,
  with a stalled train inside.

The camera looks from +x +y +z, so the tallest building sits in the *back*
lot and the front lot is the low park: nothing tall ever hides the street.

### 4. Overgrowth and decay

* **Cracks** are where an fBm field crosses 0.5 (`|fbm − 0.5| < 0.025`), which
  draws thin, wandering lines; the widest get weeds.
* **Vines** are columns of random height (fBm along the wall) that recolour
  existing wall voxels green, skipping a quarter at random so they look
  tangled.
* **Rust** on cars is `rust > hash × 1.6`, so a higher rust value eats more
  of the paint in a stable, speckled pattern. **Burnt** swaps paint for
  black, charcoal and brown.

### 5. Wrecks

Each vehicle is built along +x, centred, wheels on y = 0. Placing one is a
position and a yaw, plus a roll of π for the flipped one. Their footprint is
rasterised into the **walkable grid** (40 × 40 bytes) with the same rotation,
so walkers bump into cars, buildings, rubble and the barricade. The
barricade has a gap: they find it.

### 6. Walkers as 4-frame sprites

A walker is boxes on pivots: hips → legs, hips → torso → head and arms.
Nothing is skinned, and nothing moves smoothly:

* **The walk cycle has 4 frames**, picked by `floor(distance walked × rate) mod 4`.
  Tying the frame to *distance* instead of time keeps the feet planted.
* **Facing snaps to 16 directions**, as a sprite game would only draw so many.
* **Three gaits**: shambling (arms forward, hunched), dragging (one leg trails,
  one arm limp) and crawling (torso flat, pulling with the arms).
* **Steering** is deliberately dumb: aim at a goal with a capped turn rate plus
  a lazy sine sway, shove off neighbours closer than 0.9, and if the next
  cell is blocked try sliding along one axis, otherwise turn around. No path
  finding; bumping into things is in character.
* **Goals**: an active flare within 26 units beats the survivor within 13,
  which beats a slowly re-rolled wander point. Close to the bus they stop,
  look up and reach, arms flailing on a 4 fps beat; the survivor turns to
  the nearest one and swings the bat.

### 7. Post: street mist, grade, sky

All in `pixelPass.ts`, after the outlines:

* **Street mist by height.** The shader rebuilds each pixel's world position
  from the depth buffer with the inverse view-projection matrix, then fogs by
  *height* (`1 − y / 2.2`), so haze pools in the street and the rooftops stay
  sharp. The amount is snapped to 3 bands and **Bayer-dithered**: a 4 × 4
  threshold matrix turns the steps into a stable checker pattern, which is how
  pixel art does gradients.
* **Grade.** Mix towards luma × a sick-green tint: drains the saturation, so
  fire and lamps are the only warm, saturated things on screen.
* **Sky.** Where depth is 1 (nothing drawn), a banded dusk sky and two rows of
  distant skyline, hashed per column in art pixels with a few lit windows and
  the odd spire. It is screen-space, so it stays put while you pan, like a
  painted backdrop.

### 8. Fire, smoke, ash, flare

Instanced boxes, all stepped. Flames re-roll at 8 fps (heights from a seeded
random per frame, colours yellow → red by height) with a point light whose
intensity jumps with them. Smoke puffs rise, grow and darken over 6 s and
recycle. Ash drifts down over the whole block. Positions are snapped to a
⅙ grid so nothing slides by sub-pixel amounts. The flare flies on a sine
arc, then sputters red light with sparks.

## Styles

The caption's **style** switch (or `?style=`) picks one of four looks. Colour
is the original; the other three are black and white with **red only for
blood and for the flare's light**, and they trade some cubes for round
shapes: sphere heads and capsule limbs on the walkers, sphere-cluster tree
crowns, cylinder-and-cone water towers, round smoke, a cylinder fire barrel
and a full moon.

| `?style=` | Look | How |
| --- | --- | --- |
| *(none)* | Colour pixel art | As above |
| `noir` | Black-and-white pixel art | Grey snapped to 6 flat ink tones at 3× pixels, banded vignette |
| `sketch` | Charcoal sketch, war-diary mood | Full resolution. Paper grain, a grey wash, then hatching that adds a stroke direction per step darker (diagonal → cross → horizontal), wobbled by noise; contour lines sampled through the same wobble |
| `comic` | Inked comic page | Full resolution. Three inks: solid black shadows, 45° halftone dots for midtones, bare paper for lights, 2 px black contours; red prints as its own plate (solid for blood, a red dot screen where the flare glows) |

The sketch and comic styles are only loosely inspired by charcoal-drawn war
games and black-and-white horror comics: nothing is copied from either.

![Noir](./noir.png)

![Charcoal sketch](./style-sketch.jpg)

![Comic](./style-comic.jpg)

![Noir close-up with a flare](./noir-horde.jpg)

How the one-colour trick works, for all three (`src/mode.ts` + the end of `pixelPass.ts`):

1. **Everything goes through `ink()`.** In the black-and-white styles it turns any colour into
   its grey (sRGB luma), *except* `BLOOD`, which becomes pure red `(1, 0, 0)`.
   Voxel colours, toon materials, lights, fire and sky all pass through it.
2. **Lighting can't un-red blood.** Light multiplies albedo, so a pure-red
   surface has zero green and blue under any light. A grey surface only picks
   up "redness" where red light falls on it, and the flare's point light is
   the one red light in the scene.
3. **The post pass splits it back out.** `red = r − max(g, b)` is exactly
   blood + flare light. The rest becomes grey and goes through the style
   (ink tones, hatching or halftone), then `red` is painted back in one red
   ink, so the flare's glow falls off in bands, strokes or dots.

Blood is in both modes (pools, a drag trail, stains, bloody hands, the tip of
the bat); in colour mode it is dark wine and sits in the background, in the
black-and-white styles it is the first thing you see.

![Noir on a phone](./noir-phone.jpg)

## Mobile

There are no panels, so there's no dock: on a small screen the art pixel
drops to 2×, the city fits the width when the phone is upright, and the
canvas handles `pointer*` events with `touch-action: none` so a drag pans,
a pinch zooms and a tap throws a flare.

![Phone view](./phone.jpg)

## Things to try

* Raise the walker count in `main.ts` (`createWalkers(..., 34, ...)`) until the
  intersection is a sea of heads.
* Change `uMistTop` and watch the mist climb the buildings.
* Swap the 4-frame cycle for 2 frames, then 8, and see which reads most like
  a sprite.
* Give the walkers real path-finding (A* on the walkable grid, as in
  [Farm Tactics](../2026-12-09-farm-tactics)) and notice that it makes them
  look *less* like zombies.
