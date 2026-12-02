# Mature technical validation

Phase 7.6–7.7 completes the `mature-male` and `mature-female` workbench foundations at ages 45–64. Both use their corresponding Adult base heads, facial geometry, and approved garment and accessory artwork. Age 55 is the default workbench comparison. The production web allowlist is still `adult-male`, `adult-female`, `teen-male`, `teen-female`. Mature, Child, and Infant are development-only. Elder currently resolves to a complete procedural portrait.

## Runtime and composition

| Template | Runtime PNG paths | Shared Adult paths | Mature-exclusive paths | Exclusive bytes | Basic hair/outfit pairs | Complete basic shapes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Mature Male | 311 | 267 | 44 | 148,780 | 50 | 9,600 |
| Mature Female | 304 | 257 | 47 | 49,724 | 40 | 7,680 |
| Total | 615 | 524 | 91 | 198,504 | 90 | 17,280 |

The resolver enumerated all 384 facial and 3,456 facial/hairstyle shape combinations before applying the five basic outfits per template. Counts include Bald and exclude palette Cartesian products. All 615 runtime files decoded successfully with valid dimensions and manifest registrations. The 91 existing Mature-exclusive files consist of 12 skin-aware aging variants and 79 grayscale pigment crops. The wardrobe integration uses the 524 existing Adult runtime paths without new PNG copies. The [outfit audit](MATURE-OUTFIT-AUDIT.md) lists the exact garment and equipment mappings, occlusion dependencies, both basic compatibility matrices, and the conditional Ribbon Bow restriction.

The composer requires the Mature aging overlay for the selected skin tone; missing or incompatible outfit collars, open-neckline upper body, tucked necklace paths, and natural pigment metadata also prevent incomplete PNG compositions. Runtime image loading retains the whole procedural portrait until decoding succeeds for every required layer. An unsupported hairstyle, garment, or equipped cosmetic preserves the original request and selects the same whole-portrait fallback. Mature has no substitutions or cosmetic omissions. Pigment crops share the parent hair frame and clipping, including when the hat covers the scalp. Bald has no hair layer. The 204 hair/headwear requests yielded 203 exact matches; Ribbon Bow with Bald was rejected because the attachment floats above a bare scalp.

## Generated and equipped Appearance

`node scripts/report-mature-readiness.mjs` samples 2,000 deterministic generated defaults per template at ages 45, 47, 55, 63 and 64. It rotates existing aging profiles and includes 250 samples with an undefined profile per template. All fallback reasons are emitted with per-category and intersecting counts. This fixture represents generated defaults. The report separately evaluates individual equipped items and deliberately mixed supported and unsupported fixtures.

| Template | Samples | Exact PNG | Substituted PNG | Procedural | Fallback reasons |
| --- | ---: | ---: | ---: | ---: | --- |
| Mature Male | 2,000 | 349 (17.45%) | 0 | 1,651 | Sweep 314, Tied 315, Bob 371, Crop 304, Long 347 |
| Mature Female | 2,000 | 318 (15.90%) | 0 | 1,682 | Sweep 333, Tied 337, Crop 342, Tousled 318, Long 352 |

The only fallback category for generated defaults was hairstyle, so there were no overlapping default reasons. A mixed request with Crop, an incompatible purchased garment and Sun Hat produced all three fallback reasons without changing Appearance. The supported mixed fixtures used Male Mullet, leather jacket, snapback, eyewear, chain and beard, and Female Ponytail, Black Halter, eyewear, heart pendant and tattoo. Actual gameplay remains procedural for all Mature characters under the production allowlist. `--inventory` lists exact PNG paths and byte sizes. Run `--verify-build` after building to check that the emitted runtime map and service worker contain the production files and exclude Mature-exclusive assets, including inline PNG data.

## Lifespan and persistence

The regression uses eight isolated fixtures with the actual `Age Up` action, portable save round trips, both anatomical templates, both boundaries, and dyed and undyed variants. Each fixture compares the underlying identity, Appearance, family links, purchased and equipped wardrobe, and cosmetic state across transitions. Existing time-limited gameplay cosmetics follow their existing rules.

| Boundary or state | Observed result |
| --- | --- |
| 44 → 45 | Adult resolves first. Mature resolves under test eligibility after the birthday and adds the required aging layer. The same anatomy, body, facial parts, hairstyle, garment and equipment remain registered. The tested profile does not go gray at 45. |
| 45–64 | Natural pigmentation uses the existing age/profile policy, with stable cumulative strand ranks. With profile 0 it is level 0 at 45, level 1 at 47, level 2 at 55 and level 3 at 63. An undefined profile stays unpigmented. Dye suppresses natural pigment while preserving the requested hair color. |
| 64 → 65 | The resolved stage becomes Elder, with a procedural portrait even under the test allowlist that enables Mature. Stored Appearance and identity continue across the boundary. |

The player seed, name, gender, birth year, household and family links, facial selections, pigmentation settings, beard, basic outfit index, purchased ownership and equipped item IDs were preserved. No live saves, IndexedDB data, NPCs, save schemas or appearance generators were modified.

## Visual review and reproduction

1. Open `/avatar-preview.html` on the local Vite server. Select **Male mature** or **Female mature**, then **Complete Mature Avatar**.
2. Compare **Adult avatar · same appearance** with **Mature completed reference** and **Original hair colors**. Enable **1:1 pixels** for 1254 × 1254. The portrait-size panel renders the same scene at 144, 44 and 36 px.
3. For a closed neckline and gray/hair/headwear intersection, use Male Mullet, Leather Jacket, NBA Snapback, glasses and Short Beard at age 64, profile 0. Toggle **Dyed hair** to compare the same crown clip and collar geometry.
4. For an open neckline, use Female Ponytail with Black Halter and Heart Pendant. Check the darkest skin with Copper and switch to the lightest skin and Honey or Ash. Review the Bald shape and unsupported Ribbon Bow in the hairstyle diagnostics.

The workbench and browser-rendered contact sheets were inspected at source scale and compact portrait sizes. All 90 basic pairings, the 20 purchased garments on representative styles, all registered headwear combinations, the supported accessory categories, six hair palettes and representative skin and facial variants were reviewed. These checks leave the full wardrobe/accessory Cartesian product untested. At 44 and 36 px, aging can still look subtle when Bald, Ash, dyed or under a low-aging profile. Scalp graying is strongest where hats leave an exposed strand; eyebrows and facial hair still follow the saved hair palette. Mature PNGs do not deform hair for thinning. The Adult source artwork and known neckline limits are recorded in the [outfit audit](MATURE-OUTFIT-AUDIT.md).

## Validation runs

| Command | Result |
| --- | --- |
| `node scripts/audit-mature-avatars.mjs --check` | Passed source audit reproduction. |
| `node scripts/prepare-mature-aging.mjs --check` | Passed aging overlay reproduction. |
| `node scripts/prepare-mature-hair.mjs --check` | Passed pigment crop reproduction. |
| `npm run avatars:palettes -- --check` | Passed all 1,095 palette variants (41.28 MiB). |
| `npm run avatars:coverage` | Regenerated the manifest-derived coverage report. |
| `node scripts/report-mature-readiness.mjs` | Passed the 615-file decoded inventory and the 4,000 seeded samples. |
| `npm run typecheck` and `npm run lint` | Passed. |
| `npm test` | 341 passed, including Adult, Teen, Child and Infant regressions. |
| `npm run test:web:avatar-preview` | Passed Adult, Teen, Child and Infant workbench regressions, Complete Mature wardrobe, pigment with headwear and dye, delayed collar readiness, and corrupt collar and pigment decoding. |
| `npm run build:web` | Passed. Vite reported its chunk-size warning. |
| `node scripts/report-mature-readiness.mjs --verify-build` | Passed. All 886 approved production map paths resolve to precached bytes. All 91 Mature-exclusive paths and file hashes are excluded from the runtime map and offline precache. |
| `node scripts/report-infant-readiness.mjs --verify-build` | Passed. The 588 Child and Infant development-only paths are still excluded. Verified 564 exclusive file hashes are absent and 24 hashes match approved production artwork. |

Early workbench runs caught the Adult label mapping and fixture-only Vite PNG URLs. After correcting both, the browser used valid Mature assets for the delayed case and intentionally invalid image bytes for the two decode failures.

## Elder handoff

Start with the reference pair. Use age 75 at the existing 1254 × 1254 registration, front-facing, transparent 8-bit RGBA, with an unfiltered facial edge and compatible pixel density. Keep at least the visible scalp/temples, outer-eye region, cheek, chin, earlobe and neck transition readable for measurement. The references should show stronger age markers than Mature, with forehead/outer-eye, under-eye and lower-cheek aging where visible. Preserve comparable pupil positions, light direction, and a clear hairline. Provide neck, collar, and shoulder landmarks where the garment allows.

| Source path | Template | Requirement and registration |
| --- | --- | --- |
| `references/male_elder_reference.png` | `elder-male` | Essential measured reference for Male, including scalp, wrinkles, cheek, jaw, neck and collar. |
| `references/female_elder_reference.png` | `elder-female` | Essential measured reference for Female, with equivalent visible landmarks. |
| `layers/aging/aging_elder_male_forehead_outer_eye.png` and `layers/aging/aging_elder_female_forehead_outer_eye.png` | Corresponding Elder template | Conditional. Supply isolated transparent stronger forehead and outer-eye lines only if the reference pixels cannot be isolated cleanly. Use the measured Elder base origin, compatible skin-relative pigment, and leave the brows, eyelashes, hair and base skin transparent. Include independent lower-face marks only if the reference shows a need. A restrained version of these regions could also improve compact Mature readability after a separate visual review. |
| `references/male_elder_base.png` and/or `references/female_elder_base.png` | Only the affected Elder template | Conditional. Supply a transparent clean base only if measurements show that a meaningful Elder change in scalp, cheek/jaw or neck cannot be represented by Adult/Mature geometry plus the shared aging pass. Register to the 1254 canvas with visible landmarks documented. |

Measure direct reuse first, then validate shared facial features, aging order and all six skin tones before accepting the same garments and accessories. Check the neck aperture, earlobe and eyewear anchors if the anatomy changes. Existing per-hairstyle pigment crops can already reach gray level 4 under the deterministic policy, from age 71 at profile 0. Verify natural level 4, the undefined Elder profile's level 3, dye suppression, and parent clipping. Only request a dedicated cropped hair layer if a specific Elder hairstyle needs independently validated thinning or a changed hairline. Thinning can remain a later visual enhancement when the reference silhouettes read correctly with existing hair. No Elder template, derivative or gameplay activation was added in this phase.
