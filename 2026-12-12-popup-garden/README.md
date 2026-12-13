# 2026-12-12 · Pop-up Garden

A pop-up book you can flip through in 3D. Four spreads tell a garden from
bare earth to harvest: a raised plot, seeds in rows, carrots, and a bean
trellis. Every piece is a rigid slab of thick card on a hinge, and it rises
because the page you're turning pulls on it. Nothing is keyframed.

![Pop-up Garden](./preview.png)

```sh
bun install
bun run dev      # http://localhost:3000
bun run build    # static build in dist/
```

Drag a page to turn it slowly and watch the mechanisms work. Click a page,
use the ‹ › buttons or press the arrow keys to turn a whole page. <kbd>P</kbd>
toggles the pipeline graph, <kbd>H</kbd> the controls, and <kbd>Space</kbd>
auto-flips. Drag the table to orbit.

There are two books on the shelf (top right, or above the page buttons on a
phone): **The Little Garden** and **Pip the Helper Robot**, a bedtime pop-up
book for kids. See [Book two](#book-two-pip-the-helper-robot).
`?book=robot` opens straight to it.

## Observe

**Reference:** movable books by paper engineers like Robert Sabuda, Matthew
Reinhart and David A. Carter (*One Red Dot*, *Alice's Adventures in
Wonderland*), and the general idea on
[Wikipedia: Pop-up book](https://en.wikipedia.org/wiki/Pop-up_book).
*(Photo to come: image hosts are blocked in the build sandbox. Save one here
as `reference.png` and link it in this spot.)*

What makes a pop-up read as a pop-up, and why it looks good:

| # | What I noticed | Why it looks good | Recreated by |
| --- | --- | --- | --- |
| 1 | Pieces **rise as the page opens** and lie flat again as it closes, all at once and in step with the page. | Cause and effect you can feel: your hand opens the book and the scene stands up. Animation alone can't fake that link. | [Kinematics](#kinematics-one-number-drives-everything) |
| 2 | Most pieces are **folded down the middle**, and the two halves splay into a V. | The fold gives the card stiffness and two faces at different angles, so even a flat picture catches light like a solid. | [V-fold](#the-v-fold) |
| 3 | Some things **float on a level platform** above the page (tables, beds, steps). | A second ground plane is the cheapest way to add a layer of depth. | [Parallel fold](#the-parallel-fold) |
| 4 | Pieces **lean back while the page is half open** and only stand straight at the very end. | The motion has a little delay and a snap, which is more alive than a linear rise. | [V-fold maths](#the-v-fold) (ψ isn't linear in φ) |
| 5 | The card is **thick**. Every cut edge shows a pale strip of the core, and the pages are boards with a **grey core** between printed skins. | The bright edge outlines each piece and says "this was cut from something", which flat art never can. | [Die-cut card](#die-cut-card-giving-paper-a-thickness), [board edges](#board-pages-and-the-spine-fan) |
| 6 | The paper has **tooth**: a faint mottle and fibres that catch a low light. | It reads as a material, not as a printout on glass. | [Paper grain](#paper-grain) |
| 7 | **Holes** cut through a piece (lattice, windows) show the scene behind. | Layers seen through other layers are what make a pop-up feel deep. | [Die-cut card](#die-cut-card-giving-paper-a-thickness) (rings with holes) |
| 8 | The art is **painted**: gouache colour with brush marks, darker rims where paint pooled, a loose pencil line. | Hand-made marks match the hand-made object. | [Print](#print-the-gouache-kit) |
| 9 | **Soft cast shadows** and dark creases, the pieces darkening the page under them. | Shadows are most of the depth cue in a pop-up; without them it looks like stickers. | [Light, shadows and AO](#light-shadows-and-ao) |
| 10 | Pages **meet at the spine** and fan apart at the fore-edge; the closed book is a little wedge. | It's how a real bound book sits, and the stacked edges show it has many pages. | [Board pages](#board-pages-and-the-spine-fan) |

**Stage strip.** The same frame with stages muted one at a time (`?mute=`
in the URL, or click a node in the graph):

![Stages](./stages.jpg)

Muting **Kinematics** is the most telling: the pieces freeze in their
flat-open pose, so the turning page cuts straight through them and the next
spread's trellis pokes out from under the leaf. **Print** off gives the
"white dummy", which is how paper engineers prototype: plain card, form only.

## The build

```
leaf angles θ ─► spread angle φ ─► fold solvers ─► rigid bases ─► die-cut card meshes
                                                                         │
                     gouache canvases ─► paper material (grain, bump) ◄──┘
                                                │
                           key light + shadow map ─► GTAO ─► vignette ─► screen
```

1. **Leaves.** The book is a stack of rigid boards hinged on the spine
   (`book.ts`). A page turn is one number per leaf, `t ∈ [0, 1]`, tweened or
   written by your drag.
2. **Spread angle.** Each spread sits between two leaves. Its opening angle is
   just the difference of their angles: φ = θ_left − θ_right.
3. **Fold solvers.** `folds.ts` turns φ into an origin and two axes for every
   rigid half of every piece. That's the whole pop-up.
4. **Card.** `card.ts` cuts outlines into thick slabs once; the solver only
   moves them.
5. **Paper.** `paper.ts` patches `MeshStandardMaterial` with triplanar fibre
   grain and a bump.
6. **Light.** A low warm key with a shadow map, GTAO for the creases, a soft
   vignette.

## The pipeline as a node graph

Press <kbd>P</kbd>. Same Blender-style panel as Days 2 and 3, rewired for
this pipeline. It shows live values: the leaf being turned, φ with a little
cross-section of the spread (pages, bisector and the parallel fold's
parallelogram), and the V-fold solver's α, β and the crease angle ψ it just
solved for. Click a node to mute its stage.

## Concepts

### Kinematics: one number drives everything

A pop-up has no motors. Every piece is glued to the pages, and the card
can't stretch, so once you know how far the book is open, the position of
every piece is *forced*. That makes a pop-up a **linkage**, the same kind of
problem as a robot arm or a car's suspension: rigid bodies connected by
hinges, with one input.

So the code never animates a piece. Each frame it reads φ and solves for
each piece's pose. A piece that crosses a fold is two rigid halves hinged on
that fold, and each half only needs a **basis**: an origin `o` and two unit
vectors `x`, `y` that say where the card's own flat design coordinates
`(u, v)` land in 3D. In Three.js that's one `matrix.makeBasis(x, y, x×y)`
per half, with `matrixAutoUpdate = false`, so the meshes never change.

Everything is worked out in a **spread frame**: the gutter is the z axis,
the reader is at +z, and +y bisects the two pages. Then the right page points
along `r̂ = (sin φ/2, cos φ/2, 0)` and the left along `l̂ = (−sin φ/2, cos φ/2, 0)`,
and a single rotation about the spine puts the whole rig where the pages are.

### The V-fold

A card folded in half along a crease `c`, its two bottom edges glued to the
pages along lines that leave the gutter at angle **α** from the spine. On the
card itself the glue edge makes angle **β** with the crease. Since the card
is rigid, that angle never changes:

```
c · g_R = cos β
```

By symmetry the crease stays in the plane x = 0, so `c = sin ψ ŷ + cos ψ ŝ`
(ŝ is the spine direction the glue lines run in). The glue line is
`g_R = cos α ŝ + sin α r̂`. Expand the dot product:

```
cos α · cos ψ  +  sin α · cos(φ/2) · sin ψ  =  cos β
    A                     B                     C

ψ = atan2(B, A) + acos(C / √(A² + B²))
```

Two things fall out of that one line:

- **The rule of thumb paper engineers use.** At φ = 180° (book flat), B = 0, so
  `cos ψ = cos β / cos α`. That only has a solution when **β ≥ α**. If the
  card's angle is narrower than the glue angle, the piece would have to tear
  to let the book lie flat.
- **The snap at the end.** ψ is not linear in φ. With β = 90° (used for most
  pieces here) the crease is exactly vertical at 180° and leans back as the
  book closes, and the bigger α is, the faster it falls. That's observation 4,
  and it's why the sky panels stand up late, in a rush.

`solveVFold()` and `vfoldBases()` in `src/folds.ts` are those two lines plus
the bases. Each half's x axis is its glue line with the crease component
removed (`g − (g·c)c`, normalized). The left half uses `−x` so both front
faces stay on the same side of the card.

### The parallel fold

The raised beds. Two walls of height h are glued at distance d from the
gutter on each page and carry a platform that has its own crease right above
the gutter. The gutter O, the glue line P, the wall top T and the platform
crease K form a **parallelogram**:

```
P = d·r̂        T = d·r̂ + h·ŷ        K = h·ŷ
```

A parallelogram's opposite sides stay parallel however you squash it (it's
a four-bar linkage), so the walls always point along the bisector and each
platform half stays parallel to its page. That means **the platform is a
second spread with the same φ, lifted by h**. So stacking is free: the seed
rows and carrot rows are ordinary V-folds whose vertex sits on the platform's
crease K instead of the gutter (`onBed: true` in `garden.ts`).

This is the 180° kind of parallel fold, the one that stands up when the book
lies flat. The cut-and-push "box" you make in a greeting card is the 90° kind:
it stands at 90° and flattens at 180°.

### Die-cut card: giving paper a thickness

Every piece is designed flat, as an outline in its own `(u, v)` space
(`garden.ts`), the way a die-line is drawn. `cardGeometry()` in `card.ts`:

1. **Clips the outline at the crease** (u = 0) with Sutherland–Hodgman, one
   half-plane at a time. Each half is its own rigid body, so no triangle may
   straddle the hinge.
2. **Triangulates** each half twice (`ShapeUtils.triangulateShape`, which is
   earcut), as front and back faces half a card thickness apart. Holes come
   along for free: the trellis is one outer ring plus 50 diamond rings.
3. **Stitches the cut edges**: a quad for every outline edge, between front
   and back. Making the outer ring counter-clockwise and holes clockwise
   means `edge × w` always points out of the solid, so the normals are right
   without any checks. Edges lying on the crease are skipped, since the card
   is continuous through the fold.

The three groups (front, back, edges) get three materials: the printed art,
a plain card back, and the bare core. Card thickness is a scale on the basis'
z axis, so the slider doesn't rebuild anything.

### Board pages and the spine fan

The pages are laminated board: a printed paper skin, a grey chipboard core,
another skin. The edge material is a 4×64 canvas striped skin/core/skin
(with darker glue lines) mapped across the board's thickness, which
`BoxGeometry`'s side UVs already do.

All the leaves hinge on the same spine line and rest at angles a hair apart
(`FAN`): `ε·(N−1−i)` on the right, `π − ε·i` on the left. Boards meet at
the spine and fan open at the fore-edge, like a real bound book, and stacked
pages never overlap where you can see them. Because both pages of a spread
hinge on the same line, the spread frame is exact. The page *surfaces* are
half a board above their planes, and the two offset lines meet on the
bisector at `(T/2) / sin(φ/2)`, so that's how high the rig is lifted.

### Paper grain

One tileable 512² **fibre texture** is generated at load (`paper.ts`):
value-noise fbm for the cloudy "formation" of the sheet, 1,400 short curved
fibre strokes (drawn 9 times with offsets so they wrap), and dark flecks in
the alpha channel. Then a single `onBeforeCompile` patch on every paper
material:

- **Triplanar sampling** in world space: three planar projections, blended
  by how much the surface faces each axis. Pieces have wildly different UV
  scales, but the grain is the same size everywhere, as if everything were
  cut from one sheet.
- **Tone**: mottling and flecks multiply the colour. Bare card (edges) shows
  it more than printed faces, since ink fills the tooth.
- **Relief**: a bump map without a bump map. The slope of the fibre height in
  screen space (`dFdx`, `dFdy`) tilts the normal, the same trick as three's
  `perturbNormalArb`. A low light then rakes across the tooth.
- **White dummy**: `uPrint` fades the printed colour to bare card.

### Print: the gouache kit

The art is painted into canvases, once, at load (`art.ts`). Each piece's
canvas covers its bounding box in its own design units, with v up, so the
same outline that cuts the geometry also clips the paint. The kit is small:

- `gouache()`: flat colour, then a couple of hundred short translucent
  strokes in slightly shifted tones, then a darker **pooled rim**: a wide
  stroke along the outline, clipped to the inside, which is what paint does
  as it dries at the edge of a shape.
- `pencil()`: two jittered passes of a thin line.
- `speckle()`: soil, seeds, flecks.

Printers extend art past the cut line ("bleed") so a slightly-off die never
shows white. Here every canvas is filled with card colour first, for the
same reason.

### Light, shadows and AO

A single warm directional key, low (about 42°) and from the front left, so
standing pieces throw long shadows across the meadow; a hemisphere light
fills the shadows with warm bounce. The shadow map is 2048² over just the
book. Ambient occlusion (three's `GTAOPass`) darkens creases and the spots
where a piece meets the page, the contact shadows the key light misses.
`NeutralToneMapping` keeps the paper colour honest.

## Book two: Pip the Helper Robot

![Pip the Helper Robot](./preview-robot.jpg)

A second book on the same engine. Its story follows the lessons of a kids'
first robotics textbook: what a robot is, that robots follow instructions
and don't think on their own, helping someone who is sick, the brain and the
wheels working as a team, and finally "draw a robot that helps people". The
textbook's own pictures are not used. The robot, **Pip**, is an original
character standing in for the kit in the book, so the art can be its own
thing.

Five spreads, each a little stage with a narrator card on the left page:

| # | Spread | What pops up | Lesson |
| --- | --- | --- | --- |
| 1 | Hello, Pip! | Workshop wall, a workbench on a parallel fold, Pip, a sleeping cat | A robot is a machine people make to help with work |
| 2 | Step, step, turn | Playroom wall of forward / turn / stop cards, a play-mat platform with a path, block towers, Pip | Robots follow instructions; they can't think on their own |
| 3 | A glass for Lola | Living-room wall, an armchair (seat platform + back), Lola, Pip with a tray | Robots help people |
| 4 | Brain and wheels | Chalkboard, a stand, Pip split into head and wheels, labels | Parts work as a team: controller + sensors, wheels |
| 5 | Your turn | Cork board of kids' drawings, Pip waving, a crayon cup, an empty frame to draw in | Draw a robot that helps people |

### Observe: what makes it cozy

Same Observe exercise, but for picture books read at bedtime rather than for
paper engineering.

| # | What I noticed | Why it looks good | Recreated by |
| --- | --- | --- | --- |
| 1 | **No sharp corners.** Robot, furniture, cards, the floor itself are rounded rectangles and discs. | Round shapes read as soft and safe; corners read as machines. A friendly robot needs to be the least machine-like thing on the page. | `rr()` in `robot.ts`, `roundRect()` in `card.ts` for card outlines |
| 2 | Pop-up stickers have a **white border that hugs the art**, not a rectangle. | The border reads as hand-cut with scissors, and it gives every piece a bright outline against a busy page. | [contourCut](#contour-cut-the-sticker-border) |
| 3 | **Warm, low-saturation palette**: peach, coral, mustard, sage, dusk blue, with one glowing colour (Pip's screen). | Muted warm colours feel like lamplight; the one cool glow becomes the focus of every spread. | palette `C` in `robot.ts` |
| 4 | **Crayon tooth**: colour skips where the paper is rough. | The texture says "made by hand", which matters for a book that ends with the kid drawing their own robot. | `tooth()` in `art.ts`, plus higher fibre tone/relief for this book |
| 5 | **Every spread is a room**: a curved back wall, a floor, a rug. | A stage with a back and a floor feels like a place you could step into, which is the whole charm of a pop-up. | `wallPiece()` (V-fold with an arched top), `floorPage()` |
| 6 | Text is **a voice, not a caption**: "Once upon a time…", short lines, a narrator talking to a child. | A bedtime book is read aloud; the rhythm matters more than the facts. | `storyText()` narrator cards |
| 7 | Characters **lean in and look at each other** (Pip toward Lola, toward the cat). | Glances tell the story without words. | `look` option in `drawPip()` |

### Contour cut: the sticker border

`contourCut(box, draw)` in `art.ts` paints the piece's art into a small
offscreen canvas, reads its alpha, and for every column finds the highest
painted pixel: the art's **skyline**. It then grows that skyline by a disc of
radius `margin` (so the border is even all round, including on slopes),
trims empty columns, and returns an outline that closes along v = 0, with an
extra vertex at u = 0 so the V-fold crease clips cleanly. That outline goes
through the same `cardGeometry()` as every garden piece, so the border gets
the thick pale core edge for free. The cut only follows the top: the bottom
edge stays straight because it's glued to the page.

### One engine, two books

The garden's content moved behind a `BookContent` type (`content.ts`): spreads,
a cover painter, cloth colour, optional board colours and grain settings.
`createBook(content)` builds a whole independent book (leaves, rigs,
textures) from one. Both books live in the scene; the shelf slides the
current one off to the side (`state.shift`, a 1.1 s smoothstep) and the next
one in, and remembers which spread each was open at. The page turner, drag,
pipeline graph and controls all point at whichever book is active.

Giving the robot book thicker, cloth-covered boards exposed a bug: a strip
of another spread's art showed along the spine. The thicker covers were
centred on the page plane and poked through the first and last leaves near
the fan. The fix offsets each cover outward by half the difference between
board and page thickness.

## Controls

| Control | What it does |
| --- | --- |
| Turn time | Seconds per page turn. Slow it down to watch the folds. |
| Auto-flip (<kbd>Space</kbd>) | Turns pages on its own, back and forth. |
| Card thickness | Scales the card pieces' thickness (1 ≈ 1.4 mm on a 21 cm book). |
| Grain scale / Fibre tone / Fibre relief | The paper: grain size, mottling, bump. |
| Sun azimuth / Elevation | The key light. Low and from the side shows the grain. |
| AO radius | How far the creases darken. |
| Stages | Mute one stage at a time (also by clicking nodes). |

URL parameters, handy for screenshots: `?book=robot`, `?spread=3&turn=0.3` parks a leaf
mid-turn, `mute=print,grain`, `ui=0`, `pipeline=0`, `cam=x,y,z&target=x,y,z`.

## File tour

| File | What's in it |
| --- | --- |
| `src/folds.ts` | The mechanisms: V-fold solver, parallel fold, bases. |
| `src/card.ts` | Outline → clipped, triangulated, thick card mesh. Outline helpers. |
| `src/content.ts` | `BookContent` and spread/piece types shared by both books. |
| `src/garden.ts` | Book one: spreads, pieces, their mounts and paintings. |
| `src/robot.ts` | Book two: Pip, Lola, rooms, story text, cover. |
| `src/book.ts` | Leaves, page faces, pop-up rigs, the per-frame update. |
| `src/paper.ts` | Fibre texture and the paper material patch. |
| `src/art.ts` | The gouache kit, plus `contourCut` and crayon `tooth`. |
| `src/pipeline.ts` | Node-graph panel (adapted from Days 2–3). |
| `src/main.ts` | Renderer, light, post, page turning, input, panel, shelf. |
