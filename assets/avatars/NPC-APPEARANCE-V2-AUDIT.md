# NPC Appearance Generation V2

## Deterministic generation

`generateNpcAppearanceV2(seed, id, { age, gender })` uses the life seed, stable person ID and their actual age and gender. The `npc-appearance:v2` namespace partitions physical identity, initial hairstyle, clothing, background and boundary hairstyle selection. No V2 selection consumes the simulation's world or life random state. Annual styling and fashion preferences still use the existing NPC-specific streams and timing. Fresh defaults equip no cosmetic or purchased item. Nonbinary generation uses the legacy Appearance and intentional procedural rendering. Player random starts also retain V1. The NPC-specific policy is independent of player creation, editing, dye and birthdays.

`generateNpcPhysicalTraitsV2()` samples from the intersection of the six stage catalogs for the anatomical family. It covers all six skin, hair and iris palette values, Almond, Round and Soft eyes, three brow shapes and four nose and mouth shapes. Infant Sharp Eyes and stages lacking exact freckles keep those choices out of fresh random identity pools. Existing saved and player-selected values remain valid and can use the complete procedural fallback. The same binary identity gets the same physical traits at every age. This phase leaves natural hair provenance unspecified on legacy and dyed records.

The generator uses Phase 9's `lifespanPhysicalTraits`, `exactAvatarChoices`, `avatarRepresentations`, `compatibleHairstylesAcross`, `compatibleBasicOutfits`, `avatarCombinationRequirements`, and `inspectAvatarAppearance`. The bounded lazy caches hold two physical pools and up to twelve style pools. Generation uses declared assets and composition constraints without accessing the filesystem or UI. The first weighted candidate normally resolves in one pass. On a composition failure the finite hair and basic outfit pool can be checked while preserving the physical traits. A complete unresolved selection continues through the existing procedural path. Actual asset availability is checked by the population audit and image readiness by the renderer.

## Age and styling policy

| Stage | Hair weighting | Basic clothing |
| --- | --- | --- |
| Infant | Four exact styles. Bald has weight 3, short hair weight 5, plus 2 for continuity into Child. Equivalent visual aliases are available for resolving saved hair. | Exact Charcoal Crewneck index 0 has weight 16. Indices 1–4 each have weight 1 and use the approved Infant representation. |
| Child | Everyday styles have weight 5. Buzz Cut, Mullet and Two-Tone Long Layers have weight 2. Later continuity adds 2, and Bald has weight 1. | Five exact basics with equal weights. |
| Teen | Every exact style is eligible. Hair supported through Child to Elder gets weight 7, other hair weight 5, and Bald weight 1. | Five exact basics with equal weights. |
| Adult, Mature, Elder | The same broad exact style policy as Teen. Bald stays at weight 1, and aging pigment follows the saved age profile and dye state. | Five exact basics. Formal index 0 has weight 2 and the others weight 5. |

The birthday pass runs once as a stored contact gains age in family, school, workplaces, community and social populations. It runs before optional detailed simulation. A compatible requested hairstyle is preserved, including approved representations and substitutes. A newly incompatible hairstyle can be replaced with a deterministic destination style. The operation changes only `hair` and checks that the result introduces no new appearance compatibility issues. Existing unsupported equipment or physical traits keep their explicit fallback. If no safe style exists, the stored hairstyle still stands. Female Infant hairstyles can therefore grow into a diverse set of Child styles without requiring lifelong Baldness.

The existing annual grooming probability, sociability influence, beard preference and age gate, savings gate, and timing remain in use. The optional cap choice comes from compatible everyday Black Cap and White Cap artwork. Existing equipped hats, purchased clothes and other equipment keep precedence. Basic outfits and grooming choices are validated together. Compatibility gaps in fixed equipment or a face can prevent optional grooming. The managed vision condition still grants Prescription Frames through the existing medical path, even where the artwork requires fallback. Aging profiles are still initialized by the existing detailed annual styling routine. Dye flags and base hair colors are preserved.

## Creation and save boundaries

| Source | Integration |
| --- | --- |
| Initial parents | Uses the existing parent gender and original age draw. |
| Initial siblings, expanding family, childbirth and in-laws | `makeNpc` uses the existing identity, resolved age and role. Birth and name selection retain their original paths. |
| School, university and workplace | Uses existing roster age and identity draws. Existing work contacts survive re-entry and synchronization. |
| General meetings and library | A newly opened meeting stores the generated Appearance with the pending encounter. An existing contact retains their stored Appearance. Legacy journal-linked library guests use V1 reconstruction. |
| Neighborhood, clubs and readers | A persisted contact is returned by ID. Unregistered prospective contacts use deterministic current-age V2 defaults. Venue membership IDs can refer to unmaterialized prospects without their own Appearance record. |
| Dating and hookup | Dating search filters preserve the historical deterministic candidate identity and background. Only the selected new pending profile receives and stores V2. Hookup contacts are created through `makeNpc`. |
| Adoption | A new shortlist uses V2 and the application holds the selected Appearance until completion. Completion applies any necessary birthday hairstyle transition. Applications from older saves without that snapshot use V1. |
| Codecs and historic profiles | V1 reconstructs missing old faces, including the version 1 school roster. Pending snapshots are optional complete Appearance records, validated with the existing rules and cleared when resolved. Save version remains 11. |

`syncNpcs()`, `findContact()`, renderer access, normal save/import and UI refresh preserve existing NPC records. No seed version field is required to read a stored Appearance. An independent archive of commit `98442ba` was compared with the updated code at 832 checkpoints across 32 life seeds, ages 0 through 25. Complete simulated state matched after excluding appearance records in this scenario, including RNG, identities, finances, world, and relationships. Cohort regressions extend both anatomical families from birth through age 68 using real Age Up actions and portable round trips. They cover lower-detail NPC progression, persisted physical traits and IDs, supported versus changed hair, natural gray and dye suppression.

## Population and performance

Run `node scripts/report-npc-appearance-v2.mjs` for frequencies and fallback reasons by template. The report compares the same 2,000 deterministic identity inputs per template as Phase 9, with 24,000 binary template evaluations for each generator. It verifies 1,579 runtime paths and evaluates complete scenes against that inventory. Results describe catalog compatibility under isolated eligibility. Web gameplay still enables only `adult-male`, `adult-female`, `teen-male` and `teen-female`.

| Generator | Exact | Substituted | Age representation | Procedural | Total PNG |
| --- | ---: | ---: | ---: | ---: | ---: |
| V1 | 3,818 | 3,280 | 1,183 | 15,719 | 8,281 of 24,000 |
| V2 | 23,209 | 0 | 791 | 0 | 24,000 of 24,000 |

The age representations were all Infant basic outfits, with 393 Male and 398 Female results. Both Infant templates used four hairstyles. The Male catalogs beyond Infant used ten and the Female catalogs used eight. Bald frequencies ranged from 1.0% to 17.25%, with the highest frequency at Infant Female. The 2,000 complete appearances were unique within each of the twelve binary template samples. All 12,000 additional nonbinary evaluations used the expected procedural path. Existing unsupported equipment, missing artwork, and legacy traits still require the usual fallback.

In a local measurement, the twelve template pools initialized in about 119 ms. The 24,000 warm binary generations took about 1.10 s total, excluding the audit's separate file-aware resolver calls. Starting 256 fresh worlds generated 573 contacts in about 61 ms. Resident memory moved from 146,542,592 to 147,439,616 bytes in that world-creation batch. The full report recorded a process peak of 147,600 KiB. Heap use can decrease across an interval due to garbage collection. These measurements describe one environment and do not measure gameplay rendering or Age Up latency.

## Validation results

The complete suite passed 365 of 365 with `npm test`. The test command now limits Node to four workers after the prior phase's default-concurrency memory failure. The 78 focused generation, lifespan, family, academics, workplace and social regressions also passed. Typecheck, lint, the production build, the palette check, generated coverage, both reports and the production asset-exclusion audit ran successfully. The palette check covered 1,105 variants. The built map retained 886 production PNG paths and excluded 693 development paths. The avatar workbench browser suite passed on a fresh Vite instance. The production Teen browser suite passed Age Up, legacy import, NPC identity, wardrobe, full fallback and offline reload. Six of seven class portraits used PNGs in that browser fixture.

## Phase 11 inheritance handoff

Accept inherited physical traits as input to newborn generation separately from the V2 clothing and hairstyle streams. Resolve biological parent links through the existing family graph and keep adoption distinct from biological inheritance. Store prospective natural hair provenance separately from active dye and renderer-derived graying. For legacy records without provenance, a future policy must handle the uncertainty without treating dyed color as inherited or rewriting the existing face. Preserve player customization precedence and use deterministic child-ID streams with a documented version. Verify portable saves for full and partial parent data, nonbinary anatomy, renamed and adopted children, siblings, legacy dyed parents, missing artwork and independent styling. Genetic inheritance and broader production activation remain follow-up phases.
