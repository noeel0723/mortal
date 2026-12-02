# Elder technical validation and lifespan handoff

Phase 8.5–8.7 completes both Elder basic avatar foundations, bringing workbench coverage to all 12 target templates across six age stages. Production still allows `adult-male`, `adult-female`, `teen-male` and `teen-female`. Other stages use whole procedural portraits in normal gameplay. The tests below enable older templates only in isolated resolver and browser fixtures. See the [visual fitting and equipment audit](ELDER-INTEGRATION-AUDIT.md).

## Runtime inventory

The combined manifest inventory decodes 617 separate PNG paths, 312 for Elder Male and 305 for Elder Female. The byte cost below uses the actual compressed files on disk. There were zero missing or invalid files and zero Elder-only paths in the production source map.

| File group | Paths | Files on disk |
| --- | ---: | ---: |
| Shared with Adult, including palette variants and wardrobe dependencies | 524 | 32,031,994 bytes |
| Shared Mature pigmentation crops | 79 | 162,545 bytes |
| Elder facial aging and skin palette PNGs | 12 | 100,670 bytes |
| Elder level-4 extensions | 2 | 77,613 bytes |
| Total | 617 | 32,372,822 bytes |

`node scripts/report-elder-readiness.mjs --inventory` lists individual sizes. Add `--verify-build` after building to verify the 886 approved production PNG paths and the absence of all 93 older or Elder-only runtime files from the precache. The Elder source audit also checks the two original Elder references and nine diagnostic PNGs, bringing its exclusion audit to 104 files. Legacy Mature's own inventory and all 1,105 palette variants retain their baseline pixels.

The shared age-template contract now checks aging registration and skin palette, collared garment requirements, open-neckline upper-body and exposed-skin metadata, natural hair registration, per-parent pigment metadata and active files, and headwear requiring front hair. Scoped testing rejects missing collars, missing upper body, malformed aperture shapes, a missing stage setting, missing or invalid active crops, incompatible layers, and failed image decoding. The resolver returns whole-portrait procedural fallback and reports the selected ID. The existing web Canvas and image readiness controller withhold the composite until all required images decode.

## Age 64 → 65 and save persistence

The tests run `Age Up` and round trip portable saves. The equipped fixtures verify both anatomy types with a real purchased garment, headwear, glasses, necklace and earrings, plus a tattoo, freckles, and male beard where fitted. The age-44-to-45 regression remains in the same suite. Under the isolated eligibility matrix, the age-64-to-65 transition resolves Mature and then Elder, retains the shared face and body frames and one aging layer, and replaces `aging_mature_<sex>` with `aging_elder_<sex>`. Profile 0 remains natural rank 3 across the boundary, with a dyed fixture resolving rank 0. Production still selects its whole fallback at both older ages.

Additional age-64 fixtures cover Bald, a supported reference hairstyle, and unavailable Crop for both templates. Bald stays empty and an unsupported saved style continues to fail as a whole. When a legacy save has no aging profile, the existing Age Up simulation initializes its deterministic profile. The tests explicitly allow only that pre-existing engine change and validate persisted identity, hair, cosmetics, garment, and wardrobe fields through reload. The renderer with an undefined profile alone uses Elder rank 3 and does not write a profile. Age 65–90 tests cover progression up to `71 + profile`, repeated resolution, missing Elder art, and dye suppression. Nonbinary follows the existing procedural policy.

## Seeded Appearance compatibility

`node scripts/report-elder-readiness.mjs` runs 2,000 seeded defaults per template through the actual resolver at ages 65, 71, 75, 82, and 90. It rotates deterministic aging profiles and includes 250 legacy undefined profiles per template. These are generated test samples, independent of live population proportions and equipped coverage.

| Template | Exact PNG | Approved substitutions | Procedural | Requested hairstyle fallback counts |
| --- | ---: | ---: | ---: | --- |
| Elder Male | 324 / 2,000 (16.2%) | 0 | 1,676 | Crop 358, Sweep 347, Bob 313, Long 301, Tied 357 |
| Elder Female | 316 / 2,000 (15.8%) | 0 | 1,684 | Crop 353, Sweep 332, Tousled 322, Long 338, Tied 339 |

Generated defaults have a single fallback reason, hair. For separate equipped fixtures, Leather Jacket with Mullet, NBA Snapback, glasses and chain resolves on Male. Black Halter with Ponytail, eyewear, a tucked heart pendant, and tattoo resolves on Female. The report checks each supported equipped choice separately and includes natural, legacy and dyed inputs. A mixed unsupported fixture reports the simultaneous `hair + outfit + hat` failures, and the Female Ribbon Bow/Bald fixture retains both selections while using fallback. No substitutes are registered for Elder. The complete catalog has 9,600 Male and 7,680 Female basic shapes. Every one of the 17,280 resolves with the Elder aging layer and its approved hairstyle and garment.

## Reproducing the browser review

Open `/avatar-preview.html`, select **Male elder** or **Female elder**, then **Complete Elder Avatar**. Workbench age starts at 75, with a numeric Elder control starting at 65. Use aging profile 0 on Tousled or Bob to compare age 70 (third rank) and age 71 (fourth rank). Switch the profile to **Undefined** or toggle **Dyed hair** to inspect older portraits without the extended pass. **Adult avatar · age 30** and **Mature avatar · age 55** render the same Appearance. **Original Elder reference** shows the supplied completed portrait. Select skin 5 and Ash or Bald for contrast checks. Turn on **1:1 pixels** to inspect 1254 × 1254 and use the portrait-size panel for 144, 44, and 36 px. Layer visibility, anatomical guides and the separate diagnostic-region mode remain available.

## Validation results

| Executed command | Result |
| --- | --- |
| `node scripts/audit-elder-avatars.mjs --check` | Original source hashes and anatomy audit reproduced. |
| `node scripts/prepare-elder-aging.mjs --check` and `node scripts/prepare-mature-aging.mjs --check` | Both stage overlays and frame metadata reproduced byte-for-byte. |
| `node scripts/prepare-mature-hair.mjs --check` and `node scripts/prepare-elder-hair.mjs --check` | Verified all 79 previously tracked crops and both Elder extensions. |
| `npm run avatars:palettes -- --check` and `npm run avatars:coverage` | Verified 1,105 unchanged palette derivatives and regenerated the manifest coverage report. |
| `node scripts/report-elder-readiness.mjs` | Decoded 617 runtime paths and resolved 4,000 generated fixtures plus the equipped scenarios. |
| `npm run typecheck` and `npm run lint` | Passed. |
| `npm test` | 350 passed, including the 344 baseline tests and the new Elder integration and transition tests. |
| `npm run test:web:avatar-preview` | Passed all six age stages, both Complete Elder previews, stage comparisons, age/dye/hat controls and PNG readiness. A corrupt Elder extension leaves the whole procedural fixture visible. |
| `npm run build:web` | Passed. Vite reported its existing warning for chunks above 500 kB. |
| `node scripts/report-elder-readiness.mjs --verify-build` and `node scripts/audit-elder-avatars.mjs --check --verify-build` | Verified 886 precached production PNGs and excluded 93 runtime paths and 11 preview-only files. |
| `node scripts/report-mature-readiness.mjs --verify-build` and `node scripts/report-infant-readiness.mjs --verify-build` | Passed. Verified the 91 Mature-only paths and 588 Child/Infant development paths remain outside the production map. |

An initial fixture expected a missing legacy aging profile to survive Age Up. The final fixture asserts the existing deterministic initialization and then verifies that rendering and portable reload preserve the resulting identity and palette state. The phase made no save schema, NPC, generation or persistent Appearance changes.

## Inventory for cross-age Appearance compatibility

| Ages and stage | Templates | Face shape combinations per template | Exact hair choices including Bald, M/F | Basic outfit indices, M/F | Existing purchase and accessory scope |
| --- | --- | ---: | --- | --- | --- |
| 0–2 Infant | `infant-male`, `infant-female` | 144 | 4 / 4 | 0 / 0 | Both lack Sharp Eyes, basic indices 1–4, wardrobe and accessories. |
| 3–11 Child | `child-male`, `child-female` | 192 | 10 / 8 | 0–4 / 0–4 | No equipped cosmetics, accessories or purchased wardrobe fit. |
| 12–17 Teen | `teen-male`, `teen-female` | 192 | 10 / 8 | 0–4 / 0–4 | No equipped cosmetics, accessories or purchased wardrobe fit. |
| 18–44 Adult | `adult-male`, `adult-female` | 192 | 10 / 8 | 0–4 / 0–4 | 11 / 9 purchased garments, stage-specific equipment gaps. |
| 45–64 Mature | `mature-male`, `mature-female` | 192 | 10 / 8 | 0–4 / 0–4 | Shares the approved Adult catalog. Female Ribbon Bow needs front hair. |
| 65+ Elder | `elder-male`, `elder-female` | 192 | 10 / 8 | 0–4 / 0–4 | Shares the approved Mature catalog and headwear rule. Two styles have extended fourth rank. |

Infants have exact Bald, Tousled, Crop and Sweep. Child Male keeps Crop → French Crop and Sweep → Side Part. Teen Male also has those mappings plus Middle Part → Curtains. Teen Female has Wavy Hair → Short Wolf Cut. Child Female, Adult, Mature and Elder resolve only exact hair IDs. Existing missing clothing and accessories include seven wardrobe IDs shared across older eligibility (`canvas-crew`, `harbor-suit`, `track-zip`, `night-pass`, `shop-coat`, `festival-wrap`, `velvet-collar`) and headwear such as Knit Beanie, Bucket Hat and Sun Hat. See [the exact manifest mapping groups and missing options](COVERAGE.md).

The next phase should define explicitly approved age-specific hairstyle visual representations and age-appropriate clothing choices while preserving original identity and owned/equipped item IDs. Resolve an overlay or a whole fallback independently at each destination age. The cross-age resolver needs tests for requested IDs that become supported or unavailable, Infant Sharp Eyes and basic index gaps, costume and body-art eligibility, nonbinary, and all palette families. Record approved substitutes separately from exact asset mappings and count fallback reasons by stage and gender.

Catalog-aware NPC generation can consume this compatibility matrix to create valid starting choices, with representative sampling restricted by age and template eligibility. It should preserve deterministic seeds, family links, character IDs, and existing saved choices. Potential inheritable traits include natural hair color, skin tone, iris color and selected facial shapes. Age-dependent graying/thinning, dye, haircut choices, cosmetics, clothing, jewelry, piercings, and tattoos are separate from inherited characteristics. Current Appearance combines natural and styled trait values, so the genetic design needs explicit provenance rather than inferring inherited colors from dyed hair. Cross-age policy, NPC generation, inheritance, optimization, save reset and gameplay activation remain subsequent work.
