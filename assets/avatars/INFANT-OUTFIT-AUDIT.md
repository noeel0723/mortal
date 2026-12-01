# Infant basic outfit fitting audit

Run `node scripts/align-infant-outfits.mjs` and add `--check` to verify the generated PNGs, frames and report. All coordinates use the approved 1254 × 1254 canvases and viewer-left/right convention.

## Garment reuse

| Existing fitting candidate | Visual result |
| --- | --- |
| Child Male Raglan Crewneck, from Adult Casual Tee | Fits the neck after rescaling. The cream panel and long diagonal folds depart from the reference. |
| Child Male Graphite Sports Tee | Gray panels, white piping and the higher sport collar are visible on the Infant bust. |
| Child Female Hanni Layered Tee | The oversized printed graphic, pale fabric and blue rim depart from the simple charcoal target. |
| Corresponding Infant reference on each head | Isolate the original charcoal fabric and recover the authored sleeves, folds and hem. Fit the top around each clean neck. |

Both templates register `Charcoal Crewneck` as basic outfit index `0`. The mappings use distinct source and runtime PNGs per template. Basic indices 1–4 and purchased garments remain unresolved. The garment uses fixed source colors, with six skin palettes applied only to the existing head and facial layers.

## Anatomy and fitting

The clean neck and garment sections use alpha ≥128. Reference rim centers measure y1032 Male and y1027 Female. Lower-neck outline pigment starts around y1025 Male and y1015 Female at x627. The reference rim rises into the shoulders more sharply on Female. Each fit raises the central rim to cover the lower outline and uses local lift near the neck edges. Below the settling row, the original vertical placement and hem return. Both retain their original widths and the transparent space below the hem.

| Template | Chin / neck / provisional collar guides | Clean neck span | Reference fabric span | Reference shoulder spread from y1000 to y1040 | Fitted fabric span |
| --- | --- | --- | --- | --- | --- |
| infant-male | (627,972) / (627,1024) / (544,989) and (710,989) | y982 x536–716 (181 px) / y989 x536–716 (181 px) / y1000 x536–716 (181 px) / y1010 x553–699 (147 px) / y1023 x568–687 (120 px) / y1024 x568–687 (120 px) / y1032 x589–666 (78 px) | y982 x506–746 (241 px) / y1000 x470–783 (314 px) / y1040 x403–850 (448 px) / y1075 x386–868 (483 px) / y1100 x378–876 (499 px) / y1150 x358–894 (537 px) / y1179 x392–861 (470 px) | 67 left / 67 right over 40 px of drop | y1000 x450–802 (353 px) / y1040 x403–850 (448 px) / y1100 x378–876 (499 px) / y1179 x392–861 (470 px) |
| infant-female | (627,955) / (627,1012) / (542,987) and (713,987) | y965 x536–717 (182 px) / y987 x529–724 (196 px) / y1000 x539–714 (176 px) / y1010 x556–698 (143 px) / y1013 x556–698 (143 px) / y1012 x556–698 (143 px) / y1026 x577–677 (101 px) | y970 x512–739 (228 px) / y1000 x455–790 (336 px) / y1040 x400–852 (453 px) / y1075 x379–872 (494 px) / y1100 x369–883 (515 px) / y1150 x358–894 (537 px) / y1213 x457–796 (340 px) | 55 left / 62 right over 40 px of drop | y1000 x433–811 (379 px) / y1040 x399–852 (454 px) / y1100 x369–883 (515 px) / y1213 x457–796 (340 px) |

| Template | Original PNG · canvas · SHA-256 prefix | Source → target rows | Local lift (distance, pixels) | Fitted rim and aperture | Last solid body row |
| --- | --- | --- | --- | --- | --- |
| infant-male | `references/male_infant_reference.png` · 1254×1254 · `bbd910d0d035` | 982 → 981 / 1032 → 1024 / 1065 → 1065 / 1254 → 1254 | [0,0] [35,0] [55,3] [72,5] [86,3] [103,0] · fade y1019–1055 | y1024 · 78 vertices · collar core [533,978,187,58] | y1179 |
| infant-female | `references/female_infant_reference.png` · 1254×1254 · `b3a9dfeab622` | 970 → 969 / 1027 → 1014 / 1070 → 1070 / 1254 → 1254 | [0,0] [31,0] [51,2] [66,4] [82,2] [101,0] · fade y1010–1050 | y1014 · 64 vertices · collar core [526,967,202,62] | y1213 |

Charcoal fabric is selected below the chin within x330–927. The shared fitter retains the torso-connected component and its close source fringe. It samples the selected source once with nearest-neighbor. Outfit pixels over the clean neck form the front collar. The rest form the complementary body. The traced neck aperture preserves the connected exposed skin above the rim. No upper-body extension is required. The script checks actual skin contact and continuous fabric across 141 central columns. It also checks that the center rim stays above the dark lower-neck outline and the authored solid hem is preserved.

| Template | Aligned runtime PNG | Frame x/y/w/h | Neck pivot x/y |
| --- | --- | --- | --- |
| infant-male | `outfit_infant_male_basic_0.png` | 356, 978, 541, 204 | 271, 46 |
| infant-male | `collar_infant_male_basic_0.png` | 533, 978, 187, 58 | 94, 46 |
| infant-female | `outfit_infant_female_basic_0.png` | 345, 966, 562, 250 | 282, 46 |
| infant-female | `collar_infant_female_basic_0.png` | 526, 965, 202, 64 | 101, 47 |

## Hair and garment review

| Template | Hairstyle ID | Basic outfit 0 |
| --- | --- | --- |
| infant-male | Bald | Reviewed |
| infant-male | Tousled | Reviewed |
| infant-male | Crop | Reviewed |
| infant-male | Sweep | Reviewed |
| infant-female | Bald | Reviewed |
| infant-female | Tousled | Reviewed |
| infant-female | Crop | Reviewed |
| infant-female | Sweep | Reviewed |

Female Tousled wisps end at y901 behind the head, above the collar. This short outfit leaves the ears clear of fabric. The tiny right-crown irregularity noted in the hairstyle audit remains visible only on close inspection and uses the same geometry in this composition.

Browser review uses the original palette and the darkest skin with Honey hair and Violet eyes. With matching bald portraits for comparison, Infant reads shorter than Child at 144 px and retains its rounder head and smaller, higher hem silhouette at 44 and 36 px. Fine collar stitching and facial details become less readable at the smallest sizes.

## Workbench and readiness

Select Male infant or Female infant at age 1 on `/avatar-preview.html`, then choose Complete Infant Avatar. Inspect the individual Outfit, Front collar, Back hair and Front hair layers. Use the completed reference, adjustable overlay, anatomical and bounds guides, 1:1 canvas, and 144, 44, and 36 px samples. The original clean base and both calibration modes are available separately.

The two foundations are ready for technical lifespan validation with isolated renderer eligibility. The supported set combines 288 facial combinations with the four exact hair IDs and basic outfit 0. Both Sharp variants, other hair IDs, outfit indices 1–4, purchased items and unsupported cosmetics retain explicit compatibility diagnostics and require a whole procedural portrait in gameplay. Additional optional outfits would need age-specific closed-neckline art and garment review. The production runtime and precache still use the Adult and Teen allowlist.
