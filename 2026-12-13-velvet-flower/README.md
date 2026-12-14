# 2026-12-13 · Velvet Flower

A small white flower with a speckled violet lip, painted by one fragment
shader. There are no meshes and no textures: every pixel works out which
petals it's inside, how each one is curved there, and what colour it is,
then stacks them back to front. It's flat 2D, but the petals are lit as if
they had shape. A second mode, **Ink blot**, drops the petal and fills the
page with the flower's texture and colours, mirrored like a Rorschach blot
(see [Flat mode](#flat-mode-just-the-texture)).

![Velvet Flower](./preview.png)

```sh
bun install
bun run dev      # http://localhost:3000
bun run build    # static build in dist/
```

Move the pointer to move the light (the sheen and the sparkle follow it).
When you leave it alone, the light drifts. <kbd>P</kbd> opens the node graph,
<kbd>H</kbd> hides the controls. The **View** menu shows the shader's
intermediate buffers: the distance field, the normals, the speckle mask, and
the lighting on its own.

## Observe

**Reference:** a phone photo of a Chinese violet (*Asystasia gangetica*),
which grows wild in gardens and roadsides.

![Reference photo](./reference.jpg)

What I noticed, and why it looks good:

| # | What I noticed | Why it looks good | Recreated by |
| --- | --- | --- | --- |
| 1 | **Five soft, rounded petals** of different sizes: two upper lobes, two side lobes, and a big **lower lip** that hangs down to a blunt point. Their edges wobble a little. | Unequal petals read as a real flower, not a logo. The lip is a landing pad for bees, so it's the biggest and most decorated. | [Petal SDF](#petals-as-signed-distance-fields) |
| 2 | Petals **overlap**: the upper-left lobe sits over its neighbour and casts a faint shadow onto it. | Overlap is the cheapest depth cue there is. | [Layering](#layering-back-to-front) |
| 3 | The white is **not flat**. Each petal is cupped, with a soft groove down the middle, and the edges roll away. Shadowed parts go **cool blue-grey**, not grey. | A white object shows its shape only through shading, and shade in daylight is lit by the blue sky. | [Height → normal](#fake-3d-from-a-height-field), [wrap lighting](#wrap-lighting-and-blue-shadows) |
| 4 | The **violet patch** is made of tiny dots and streaks. It's solid in the middle, breaks into loose freckles at the edges, fades into a lavender haze, and is cut by **white vein lines** and a central groove. | Pattern made of particles feels organic, and the dense-to-sparse gradient gives it depth. | [Speckle](#speckle-dots-that-grow-into-a-net), [flat mode](#flat-mode-just-the-texture) |
| 5 | The **throat** is pale yellow-green with fine green guide lines, and two **dark anthers** peek out under the upper lip. | The warm centre and lines pull your eye in (to a bee, they point at the nectar). | [Throat](#the-throat) |
| 6 | Faint **veins fan out** along each petal. | Tiny repeated structure at a second scale makes the surface feel like tissue. | [Veins](#veins-fan-stripes) |
| 7 | The surface has a **velvety, sugary** look: brighter where it turns away from you, with a fine granular texture and a few glints. | Petal skin is made of tiny dome-shaped cells. They scatter light at grazing angles and a few catch the sun. | [Velvet sheen](#velvet-sheen), [sugar sparkle](#sugar-sparkle) |
| 8 | The **edges are thin and slightly see-through**, a little greyer than the body. | Thin tissue lets the background through, which separates the petal from what's behind it. | [Translucency](#edge-translucency) |
| 9 | The flower is **sharp against a soft green blur**. | Shallow depth of field isolates the subject. | [Backdrop and finish](#backdrop-and-finish) |

**Side by side.** The photo and the shader at a similar crop:

![Photo vs shader](./compare.jpg)

What's still off: the real violet is chunkier, with bigger blotches and a
softer haze at the bottom, and the real lip is pinched into a deeper fold.
The two right-hand petals in the photo are really one petal folded, which the
shader draws as two.

**Stage strip.** The same frame with one stage muted at a time (`?mute=` in
the URL, a checkbox, or a click on a node in the graph):

![Stages](./stages.jpg)

Muting **Folds** shows how much the white depends on shading: without it the
petals are paper cut-outs. Muting **Speckle** turns it into a different
species.

**Debug views.** What the shader computes on the way:

![Views](./views.jpg)

## The build

```
pixel ─► flower space ─► 5 × petal SDF ──► distance, petal UV, height
                                │                   │
                                │          height ─► normal (finite differences)
                                │                   │
                      throat, speckle, veins ─► albedo ─► wrap light + blue shade
                                                    │
                     + velvet sheen + sugar sparkle + edge translucency
                                                    │
               backdrop + drop shadow ─► stack petals back to front ─► grain, vignette
```

All of it is in `src/flower.glsl.ts`. `src/renderer.ts` is a small WebGL2
wrapper that draws one triangle over the screen, `src/main.ts` wires the
controls and the light, and `src/pipeline.ts` is the node graph. Flat mode is
`src/swatch.glsl.ts`.

## The pipeline as a node graph

Press <kbd>P</kbd>. It's the same Blender-style panel as the earlier days,
rewired for this shader. The rows show live uniform values, and the
thumbnails are the shader itself, rendered into a small second canvas in its
debug views (distance, normals, speckle mask) and at close-up crops. Click a
node to mute its stage.

## Concepts

### One shader, every pixel at once

A fragment shader runs once per pixel, in parallel, and a pixel can't ask
its neighbours anything. So the whole picture has to be written as a
**function of position**: `colour = f(x, y)`. That sounds limiting, but it
means you never build geometry. You describe shapes as maths and ask "am I
inside?" everywhere.

`main()` turns the pixel into **flower space** (the throat is near the
origin, the flower is about 4 units wide) so the shapes don't depend on the
screen size. `uSpan` is how many units fit in the screen's height, picked so
the flower always fits.

### Petals as signed distance fields

A **signed distance field (SDF)** gives, for any point, the distance to a
shape's edge: negative inside, positive outside. It's more useful than a
plain inside/outside test:

- **Anti-aliasing for free:** `smoothstep(px, -px, d)` fades over one pixel at
  the edge.
- **Bands near the edge:** `d` between −0.1 and 0 is the rim, which is how
  translucency and the rolled edge are found.
- **Offsets are shadows:** the same SDF sampled a little toward the light is
  the shadow the shape casts.

Each petal is an **egg**: an ellipse along the petal's axis, from its base
near the throat to its tip. The petal's local coordinates are `x` across and
`y` along. Before measuring, `x` is divided by a width factor that shrinks
toward the base (`TAPER`) and toward the tip (`PINCH`), so the ellipse
narrows into a stalk at one end and a blunt point at the other. `SKEW` bends
the centre line so the petal isn't symmetric.

The distance to an ellipse has no simple exact formula, so this uses Inigo
Quilez's cheap approximation, which is accurate near the edge, where it
matters:

```glsl
float k0 = length(e / r), k1 = length(e / (r * r));
float d  = k0 * (k0 - 1.0) / k1;
```

The **ruffle** adds noise to `d`, sampled by the angle around the ellipse.
The angle is fed in as a unit vector, not as `atan()`, so there's no seam
where the angle wraps from π to −π.

The petal also hands back its own **UV**: `u` across (−1 to 1) and `v` along
(0 at the base, 1 at the tip). Every pattern after this is drawn in petal UV,
so veins fan out and speckles stream down the lip without any extra work.

### Layering back to front

This is the **painter's algorithm**: draw the furthest thing first and paint
over it. The order is the throat, then the right and left side lobes, the
upper-right lobe, the upper-left lobe, and the lip last.
`col = mix(col, petalColour, coverage)` per layer.

The **contact shadow** where petals overlap: while shading petal *i*, sample
every petal above it at a point nudged toward the light. If that point is
inside a higher petal, this pixel is in its shadow, so it's shaded toward
the cool shadow colour.

### Fake 3D from a height field

A flat egg shape looks like a sticker. To light it, the shader makes up a
**height** at each point:

- a **dome** that's high in the middle and rolls off at the rim:
  `1 − (1 − inside)³`, where `inside` is the distance into the petal,
  normalised;
- a **groove** down the middle (deeper on the lip, where the real one
  folds);
- slow **undulations** from fbm noise;
- a **dip at the base**, where the petal disappears into the throat.

The **normal** is the slope of that height, measured with two extra samples
(finite differences): `N = normalize(−∂h/∂x, −∂h/∂y, 1)`. That one vector is
what makes a 2D shape read as curved, and the sheen and sparkle depend on it
too. The *Normals* view shows it.

`dFdx`/`dFdy` would be cheaper, but they're measured over 2×2 pixel blocks.
Noisy heights turn blocky, and they're undefined inside the petal loop's
branches.

### Wrap lighting and blue shadows

Plain Lambert lighting (`N·L`) drops to black on the far side of a curve,
which is too harsh for thin, light-filled petals. **Wrap lighting** shifts
and rescales it so light wraps around the form:

```glsl
float wrap = clamp((dot(N, L) + 0.55) / 1.55, 0.0, 1.0);
```

Then, rather than multiply white by a darker grey, the shader **blends
between two light colours**: a warm sun and a cool sky-blue fill. A white
petal in shade is lit by the blue sky, so its shadows are blue-grey. That
one choice does most of the work in making the white look like a real
object in daylight. The *Light only* view shows it.

### Speckle: dots that grow into a net

The violet patch is built in two steps.

1. **A mask** says how much violet each spot of the lip *wants*. It's a soft
   band from just under the throat to about two-thirds down, narrowing at
   the sides, with noise on its edges and fbm blotches that make some areas
   heavier.
2. **Thresholded noise** turns that into marks. The rule is "violet where
   noise < mask", so:
   - where the mask is low, only the lowest dips in the noise pass, and you
     get **isolated dots**;
   - as the mask rises, the dots **grow and fuse into a net**;
   - where it's highest, it's almost **solid**, with a few white flecks left.

   That's how a halftone works, and why the gradient from freckles to solid
   looks natural.

The noise is sampled in petal UV, **stretched along the petal** (higher
frequency across than along) and domain-warped, so the marks come out as
streaks running toward the tip, like the photo. A second, finer layer of
Voronoi dots adds the loose freckles at the top of the lip and around the
edges. **White veins** are a few wandering stripes in `u`, and the central
groove, multiplied out of the violet. A **lavender halo** is mixed in around
the dots before the dots themselves, the way pigment bleeds into the tissue
around it.

*Speckle density* scales the mask, so more density means bigger, merged
blotches, not more dots. *Dot size* scales the noise frequency.

### The throat

The throat is the mouth of the flower's tube, so it's drawn **first**,
behind every petal, as a soft yellow-green oval. You only see it through the
gap between the upper lobes and the lip. It's shaded darker under the upper
lip, it has green **nectar guides** (stripes in angle around a point just
under the upper lip), and two tiny ellipses for the **anthers**. The base of
every petal is tinted toward the same yellow-green, so the colour seems to
seep out of the throat.

### Veins: fan stripes

`fract(u × 5)` gives evenly spaced stripes across the petal. Because `u` is
normalised to the petal's width at each `v`, the stripes **spread apart as
the petal widens**, which is how real veins fan out. A little noise bends
them, and they fade out at the base and the tip.

### Velvet sheen

Velvet, peach skin and petals all have tiny fibres or cells that stand up
from the surface. Head-on you look between them. At a grazing angle you see
their sides, which scatter light back. So velvet is **brightest at the
silhouette**, the opposite of a plastic highlight. The cheap version is a
fresnel-like **rim term** on the normal:

```glsl
float rim = pow(1.0 - N.z, 1.6);   // N.z = N·V when you look straight down
c += sheen * rim * coolWhite;
```

Here it lights up the rolled edges and the walls of the central groove.

### Sugar sparkle

Petal skin is a tiled layer of **conical cells**. Two effects come from
that, both made with one **Voronoi** pattern at about 48 cells per unit:

- **Texture:** each cell is a tiny dome, a little brighter in the middle, so
  the surface gets a fine granular grain.
- **Glints:** each cell gets a random tilt from its cell id
  (`hash22(id)`), and its own little normal. Where that normal lines up with
  the half-vector between the light and the eye, it flashes
  (`pow(N·H, 400)`). Only a handful of cells line up at once, and as the
  light moves, different cells take over, so the surface **twinkles**.

This is the same idea as glitter shaders and the "sparkle" in snow: a random
facet per cell, then a very tight specular lobe.

### Edge translucency

In the last ~0.1 units of each petal (where the SDF is near 0), the colour
is pulled toward a mix of itself and the **backdrop colour**. Thin tissue
transmits light, so the rim takes on a little of the green behind it and
loses some of its brightness. It's subtle, but it's why the edges read as
thin rather than cut out of card.

### Backdrop and finish

- **Backdrop:** a radial gradient in sage with very-low-frequency fbm blotches
  for out-of-focus foliage, or **Paper** for a light studio look.
- **Drop shadow:** the union of all petal SDFs, sampled at an offset toward
  the light and blurred by a wide `smoothstep`. It's offset, smoothed
  distance: no blur pass needed.
- **Vignette and film grain:** a per-pixel hash that changes every frame. The
  grain also hides banding in the smooth gradients.

## Flat mode: just the texture

Press **Ink blot** at the top of the page (bottom on a phone), or open
`?mode=flat`, and the petal goes away. The
flower's surface is enlarged and fills the whole page: warm white tissue, the
violet mass with its white grooves and pale flecks, the lavender haze, and the
pale yellow-green throat with its grey-violet dashes. It's a separate,
lighting-free shader, `src/swatch.glsl.ts`.

![Flat mode](./flat.jpg)

Photo (left) and flat mode (right):

![Photo vs flat mode](./flat-compare.jpg)

How it's built:

- **Measured palette.** Every colour is a median-cut cluster measured on the
  photo: violet `#a679d2` / `#8f5db0` / `#7e4c9e`, flecks `#d8c4ea` /
  `#efe7f4`, haze `#eadeef` / `#d6c0e2`, throat `#ece8c4` / `#ddd9a6`, and the
  whites `#f2f0eb` / `#faf8f5`.
- **Flow coordinates.** The page is warped once into `(s, t)`: `t` runs along
  the veins (roughly top to bottom) and `s` runs across them. Each mark is
  stretched in whichever of the two it follows in the photo: streaks and
  grooves run along `t`, while flecks and throat dashes sit in rows across it.
- **Order along the flow.** On the lip, the throat comes first, then the
  violet, then the haze, then the white. Each pixel reads one big, slow noise
  field (where violet wants to be) at three points: at the pixel, a little
  above it, and a little below. If there's violet just below, the pixel is
  throat. If there's violet just above, it's haze. That keeps yellow → violet
  → haze in the photo's order without drawing a shape.
- **The violet mass.** Lumps of deeper violet are made with noise, with
  soft, roundish pale flecks (thresholded noise, wide edges) and two to three
  wandering white grooves. The violet darkens right beside each groove, where
  the tissue folds.

- **Ink-blot symmetry.** The page is folded down the middle before
  anything is drawn: `p.x = -abs(p.x)`. Then every mark on the left has a
  mirror twin on the right, the way ink pressed between a folded sheet does.
  The fold is free: one line, and the whole pattern follows it.
- **Blot envelope.** *Blot shape* adds to the violet field near the middle
  (and most of all along the fold, where ink pools) and subtracts toward the
  edges. A noisy rim splits it into lobes and stray spatters. At 0 the pattern
  fills the page, and at 1 it's one blot on bare paper. The envelope is
  measured before the slow drift, so the blot stays put while the texture
  inside it moves.

Its sliders are *Mirror*, *Blot shape*, *Pattern scale*, *Violet coverage*, *White flecks*, *Fleck
size*, *Throat yellow*, *Softness*, *Veins* and *Grain*.

**Reviewed for likeness.** A separate reviewer compared each render with the
photo (with measured colours) over three rounds. The scores went from colour
6/10 and pattern 3/10 to colour 7 and pattern 5. Two attempts were dropped
along the way: a tiled motif, which read as repeating wallpaper, and a
Voronoi cell net, which read as crackle glass. What's still off: the photo's
violet sits in one clear patch, where the page repeats it, and the real
flecks are a little crisper inside the densest violet.

## Controls

| Control | What it changes |
| --- | --- |
| Mode | Flower, or Ink blot (the flat texture, mirrored). |
| Speckle density | How strongly the violet mask fills in (freckles → solid). |
| Dot size | The scale of the speckle noise. |
| Velvet sheen | The strength of the rim term. |
| Sugar sparkle | The strength of the cell glints. |
| Veins | The contrast of the fan stripes and nectar guides (in flat mode, the grooves too). |
| Translucency | How much background shows through the rims. |
| Ruffle | The amplitude of the edge noise. |
| Grain | The film grain. |
| Backdrop | Sage or paper. |
| View | Final, distance, normals, speckle mask, light only. |

URL parameters: `?mode=flat` for the flat page, any control by name
(`?density=1.4&view=2`), `?mute=sheen,sparkle`, `?t=3` to freeze time (for
screenshots), `?light=-0.5,0.6`, `?focus=x,y,zoom` to frame a detail,
`?graph` to open the node graph and `?clean` to hide the UI.
