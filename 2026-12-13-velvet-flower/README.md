#2026-12-13 · Velvet Flower

Asmall white flower with a speckled violet lip, painted by one fragment
shader.There are no meshes and no textures: every pixel works out which
petalsit's inside, how each one is curved there, and what colour it is,
thenstacks them back to front. It's flat 2D, but the petals are lit as if
theyhad shape.

![VelvetFlower](./preview.png)

```sh
buninstall
bunrun dev      # http://localhost:3000
bunrun build    # static build in dist/
```

Movethe pointer to move the light (the sheen and the sparkle follow it).
Whenyou leave it alone, the light drifts. <kbd>P</kbd> opens the node graph,
<kbd>H</kbd>hides the controls. The **View** menu shows the shader's
intermediatebuffers: the distance field, the normals, the speckle mask, and
thelighting on its own.

##Observe

**Reference:**a phone photo of a Chinese violet (*Asystasia gangetica*),
whichgrows wild in gardens and roadsides.

![Referencephoto](./reference.jpg)

WhatI noticed, and why it looks good:

|# | What I noticed | Why it looks good | Recreated by |
|--- | --- | --- | --- |
|1 | **Five soft, rounded petals** of different sizes: two upper lobes, two side lobes, and a big **lower lip** that hangs down to a blunt point. Their edges wobble a little. | Unequal petals read as a real flower, not a logo. The lip is a landing pad for bees, so it's the biggest and most decorated. | [Petal SDF](#petals-as-signed-distance-fields) |
|2 | Petals **overlap**: the upper-left lobe sits over its neighbour and casts a faint shadow onto it. | Overlap is the cheapest depth cue there is. | [Layering](#layering-back-to-front) |
|3 | The white is **not flat**. Each petal is cupped, with a soft groove down the middle, and the edges roll away. Shadowed parts go **cool blue-grey**, not grey. | A white object shows its shape only through shading, and shade in daylight is lit by the blue sky. | [Height → normal](#fake-3d-from-a-height-field), [wrap lighting](#wrap-lighting-and-blue-shadows) |
|4 | The **violet patch** is made of tiny dots and streaks. It's solid in the middle, breaks into loose freckles at the edges, fades into a lavender haze, and is cut by **white vein lines** and a central groove. | Pattern made of particles feels organic, and the dense-to-sparse gradient gives it depth. | [Speckle](#speckle-dots-that-grow-into-a-net) |
|5 | The **throat** is pale yellow-green with fine green guide lines, and two **dark anthers** peek out under the upper lip. | The warm centre and lines pull your eye in (to a bee, they point at the nectar). | [Throat](#the-throat) |
|6 | Faint **veins fan out** along each petal. | Tiny repeated structure at a second scale makes the surface feel like tissue. | [Veins](#veins-fan-stripes) |
|7 | The surface has a **velvety, sugary** look: brighter where it turns away from you, with a fine granular texture and a few glints. | Petal skin is made of tiny dome-shaped cells. They scatter light at grazing angles and a few catch the sun. | [Velvet sheen](#velvet-sheen), [sugar sparkle](#sugar-sparkle) |
|8 | The **edges are thin and slightly see-through**, a little greyer than the body. | Thin tissue lets the background through, which separates the petal from what's behind it. | [Translucency](#edge-translucency) |
|9 | The flower is **sharp against a soft green blur**. | Shallow depth of field isolates the subject. | [Backdrop and finish](#backdrop-and-finish) |

**Sideby side.** The photo and the shader at a similar crop:

![Photovs shader](./compare.jpg)

What'sstill off: the real violet is chunkier, with bigger blotches and a
softerhaze at the bottom, and the real lip is pinched into a deeper fold.
Thetwo right-hand petals in the photo are really one petal folded, which the
shaderdraws as two.

**Stagestrip.** The same frame with one stage muted at a time (`?mute=` in
theURL, a checkbox, or a click on a node in the graph):

![Stages](./stages.jpg)

Muting**Folds** shows how much the white depends on shading: without it the
petalsare paper cut-outs. Muting **Speckle** turns it into a different
species.

**Debugviews.** What the shader computes on the way:

![Views](./views.jpg)

##The build

```
pixel─► flower space ─► 5 × petal SDF ──► distance, petal UV, height
                               │                   │
                               │          height ─► normal (finite differences)
                               │                   │
                     throat, speckle, veins ─► albedo ─► wrap light + blue shade
                                                   │
                    + velvet sheen + sugar sparkle + edge translucency
                                                   │
              backdrop + drop shadow ─► stack petals back to front ─► grain, vignette
```

Allof it is in `src/flower.glsl.ts`. `src/renderer.ts` is a small WebGL2
wrapperthat draws one triangle over the screen, `src/main.ts` wires the
controlsand the light, and `src/pipeline.ts` is the node graph.

##The pipeline as a node graph

Press<kbd>P</kbd>. It's the same Blender-style panel as the earlier days,
rewiredfor this shader. The rows show live uniform values, and the
thumbnailsare the shader itself, rendered into a small second canvas in its
debugviews (distance, normals, speckle mask) and at close-up crops. Click a
nodeto mute its stage.

##Concepts

###One shader, every pixel at once

Afragment shader runs once per pixel, in parallel, and a pixel can't ask
itsneighbours anything. So the whole picture has to be written as a
**functionof position**: `colour = f(x, y)`. That sounds limiting, but it
meansyou never build geometry. You describe shapes as maths and ask "am I
inside?"everywhere.

`main()`turns the pixel into **flower space** (the throat is near the
origin,the flower is about 4 units wide) so the shapes don't depend on the
screensize. `uSpan` is how many units fit in the screen's height, picked so
theflower always fits.

###Petals as signed distance fields

A**signed distance field (SDF)** gives, for any point, the distance to a
shape'sedge: negative inside, positive outside. It's more useful than a
plaininside/outside test:

-**Anti-aliasing for free:** `smoothstep(px, -px, d)` fades over one pixel at
 the edge.
-**Bands near the edge:** `d` between −0.1 and 0 is the rim, which is how
 translucency and the rolled edge are found.
-**Offsets are shadows:** the same SDF sampled a little toward the light is
 the shadow the shape casts.

Eachpetal is an **egg**: an ellipse along the petal's axis, from its base
nearthe throat to its tip. The petal's local coordinates are `x` across and
`y`along. Before measuring, `x` is divided by a width factor that shrinks
towardthe base (`TAPER`) and toward the tip (`PINCH`), so the ellipse
narrowsinto a stalk at one end and a blunt point at the other. `SKEW` bends
thecentre line so the petal isn't symmetric.

Thedistance to an ellipse has no simple exact formula, so this uses Inigo
Quilez'scheap approximation, which is accurate near the edge, where it
matters:

```glsl
floatk0 = length(e / r), k1 = length(e / (r * r));
floatd  = k0 * (k0 - 1.0) / k1;
```

The**ruffle** adds noise to `d`, sampled by the angle around the ellipse.
Theangle is fed in as a unit vector, not as `atan()`, so there's no seam
wherethe angle wraps from π to −π.

Thepetal also hands back its own **UV**: `u` across (−1 to 1) and `v` along
(0at the base, 1 at the tip). Every pattern after this is drawn in petal UV,
soveins fan out and speckles stream down the lip without any extra work.

###Layering back to front

Thisis the **painter's algorithm**: draw the furthest thing first and paint
overit. The order is the throat, then the right and left side lobes, the
upper-rightlobe, the upper-left lobe, and the lip last.
`col= mix(col, petalColour, coverage)` per layer.

The**contact shadow** where petals overlap: while shading petal *i*, sample
everypetal above it at a point nudged toward the light. If that point is
insidea higher petal, this pixel is in its shadow, so it's shaded toward
thecool shadow colour.

###Fake 3D from a height field

Aflat egg shape looks like a sticker. To light it, the shader makes up a
**height**at each point:

-a **dome** that's high in the middle and rolls off at the rim:
 `1 − (1 − inside)³`, where `inside` is the distance into the petal,
 normalised;
-a **groove** down the middle (deeper on the lip, where the real one
 folds);
-slow **undulations** from fbm noise;
-a **dip at the base**, where the petal disappears into the throat.

The**normal** is the slope of that height, measured with two extra samples
(finitedifferences): `N = normalize(−∂h/∂x, −∂h/∂y, 1)`. That one vector is
whatmakes a 2D shape read as curved, and the sheen and sparkle depend on it
too.The *Normals* view shows it.

`dFdx`/`dFdy`would be cheaper, but they're measured over 2×2 pixel blocks.
Noisyheights turn blocky, and they're undefined inside the petal loop's
branches.

###Wrap lighting and blue shadows

PlainLambert lighting (`N·L`) drops to black on the far side of a curve,
whichis too harsh for thin, light-filled petals. **Wrap lighting** shifts
andrescales it so light wraps around the form:

```glsl
floatwrap = clamp((dot(N, L) + 0.55) / 1.55, 0.0, 1.0);
```

Then,rather than multiply white by a darker grey, the shader **blends
betweentwo light colours**: a warm sun and a cool sky-blue fill. A white
petalin shade is lit by the blue sky, so its shadows are blue-grey. That
onechoice does most of the work in making the white look like a real
objectin daylight. The *Light only* view shows it.

###Speckle: dots that grow into a net

Theviolet patch is built in two steps.

1.**A mask** says how much violet each spot of the lip *wants*. It's a soft
  band from just under the throat to about two-thirds down, narrowing at
  the sides, with noise on its edges and fbm blotches that make some areas
  heavier.
2.**Thresholded noise** turns that into marks. The rule is "violet where
  noise < mask", so:
  - where the mask is low, only the lowest dips in the noise pass, and you
    get **isolated dots**;
  - as the mask rises, the dots **grow and fuse into a net**;
  - where it's highest, it's almost **solid**, with a few white flecks left.

  That's how a halftone works, and why the gradient from freckles to solid
  looks natural.

Thenoise is sampled in petal UV, **stretched along the petal** (higher
frequencyacross than along) and domain-warped, so the marks come out as
streaksrunning toward the tip, like the photo. A second, finer layer of
Voronoidots adds the loose freckles at the top of the lip and around the
edges.**White veins** are a few wandering stripes in `u`, and the central
groove,multiplied out of the violet. A **lavender halo** is mixed in around
thedots before the dots themselves, the way pigment bleeds into the tissue
aroundit.

*Speckledensity* scales the mask, so more density means bigger, merged
blotches,not more dots. *Dot size* scales the noise frequency.

###The throat

Thethroat is the mouth of the flower's tube, so it's drawn **first**,
behindevery petal, as a soft yellow-green oval. You only see it through the
gapbetween the upper lobes and the lip. It's shaded darker under the upper
lip,it has green **nectar guides** (stripes in angle around a point just
underthe upper lip), and two tiny ellipses for the **anthers**. The base of
everypetal is tinted toward the same yellow-green, so the colour seems to
seepout of the throat.

###Veins: fan stripes

`fract(u× 5)` gives evenly spaced stripes across the petal. Because `u` is
normalisedto the petal's width at each `v`, the stripes **spread apart as
thepetal widens**, which is how real veins fan out. A little noise bends
them,and they fade out at the base and the tip.

###Velvet sheen

Velvet,peach skin and petals all have tiny fibres or cells that stand up
fromthe surface. Head-on you look between them. At a grazing angle you see
theirsides, which scatter light back. So velvet is **brightest at the
silhouette**,the opposite of a plastic highlight. The cheap version is a
fresnel-like**rim term** on the normal:

```glsl
floatrim = pow(1.0 - N.z, 1.6);   // N.z = N·V when you look straight down
c+= sheen * rim * coolWhite;
```

Hereit lights up the rolled edges and the walls of the central groove.

###Sugar sparkle

Petalskin is a tiled layer of **conical cells**. Two effects come from
that,both made with one **Voronoi** pattern at about 48 cells per unit:

-**Texture:** each cell is a tiny dome, a little brighter in the middle, so
 the surface gets a fine granular grain.
-**Glints:** each cell gets a random tilt from its cell id
 (`hash22(id)`), and its own little normal. Where that normal lines up with
 the half-vector between the light and the eye, it flashes
 (`pow(N·H, 400)`). Only a handful of cells line up at once, and as the
 light moves, different cells take over, so the surface **twinkles**.

Thisis the same idea as glitter shaders and the "sparkle" in snow: a random
facetper cell, then a very tight specular lobe.

###Edge translucency

Inthe last ~0.1 units of each petal (where the SDF is near 0), the colour
ispulled toward a mix of itself and the **backdrop colour**. Thin tissue
transmitslight, so the rim takes on a little of the green behind it and
losessome of its brightness. It's subtle, but it's why the edges read as
thinrather than cut out of card.

###Backdrop and finish

-**Backdrop:** a radial gradient in sage with very-low-frequency fbm blotches
 for out-of-focus foliage, or **Paper** for a light studio look.
-**Drop shadow:** the union of all petal SDFs, sampled at an offset toward
 the light and blurred by a wide `smoothstep`. It's offset, smoothed
 distance: no blur pass needed.
-**Vignette and film grain:** a per-pixel hash that changes every frame. The
 grain also hides banding in the smooth gradients.

##Controls

|Control | What it changes |
|--- | --- |
|Speckle density | How strongly the violet mask fills in (freckles → solid). |
|Dot size | The scale of the speckle noise. |
|Velvet sheen | The strength of the rim term. |
|Sugar sparkle | The strength of the cell glints. |
|Veins | The contrast of the fan stripes and nectar guides. |
|Translucency | How much background shows through the rims. |
|Ruffle | The amplitude of the edge noise. |
|Grain | The film grain. |
|Backdrop | Sage or paper. |
|View | Final, distance, normals, speckle mask, light only. |

URLparameters: any control by name (`?density=1.4&view=2`), `?mute=sheen,sparkle`,
`?t=3`to freeze time (for screenshots), `?light=-0.5,0.6`,
`?focus=x,y,zoom`to frame a detail, `?graph` to open the node graph and
`?clean`to hide the UI.
