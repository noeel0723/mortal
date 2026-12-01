# Infant technical validation and Mature handoff

Phase 6.6 validates the two Infant foundations at ages 0–2 using the existing web workbench and explicit renderer eligibility in isolated tests. The production allowlist remains Adult and Teen. The anatomy, source PNGs, prepared derivatives, and saved Appearance model retain the Phase 6.5 baseline.

## Runtime inventory and composition

| Template | Aligned PNGs | Palette PNGs | Runtime paths | Total PNG bytes | Complete shapes | Reviewed hair and outfit pairs |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Infant Male | 20 | 90 | 110 | 4,187,430 | 576 | 4 |
| Infant Female | 21 | 95 | 116 | 4,967,557 | 576 | 4 |
| Total | 41 | 185 | 226 | 9,154,987 | 1,152 | 8 |

The report reads the runtime paths from the manifest and decodes each PNG at its registered dimensions. All 226 exist and decode. Source hashes, independently measured anchors, feature containment, frame and pivot reconstruction, iris masks, and palette alpha are checked by the preparation scripts and existing Infant tests. Each template has one head and 14 accepted facial choices, producing 144 facial shape combinations. The total aligned inventory includes the two heads, 28 facial passes, seven hair passes, and four garment passes. The complete composition test resolves every combination with the same shared resolver.

The four exact hairstyle IDs are Bald, Tousled, Crop and Sweep. Bald has no hair raster. The Female Tousled rear pass sits behind the head and the outfit. Each outfit body sits behind the head, the front collar covers the remaining garment-over-neck area, and front hair sits above the facial layers. Basic outfit 0 is Charcoal Crewneck on both templates. The separate neck apertures and source hem positions remain intact. See the [facial audit](INFANT-FACIAL-AUDIT.md), [hairstyle audit](INFANT-HAIRSTYLE-AUDIT.md), and [outfit audit](INFANT-OUTFIT-AUDIT.md) for source and fitting measurements.

## Visual review

Open `/avatar-preview.html`, select **Male infant** or **Female infant**, and choose **Complete Infant Avatar** at preview age 1. Select Charcoal Crewneck, switch through all four hairstyles, and compare the lightest skin with Ink hair and the darkest skin with Honey hair. The original Copper defaults can be compared with both completed references. Enable **1:1 pixels** and inspect the 144, 44 and 36 px previews below the composition.

Browser review covered all eight pairs at the palette extremes, the original defaults at the 1254 px canvas, and the compact size comparisons with Child Bald. Male temple and earlobe edges retain the original stepped silhouette and stay clear of the collar. Female Tousled retains the two-pixel right crown irregularity at y438 on close inspection. Its rear wisps stop above the garment. The overlapping front collars meet the short necks on both skin extremes, with no visible detached lower-neck outline or open gap. Preserve the original rim heights of y1024 Male and y1014 Female.

The Child portrait gives more of the canvas to the head and torso. The Infant has a rounder face, shorter exposed neck and higher hem. Those silhouettes remain distinguishable at 36 px. The finest hair lines, nose and mouth distinctions, and collar texture lose definition at that size. At 1:1 the existing Almond eye layers retain a few warm eyelid-edge pixels that stand out on the darkest skin, and Sweep retains a small detached mark at the left temple. These are visual limits of the current approved layers. Both Sharp eye shapes, additional Infant hairstyles and garments, and equipped cosmetics and accessories remain catalog limitations.

## Age transitions and fallback

New fixtures pass the real Age Up action and the portable save codec through isolated lives. Eligibility adds Infant and Child only to a resolver list local to the tests. The same compatible Infant anatomy and layers resolve at ages 0, 1 and 2, followed by independent resolution at age 3.

| Fixture | Infant resolution | Child resolution |
| --- | --- | --- |
| Male and Female Bald | Exact Infant PNG | Exact Child PNG |
| Male Crop | Exact Crop | Approved French Crop visual mapping |
| Male Sweep | Exact Sweep | Approved Side Part visual mapping |
| Female Tousled | Exact Infant PNG | Whole procedural fallback for the unresolved hairstyle |
| Male and Female Sharp Eyes | Whole procedural fallback | Exact Child Sharp Eyes |
| Male and Female basic outfit 4 | Whole procedural fallback | Exact Child basic outfit 4 |
| Missing required files or incompatible metadata | Whole procedural fallback for missing front or rear hair, missing collar, an invalid frame or pivot, or foreign anatomy | Whole procedural fallback for a missing collar at the destination |

Tests verify the same seed, names, gender, birth year, birth city, country, family records, and parent links through age and reload. The entire stored Appearance stays intact, including skin, eyes, brows, nose, mouth, dye, requested hairstyle, and numeric outfit index. French Crop and Side Part are resolved layer choices; the saved values stay Crop and Sweep. Rendering leaves the portable representation unchanged. Reload retains the NPC Appearance produced by normal birthday simulation. Infant saves cannot contain age-restricted wardrobe purchases under the existing codec, and the older transition fixtures still cover real wardrobe ownership and equipment. Unsupported wardrobe and salon choices are also exercised as resolver-only cases.

The fallback suite covers unsupported hairstyles, Sharp Eyes, basic indices 1–4, purchased garments, legacy hats and glasses, freckles, equipped jewelry and makeup, missing required PNGs, and invalid or incompatible metadata. Diagnostic workbench layers can be partial. The gameplay-facing resolver exposes a PNG scene only if it is complete.

## Seeded Appearance coverage

Run `node scripts/report-infant-readiness.mjs`. The script uses 2,000 independent deterministic generator inputs per template, representative age 1, intact Appearance values, and isolated renderer eligibility. The percentages describe this seed sample. Actual Infant gameplay continues to use the procedural renderer.

| Template | Exact PNG | Substituted | Procedural | Outfit unresolved | Hair unresolved | Eyes unresolved |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Infant Male | 163 (8.15%) | 0 | 1,837 | 1,615 | 965 | 501 |
| Infant Female | 139 (6.95%) | 0 | 1,861 | 1,611 | 1,037 | 509 |

Component counts include overlapping reasons. Outfit indices 1 through 4 account for 417, 401, 397 and 400 Male samples and 396, 409, 380 and 426 Female samples respectively. The unsupported generated hair IDs are Bob, Long and Tied. They account for 312, 330 and 323 Male samples and 328, 358 and 351 Female samples respectively. Sharp accounts for every eye miss.

| Exclusive fallback reason set | Male | Female |
| --- | ---: | ---: |
| Outfit only | 625 | 575 |
| Hair only | 125 | 152 |
| Eyes only | 51 | 47 |
| Outfit and hair | 586 | 625 |
| Outfit and eyes | 196 | 202 |
| Hair and eyes | 46 | 51 |
| Outfit, hair and eyes | 208 | 209 |

Use `--inventory` to list all paths and bytes. The larger source of fallback is the generator's basic outfit range. Catalog-aware generation and age-specific visual policy belong to the later integration phase.

## Production exclusion

The built production map contains 886 Adult and Teen paths and excludes all 588 Infant and Child paths. The precache contains no development-only PNG bytes. Twenty-four Child paths share content with already active art and contribute no Child URLs. No Infant path shares content with an active PNG. Run `npm run build:web` followed by `node scripts/report-infant-readiness.mjs --verify-build` to repeat the emitted-map and offline-precache checks. Production activation and the development save reset are deferred.

## Executed regression checks

- All three Infant preparation scripts passed `--check`. The palette command reproduced 1,085 derivatives across the manifest, including all 185 Infant palette files.
- The coverage report and Infant readiness report passed. The Infant audit listed 226 files with no missing or invalid runtime input.
- Typecheck, lint and `npm test` passed. The full unit suite ran 325 tests, including five new transition and fallback checks.
- The web build and built-asset audit passed. Vite reported its existing chunk-size warning.
- The browser suite passed Adult, Teen, Child, and Infant calibration, all 90 Child garment pairings, all eight Infant pairings, and the compatibility and fallback checks.

## Mature artwork handoff

The Mature stage covers ages 45–64. Use age 55 for the proposed reference artwork and calibration. Compare each Mature template against the corresponding Adult anatomy before registering reused artwork.

| Asset | Initial requirement and reuse decision |
| --- | --- |
| `references/male_mature_reference.png` and `references/female_mature_reference.png` | Supply two finished 1254 × 1254, 8-bit RGBA transparent portraits. Match Adult front-facing pose, pixel density and framing. Use a neutral expression, visible brows and eyes, a clear cheek and jaw contour, and a simple closed neckline. |
| Adult clean bases and possible Mature clean bases | Start by measuring crown, face width, eyes, cheek volume, jaw and neck on both references against the Adult clean bases. Reuse the Adult base geometry when the anchors, collar and accessories remain compatible. If the reference needs a distinct cheek, jaw or neck silhouette, supply `references/male_mature_base.png` and `references/female_mature_base.png` as clean, featureless heads at the same scale. |
| Eyes, brows, nose and mouth | Try the existing Adult layers and iris masks first. Preserve the existing appearance IDs, pigment, pupil spacing and expression. Prepare Mature-specific fits only when a measured landmark differs. Request replacement art only for a shape that cannot be fitted. |
| Independent age-detail artwork | Supply separate 1254 × 1254 transparent RGBA overlays where visible age detail is needed. Proposed source names are `layers/aging/aging_mature_<sex>_<detail>.png` with `forehead`, `under_eye`, `nasolabial`, or `cheek` as the detail. Use light line work and restrained shading. A silhouette change belongs in a dedicated base. Keep hair, eyes, lips, background and broad opaque skin areas out of these overlays. Check all six skin tones. |
| Hair, outfits and accessories | Start with compatible Adult assets. Recheck crown and temple coverage, earlobes and eyewear bridge, neck apertures, garment body and front collar, and the front/rear hair relationship. Supply dedicated replacements only for failed geometry or occlusion. Reuse the existing six-value hair, eye and skin palettes and the six backgrounds. |
| Age-related hair pigment | Test subtle graying as renderer-only treatment at roots or temples with matching front and rear passes. Preserve the inherited or stored `hairColor`, including dye. Use a separate mask or source pass if the pigment cannot be isolated reliably from a reused asset. |

No Mature layers or aging mechanics are introduced in this phase. Begin with the two references and an Adult-geometry fit study before requesting a full asset pack.
