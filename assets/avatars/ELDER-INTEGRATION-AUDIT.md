# Elder shared catalog integration

Phase 8.5–8.7 completes the development workbench catalogs for `elder-male` and `elder-female`. Both retain the same scalp, head, facial anchors, garment bodies, collars, upper-body fit, and accessory offsets as their corresponding reviewed Mature templates. The complete Elder resolver uses the existing `Appearance` and shared compositor. Hair, outfit and equipment IDs remain the ones already saved by the game. See the [anatomy audit](ELDER-ANATOMY-AUDIT.md), [facial aging audit](ELDER-AGING-AUDIT.md), and [technical validation](ELDER-TECHNICAL-VALIDATION.md).

## Approved shared hairstyles

| Template | Hairstyle IDs | Pairing review |
| --- | --- | --- |
| Male | Tousled, Bald, Side Part, Buzz Cut, French Crop, Two Block, Taper Fade, Curtains, Low Fade, Mullet | All ten with each of five basic outfits. Mullet's rear strands stay beneath the collar and body where they meet. |
| Female | Bob, Bald, Ponytail, Short Wolf Cut, Bun, Braided Shaggy Bob, Butterfly Bob, Two-Tone Long Layers | All eight with each of five basic outfits. Long Layers retain the intentional warm accents and may cover some clothing graphics. |

The 25 foreground and rear assets and the 79 Mature pigment crops keep their existing paths. Bald is the empty hair group. The Tousled and Bob rear assets intentionally contain zero shared pigment passes. Closed high collars can hide part of the Mullet nape. Female Ponytail and long rear assets remain behind the body, while front locks remain in front of the garment or neckline. Foreground and rear colors use the existing palette definitions.

## Gray level and measured coverage

`portraitAging()` still clamps steps to 0–4. At age 65 defined profiles can produce ranks 1–3. A defined profile reaches rank 4 at `71 + Appearance.aging`, including age 75 for profiles 0–4 and age 82 for every existing profile. An undefined Elder profile uses rank 3 even at age 90. Dye suppresses gray across all ranks. These age and dye values select a visual layer while the saved color remains available to the resolver.

The completed Elder references show substantially more silver than the existing rank-4 crops. A stage-specific additive pass was fitted for the two reference hairstyles. This measured the eligible visible foreground pixels in an unclipped composition. Eligible pixels are the existing warm, near-opaque pigment core, so the denominator excludes deep outlines, neutral details and incidental edge colors. Percentages count any active crop alpha. The weighted column multiplies each affected pixel by its opacity, which gives a separate indication of the strength.

| Hairstyle | Eligible pixels | Rank 0 | Rank 1 | Rank 2 | Rank 3 | Shared rank 4 | Elder rank 4 | Elder rank 4 weighted |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Tousled front | 220,760 | 0% | 3.10% | 5.50% | 7.86% | 9.46% | 62.27% | 51.41% |
| Bob front | 336,961 | 0% | 3.64% | 4.40% | 5.32% | 7.22% | 70.03% | 56.54% |

The additions tint 116,586 Tousled and 211,628 Bob pixels outside any existing rank mask. They follow six paths along painted locks in each front raster. A five-pixel sampling grid and graduated opacity keep the stroke placement stable. The base luminance drives the silver tint. Darkest strands, outline, non-hair, and edge pixels remain protected. The two references provide visual evidence for stronger surface graying on these two hairstyles. The other 14 non-Bald choices retain the existing strand coverage, including fade boundaries, hair ties and the Two-Tone Long Layers accents.

| Added file under `layers/pigment/` | Frame in parent coordinates | Bytes |
| --- | --- | ---: |
| `male-tousled-front.elder-gray-4.png` | 95,30 / 625×470 | 65,083 |
| `hair_female_bob_front.elder-gray-4.png` | 20,14 / 680×821 | 12,530 |

Run `node scripts/prepare-elder-hair.mjs --check` to reproduce these two files and their frame metadata. The total is 77,613 bytes. The new rank-4 passes use the same parent Canvas and `source-atop` rendering, which retains the original alpha. Headwear clips the same parent geometry with natural gray or dye. Mature still has its original level-4 crops and no Elder extension.

## Outfit and equipment mappings

| Basic index | Male | Female |
| --- | --- | --- |
| 0 | Formal Suit | Formal Suit |
| 1 | Blue Layers | Ribbon Blouse |
| 2 | Casual Tee | Half-Zip |
| 3 | Denim Jacket | Hanni Layered Tee |
| 4 | Hoodie | Cherry Tank Top |

Male purchased outfit IDs are `casual-tee`, `ferrari-jacket`, `itadori-hoodie`, `jester-hoodie`, `korean-tshirt`, `leather-jacket`, `manchester-united`, `spidey-hoodie`, `spidey-shirt`, `white-hoodie`, and `white-sweatshirt`. Female IDs are `female-bape-hoodie`, `female-blue-dress`, `female-formal-shirt`, `female-black-halter`, `female-fur-hoodie`, `female-newjeans-jersey`, `female-off-shoulder`, `female-sailor-tee`, and `female-sports-bra`. The 90 exact basic hair/outfit pairs were reviewed. Each of the 20 purchased outfits was reviewed on the reference style and one longer style, for 40 visual samples.

All accepted collared garments use the corresponding Mature front collar and original body geometry. Cherry Tank Top, Blue Dress, Black Halter, Off Shoulder and Sports Bra use the skin-aware `body_female_adult_upper`, the garment's exposed-skin polygon, and the head's neck join. Metals reuse the original or tucked variant according to the same outfit rule. The dark-tone Black Halter still has the inherited faint horizontal head-to-upper-body transition. Hanni Layered Tee retains the short, narrow sleeve silhouette authored in the Adult asset. Broad open garment necklines remain fitted. The complete illustration does not certify every wardrobe, haircut and cosmetic combination.

| Category | Male | Female |
| --- | ---: | ---: |
| Headwear | 10 | 13 |
| Eyewear | 8 | 10 |
| Earrings | 2 | 4 |
| Neckwear | 2 | 4 |
| Beard and stubble | 6 | 0 |
| Makeup / freckles | 1 / 1 | 1 / 1 |
| Piercing / tattoo | 3 / 3 | 3 / 3 |

The headwear choices shared across both templates are Black Cap, White Cap, New Era Cap, Fedora, `ducati-cap`, `ferrari-racing-cap`, `monsters-university-cap`, `mugiwara-straw-hat`, `nba-snapback`, and `spidey-cap`. Female adds `french-beret`, `ribbon-headband`, and `ribbon-bow`. The latter requires front hair. The roster and IDs for remaining equipment match the [Mature outfit audit](MATURE-OUTFIT-AUDIT.md), and [coverage](COVERAGE.md) lists unsupported choices. The resolver accepts 203 of 204 headwear requests, with Ribbon Bow and Bald as the one documented fallback. We rendered every accepted pair at age 75 with profile 0, and selected dyed, reference, paired rear, and Bald cases per headwear item. Diagnostic swatches included each accepted accessory category and dark skin. The full palette/hat/wardrobe/accessory Cartesian product remains outside the visual verification.

## Neck and compact readability

Both original references contain neck folds spanning the chin shadow and exposed neck, with some strokes continuing into the reference's shirt opening near y1000. The source contour does not transfer to a common safe aperture. Closed collars paint over the lower head, while the Female open garments split visible skin at y930 between the base head and an independent upper-body pass. Each of those five garments has its own exposed-skin polygon. A single flat neck PNG would either cross the join or be cut differently as the player switches outfits. A separate, six-tone pass would require validating both exposed-skin branches per garment. Neck aging is deferred, and the current face-only overlays remain above those joins. Extra forehead artwork, thinning, and separate eyebrow or beard graying remain optional.

The same-identity comparisons show stronger lower eyelids and nasolabial details on Elder at 1254 and 144 px. Ash, dyed, and Bald examples retain these cues, though at 44 and 36 px differences from Mature remain subtle. Eyebrows and beard still use the existing hair palette and retain their original color response. The standard web portrait clip prevents the extended gray pigment from showing above or through opaque hats.
