# 2026-12-27 · Teks Card

Six retro comic trading cards, drawn and printed in code. The characters are
original:

- **No. 5, Super Bagyo**: a typhoon hero in a yellow raincoat, shouting "Walang
  pasok!" (*no school today!*). Signal No. 5 is the strongest typhoon warning
  in the Philippines.
- **No. 15, Vela**: spiky hair, crossed arms, a lopsided grin, and ears, fangs
  and claws that give him away. The moon is full around the 15th night of a
  lunar month, and all he has to say about it is "Awoo."
- **No. 51, Vela (wolf)**: the same Vela, fully turned.
- **No. 10, Heidi**: a big, bulky strongwoman in a blue wrestling singlet,
  holding up a bending barbell with one hand. "Isa pa!" is *one more!*, and a 1
  and a 0 are a bar and a plate.
- **No. 8, Zumba**: a green snake who dances. He's counting himself in.
- **No. 86, Chef**: a cheerful cook in a denim jacket, holding a rice paddle like a
  sword. In kitchen slang, "86" means a dish has run out, and "Ubos na!"
  is *all gone!*

There are no image files. Canvas 2D inks the drawing with a pressure-sensitive
brush, and WebGL2 shaders print it: four ink plates, tint dots, plates that
don't quite line up, ink that creeps into the paper, and years in somebody's
pocket.

![Chef, Zumba, Heidi, Vela, Vela as a wolf, and Super Bagyo: six retro comic cards](./preview.png)

```sh
bun install
bun run dev      # http://localhost:3000
bun run build    # static build in dist/
```

**Click the card** to print it again, one plate at a time. <kbd>←</kbd>
<kbd>→</kbd> or the buttons under it swap cards, and <kbd>F</kbd> flips the card over. <kbd>L</kbd> picks up a printer's loupe that shows the dots. <kbd>P</kbd> opens the pipeline
(click a node to mute that stage) and <kbd>H</kbd> toggles the controls.

URL switches: `?card=vela-wolf` opens a card, `?side=back` turns it
over, `?cutout` shows only the card on a transparent page (1500 × 2000, right
click to save), `?mute=screen,register` turns stages off (`key`, `flats`,
`screen`, `register`, `spread`, `grain`, `paper`, `wear`, `light`),
`?plates=ym` prints only those plates, `?at=0.9` freezes the print run at that
second, `?loupe=0.6,0.43` and `?tilt=0.2,-0.1` pin the loupe and the tilt, and
`?ui=0&still=1` draws one clean frame for screenshots.

## What art style is this?

**Retro comic-book ink art on a Filipino *teks* card.** Three things stacked on
top of each other:

1. **The drawing** is mid-century American comic inking (romance and hero
   comics, roughly the 1950s to the 1970s): brush lines that swell and taper,
   big solid blacks, *feathering* where black fades out, and black hair shown
   as black with blue shine.
2. **The colour** is old four-colour printing: a handful of flat inks, tints
   made of tiny dots (Ben Day dots), and a slightly wrong alignment.
3. **The format** is *teks*: small Filipino game cards with a numbered comic
   panel and dialogue, [often numbered to show the series](https://philstar.com/arts-and-culture/2024/02/17/2334098/shoeboxes-and-plastic-containers-remembering-filipino-teks).
   Hence the circled number, the name panel and the speech bubble.

Search terms that find more of it: *Silver Age comic inking*, *spotting
blacks*, *feathering*, *Ben Day dots*, *teks cards*.

## Observe

**Reference:** four screenshots of cards J. Law collected (*Ghost Fighter*,
*Las Vegas Mowdelz*, *Trese*, *Mula sa Puso*), photographed on a loud 80s paper
collage. *(They aren't saved in this public repo, because they're somebody's
artwork and the source isn't confirmed. They may be from
[Project Teks](https://philstarlife.com/geeky/224544-project-teks-profile-artist)
by Bijan Gorospe. That's a guess, so add the link here once it's known.)*

| # | What I noticed | Why it looks good | Recreated by |
| --- | --- | --- | --- |
| 1 | No line has one thickness. Each **swells in the middle and tapers** to a point. | It records a hand pressing on a brush. An even line reads as a vector icon. | [The brush](#the-brush-pressure-at-every-point) |
| 2 | Shadows are **solid black shapes**, with no grey. Under the chin, inside the collar and down a sleeve, they end in a **row of spikes**. | The blacks give weight and pull the eye to the face. The spikes make a gradient out of pure black. | [Blacks and feathering](#blacks-feathering-and-hair) |
| 3 | Black hair is **black with jagged blue islands**. | The blue says "shiny and black" in a medium that has no dark greys. | [Hair](#blacks-feathering-and-hair) |
| 4 | Only about **six colours**, all flat: red, yellow, blue, green, skin, cream. The same ones on every card. | A tiny palette makes unrelated cards look like a set. | [Flats as ink recipes](#flats-ink-recipes-instead-of-rgb) |
| 5 | Up close, the skin is **a grid of dots**. The solid red isn't. | It's the fingerprint of cheap printing, and it gives skin a texture without shading it. | [Tint dots](#tint-dots) |
| 6 | Colour **slips past its outline** by a hair, and pale slivers show. | A mistake no computer makes, so it reads as a machine from before computers. | [Misregistration](#misregistration) |
| 7 | Line edges are **a bit furry**, and tight corners fill in. | Ink soaked into board. Razor-sharp edges are what give a digital fake away. | [Ink spread](#ink-spread-blur-then-threshold) |
| 8 | Flat areas aren't flat: **faint blotches and pale specks**. Even the black is dusty. | It shows the paper under the ink. | [Ink on rough board](#ink-on-rough-board) |
| 9 | The "white" is **warm cream**, and every colour leans toward it. | Inks are see-through, so the paper tints everything. That's why the palette sits together. | [Overprint](#paper-and-overprint) |
| 10 | Rounded corners, a yellowed rim, a crease, a soft shadow, and never quite straight. | It stops being a picture and becomes a thing somebody owned. | [Wear](#wear), [light](#the-card-in-the-light) |

**Stage strip.** The same crop with the stages switched on one at a time
(misregistration is turned up a little so it's easy to see):

![Stages](./stages.jpg)

**The print run.** What the card looks like after each plate, in press order
(`?plates=ym` shows any step):

![Yellow, then magenta, cyan and black](./proof.jpg)

## The layout

Everything sits in card units, 750 × 1000, so the numbers below are the recipe
for another card in the set:

- A **cream margin** of 52 units, then a hand-ruled black frame 8 units thick.
- One **flat background colour**, with clusters of speed lines growing in from
  the frame. On Super Bagyo they all slant the same way, because it's rain.
- The figure from the **waist up**, a little left of centre, cropped by the
  name panel. The head and hair take up about 40% of the picture's height.
  Heidi and Zumba break this rule: they're shown head to toe.
- A **number in a circle**, top right, radius 50.
- A **name panel** across the bottom 15%, in a second flat colour, with chunky
  outlined letters.
- Optional extras in the empty corner: a **speech bubble** or a name tag. The
  bubble's lettering is blue, not black, so it doesn't fight the line art.

## The drawing

`src/ink.ts` is a small inking engine, `src/kit.ts` holds what the cards share
(ink recipes, frame, number, bubble, title) and each file in `src/cards/` is one
drawing. Two canvases are painted together, like the two pieces of artwork a comic publisher
sent to the printer: the **key** (black line art) and the **flats** (colour).

### The brush: pressure at every point

A stroke is a list of `[x, y, width]`. A centripetal Catmull-Rom spline runs
through the points, and the width is interpolated along with the position, so
the third number is how hard the brush presses there:

```ts
// upper eyelid of the near eye: enters thin, presses hard over the iris, leaves thin
k.stroke([[325, 303, 0], [338, 311, 5], [350, 301, 8.5], [368, 295, 9], [384, 301, 6], [393, 315, 2.5]]);
```

The stroke is drawn as a filled polygon with a slow wobble in its width. The
rule that makes a face work: **outside contours 5 to 9 units, features 2 to 4,
wrinkles under 2.5**, and nearly every stroke ends at 0. Chef uses
[thinner ones](#drawing-with-a-pen-chef).

### Blacks, feathering and hair

- **Spotted blacks** are plain filled shapes. They go where light can't get:
  under the jaw, behind the neck, below the collar, inside the cuff.
- **`feather()`** walks along the edge of a black and drops tapered strokes off
  it, longest in the middle of the run, all with a little jitter.
- **Hair** works backwards. Each lock is a solid black shape, and `strands()`
  scratches thin tapered strokes *out* of it, following the flow between the
  lock's two edges. The blue flat underneath shows through as the shine. The
  strands start and stop at slightly different places, which gives the jagged
  ends. Every lock shines at the same distance from the head, so it reads as
  one light.

### Flats: ink recipes instead of RGB

Comic colourists didn't choose colours. They wrote **ink percentages** on a
guide, from [a chart of 64](https://legionofandy.com/2021/04/06/ben-day-dots-part-9-1950s-to-1980s/):
yellow, magenta and cyan, each at 0, 25, 50 or 100%. The flats canvas does the
same thing. Its red, green and blue channels hold cyan, magenta and yellow
coverage, never a screen colour:

| Colour | C | M | Y |
| --- | --- | --- | --- |
| Red (background) | 0 | 100 | 100 |
| Yellow (raincoat) | 0 | 0 | 100 |
| Blue (hair, panel) | 100 | 25 | 0 |
| Green (umbrella) | 100 | 0 | 100 |
| Violet (Vela's background) | 100 | 100 | 0 |
| Moon craters | 0 | 25 | 100 |
| Skin in shadow | 0 | 50 | 75 |
| Wolf fur | 50 | 25 | 25 |
| Pink rays | 0 | 50 / 100 | 25 / 50 |
| Shine on spandex | 50 | 0 | 0 |
| Snake | 50 | 0 | 100 |
| Orange (disco, stage, wood) | 0 | 50 | 100 |
| Chef's and Vela's hair, with no dots | 100 | 0 | 0 |
| Skin | 0 | 25 | 50 |
| Skin, Vela | 0 | 35 | 35 |
| Skin, Chef | 0 | 25 | 35 |
| Lips | 0 | 60 | 60 |
| Shadow on white cloth | 25 | 0 | 0 |

The key canvas goes in the alpha channel, so the whole artwork reaches the GPU
as **one CMYK texture**.

## The shader process

`src/shaders.glsl.ts` has four programs. The expensive ones run only when
something changes, and just the last one runs every frame:

```
STOCK   once        noise tile: paper tooth, blotches, fibres, specks
SPREAD  on change   artwork ──blur x──blur y──> soft plates
PRESS   on change   artwork + soft plates + stock ──> printed card (rgb + height)
SCENE   every frame printed card ──> tilt, light, shadow, table
```

`PRESS` does the printing, in this order, for every pixel.

### Misregistration

Each colour plate looks up the artwork at its own slightly shifted and turned
position. Black doesn't move, because it's what the eye lines the others up
against.

```glsl
vec2 q = rot(turn) * (p - CARD * .5) + CARD * .5 - shift * uRegister;
```

The default shift is 1 to 2 units. The outlines are 5 to 9 units wide and hide
most of it, so it only shows where colour has no outline: the lips, the typhoon
on her shirt, the blue lettering.

### Tint dots

A press can print ink or no ink, not 25% ink, so a tint is a grid of dots that
cover 25% of the area. A dot of radius `r` in a cell of size 1 covers `π r²`:

```glsl
r   = sqrt(coverage / PI);
ink = smoothstep(r + aa, r - aa, length(fract(uv) - .5));
```

Past 50%, dots would start to touch, so it flips and prints the *holes*
instead. Three details matter:

- **Every plate has its own angle** (yellow 0°, magenta 45°, cyan 75°), or the
  grids would beat against each other. Magenta gets 45°, where the eye notices
  a grid least, because black has no dots here.
- **Dots are softened** by mixing 42% of the plain tint back in. Light scatters
  sideways inside paper, so a printed dot never looks as hard as the plate. Chef
  and Vela mix in 85%, because [that's what the references look
  like](#measuring-against-the-references).
- **Dots that would be too small for the screen fade to the average**, so there
  is no moiré on a small card.

### Ink spread: blur, then threshold

A blur alone looks out of focus. Blur the line art and then cut it at a fixed
level, and you get sharp edges again, but with rounded corners and filled
crotches, which is what wet ink does:

```glsl
float cut = .5 - .16 * spread + (tooth - .5) * .24 * spread;
K = smoothstep(cut - aa, cut + aa, blurredKey);
```

Lowering the cut below 0.5 makes the lines gain weight, so fine ones survive.
Adding the paper's tooth to it makes the edge follow the bumps in the board.

### Ink on rough board

The stock texture thins the ink in two ways: slow **blotches** where the board
drank more, and small **bare specks** where the ink never reached the bottom of
a pit. Black gets less of both, which leaves it dusty but still black.

### Paper and overprint

The colour model is one line per ink. Inks are transparent, so each one
multiplies what is under it:

```glsl
vec3 col = PAPER;                      // warm cream, not white
col *= mix(vec3(1.), INK_Y, lay.z);    // yellow
col *= mix(vec3(1.), INK_M, lay.y);    // magenta over yellow = red
col *= mix(vec3(1.), INK_C, lay.x);    // cyan over yellow = green
col = mix(col, col * INK_K + .02, layK); // black goes on last
```

The three ink colours were worked out from the references by measuring red,
yellow, green and blue, and dividing out the paper.

### Wear

A signed distance to the card's edge drives a yellowed rim and rubbed corners.
Scuffs are stretched noise, and the crease is the distance to a line across one
corner. All of them do the same thing: they lift the ink off, before it's
multiplied, so what shows is paper and not white paint.

### The card in the light

`PRESS` also writes a height into alpha (paper tooth, a bead of ink, the
crease). `SCENE` intersects each pixel's ray with the tilted card, turns that
height into a normal, and adds a weak diffuse and an even weaker sheen, because
the board is uncoated. The shadow is the card's rounded-rectangle distance
field, blurred, and it moves away as the card lifts.

The **loupe** isn't a zoomed picture. It runs `PRESS` again on the small area
under the glass, so the dots stay sharp.

### The back

The back is the same `PRESS` pass with no ink: bare board with its own fibres,
yellowed rim and wear. It's printed mirrored, so the crease goes through the
card and comes out at the same corner. While the card turns, the page checks
which way its normal points and hands `SCENE` the front or the back. The shadow
narrows with it.

## Two cards, one character: Vela

![Vela and Vela the wolf: line art, ink recipes, printed](./vela.jpg)

The man is drawn with a pen and the wolf with a brush, so the pair also shows
the two ways of inking side by side.

- **Confidence is a pose.** Wide shoulders, crossed arms, brows low, eyes half
  shut, one side of the grin higher than the other.
- **A neck starts under the chin.** Not at the edge of the cheek. Seen from three
  quarters, the far side of it comes out a quarter of a face in, and that notch
  is what separates a head from a post.
- **Two arms need two elbows.** Each forearm has its own underside, the lower one
  tucks under the upper one, and there's background beside the waist. Without
  that gap, the lower arm reads as a belly.
- **Leave the skin alone.** A line where a form ends, six small bundles of strokes
  on the whole figure, and nothing else.
- **Three marks make a nose.** Two wings and a shadow under the tip. No bridge.
- **Black hair is black first.** Every spike is its own `comb()`, dark at the root
  and the tip. The light starts at about the same height on all of them, so it
  runs round the head.
- **Fur has no edge.** Short strokes over torn blue, leaning the way the arm runs,
  with tufts that break the top line. A smooth edge makes it a wristband.
- **A variant keeps the pose.** The wolf has the same crossed arms, bone necklace
  and dark forearm, so the two read as one person. Then everything else flips:
  15 becomes 51, and the violet and the red trade places.
- **Silhouette first.** A big yellow moon sits behind the wolf, so the ears and
  the snout read as a shape before any detail does.
- **Skin is lines, fur is tufts.** The wolf has ragged edges, tufts that flick
  off the outline and loose marks inside.
- **Sweep the spikes.** Both edges of a spike bow the same way. When they bow
  apart, it turns into a leaf.
- **Leave skin between blacks.** The first sideburns touched the shadow on his
  neck, and he had a beard.
- **Put blue under big blacks.** Black ink is slightly see-through too, so black
  over yellow prints brown. Printers call the fix *rich black*. His fringe has
  blue under every strand for the same reason.

## Measuring against the references

J. Law looked at the second Vela and said the neckline, the head and the body
were a bit off. So all four reference cards were straightened, scaled to the same
frame and measured next to ours. (Give or take 3 units: the references are small
screenshots.)

| | References | Vela before | Vela now |
| --- | --- | --- | --- |
| Neck width / face width | 0.55 to 0.70 | 0.92 | 0.71 |
| Far side of the neck, in from the cheek | 24 to 43% | 5% | 28% |
| Eye to chin / face width, mouth closed or nearly | 0.75 | 1.02 | 0.75 |
| Shoulders / face width | 2.5 to 2.9 | 3.6 | 2.8 |
| Outline, card units | 5.5 to 8.5, more on the close-up | 3 to 5.4 | 5.7 to 7 |
| Skin, Lab | 68-77 / 5-14 / 16-20 | 75 / 8 / 28 | 72 / 14 / 17 |

What came out of it, for any card:

- **The eye notices the wrong thing first.** The skin colour jumped out, but what
  made him look odd was the neck. It was as wide as the face, so head and neck
  were one column.
- **Look at it flipped, blurred and as a silhouette.** All three hide the details
  you're proud of and show the proportions.
- **Reference skin is nearly flat.** At their size, the dots almost disappear. Ours
  were a coarse yellow and pink check. The dots are still there under the loupe,
  but `soft: 0.85` melts them at reading distance.
- **Three card settings do the printing side:** `soft` (how far light scatters
  around a dot), `black` (how much shows through the key ink) and `grain`.
  Super Bagyo, Heidi, Zumba and the wolf keep the older settings.

## Drawing bulk: Heidi

![Heidi: line art, ink recipes, printed](./heidi.jpg)

The first Heidi was a waist-up, two-handed press, and she came out lean. This
one is full body, one-handed and bulky.

- **Bulky is what you don't draw.** No abs, no cut lines. Full, rounded
  contours, and one fold where a mass turns under: the elbow, the chest, the
  knee.
- **Small head, wide everything else.** She's about four and a half heads tall,
  and her waist is more than twice as wide as her head. Nothing says "big"
  faster.
- **Weight needs a witness.** The bar bends, so the plates look heavy. The other
  fist rests on her hip, so *she* looks like it isn't.
- **A smaller figure needs fewer, thicker lines.** Her head prints at under half
  the size of Super Bagyo's, so its lines are about twice as heavy for their size.
  Shrink a detailed face and it turns to dust.
- **No solid black under a small chin.** At this size it printed as a beard. A
  darker skin tint does the same job.
- **Spandex is flat colour plus shine.** A cyan tint where it stretches, solid
  black down the side away from the light, and very few folds.

## Drawing funny: Zumba

![Zumba: line art, ink recipes, printed](./zumba.jpg)

- **One line of action.** He's a single S-curve with a hook at the end. The
  dance is in the curve, so it's there before he has a face.
- **A body you can address.** `at(t, u)` gives a point `t` of the way to the tail
  and `u` of the way from belly to back. Belly plates, markings, leg warmer and
  wristband are all placed that way, so changing the curve moves everything.
- **Funny is a mismatch.** Sleepy, very cool eyes over an enormous grin. A
  sweatband on somebody with no forehead, a leg warmer on somebody with no legs.
- **Eyes break the outline.** They sit on top of the skull and touch each other,
  which is the quickest way to make an animal a cartoon.
- **Finish the joke in the layout.** He counts "5, 6, 7..." and the number in the
  corner is the 8.

## Drawing with a pen: Chef

![Chef: line art, ink recipes, printed](./chef.jpg)

J. Law sent a photo of a chef as a starting point. The card keeps the outfit and
the good mood, not the face, so he's a character and not a portrait.

The first version had contours of 8 to 11 units, big black shapes for shade and
mitten hands. J. Law circled what was wrong and the matching spots on a
reference card, and studying those spots gave the rules for this one:

- **Thin contours.** Chef's outlines went down to 5 to 7 units, which is what the
  references measure, and details inside a shape are 1.3 to 3.
- **Shade is a bundle of strokes.** `drybrush()` lays a handful of thin strokes
  side by side, and each one starts and stops somewhere else. That's a fold, a
  tendon or the hollow of a cheek. No tint is used for shade anywhere on him.
- **An eye isn't an outline.** It's a heavy upper lid, an iris half hidden under
  it, a wedge of white to one side and a hair-thin lower lid. The brow sits close.
- **Hair is lines with one band of light.** `comb()` grows black strokes in from
  both ends, and what's left between their tips is the shine. The blue is solid
  cyan, so there are no dots in it.
- **Hands have a front and a side.** The back of the hand comes in from the wrist
  and turns at the knuckles, then the fingers go round the handle and out of
  sight. Four different finger lengths, a crease at each joint, tendons, and fine
  strokes where a finger turns away.
- **A plain background with lines at the frame.** One flat yellow, and hatching
  that grows in from the edges.
- **Pen lines need a drier press.** The normal ink spread filled every bundle in
  to a black blot. `creep: 0.45` on the card turns it down for Chef and Vela.

## Make another card

1. Copy a file in `src/cards/`, and add it to the list in `src/cards/index.ts`.
   The switcher, the plates and the thumbnails pick it up.
2. Pick one flat background and one panel colour from the table above.
3. Draw back to front: hair behind, body, face, hair in front, props. Each shape
   is `flat()` (colour, and it clears the lines behind it) followed by its
   strokes.
4. Put in the blacks before any detail. If it reads as a black and white
   drawing (`?mute=flats`), it will read in colour.
5. Leave the shader alone. The print makes different drawings look like a set.

## Phone

The card fits an upright phone, tilting the phone tilts the card, and a tap
prints it again. With the loupe on, a finger drags it. The pipeline and
controls are behind the usual **Pipeline / Controls** dock (`src/mobile.ts`).
