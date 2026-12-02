# Mature anatomy and aging overlays

This records Phase 7.3 facial work. See the [Mature hairstyle audit](MATURE-HAIRSTYLE-AUDIT.md) for Phase 7.5 hair support and the current workbench controls.

Phase 7.3 follows feasibility baseline `b1cd0413a28266a4d3c6f9e749fa0bb116fb6138` and registers `mature-male` and `mature-female` for facial calibration at preview age 55. Both reuse the corresponding 1254 × 1254 Adult clean head, anchors, palette files and face artwork. Mature represents ages 45–64. The production web allowlist still contains Adult and Teen. Mature gameplay displays the complete procedural portrait.

## Anatomical decision

| Template | Registered clean head | Registration |
| --- | --- | --- |
| `mature-male` | `male-adult-head` | Adult canvas, crown, face, ears, chin, neck and collar coordinates retained. The completed reference is slightly displaced on the canvas. The aging pigment is fitted locally to the shared anatomy. |
| `mature-female` | `female-adult-head` | Adult dimensions and all Adult anchors retained, including pupils (500, 615) and (754, 615). The narrower opening and uneven displacement measured in the reference informed the placement of each crease. The shared head and neck geometry were retained. |

The prior [anatomical audit](MATURE-ANATOMY-AUDIT.md) measures both references and shows where hairstyle or garment occlusion limits the anatomy comparison. Phase 7.3 applies an overlay into the existing coordinate system without introducing structural edits. The workbench compares Adult and Mature faces using identical facial raster sources, frames and palettes.

## Shared facial compatibility

| Component | Shared choices on each Mature template | Decision |
| --- | --- | --- |
| Eyes | Almond, Round, Sharp, Soft | Reuse original frames and iris masks. Each under-eye fit clears the union of all four variants. |
| Eyebrows | Classic, Straight, Arched | Reuse original frames and hair palettes. The upper face has no runtime aging marks. |
| Noses | Button, Straight, Wide, Upturned | Reuse original frames and skin palettes. The folds clear the shape union, including Wide. |
| Mouths | Natural, Smile, Full, Small | Reuse original frames and skin palettes. The fold endpoints remain outside every shape. |

There are 15 shared facial features plus one shared clean head per template. Each shared asset explicitly lists its matching Adult and Mature IDs. All 192 combinations per template compose, for 384 validated facial selections. The Adult catalog retains the original IDs and source references. The Mature catalog currently covers the head and face. Hair, outfits and accessories remain future fits.

## Promoted pigment and placement

`scripts/prepare-mature-aging.mjs` reads the two approved alpha-only region files per template from `diagnostics/mature/`. They can be reproduced from the unchanged completed references with `scripts/audit-mature-avatars.mjs`. The preparation script restores pupil-relative horizontal alignment separately for each eye, then searches downward from that eye's registered vertical alignment to maintain three transparent pixels of clearance from all Adult facial variants. It uses integer translations, so the source alpha needs no resampling. The script checks every retained sample against the Adult base and verifies clearance around both folds. It crops the combined region and emits frame metadata. The split region files remain available separately.

| Template | Region | Additional translation from 7.2 mask | Total translation from completed reference | Visible alpha samples |
| --- | --- | --- | --- | --- |
| Male | Left under-eye | (0, +13) | (−8, +23) | 608 |
| Male | Right under-eye | (−1, +8) | (−9, +18) | 502 |
| Male | Nasolabial pair | (0, 0) | (−8, +5) | 1,008 |
| Female | Left under-eye | (−8, +4) | (+10, +31) | 464 |
| Female | Right under-eye | (+11, 0) | (+29, +27) | 395 |
| Female | Nasolabial pair | (0, +2) | (+16, +24) | 942 |

The exposed Male forehead fragment and Female glabellar sample remain diagnostic. Their sharp ends and incomplete spans are visible when the head is uncovered. Outer-eye, cheek and mouth-adjacent shading from the completed references remains outside the runtime layer. Those areas touch eye or mouth art and include existing anatomical and hair shadows.

| Runtime ID | Neutral PNG | Frame x, y, width, height | Anchor and pivot | Palettes |
| --- | --- | --- | --- | --- |
| `aging_mature_male` | `layers/aligned/aging_mature_male.png` | 460, 673, 320, 134 | Origin, (−460, −673) | Original skin 0 and five `.skin-N.png` variants |
| `aging_mature_female` | `layers/aligned/aging_mature_female.png` | 453, 676, 345, 138 | Origin, (−453, −676) | Original skin 0 and five `.skin-N.png` variants |

Each prepared PNG uses a color at 68% of its skin midtone per RGB channel with reference-derived opacity. The PNG registry uses the existing skin palette keys, and the palette generator preserves each nonzero alpha value byte-for-byte. This adds twelve cropped assets including skin 0, totaling 35,959 bytes. The existing 1,085 variants retain their previous bytes. The generator treats any `aging` slot as relative skin-shadow pigment, so a future Elder template can point at different artwork without a renderer variant.

## Rendering and failure behavior

The template owns the required `aging` layer. Appearance catalogs and saved cosmetics have no aging selection. `composeAvatar()` inserts aging after the anatomical head and before tattoo, collar, neck accessory, makeup, freckles and facial layers. The existing open garment, tucked necklace, glasses, foreground hair and headwear ordering stays intact. The shared web layer renderer draws the cropped PNG as a normal image. Required missing PNGs, incompatible slot or template, invalid metadata and out-of-canvas frames produce resolver issues. When gameplay eligibility is explicitly enabled, the gameplay resolver falls back as a whole on any issue and the renderer holds the complete procedural portrait until all required images decode. The tests exercise isolated eligibility with a fixture garment. The real Mature templates have procedural gameplay and their overlay paths stay outside the production source inventory and precache.

The fixed Mature tint is suitable for the age-55 calibration. `Appearance.aging`, `hairColor` and `dyed` remain the character's deterministic profile and wardrobe inputs. Future intensity selection can use stage, age and the existing profile before composing an Elder or Mature overlay. Phase 7.3 performs no age-profile or save migration.

## Preview

Start the web dev server and open `/avatar-preview.html`. Select **Male mature** or **Female mature**. **Mature Facial Calibration** is the initial view. Use **Runtime aging** to compare the same face on and off, or choose **Adult face · same appearance**. **Reused Adult Clean Base Head** isolates the head. **Feasibility study · diagnostic masks** preserves the three independent sampled regions over a familiar Adult portrait. **Comparison reference** switches between the original Adult and Mature images. Use **Reference overlay**, **Show anchors**, **1:1 pixels**, and the runtime frame table for registration. The three compact previews use the same visible layers and selected palette.

The browser renders were inspected with the aging layer on and off, all 15 face variants individually per template, all six skin tones and the 1254, 144, 44 and 36 px views. Lower-eye lines and nasolabial folds stay distinct at native scale, including on the darkest skin tone, with no visible light patches. Round and Sharp eyes retain room below the lids. Wide Nose and Smile/Full Mouth stay clear of the fold endpoints. The under-eye marks are especially faint on Female at reduced scale. Both templates have subtle age cues at 144 px and much less separation from their corresponding Adult faces at 44 and 36 px. Hair pigmentation remains the next source of compact-size contrast.

## Verification

- `node scripts/audit-mature-avatars.mjs --check`, `node scripts/prepare-mature-aging.mjs` and its `--check` mode passed. The two fitted PNGs and frame metadata reproduced byte-for-byte.
- `npm run avatars:palettes`, `npm run avatars:palettes -- --check` and `npm run avatars:coverage` passed. The palette check verified 1,095 derivatives at 41.28 MiB.
- `npm run typecheck`, `npm run lint` and `npm test` passed. The unit suite completed with 330 passes, including the previous 327 tests. The new tests exercise all 384 selections, variant alpha clearance and whole-portrait fallback under test-only eligibility.
- `npm run test:web:avatar-preview` passed on the local Vite server. It checked both Mature calibration views and retained the Adult, Teen, Child and Infant workbench regressions.
- `npm run build:web` succeeded with Vite's large-chunk warning. The production inventory still has 886 avatar source keys. The emitted assets and service-worker precache contain no Mature overlays or references. The original PNG bytes match the baseline.

## Artwork requirements and next integration

No artwork is required for the current facial foundation. Further forehead and outer-eye art is optional and should be requested as individual transparent crease components if the next visual target calls for them.

| Candidate filename | Template | Need and fit |
| --- | --- | --- |
| `aging_mature_male_forehead.png` | `mature-male` | Optional full forehead treatment for uncovered styles. Register to the Adult 1254 × 1254 origin, crown (626, 195) and brows (516, 560)/(736, 560), with separation above all three eyebrow variants. |
| `aging_mature_female_forehead.png` | `mature-female` | Optional full forehead treatment when fringe is absent. Register to the Adult Female origin, crown (627, 193) and brows (497, 526)/(758, 526). Preserve a transparent skin field outside the linework. |
| `aging_mature_female_outer_eye.png` | `mature-female` | Optional isolated crow's-feet if needed for a stronger age cue. Register at the existing pupil guides (500, 615)/(754, 615) outside the union of the four eyelid shapes and verify eyewear clearance. |

For hairstyle fitting, start with Adult Tousled and Bob at their existing crown/scalp anchors, test paired front/rear masks across both ear occlusion zones, and add only template-compatible hair after review. For pigmentation, author sparse strand masks in fitted frame space rather than treating fixed rectangles as gray. Use the existing `Appearance.aging` profile and age to choose stable coverage, preserve alpha and pixel shading across all six hair ramps, synchronize front and rear strands, and honor `Appearance.dyed`. Validate cool highlights at 144, 44 and 36 px, then audit headwear and garment occlusion when those mappings are evaluated.
