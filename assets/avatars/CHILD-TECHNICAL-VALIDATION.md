# Child technical validation and Infant handoff

Phase 5.6 uses the existing Child, Teen, and Adult artwork from the Phase 5.5 baseline. The web production allowlist still contains Adult and Teen only. The Child workbench and the fixture-only renderer exercise the same manifest and compositor.

## Child asset and composition scope

| Area | Verified scope |
| --- | --- |
| Anatomy | Two independent 1254 × 1254 templates with measured anchors, frame and pivot registration, and placement checks against the clean heads |
| Faces | 15 feature variants per template and 384 shape combinations across both templates |
| Hair | 9 exact Male and 7 exact Female styles, Bald per template, and 25 aligned hair passes |
| Garments | 5 basics per template, 20 body and front-collar PNGs, and garment-specific apertures traced around the connected neck opening |
| Composition | 90 reviewed hair and outfit pairs, with rear hair and body behind the clipped head and the front collar and front hair over it |
| Runtime files | 77 aligned PNGs and 285 palette derivatives, 362 paths total. The palette check also covers existing Adult and Teen derivatives |

Preparation checks reproduce the aligned Child output bytes. The unit suite checks source dependencies, anatomy and frames, material recoloring and alpha preservation, neck-to-fabric contact and the bounded aperture, and the complete layer order. Workbench checks load all 90 pairs and exercise the 1254, 144, 44, and 36 px compositions. See the [facial audit](CHILD-FACIAL-AUDIT.md), [hairstyle audit](CHILD-HAIRSTYLE-AUDIT.md), and [outfit audit](CHILD-OUTFIT-AUDIT.md) for the fitting measurements and visual reviews.

## Verification results

- The three Child preparation scripts passed `--check`. The palette check reproduced 900 variants across every registered template.
- `npm run avatars:coverage` and the Child readiness report passed. All 362 Child runtime paths exist and total 13,762,643 bytes before any production deduplication.
- Typecheck, lint and the full unit suite passed with 308 tests, including five new transition and failure cases.
- The web build and asset audit matched 886 registered Adult and Teen PNG paths. All 362 Child paths were absent from the emitted asset map and precache.
- `npm run test:web:avatar-preview` passed Adult and Teen regression checks and all 90 Child hair and outfit pairs.

## Lifespan transition fixtures

The tests perform the existing Age Up action and round-trip isolated lives through the portable save codec. They add `child-male` and `child-female` only to the resolver capability list passed by the test.

| Birthday | Male fixture | Female fixture |
| --- | --- | --- |
| 2 → 3 | Infant procedural → Child modular, with Crop → French Crop | Infant procedural → Child modular with exact Bob |
| 11 → 12 | Child modular → Teen modular, each stage independently resolving Sweep → Side Part | Child modular → Teen modular with stage-specific Bob assets |
| 17 → 18 | Teen modular → Adult modular with Tousled | Teen modular → Adult modular with Ponytail |

The player keeps the complete stored Appearance, including requested hair, dye, four face choices and the numeric outfit index. The fixtures check the player identity, family record IDs, parent links, and parental facial identity. They preserve wardrobe purchases from age 5 onward and the equipped French Beret in the dedicated boundary case. The age-2 fixture has an empty wardrobe under the existing save rules. Normal NPC styling can change during the simulated year. Reload preserves the resulting NPC Appearance.

Female Wavy Hair falls back on Child and resolves to the permitted Teen Short Wolf Cut at 12. The same equipped French Beret falls back on Teen and resolves on Adult Female at 18. A missing required Child rear pass, a missing collar, a Teen eye asset mapped into a Child catalog, or an invalid frame pivot returns the full procedural fallback. The two approved Child Male mappings remain Crop → French Crop and Sweep → Side Part. Exact assets take precedence.

## Production and visual limits

Child gameplay remains procedural at ages 3–11. The production asset map and precache retain Adult and Teen artwork. Child assets enter production in the final lifespan integration phase, along with public-renderer transition checks. Unsupported styles, accessories and purchased garments continue to require whole-portrait fallback. With test-only eligibility and 2,000 seeded generated appearances per template, Male resolved 350 exact and 629 substituted combinations, while Female resolved 347 exact combinations. The remainder fell back on hairstyles. Reproduce with `node scripts/report-child-outfit-readiness.mjs`.

The closest-cropped portrait sizes make small lip, nose and fabric details subtle. The fitted Almond lids remain slightly squarer than the Child references, the Male Natural mouth is lighter, and some small facial details have lower contrast on dark skin. Tousled retains longer bangs and Bob retains its higher fringe and longer tips. The fitted hair and garment audit covers the five basics on each template. Future purchased wardrobes need their own occlusion checks.

## Infant foundation requirements

Use ages 0–2 and representative preview age 1. Supply two clean heads and two matching completed references before measuring any coordinates. Use 1254 × 1254, non-interlaced, 8-bit RGBA PNGs with real transparency and consistent source-pixel density.

| Required source | Artwork |
| --- | --- |
| `references/male_infant_base.png` | Clean front-facing Male Infant skull, ears, cheeks, chin and exposed neck in the shared portrait framing |
| `references/female_infant_base.png` | Corresponding clean Female Infant anatomy at the same representative age and canvas |
| `references/male_infant_reference.png` | Finished Male portrait on the matching base with a neutral expression, visible pupils, and an age-appropriate closed-neckline outfit |
| `references/female_infant_reference.png` | Finished Female portrait with equivalent visible landmarks and coordinated framing |

The clean bases need a rounded infant cranial vault, full cheeks, a small jaw and chin, and a short neck with a visible attachment to the upper torso. Preserve stepped outlines and original alpha. Keep eyes, brows, nose, mouth, hair and clothing separate from the base. The completed references should expose the eye, brow, nose and mouth region, the ear edges where possible, and the collar and shoulder silhouette. Measure each template independently from the delivered PNGs.

Record the upper-left origin, crown, both brows, both pupils, bridge, nose, mouth, both earlobes, chin, collar center and both collar joins. Measure scalp and temple cross-sections, eye spacing, cheek and jaw widths, neck flare and shoulder drop. Label coordinates as provisional when a feature is hidden.

Fit at least one cohesive face and one closed-neckline Infant outfit per template before assessing extra variants. A complete default face requires a compatible eye pair with a crop-local iris mask, brows, nose and mouth. A hairstyle requires fitted front and rear artwork wherever both passes affect occlusion. Bald can use the empty group. The first garment needs a body and an overlay collar if fabric crosses the neck. Fit compatible existing raster sources first and request Infant-specific face, hair, or garment passes only for the choices that fail the fit. Supply separate infant shoulder or chest artwork if a later approved garment exposes those areas. Reuse the existing palettes, Appearance IDs, developer workbench and whole-portrait fallback. Production eligibility for Infant remains part of final lifespan integration.

If reuse fails for a default part, the source names below follow the existing layer conventions. Replace `<sex>` with `male` or `female`.

| Part | Source path for a dedicated default |
| --- | --- |
| Almond eyes in Amber | `layers/eyes/eyes_infant_<sex>_almond_amber.png` |
| Classic eyebrows | `layers/eyebrows/eyebrows_infant_<sex>_classic.png` |
| Button nose | `layers/noses/nose_infant_<sex>_button.png` |
| Natural mouth | `layers/mouths/mouth_infant_<sex>_natural.png` |
| Short infant hairstyle, when selected | `layers/hair/hair_infant_<sex>_<style>_front.png` and a matching `_back.png` when needed |
| Closed-neckline basic outfit | `layers/outfits/outfit_infant_<sex>_basic_0.png`, with body and collar prepared from its original fabric |
