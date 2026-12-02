# Mature shared wardrobe and accessory audit

Phase 7.6 uses the matching Adult anatomy, neck, shoulder, crown, bridge and earlobe coordinates for `mature-male` and `mature-female`. The garment and accessory choices point to the same authored layer IDs and PNG paths as Adult. The Mature registration explicitly lists the reviewed IDs per template. Each layer retains its original frame, pivot, palette, accessory offset and occlusion metadata.

## Basic outfits

| Saved index | Male Adult label | Female Adult label | Fit |
| --- | --- | --- | --- |
| 0 | Formal Suit | Formal Suit | Body and matched front collar on both |
| 1 | Blue Layers | Ribbon Blouse | Body and matched front collar on both |
| 2 | Casual Tee | Half-Zip | Body and matched front collar on both |
| 3 | Denim Jacket | Hanni Layered Tee | Body and matched front collar on both |
| 4 | Hoodie | Cherry Tank Top | Male body and front collar. Female open neckline with shared upper-body skin |

These are existing default indices. Shop items use the existing wardrobe IDs and ownership. The workbench uses the corresponding Adult names from the existing outfit label resolver.

## Purchased wardrobes

| Template | Accepted IDs | Required layers |
| --- | --- | --- |
| Male | `casual-tee`, `ferrari-jacket`, `itadori-hoodie`, `jester-hoodie`, `korean-tshirt`, `leather-jacket`, `manchester-united`, `spidey-hoodie`, `spidey-shirt`, `white-hoodie`, `white-sweatshirt` | Existing body and front collar for each |
| Female | `female-bape-hoodie`, `female-formal-shirt`, `female-fur-hoodie`, `female-newjeans-jersey`, `female-sailor-tee` | Existing body and front collar |
| Female | `female-blue-dress`, `female-black-halter`, `female-off-shoulder`, `female-sports-bra` | Existing garment body and shared `body_female_adult_upper` with six skin palettes |

The Mature template records the expected collar or upper-body dependency for each accepted garment. In a closed outfit, the body's original draw order and the matching front collar control the neckline. The five open Female fits retain their existing skin aperture polygons in `upperBody.exposedSkin` and their existing `neckJoin` cutoff on the head. The upper body draws below the head. The open garment draws over the clipped anatomy and tattoo. The Adult metadata supplies the exact guides, so no separate Mature neck or shoulder art is needed.

All six Adult necklaces keep their original normal and tucked layers. Closed or covered necklines use the tuck when required, including the Black Halter. Cherry Tank Top, Blue Dress, Black Off-Shoulder, and Sports Bra use the full necklace above the exposed neckline. Male Casual Tee, Charcoal Raglan Tee, Manchester United Jersey and Spidey Shirt also keep the full necklace. The remaining Male garments tuck it beneath the collar. The runtime inventory checks both variants.

## Basic outfit and hairstyle review

The workbench artwork was rendered at natural gray level 3 (age 64 with profile 0). The matrices use the saved basic indices above.

| Male hair | 0 | 1 | 2 | 3 | 4 |
| --- | --- | --- | --- | --- | --- |
| Bald | Pass | Pass | Pass | Pass | Pass |
| Tousled | Pass | Pass | Pass | Pass | Pass |
| Side Part | Pass | Pass | Pass | Pass | Pass |
| Buzz Cut | Pass | Pass | Pass | Pass | Pass |
| French Crop | Pass | Pass | Pass | Pass | Pass |
| Two Block | Pass | Pass | Pass | Pass | Pass |
| Taper Fade | Pass | Pass | Pass | Pass | Pass |
| Curtains | Pass | Pass | Pass | Pass | Pass |
| Low Fade | Pass | Pass | Pass | Pass | Pass |
| Mullet | Pass | Pass | Pass | Pass | Pass |

| Female hair | 0 | 1 | 2 | 3 | 4 |
| --- | --- | --- | --- | --- | --- |
| Bald | Pass | Pass | Pass | Pass | Pass |
| Bob | Pass | Pass | Pass | Pass | Pass |
| Ponytail | Pass | Pass | Pass | Pass | Pass |
| Short Wolf Cut | Pass | Pass | Pass | Pass | Pass |
| Bun | Pass | Pass | Pass | Pass | Pass |
| Braided Shaggy Bob | Pass | Pass | Pass | Pass | Pass |
| Butterfly Bob | Pass | Pass | Pass | Pass | Pass |
| Two-Tone Long Layers | Pass | Pass | Pass | Pass | Pass |

At the shoulders, Mullet nape and Ponytail stay behind the corresponding garment body. Bob and Short Wolf Cut leave the white collar or tank strap readable where they naturally meet the neck. Braided Shaggy Bob and Butterfly Bob remain in front at the sides and retain their rear volume below the ears. Two-Tone Long Layers partly cover the front of broad collars and outfit graphics by design. The Male high hoodie and stand collars hide part of the Mullet nape in the same places as Adult. Hanni Layered Tee keeps its narrower authored sleeve silhouette. Closed and open silhouettes were compared with the same Adult choices. The original open-shoulder artwork retains its existing sculpted shoulder shading and the Fur Collar Hoodie retains its high neck trim.

All 20 purchased garments were rendered on Mature with both the default hairstyle and a long hairstyle. Adult comparison sheets used Bald and a long hairstyle to expose collar and shoulder shapes. The shared Female upper-body join has a faint horizontal line at the base of the neck on the darkest skin in the full-scale Black Halter comparison. The same join is visible in Adult, with no exposed alpha gap around it. The original PNGs and anchors are unchanged. The full purchased garment, hairstyle and accessory Cartesian product remains untested.

## Accessories

| Category | Registered Mature choices |
| --- | --- |
| Headwear on both | Black Cap, White Cap, New Era Cap, Fedora, `ducati-cap`, `ferrari-racing-cap`, `monsters-university-cap`, `mugiwara-straw-hat`, `nba-snapback`, `spidey-cap` |
| Additional Female headwear | `french-beret`, `ribbon-headband`, `ribbon-bow` |
| Eyewear on both | Cat-Eye Frames, Square Frames, Tony Stark Glasses, Round Frames, Aviators, Prescription Frames, `tide-frames`, `dusk-frames` |
| Additional Female eyewear | `oval-gold-frames`, `rose-clear-frames` |
| Earrings on both | `seed-earclips`, `kite-earclips` |
| Additional Female earrings | `pearl-stud-earrings`, `silver-star-earrings` |
| Neckwear on both | `moon-chain`, `woven-chain` |
| Additional Female neckwear | `heart-pendant`, `velvet-choker` |
| Both templates | Piercings `stud`, `ring`, `gem`. Tattoos `sprig`, `comet`, `waves`. Natural makeup `On` and `Freckles` |
| Male facial hair | Light Stubble, Heavy Stubble, Mustache, Goatee, Short Beard, Full Beard |

The front and rear Canvas pigment passes inherit the parent hair clip. Tests cover all 204 headwear and hair requests, including Bald and simple or paired hair. 203 resolve. Female Ribbon Bow with Bald is the rejected combination. Its Adult clip art floats above the scalp without a lock to hold it, so Mature requires fitted hair for that item. A selected bow remains equipped during fallback. The ribbon headband still wraps around a bare scalp and the bow retains its original per-hairstyle placement where supported. Brim bands cover the same crown pixels at gray level 0, natural level 3 and with dye. High hats can obscure most early gray on short or swept styles without exposing a crop above the brim.

Eyewear keeps the original bridge and arms. Front locks can obscure the earlobe, earrings or piercing. Opaque eyewear, facial hair and enough makeup cover the aging marks naturally due to the existing paint order. Light stubble and beards follow the selected hair palette. Scalp masks are never applied to the beard or eyebrows. Makeup retains the game's existing temporary behavior, including its scheduled removal. The renderer reads the requested style without mutating it.

The exact unresolved IDs per template are generated by `node scripts/report-mature-readiness.mjs` and listed in [coverage](COVERAGE.md). Shared missing wardrobe IDs are `canvas-crew`, `harbor-suit`, `track-zip`, `night-pass`, `shop-coat`, `festival-wrap`, `velvet-collar`. Shared unsupported hats are the legacy Ferrari Edition Cap, Knit Beanie, Bucket Hat, Sun Hat, `rain-crown`, and `lookout-hat`. Template-specific garments and accessories remain scoped to the corresponding original eligibility. Female facial hair and unavailable hairstyle IDs stay unresolved. Mature introduces no substitutions or omissions. Use [technical validation](MATURE-TECHNICAL-VALIDATION.md) for measured coverage, failures and lifespan fixtures.
