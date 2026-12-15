# 2026-12-15 · Glitter Stickers

A pure white notebook page from the 90s, with glitter glued into the paper and
puffy silver and holographic stickers stuck all over it: an original unicorn,
rainbows, stars, a shooting star, a glitter heart, and a ransom-note headline
cut out of magazines in the middle. The pointer is a little lamp hovering over
the page. Move it and the glitter flashes, the foil throws rainbows, and a
sticker under the pointer lifts and shines. Everything is one WebGL2 canvas
(raw WebGL, no three.js) plus DOM for the headline. The sticker art is drawn
with Canvas 2D paths at load time, so there are no image files.

![Glitter Stickers](./preview.png)

```sh
bun install
bun run dev      # http://localhost:3000
bun run build    # static build in dist/
```

**Pointer** moves the lamp. **Drag** a sticker to move it (it comes to the
top), and press <kbd>R</kbd> to put them all back. <kbd>H</kbd> toggles the
controls and <kbd>P</kbd> the pipeline. On a **phone**, your finger is the
lamp, and tilting the phone moves your viewpoint, so the glitter and foil
shimmer as you tilt. (iOS asks for motion permission on the first tap.) With
no input, the lamp drifts on its own. URL switches: `?mute=holo,glint` turns
stages off, `?light=0.3,0.25` pins the lamp (fractions of the page), `?ui=0`
hides the panels, and `?still=1` draws one frame for screenshots.

## Observe

**Reference:** memory, plus the feel J. Law asked for: "hyperrealistic glitter
and shiny stickers, unicorn, rainbows, stars. Like it gives 90's teenage
notebook... magazine cutout-like font in the middle. Pure white background."
*(No photo saved here: image hosts are blocked in the build sandbox. A photo
of a real holographic sticker sheet next to loose craft glitter, saved as
`reference.jpg`, would be the one to compare against.)*

| # | What I noticed | Why it looks good | Recreated by |
| --- | --- | --- | --- |
| 1 | Glitter is **lots of tiny flat hexagons**, in three or so sizes, and it **clumps** where the glue was, with stray flakes everywhere else. | Even spacing reads as a printed pattern. Clumps say that someone made it by hand. | [Glitter flakes](#glitter-flakes-tilted-mirrors) |
| 2 | Most flakes look like **dull, dark specks of their colour**. Only a few **flash**, and which ones flash changes the moment you move. | A flake is a tiny flat mirror glued at a random angle, so it only lights up when it happens to point the light at your eye. That on/off is what "sparkle" means. | [Flash](#flash-a-very-narrow-highlight) |
| 3 | On white paper, the flashes you notice are **coloured**: pink flakes flash hot pink, and silver ones flash a rainbow. Cameras add **star-shaped glints**. | A white flash on white paper doesn't show, so colour carries the sparkle. The star burst is the cue for "brighter than the screen can show". | [Glints](#glints-on-white) |
| 4 | Stickers are **puffy**: a domed body, a firm bevel where the foil ends, and the outlines **pressed in**. | The bevels catch the window as thin bright edges. That's what makes it look like an object, not a print. | [Emboss](#emboss-a-height-map-from-the-artwork) |
| 5 | Silver foil is **a mirror of the room**, not grey. You see a bright window, darker walls, and your own head as a dark blob. | Metal is defined by what it reflects. A uniform grey with a highlight reads as plastic. | [Silver foil](#silver-foil-reflect-a-room-with-contrast) |
| 6 | Holographic foil is made of **tiles, each with its own rainbow**, and the rainbows **slide** as you or the light move. | It's a diffraction grating pressed into the foil in many directions, which is why the colour depends on the angle. | [Holographic](#holographic-a-diffraction-grating) |
| 7 | The colours **tint** the foil (a pink mane is pink metal), and the **white die-cut border** stays matte paper. | Transparent ink over foil was the 90s sticker look. The paper border frames the shine. | [Printing layers](#printing-layers-foil-tint-ink-border) |
| 8 | A **clear laminate** shows a soft highlight where the light is, and the sticker throws a **soft shadow** that lifts away when you peel it. | The gloss is the "reflects the mouse pointer" moment. The shadow is what glues the sticker to the page. | [Laminate and shadow](#laminate-and-shadow) |
| 9 | The headline is **every letter from a different magazine**: a different typeface, case, ink and paper, each one tilted and a bit off the baseline, with scissor-cut edges. | No two neighbours agree. That disagreement is the ransom-note look. | [Ransom-note headline](#ransom-note-headline) |

**Stage strip.** The same corner with stages muted (`?mute=` in the URL, or
click a node in the pipeline):

![Stages](./stages.jpg)

Muting **holographic** shows the plain silver sticker underneath, with the
tinted mane, gold horn and pink cheek printed over the foil. Muting **foil**
turns it into flat grey ink, which is how a cheap printed sticker looks.

## The build

### The page: one canvas, two programs

`src/main.ts` draws every frame in two steps:

1. **Glitter pass.** One full-screen triangle runs `GLITTER_FRAG` for every
   pixel of the page.
2. **Sticker passes.** For each sticker, back to front: a shadow quad, then
   the sticker quad with `STICKER_FRAG`. Stickers are blended with
   premultiplied alpha (`ONE, ONE_MINUS_SRC_ALPHA`).

Both programs share the same lighting, in CSS pixels with y down and z toward
the viewer:

- **The lamp** (`uLight`) hovers 240 px above the pointer. Lamp height is a
  slider: lower it for tight, local sparkle, and raise it to light the whole
  page.
- **The window** (`WIN`) is a fixed light from the upper left, so some flakes
  flash even when the pointer is away.
- **The eye** (`uEye`) sits far above the centre of the page, and leans a
  little with the lamp and the phone's tilt.

That lean is important. Glitter twinkles when *you* move, not only when the
light does: the half vector between light and eye changes everywhere, so a
different set of flakes lines up.

### Glitter flakes: tilted mirrors

`flakes()` in `src/shaders.glsl.ts` puts at most one flake in each cell of a
grid. A hash of the cell id decides whether the cell gets a flake, where in
the cell it sits, its radius, rotation, colour and tilt. Each pixel checks the
3×3 cells around it, so flakes can sit over cell borders. The shape is iq's
hexagon SDF, antialiased with a band one device pixel wide.

There are three layers: 3.6 px cells of dust, 7 px cells of regular glitter,
and 15 px cells of a few chunky flakes. A slow fBm "glue map" scales the
density, which gives the clumps and the stray flakes in between.

Each flake has a **normal** tilted at random inside a cone of about 30°
(`sqrt(rand)` keeps the cone evenly filled). The whole hexagon gets one
colour, because a flake is flat. When it's off-angle, it shows its own colour,
a little desaturated, times the room it reflects, minus a bit. That makes it a
darker metal speck. Flakes pointing at the window come out bright, and the
others go dark, so the specks vary even when nothing is flashing.

### Flash: a very narrow highlight

```glsl
I = 40. * pow(nh, 1400.) + 2.2 * pow(nh, 160.) + 10. * pow(nw, 1400.);
```

`nh` is `dot(N, H)` for the lamp, and `nw` is the same for the window. An
exponent of 1400 is a lobe about 2° wide, so only flakes whose normal is
within a couple of degrees of the half vector light up, at about 40 times
paper white. The second, wider lobe gives the "almost" flakes a gentler glow,
which keeps the sparkle from looking binary.

### Glints on white

Bright light on white paper is a problem: anything brighter than white gets
clipped to white, and you lose the flash. So:

- **Flashes are coloured.** A tinted flake flashes its own colour at full
  saturation. A silver flake flashes a rainbow colour picked from its normal,
  the way embossed craft glitter splits light. `finish()` keeps the hue of
  over-bright pixels instead of bleaching them, and only lets them go 60% of
  the way to white.
- **Glints are laid over the page**, not added to it. Bright flakes draw a
  4-point lens burst (two long rays, two short diagonals, and a small halo)
  in screen axes. The burst is collected as premultiplied colour plus
  coverage, and composited over the finished pixel, so it shows up on white.
  The rays shift hue along their length, like lens fringing.

### Emboss: a height map from the artwork

`src/art.ts` builds two textures for each sticker. The **height** in texture B
is:

- the whole shape (border included), blurred by about the border width, for
  the soft dome, plus
- the foil mask blurred a little, for a firm bevel where the foil meets the
  paper border, and where the ink lines cut into the foil, which presses them
  in.

The blur is three box passes, which is close to a Gaussian and doesn't need
`ctx.filter` (Safari doesn't support it). The fragment shader takes central
differences of the height, converts texels to CSS px, and builds a normal. It
rotates the normal by the sticker's rotation into screen space, then leans it
toward the pointer while the sticker is hovered.

### Silver foil: reflect a room with contrast

`env(R)` maps the reflected ray onto an imaginary ceiling (`R.xy / R.z`), and
returns a room with a soft bright window up and to the left, a strip light on
the right, two dim bands for a desk edge and a far wall, and a dark blob
straight overhead for the viewer's own head. The flat parts of a sticker
reflect the area around the head, and the bevels reflect the window, so the
edges flare. `uEnvShift` slides the whole room with the pointer or the tilt.
That's how far-away foil keeps changing as you move, the way it does when you
turn a real sticker sheet.

On top of that is the lamp's hotspot, `7 · pow(nh, 260) + 0.9 · pow(nh, 28)`.
It's a sharp core with a soft skirt, and it sits right under the pointer.

### Holographic: a diffraction grating

A grating with grooves along direction `g` sends each wavelength out at a
different angle. The angle depends on the light and eye directions projected
onto the surface along `g`:

```glsl
vec2 tang = (L + V - N * (dot(L, N) + dot(V, N))).xy;   // tangential parts
float u = dot(tang, g);
vec3 rainbow = spectral(u * 2.4 + phase);
```

Change `L` (move the pointer) or `V` (tilt the phone) and `u` changes, so the
rainbow slides across. The patterns differ only in how they choose `g`:

- **Prism mosaic** (unicorn, stars, shooting star): 13 px triangles, each with
  its own grating angle and phase. This is the classic "prism" foil, where
  neighbouring tiles disagree.
- **Rings** (pink star): `g` points away from the centre, so the colour wheels
  around it.
- **Brushed** (rainbows, gold star, twinkles): one direction, used faintly.
- **Glitter** (heart, silver star): the same `flakes()` as the page, smaller,
  on top of the sticker's normal.

Away from the hotspot, the rainbow is mixed toward the foil's own brightness
(pastel), and it saturates where the light is diffracted straight back at you.

### Printing layers: foil, tint, ink, border

Each sticker in `src/art.ts` is a print job made of SVG path strings in a
small design box, rasterized with `Path2D`:

- `foil` is where the metal is.
- `tints` are transparent inks. They are multiplied over the foil, so the mane
  is pink, lilac, blue, mint and gold *metal*.
- `lines` are opaque ink. They cut the foil away, so they're matte and pressed
  in.
- `border` grows every foil path with a fat round-joined stroke, which gives
  the white die-cut margin.

Texture A holds the colour plus the shape's alpha. Texture B holds height,
foil coverage, and the blurred shape for the shadow. A quarter-resolution
copy of the mask stays on the CPU for hit-testing, so hovering and dragging
follow the real outline, not the rectangle.

The unicorn is an original drawing: a head-and-neck profile with a curly mane,
a closed eye with lashes, a blush and a spiral horn.

### Laminate and shadow

The clear coat adds `0.9 · pow(nh, 140) + 0.14 · pow(nh, 14)` in white over
everything, paper border included, plus Schlick Fresnel at grazing angles.
This is the soft "reflects the pointer" highlight that slides over the
sticker as you hover it.

The shadow is the blurred shape from texture B, drawn in black at about 20%,
and offset *away from the lamp*. While a sticker is hovered, it lifts (10 px
toward the viewer, 4% larger), and its shadow moves further out and gets a
little lighter.

### Ransom-note headline

`src/headline.ts` builds the headline from DOM spans. Each letter gets a
"look" picked from twelve magazine styles (typeface, ink, paper, case), never
the same look twice in a row. Some looks print a halftone dot pattern on the
paper with a `radial-gradient`. Each scrap then gets:

- a random **tilt** of ±8° and a baseline offset,
- a **scissor-cut** `clip-path` polygon: corners pulled in at random, and a few
  nicks along each edge,
- **paper grain** from an SVG `feTurbulence` multiplied over it, and
- a **glue shadow**: two `drop-shadow`s on the wrapper (the clip-path would cut
  a `box-shadow` off), one tight and one soft.

A seeded random generator keeps the layout the same on every visit. The fonts
(Anton, Abril Fatface, Alfa Slab One, Archivo Black, Courier Prime, Lobster,
Playfair Display, Shrikhand) come from Fontsource and are bundled into the
CSS, so they don't depend on a font CDN.

### Phone

- The canvas has `touch-action: none` and listens to `pointer*` events, so a
  finger drags the lamp (or a sticker).
- `deviceorientation` sets `tilt`, relative to how the phone was held at
  first. Tilt moves the eye and the room reflection, and also moves the lamp
  while no finger is down. On iOS the permission prompt is requested from the
  first tap.
- An upright phone gets its own sticker layout around the headline. The
  controls and pipeline are behind the usual **Pipeline / Controls** dock
  (`src/mobile.ts`).
- The device pixel ratio is capped at 2, which keeps the glitter pass cheap
  enough for a phone GPU.
