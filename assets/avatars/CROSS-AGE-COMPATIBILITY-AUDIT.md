# Cross-age appearance compatibility

Phase 9 uses the twelve registered templates and the original saved Appearance. The web resolver reads persistent facial traits, the requested hairstyle and palette, the numeric basic outfit selection, and the equipped IDs. It derives the age template, garment and accessory fit, aging pass, and gray level at render time. An active dye suppresses natural gray without changing the aging profile or inferring a genetic color. The workbench and audit can opt into all twelve templates. Production eligibility comes from `webAvatarTemplateSupport`.

Phase 11 supplies inherited physical traits at birth, before V2 chooses age-appropriate styling. Each stage still resolves the stored `Appearance`. Sharp Eyes and Freckles can therefore trigger a complete procedural portrait where the exact feature is unavailable. The saved physical identity remains available to later stages and future biological children. [Genetic inheritance audit](GENETIC-INHERITANCE-AUDIT.md).

## Compatibility matrix

[Asset coverage](COVERAGE.md) lists every supported Appearance option per template. The readiness report adds resolved layer IDs, actual runtime dependencies, all six palette values, joint constraints, and gameplay eligibility notes. Bold choices below use an explicit rule.

| Template | Legacy Crop | Sweep | Tousled | Bob | Long | Tied | Basic outfits | Web PNG |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Infant Male | Exact | Exact | Exact | — | — | — | 0 exact, **1–4 represented by 0** | Preview |
| Infant Female | Exact | Exact | Exact | — | — | — | 0 exact, **1–4 represented by 0** | Preview |
| Child Male | **French Crop** | **Side Part** | Exact | — | — | — | 0–4 exact | Preview |
| Child Female | — | — | — | Exact | — | — | 0–4 exact | Preview |
| Teen Male | **French Crop** | **Side Part** | Exact | — | — | — | 0–4 exact | Gameplay |
| Teen Female | — | — | — | Exact | — | — | 0–4 exact | Gameplay |
| Adult Male | **French Crop** | **Side Part** | Exact | — | — | — | 0–4 exact | Gameplay |
| Adult Female | — | — | — | Exact | — | — | 0–4 exact | Gameplay |
| Mature Male | **French Crop** | **Side Part** | Exact | — | — | — | 0–4 exact | Preview |
| Mature Female | — | — | — | Exact | — | — | 0–4 exact | Preview |
| Elder Male | **French Crop** | **Side Part** | Exact | — | — | — | 0–4 exact | Preview |
| Elder Female | — | — | — | Exact | — | — | 0–4 exact | Preview |

Child Male has the two previously approved aliases. Teen, Adult, Mature and Elder Male also map `Middle Part` to `Curtains`. Teen, Adult, Mature and Elder Female map `Wavy Hair` to `Short Wolf Cut`. The older stages reuse the same reviewed Adult silhouettes. The visual comparison used the procedural style and the actual modular layers side by side. French Crop keeps the short sides and compact fringe. Side Part keeps the diagonal forelock and exposed forehead. Curtains keeps the open center and paired forelocks, with more texture around the part. Short Wolf Cut keeps the temple and nape volume and renders slightly shorter than the procedural Wavy Hair. `Tied` has a compact high side tie. `Ponytail` extends down toward the shoulder, and `Bun` moves the knot to the crown. Both substitutions were rejected. `Long` stays unresolved because `Two-Tone Long Layers` adds a contrasting streak that changes the requested hair color pattern.

Infant `French Crop → Crop` and `Side Part → Sweep` are stage-specific representations. Both use the original fitted Infant silhouettes and keep the recognizable short-fringe or diagonal-forelock shape. Later templates resolve the stored ID independently. Bald remains a deliberately empty hair group. Elaborate fades, longer layers and unrelated cuts remain unresolved. `Sharp` eyes require dedicated male and female Infant artwork with iris masks. Freckles remain unresolved wherever the exact layer is absent. The identical exact lifelong feature pool includes Almond, Round and Soft eyes, all registered brow, nose and mouth shapes, and all six skin and iris values. The catalog report lists hair palettes separately from inherited hair identity.

Infant basic indices `1`–`4` use the existing `Charcoal Crewneck` body and front collar during infancy. The numeric request survives the birthday and resolves to its own Child garment. An equipped wardrobe ID is resolved first and requires its own art. Invalid exact entries, missing PNGs or palette derivatives, and incompatible dependencies trigger a whole procedural portrait. A rule resolves to one exact target group, so chains and cycles cannot provide runtime art.

## Wardrobe and equipment review

Both Child and Teen templates now fit the existing `Prescription Frames` and `Square Frames` rasters. The bridge and pupil spacing were read from the actual template anchors. Each fit scales by `target pupil span / Adult pupil span` and reuses the original local bridge pivot. The compositor keeps eyewear below foreground hair. Each new layer registration is restricted to its own stage and template. The raster paths already ship with the Adult templates, so the four Teen fits add no production PNG paths.

| Template | Bridge | Pupil span | Donor span | Scale |
| --- | --- | ---: | ---: | ---: |
| Child Male | (629, 655) | 191 | 211 | 0.9052 |
| Teen Male | (628, 577) | 200 | 211 | 0.9479 |
| Child Female | (628, 655) | 199 | 254 | 0.7835 |
| Teen Female | (628, 591) | 205 | 254 | 0.8071 |

Male `Prescription Frames` reuse the 444 × 132 crop and pivot (222, 56). Female `Prescription Frames` reuse the 533 × 124 crop and pivot (267, 53). Square Frames use their own existing bridge pivots and the same target ratios. The asset matrix reports other eyewear that still needs a separate fit. `Black Cap` was tried over Tousled and Bob. Its Adult hair clipping bands leave exposed hair above the resized cap and require a youth-specific contour and occlusion pass. Child and Teen already have fitted closed basics. Purchased equivalents need independent collar, neck and shoulder validation. Open garments additionally need a matching upper-body pass and aperture. Adult, Mature and Elder retain their reviewed dependencies and artwork. Mature and Elder Ribbon Bow requires fitted front hair. Pigmented styles use the registered hair and active gray crops. The shared equipment conflict rule rejects earrings with a piercing while retaining both requested IDs in diagnostics.

Gameplay authorization is separate from the artwork matrix. Purchasing wardrobe items starts at age 5 and equipping requires ownership and the correct slot. A managed vision prescription gates Prescription Frames and corrective lenses. Body art starts at 18 and also depends on existing recovery and medical rules. Grooming services have their own age gates, including beard grooming at 16 and makeup and color at 13. The renderer preserves equipped choices even when exact artwork is unavailable. The workbench can inspect invalid combinations without making equipment changes in a save.

The registered collar guide spans 264 px for the Adult Male, 217 px for Teen Male and 170 px for Child Male. The Female spans are 224, 189 and 180 px respectively. These provisional collar measurements rule out copying position or scale from an Adult purchased garment without reviewing its body and collar together. The existing fitted Raglan Crewneck and Hanni Layered Tee demonstrate closed-neckline reuse. They keep their own basic indices and give no permission to equip any purchased wardrobe item.

## Running the audit

Open `/avatar-preview.html` and select **Cross-age comparison** under **View**. Set `French Crop` and outfit `4` with the male templates, or `Bob` with the female templates. Expand a card to see the persistent ID, visual target, asset IDs and requested URLs. Switch to `Sweep` to see legacy substitution in the male stages. Select Sharp to see Infant fallback, or select Prescription Frames to see Infant fallback alongside the fitted Child and Teen results. Set an Elder age such as 75 and toggle **Dyed hair** to compare graying. The stage workbench retains 1:1 and compact portrait inspection.

Run `node scripts/report-lifespan-readiness.mjs` for the machine-readable audit. Add `--verify-build` after `npm run build:web` to validate the production map and service worker by asset URL and content hash. The statistical report uses 2,000 deterministic `generateAppearance()` inputs per anatomical family and evaluates the same input at all six ages with the previous and current rules. It reports equipped fixtures separately from generated appearances. A result that uses both a substitution and an age representation counts once under representation. Overlapping fallback reasons are included as separate sets. These are isolated renderer results and do not estimate the live NPC population.

## Measured coverage and transitions

Each cell lists exact / substituted / age representation / procedural, out of 2,000 results for that row.

| Template | Before Phase 9 | Phase 9 |
| --- | --- | --- |
| `infant-male` | 142 / 0 / 0 / 1,858 | 142 / 0 / 608 / 1,250 |
| `infant-female` | 161 / 0 / 0 / 1,839 | 161 / 0 / 575 / 1,264 |
| `child-male` | 352 / 656 / 0 / 992 | 352 / 656 / 0 / 992 |
| `child-female` | 351 / 0 / 0 / 1,649 | 351 / 0 / 0 / 1,649 |
| `teen-male` | 352 / 656 / 0 / 992 | 352 / 656 / 0 / 992 |
| `teen-female` | 351 / 0 / 0 / 1,649 | 351 / 0 / 0 / 1,649 |
| `adult-male` | 352 / 0 / 0 / 1,648 | 352 / 656 / 0 / 992 |
| `adult-female` | 351 / 0 / 0 / 1,649 | 351 / 0 / 0 / 1,649 |
| `mature-male` | 352 / 0 / 0 / 1,648 | 352 / 656 / 0 / 992 |
| `mature-female` | 351 / 0 / 0 / 1,649 | 351 / 0 / 0 / 1,649 |
| `elder-male` | 352 / 0 / 0 / 1,648 | 352 / 656 / 0 / 992 |
| `elder-female` | 351 / 0 / 0 / 1,649 | 351 / 0 / 0 / 1,649 |

Complete PNG compatibility increased from 5,130 to 8,281 of 24,000 template evaluations. Male six-stage continuity improved from 50 to 750 of 2,000. Female six-stage continuity stayed at 0 of 2,000. The legacy generator never selects Bald, currently the only Female hairstyle ID with a compatible representation at all six ages. The Male six-stage hairstyle pool consists of Bald, Crop, Sweep, Tousled, Side Part and French Crop. The post-change Infant sample still has overlapping hairstyle and identity blockers. Male has 992 hairstyle failures and 505 Sharp Eyes failures, across 1,250 fallback portraits. Female has 985 hairstyle failures and 540 Sharp Eyes failures, across 1,264 fallback portraits. The basic outfit index is covered for every sample under isolated Infant eligibility. Equipped Prescription Frames and Square Frames are supported for the four Child and Teen templates. Unsupported equipment still triggers fallback, even when no other slot is missing.

The Age Up fixtures exercise 2 → 3, 11 → 12, 17 → 18, 44 → 45 and 64 → 65 in both anatomical families, followed by portable export/import. They verify independent destination resolution and preservation of stored Appearance, family links, wardrobe ownership and equipment. The Infant outfit request resolves exactly after age 3 and Square Frames become available without changing the equipped choice. Related regressions cover missing art, explicit equipment constraints, aging pass replacement, natural gray, dyed hair, legacy aging initialization and nonbinary fallback.

The production audit verified 1,579 runtime paths with zero missing or invalid files. The production map has 886 paths. The other 693 paths were excluded from both production URL keys and precaching. Twenty-four excluded paths have bytes identical to an already shipping asset under a different name. The four reused eyewear rasters are counted once by path. The browser workbench suite passed six-stage resolution, Infant representations, both Youth frames options, and delayed or corrupt image fallback. Teen, Child and Infant preparation checks, Mature and Elder preparation checks, and reproducibility checks for 1,105 palette derivatives passed.

Typecheck, repository lint, the web build and the generated coverage check passed. The complete unit suite passed 357 of 357 with `node --test --test-concurrency=4 tests/*.test.ts`. A run with the default worker count ran out of memory in the local Node process. The bounded run used the same suite and assertions. `test:web:avatar-preview` passed, and browser QA captured the comparison and verified that the panel fits at 390 px. `test:web:teen-activation` also passed on the production build, including Age Up, legacy import, NPC identity, wardrobe, missing-layer fallback and offline reload.

## API and NPC Appearance Generation V2 handoff

`src/portraits/avatarCatalogQueries.ts` can be called without the DOM. `exactAvatarChoices`, `avatarRepresentations`, `compatibleBasicOutfits`, and `compatibleHairstylesAcross` derive candidate pools from the manifest and shared compositor. `lifespanPhysicalTraits` computes intersections. `avatarCombinationRequirements` returns dependencies that matter when combining options. `inspectAvatarAppearance` returns the complete test-eligible result, actual production eligibility, decisions, requested files, and fallback reasons. A supplied asset inventory can verify files before the generator consumes a pool. Browser decoding remains a renderer check.

NPC Appearance Generation V2 should sample physical identity from a deterministic, versioned pool using the existing world and NPC IDs. The physical pool should be lifespan-compatible for the anatomical family when practical, with preserved IDs and an explicit procedural route for unsupported traits. Styling should use separate deterministic choices weighted by age, culture, and character context. Use the cross-stage hair query for styles intended to persist, and the destination basic outfit query for defaults. Drive hair dye, makeup, adulthood body art and wardrobe ownership through existing gameplay policy. Resolve full combinations before selecting defaults, including collar, upper body, hair and accessory dependencies. Keep the requested saved ID even when a preview represents it differently, and preserve existing generated looks on reload. Use separate regression fixtures for legacy imports and fresh NPC generation, and compare the same seeds against the Phase 9 report. Genetics and the development save reset remain later phases.
