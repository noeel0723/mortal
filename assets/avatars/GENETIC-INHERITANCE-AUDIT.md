# Deterministic physical inheritance

Phase 11 adds a versioned phenotype profile for biological births. It models visible traits for the game. Production web eligibility remains `adult-male`, `adult-female`, `teen-male`, and `teen-female`.

## Profile and deterministic rules

`Character.genetics` and `Person.genetics` are optional. A version `1` profile records its origin (`founder`, `customized`, or `inherited`), known physical traits, and up to two explicit biological parent IDs where applicable. Traits are skin, natural hair color, eye color, eye shape, eyebrow shape, nose shape, mouth shape, and freckles. The active `Appearance` remains the input to portrait rendering. Ordinary appearance edits and surgery change the visible result. Birth customization can explicitly revise the original phenotype. Hair dye and age-derived gray pigment do not rewrite natural hair provenance.

The `phenotype:v1` random namespace uses the life seed, stable child ID, and trait key. Parent IDs are sorted so argument order does not affect the result. Each categorical trait independently selects one of two slots at equal probability. The skin result is an inclusive uniform draw between the two ordered skin-tone indices. Missing slots or traits use deterministic independent V2 physical contributions. This also applies when a legacy record has only a selected hair color or a face whose origin is unknown. Known traits in partial records remain available individually. The diagnostic traces identify the contributing slot or parent without storing sampling detail on every person.

V2 receives the resulting phenotype before selecting hairstyle, basic outfit, and background from its independent streams. A valid inherited selection stays intact even when the destination template cannot render it. The shared resolver reports the unavailable feature and the full procedural portrait remains available. Exact artwork can resolve at a later age. Nonbinary portraits remain procedural.

## Creation and save boundaries

| Path | Profile source |
| --- | --- |
| Initial player | Parents explicitly created for the birth scenario, with an independent slot when one is unavailable. Supplied appearance customization takes precedence. |
| Player or partner pregnancy | Recorded mother and father IDs at delivery, including `self` or a deceased parent whose contact remains stored. |
| New or older birth siblings | Parent IDs established by the creation path. |
| NPC-union children and explicit biological relatives | Parent IDs established at creation. Ambiguous social and step-relations do not supply biological ancestry. |
| Adoption | Independent founder appearance selected at the shortlist stage. Adoption and subsequent styling preserve that original phenotype. |
| Other newly generated contacts | Founder snapshot from the generated original appearance. Pending meetings and adoption records can retain original provenance through reload. |
| Legacy lives and older pending encounters | Existing appearance and ancestry information are preserved. Absent provenance stays unknown. |

The current save version continues to accept profiles as optional fields. Import validates field values, versions, origins, duplicate and self references, parent record existence, generation order, and modeled adoptive links. The strict birth-year gap rules out ancestry cycles. Decode does not infer biological ancestry from the social graph, regenerate faces, or invent contacts. Successful imports preserve the stored profile and visible appearance independently. Save and NPC storage stay in place.

## Workbench and reproducible audit

Open `/avatar-preview.html` and select **View → Inheritance diagnostics**. Set the seed, sibling ID prefix, anatomy, and each parent's known traits. Clear either parent to exercise independent contributions. The three siblings show their phenotype, trait provenance, Infant and Adult previews, independent age-specific hairstyle and outfit selections, and compatibility reasons. This works entirely with development fixtures.

Run `node scripts/report-genetic-inheritance.mjs` for the cohort data, all categorical distributions, ordered skin ranges, per-stage rendering counts, timings, and process memory. The run verified 1,579 runtime paths with zero missing. A second run reproduced every result apart from timing and process memory. All results below use isolated eligibility for all twelve templates.

| Cohort | Samples | Unique physical profiles | Infant PNG / procedural | Child and Teen PNG / procedural | Adult, Mature and Elder PNG / procedural |
| --- | ---: | ---: | ---: | ---: | ---: |
| Two known parents | 600 | 418 | 89 / 511 | 189 / 411 | 400 / 200 |
| One known parent | 600 | 483 | 186 / 414 | 400 / 200 | 400 / 200 |
| Unknown parents | 600 | 592 | 400 / 200 | 400 / 200 | 400 / 200 |
| Legacy dyed and partial parents | 600 | 584 | 400 / 200 | 400 / 200 | 400 / 200 |
| Multiple generations | 600 | 230 | 77 / 523 | 309 / 291 | 400 / 200 |
| Adoption shortlist | 120 | 119 | 74 / 46 | 74 / 46 | 74 / 46 |

Each of the 600 sampled sibling pairs had distinct physical profiles. The two-known cohort showed a 282–318 split across categorical choices. Its parental skin bounds were 0–5, and all six tones appeared between 83 and 116 times each. Infant age-specific representations are included in the PNG totals. Nonbinary anatomy accounts for a baseline of 200 procedural results per biological cohort. Sharp Eyes and Freckles increase Infant fallback. Freckles can also require Child and Teen fallback. No substituted physical traits were recorded. The earlier 24,000/24,000 binary founder benchmark describes independent V2 generation. [Phase 10 population audit](NPC-APPEARANCE-V2-AUDIT.md).

The five biological cohorts generated 3,000 records in 372.32 ms combined, or about 0.124 ms per record. The 120 adoption samples took 145.44 ms through their separate shortlist path. Mean serialized profile size ranged from 184 to 235 bytes by cohort. Across the whole report process, RSS moved from 55.6 to 93.3 MiB and heap use from 16.1 to 26.5 MiB. These are sample-process observations that include report aggregation and the avatar catalog, so memory deltas cannot be attributed to an individual birth.

## Regression results

The full unit suite passed 372 of 372 tests, including the 365 baseline tests. A focused rerun passed all 98 genetics, family, relationships, appearance, NPC, and persistence regressions. A separate comparison against commit `ea7b227` matched all non-appearance state at 1,224 checkpoints across 24 isolated lives, ages 0 through 50. That comparison removed only visible appearance and genetic provenance from both snapshots before checking equality.

The web workbench browser run verified all six stages, inherited sibling traits, fallback with missing Infant artwork, and complete Adult rendering. The production Teen browser run covered gameplay, wardrobe, age transitions, legacy imports, service worker control, and offline reload. The production build retained the existing large-chunk warning. The build inventory verified 886 production avatar paths and excluded all 693 development-only paths. Of those, 24 had identical content to an already approved production asset.

The palette check verified 1,105 PNG variants. Coverage generation and both lifespan and V2 baseline reports completed. The repeated V2 baseline confirmed all 24,000 binary default appearances resolved under isolated template eligibility, including 791 Infant age representations.

## Phase 12 handoff

Validate the eight deferred anatomy IDs through actual gameplay, offline loading, save and import, and all age boundaries before enabling them. Keep strict full-portrait fallback and report missing artwork separately from production eligibility. Prioritize exact Infant Sharp Eyes and the missing Freckles passes if higher organic render coverage is needed. Review list performance and offline cache growth with the additional runtime inventory. Keep the save reset separate from release validation. [Cross-age compatibility audit](CROSS-AGE-COMPATIBILITY-AUDIT.md).
