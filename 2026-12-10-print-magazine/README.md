# 2026-12-10 · Print Magazine

![Print magazine spread preview](./preview.png)

A two-page travel feature on Batanes, laid out like a magazine spread and
**printed** in the browser: images are separated into CMYK and halftoned,
every ink is offset a little like a press that's slightly out of register,
and it all sits on grainy paper with ink soaking into it. No WebGL. It's
CSS for layout and paper, SVG filters for ink behaviour, and one Canvas 2D
loop for the halftone.

```sh
bun install
bun run dev        # dev server with hot reload, prints a localhost URL
bun run build      # static build into ./dist
```

The panel in the corner (<kbd>H</kbd> hides it) lets you switch presses,
screens and dot size, push the misregistration, pull individual plates and
toggle each layer. <kbd>G</kbd> shows the column and baseline grid, and
<kbd>P</kbd> toggles the pipeline node graph on the left. Every
control also works as a URL parameter, e.g. `?press=riso&mis=3&panel=0&pipeline=0`.

| Offset CMYK, AM screen (C 15°, M 75°, Y 0°, K 45°) | Risograph, FM grain |
| --- | --- |
| ![Rosette close-up](./detail-rosette.jpg) | ![Riso close-up](./detail-riso.jpg) |

## The pipeline as a node graph

![Pipeline node graph](./detail-pipeline.jpg)

The left panel draws the whole process the way Blender's shader editor
would: inputs on the left, converters in the middle, the output on the
right, and each socket coloured by the kind of data it carries (yellow for
colour, grey for a single value, ink colours for each plate). It's a live
mirror of the real pipeline, not a separate renderer:

- **Values** (UCR, screen type and ruling, angles, misregistration, press)
  come from the same state the controls write.
- **Previews** are crops of the actual plate canvases, so you can see each
  plate's dots at its own angle and how they combine in the Overprint node.
- **Muting** works like Blender's <kbd>M</kbd>: click a Screen, Ink Bleed or
  Paper node to switch that stage off. Its header gets struck through and
  its links turn red and dashed.

Reading it left to right is the whole entry in one picture: an RGB
original is **separated** into four coverage maps, each map is **screened**
into dots, the dots are inked and **overprinted** with multiply (offset by
the misregistration), and the result goes through **ink bleed** and **paper**
before it reaches the page.

## File tour

| File | What it does |
| --- | --- |
| `index.html` | The spread's content and structure, the press sheet, SVG ink filters, the control panel |
| `src/style.css` | Ink variables, the editorial grid and type scale, paper grain, blend modes, printer's marks |
| `src/halftone.ts` | CMYK separation with under colour removal, threshold-array AM screen, FM screen |
| `src/pipeline.ts` | The Blender-style node graph panel: nodes, socket links, live values, plate previews, muting |
| `src/art.ts` | The "photos": continuous-tone illustrations painted with Canvas 2D |
| `src/main.ts` | Renders each plate to its own canvas, builds multi-ink type and printer's marks, wires the controls |

## Decomposing the look

Following the "observe → explain the cause → pick the stage" routine from the
top-level README. Looking at scans of printed magazines:

| What you see | Physical cause | Technique | Stage |
| --- | --- | --- | --- |
| Rosettes of coloured dots in photos | Each ink is printed as a grid of dots, each grid at its own angle | Separation + AM halftone screen | Canvas, per pixel |
| Colour fringes on type and edges | Plates are printed one after another and never line up exactly | Offset each ink layer | CSS `transform` |
| Colours mix where they overlap | Ink is transparent, so it filters the light like stacked gels | `mix-blend-mode: multiply` | CSS |
| Dots and letters are soft and fat | Wet ink spreads into the paper fibres (dot gain) | Displace + blur + re-threshold | SVG filter |
| Tooth, fibres, speckles in solids | Paper isn't flat or uniformly absorbent | `feTurbulence` noise over everything | SVG in CSS backgrounds |
| Strong structure: columns, drop cap, pull quote | Editorial design | Grid, modular type scale, baseline rhythm | CSS layout |

## Concepts

### 1. Separation: RGB light → CMYK ink

A screen *adds* light; a page *subtracts* it. Each process ink absorbs one
primary of the light hitting the page: **cyan absorbs red, magenta absorbs
green, yellow absorbs blue**. So the naive separation is just "how much of
each primary is missing":

```ts
c = 1 - r;  m = 1 - g;  y = 1 - b;
```

**Under colour removal (UCR).** Wherever all three inks overlap, the shared
part is grey. Printers replace it with black (K = "key") because one black
ink is cheaper, dries faster and gives a deeper, more neutral dark than
three coloured inks soaking the paper. `separate()` moves 85% of
`min(c, m, y)` to the K plate. Set it to 100% and you get full *grey
component replacement* (GCR). Real separations use ICC profiles measured on
a specific press and paper, which is why the same file prints differently
on newsprint and on coated stock.

### 2. Screening: ink or no ink, per spot

A press can't print "37% cyan": a spot on the plate either takes ink or it
doesn't. A **halftone screen** fakes the grey level by printing a *pattern*
whose inked area is 37%.

`screenPlate()` does what a RIP (raster image processor) does with a
**threshold array**:

1. A **spot function** scores every position in one halftone cell. The
   classic Euclidean spot makes round dots in the highlights, a checkerboard
   at 50% and round holes in the shadows.
2. Sorting the positions by score turns scores into **ranks** 0..1. That's
   what makes it *area-correct*: "ink everything with a threshold below
   0.37" covers exactly 37% of the cell, whatever the dot's shape.
3. For each pixel, rotate its coordinates into the plate's screen grid, take
   the fractional part to know where it sits inside its cell, and compare
   the plate's coverage at that pixel against the threshold there.

That's `step(threshold, coverage)` in shader terms, and the same idea as
ordered dithering with a Bayer matrix. The only difference is the shape of
the threshold tile.

**Screen angles.** If two plates used the same grid, their dots would land
on top of each other and any small shift would shift the colour. Rotating
them apart makes them interleave instead. C, M and K sit 30° apart (15°, 75°,
45°) because that's the largest spacing three grids with 90° symmetry can
have, and that gives the small, regular **rosette** you see in the close-up.
Other combinations beat against each other in a visible wave pattern called
**moiré**. Yellow is the lightest ink, so it gets the leftover 0° where its
moiré is least noticeable.

**AM vs FM.** The dot grid above is *amplitude modulated*: the spacing is
fixed and the dot size carries the tone. *Frequency modulated* (stochastic)
screens fix the grain size and scatter more or fewer grains at random, with
no grid and no moiré. The FM mode uses a hashed white-noise threshold per
grain. Risographs and inkjets print this way, and that's where the
speckled riso texture comes from.

**Screen ruling.** "Dot pitch" is the cell size in CSS px. Magazines use
around 150 lpi (lines per inch), far too fine to see. The default here is
~24 lpi on a 96 dpi screen so the dots read as texture.

### 3. Overprint = multiply

Each plate is its own `<canvas>`, filled with the ink colour where the
screen says "ink". They are stacked with `mix-blend-mode: multiply`.
Multiply is a fair model of transparent ink: each layer passes a fraction
of each channel of the light below it, so cyan × yellow = green and
cyan × magenta = blue, the same way process ink mixes on paper. The colour
bar in the sheet margin shows the two- and three-ink overprints.

`isolation: isolate` on the sheet keeps the blending inside the sheet, so
ink multiplies with the paper and not with the dark desk behind it.

Type uses the same trick: `[data-inks="m y"]` builds one absolutely
positioned copy of the text per ink, so the red headline is really magenta
+ yellow printed on top of each other. The original element stays in the
flow, transparent, so the layout and text selection still work.

### 4. Misregistration

On a press each colour is printed by a different unit, with the sheet
moving between them. Small shifts and paper stretch mean the plates rarely
line up exactly. Black is the **key** plate the others are registered to,
which is where "K" comes from.

Because every plate is a separate element, misregistration is just a
`transform: translate()` per ink, driven by four pairs of CSS variables
(`--mis-c-x`, …). The slider moves them without re-rendering anything. The
effect is strongest where the paper colour comes from *no* ink: the
**knocked-out** BATANES title is painted white into the source art, so every
plate leaves a hole there, and when the holes don't line up you get
coloured fringes. The registration targets and crop marks in the margins
are printed in "registration colour" (all four plates) for exactly this
reason: pressmen look at them to see which plate is off.

Risograph drums register much more loosely than an offset press, so riso
mode doubles the drift.

### 5. Ink spread (dot gain), with SVG filters

Wet ink wicks into paper fibres, so printed dots grow and lose their
perfect edges. `#ink-bleed` in `index.html` does that in four steps:

1. `feTurbulence` makes a noise field, like the paper's fibres.
2. `feDisplacementMap` pushes the plate's pixels around by that noise, which
   gives ragged edges.
3. `feGaussianBlur` softens the plate, letting ink "spread".
4. `feComponentTransfer` with a steep alpha slope re-thresholds the blur back
   into crisp-ish shapes. A negative intercept chooses where the edge lands,
   and that controls how much the dots grow.

Blur-then-threshold is a standard trick to grow and smooth shapes. It's the
same idea as the "gooey" metaball effect. The headline gets a lighter
version (`#type-bleed`), and body text gets a 0.35px `text-shadow` in its own
colour for a hint of gain without hurting legibility.

### 6. Paper

- **Base:** a warm off-white (`--paper`), never `#fff`.
- **Tooth and fibres:** two SVG `feTurbulence` tiles inlined as data-URI
  backgrounds: fine high-frequency noise for the surface, and
  `baseFrequency=".004 .06"` (different x and y) for long horizontal fibres.
  `feColorMatrix` remaps the noise into a narrow light range. The layer sits
  *above* the ink with multiply, because the paper's texture shows through
  transparent ink too.
- **Ink dropout:** a third noise tile, thresholded hard in the colour matrix's
  alpha row, painted in paper colour. Invisible on bare paper, it shows up
  as tiny unprinted specks inside solids, like fibres that didn't take ink.

`stitchTiles="stitch"` makes the noise tile seamlessly when it repeats.

### 7. The editorial grid

The right page is plain CSS, built the way a magazine designer would set it
up:

- **Fixed format.** The spread is two 680×880 px pages (US letter
  proportions) on a larger press sheet. The whole stage is scaled to fit the
  window with `transform: scale()`, so the layout behaves like paper
  instead of reflowing like a website.
- **Modular type scale.** Every size is the 10.5px body size times a power
  of 1.333 (a "perfect fourth"): 14, 18.7, 24.9, 33.2, 44.2, 59. A ratio
  keeps the sizes looking like they belong together.
- **Baseline rhythm.** Body leading is 15px and vertical spacing is in
  multiples of it. Press <kbd>G</kbd> to see the baseline grid.
- **Columns.** `columns: 3` with `column-rule` hairlines, justified text with
  `hyphens: auto`. Narrow justified columns need hyphenation or they get
  big gaps between words ("rivers").
- **Pull quote.** `column-span: all` breaks the columns and restarts them
  below the quote, the classic magazine move.
- **Drop cap.** A floated letter three lines tall. CSS now has
  `initial-letter: 3`, which does the alignment for you. A float is used
  here so the letter can carry its own misregistered ink copies.
- **Text wrapping a circle.** `shape-outside: circle(50%)` on the floated
  inset makes the deck wrap the round image instead of its square box.
- **Furniture.** Running head, kicker, deck, byline, folios (page numbers)
  and an end mark (■) all make it read as a magazine before you read a word.

### 8. Riso mode

A risograph is a stencil duplicator that prints one spot colour per drum. It
uses real fluorescent and pastel inks that CMYK can't reproduce, has loose
registration and a grainy screen. Switching to it only changes inputs: the
ink variables (Riso Blue, Fluorescent Pink, Yellow, plus Federal Blue for
text), no black plate and no UCR, the FM screen, and more drift. The pipeline
is the same, which is the point: **a separation is just "how much of each
ink", and the look is mostly which inks you load.**

## Performance notes

The halftone is a per-pixel loop in TypeScript on the main thread (about
2.5M pixels × 4 plates for the opener at 2× resolution). It only runs when
something that changes the dots changes. Misregistration and plate toggles
are CSS-only and instant. If this ever needed to animate, the same loop
would move almost line for line into a fragment shader.

The Batanes copy was written for this exercise. Check current travel info
before you go.
