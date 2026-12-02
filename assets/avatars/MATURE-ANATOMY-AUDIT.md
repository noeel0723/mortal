# Mature anatomy and aging overlay audit

This records the Phase 7.2 feasibility baseline. See the [Phase 7.3 aging audit](MATURE-AGING-AUDIT.md) for the registered facial templates and fitted runtime overlays.

Phase 7.2 uses Adult artwork to study the Mature stage at representative age 55. The technical baseline is b3c69dd8a812160c99ad1a21754bd6dc5fd38e67. Both Mature references arrived as new source files in that checkout. The study has no registered Mature anatomy, no gameplay asset mappings, and no production or precache PNGs.

## Source inventory and pixel audit

The adult completed references are named `male_reference.png` and `female_reference.png` in `references/`. Their corresponding Adult clean bases are `male_adult_base.png` and `female_adult_base.png`. All six comparison files decoded as non-interlaced 8-bit RGBA PNGs. The Adult Female completed reference is 1200 × 1200. The comparison presents it at 1254 × 1254 using a uniform 1.045 display factor and the original upper-left origin. All other inputs are 1254 × 1254 and use their original pixel grid.

| Source | Bounds at alpha ≥1 | Bounds at ≥32 / ≥128 / ≥245 | Opaque / partial alpha | Components ≥1 / ≥128 | SHA-256 |
| --- | --- | --- | --- | --- | --- |
| `male_mature_reference.png` | (25,23)–(1237,1253) | (182,103)–(1072,1253) / (183,103)–(1072,1253) / (183,104)–(1071,1253) | 2,074 / 642,624 | 348 / 1 | `00d6c3e53c42fd8c70ed49572d2cb643b1f6102cee85f316fa1bee9033b4ce16` |
| `female_mature_reference.png` | (0,29)–(1239,1253) | (191,113)–(1028,1253) / (192,114)–(1028,1253) / (193,114)–(1027,1253) | 1,485 / 709,629 | 759 / 1 | `583a7327c21e0fcdae84f7148db8c3d470b19e4c5517f493630ffc1367565b79` |

Bounds are inclusive. Components use 8-connectivity. The primary regions at alpha ≥128 contain 629,958 Male pixels and 695,728 Female pixels. Most partly transparent pixels belong to the portrait itself. At alpha ≥1, isolated pixels fan out well beyond the silhouette. The originals contain 245 Male and 195 Female hidden RGB pixels at zero alpha, plus 14 and 19 visible pixels with both green and blue exceeding red by 24. The complete reference remains unretouched. Extraction works only at alpha ≥245 inside local warm-pigment windows, avoiding the low-alpha fringe and cool pixels.

Neither Mature PNG declares physical pixel density. The grid factor is approximately 11–15 source pixels per drawn step near the eye and lip contours. Exact RGB neighbors at alpha ≥128 match just 22% horizontally for Male and 23% for Female. The raster retains block-shaped drawing with RGB variation inside blocks. The most common silhouette edge colors are near-black `#070708` / `#080809` for Male and `#080809` / `#08080a` for Female. Central samples at (626,674) on Adult bases and (627,674) on Mature references are (245,191,157) → (250,207,177) Male and (244,194,159) → (250,195,160) Female. Mature chin-shadow samples are (179,87,64) and (182,92,69). Light falls on the frontal forehead and cheeks, with the chin underside and exposed sides in shadow. Copper hair highlights and neutral gray strands are distinct from warm skin pigment.

## Anatomical comparison

All entries use viewer-left and viewer-right in upper-left-origin 1254 × 1254 coordinates. Adult point entries use registered runtime anchors. Mature points use raw completed-reference coordinates. Approximate visible centers were read from the native-resolution grid. Pupils use the centroid of the near-black core inside the iris windows, so the vertical delta includes any difference between this measurement and the Adult registration anchor convention. Values for any obscured Adult-to-Mature join remain unknown.

| Landmark | Adult Male | Mature Male | Δ x,y | Adult Female | Mature Female | Δ x,y | Confidence and reuse implication |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Origin | 0,0 | 0,0 | 0,0 | 0,0 | 0,0 | 0,0 | Exact canvas origin |
| Anatomical crown | 626,195 | Covered | — | 627,193 | Covered | — | Hair crown gives a silhouette comparison only |
| Left eyebrow | 516,560 | Fragment near 509,553 | — | 497,526 | Fragment near 475,505 | — | Low. Fringe hides the full arch and its center. Keep Adult brow shapes |
| Right eyebrow | 736,560 | Fragment near 757,552 | — | 758,526 | Fragment near 752,504 | — | Low, same fringe occlusion |
| Left pupil | 526,618 | 534,610 | +8,−8 | 500,615 | 490,588 | −10,−27 | Dark-core window. Female needs independent eye registration for a reference match |
| Right pupil | 737,618 | 746,611 | +9,−7 | 754,615 | 725,588 | −29,−27 | Same method |
| Eyewear bridge | 632,609 | Bridge partly under bangs | — | 627,603 | Central bridge visible, attachment inferred | — | Reconfirm against eyes before fitting eyewear |
| Nose | 626,730 | ~634,722 | +8,−8 | 627,725 | ~611,701 | −16,−24 | Visible pigment center, moderate confidence |
| Mouth | 626,793 | ~633,789 | +7,−4 | 627,795 | ~611,771 | −16,−24 | Visible lip line, moderate confidence |
| Left earlobe | 418,705 | Ear visible, bottom merges with hair/jaw | — | 423,702 | Covered by Bob | — | No reliable new piercing anchors |
| Right earlobe | 834,705 | Ear visible, bottom merges with hair/jaw | — | 831,702 | Covered by Bob | — | Same limitation |
| Chin | 626,899 | ~634,890 | +8,−9 | 627,894 | ~613,875 | −14,−19 | Front skin-to-neck-shadow transition, not a silhouette tip |
| Neck guide | 626,1011 | Visible collar V near ~635,1017 | — | 627,1000 | Visible collar V near ~614,997 | — | Shirt opening only. Use exposed neck cross sections for width |
| Left collar join | 494,963 | Tailored collar hides exact joint | — | 515,955 | Collar and Bob hide exact joint | — | Compare garment silhouette independently |
| Right collar join | 758,963 | Tailored collar hides exact joint | — | 739,955 | Collar and Bob hide exact joint | — | Same limitation |

| Measurement | Male | Female |
| --- | --- | --- |
| Pupil spacing and centerline | Adult 211 px, center x631.5. Mature 212 px, x640. | Adult 254 px, center x627. Mature 235 px, x607.5. |
| Visible eye apertures, pigment estimate | Adult Almond 141 × 58 px per eye. Mature left 145 × 48 (+4,−10), right 142 × 51 (+1,−7). | Adult Almond 139 × 60 px per eye. Mature left 125 × 62 (−14,+2), right 123 × 62 (−16,+2). |
| Adult scalp and temples | Adult crown y195, warm width 489 px at y500. Mature hair covers the scalp at the crown and bisects the exposed forehead. Ear outlines can be seen below the side locks. | Adult crown y193, warm width 494 px at y500. The Mature Bob obscures scalp, temples and most ear outline. The y500 warm patch is a fringe opening. |
| Visible forehead | Male only exposes a narrow forehead strip under the center-right sweep. Width of the entire forehead is unknown. | The useful visible area starts around the glabella below the fringe. Upper forehead and scalp are unknown. |
| Warm cheek span | Adult (458–793) at y750 and (483–766) at y800. Mature (475–793) and (499–771). Relative to Adult, midpoints +8.5 and +10.5 px with widths −17 and −11 px. | Adult (451–800) at y750 and (489–764) at y800. Mature (443–778) and (477–741). Midpoints −15 and −17.5 px with widths −14 and −11 px. |
| Lower jaw | Adult warm span (513–739) at y825. Mature (528–737). The registered chin and warm spans support close reuse. | Adult (518–735) at y825. Mature (503–711). The visible chin is also ~19 px higher, so a shoulder or collar translation cannot calibrate the face. |
| Exposed neck at y925 | Adult (512–739), Mature (521–743). Warm width 228→223 px, midpoint +6.5 px. | Adult (533–720), Mature (541–688). Warm width 188→148 px, midpoint −12 px. Hair and the existing outline limit what can be inferred about the underlying width. |
| Formal garment at y1040 | Adult body (385–861), Mature alpha silhouette (380–876). Edge shifts −5 / +15 px. | Adult body (390–866), Mature alpha silhouette (323–896). Edge shifts −67 / +30 px. |
| Lower framing at y1150 | Adult body (175–1060), Mature (183–1072). Width 886→890 px. | Adult body (198–1054), Mature (192–1028). Width 857→837 px. |

Warm spans are opaque-enough warm skin samples. They can contract where shadows or hair cross the scanline. Garment comparisons use the Adult formal outfit body and Mature completed silhouette at alpha ≥128. Apertures are pigment bounds from the Adult Almond raster and the Mature portrait, sampled within 103 px horizontally and −28/+45 px vertically of each eye guide. The sample accepts bright neutral sclera and amber pigment at alpha ≥128, excluding the dark outline and skin creases. These are estimates of the visible opening because the strand shadows can mask an edge.

### Clean base decisions

- **Mature Male — A, direct Adult clean-head reuse.** The eye spacing differs by 1 px from its Adult guides, nasal and jaw displacements stay close to a single small translation, and y925 neck and garment measurements agree closely. Keep the Adult anatomy, forego global translation and adapt the extracted age pigment into that coordinate system.
- **Mature Female — B, reuse the Adult clean head with local registration work before finalizing the template.** Keep its clean anatomy and palette as the starting point. Fit the eyes independently, then decide whether the sightline should retain Adult spacing to preserve continuity or converge toward the reference. The sightline and centerline deltas are unequal. A common whole-head translation does not fit. Confirm the narrower visible neck with a localized neck/collar comparison, including the possibility of retaining the Adult anatomy with a locally fitted collar. Current evidence does not warrant replacing the clean head or permanently narrowing its skin. Shoulder differences belong to the garment trial.
- Both A and B are artwork reuse decisions. The proposed Female workbench view illustrates Adult geometry plus translated pigment while Mature landmark fitting remains deferred. Neither Mature ID has a registered template.

## Adult catalog reuse

| Existing assets | Male feasibility | Female feasibility |
| --- | --- | --- |
| Almond, Round, Sharp and Soft eyes | Keep Adult eye registries and palette masks. Audit overlap with under-eye marks when rotating shapes. | Keep painted artwork and identity IDs. Test independent eye registration against the Mature guide if precision is required. If translating, carry each paired iris mask with its raster. |
| Classic, Straight and Arched brows | Keep Adult shape/ramp candidates. Hide overlap through correct layer order and validate all three with uncovered forehead. | Preserve variants. Recheck interval above the independently fitted pupils. Source brow fragments cannot define the full curve. |
| Button, Straight, Wide and Upturned noses | Keep Adult geometry and corresponding skin palettes. Check available space between Wide and the folds. | Reuse variants and skin ramps. Check local nose-to-crease separation and vertical registration before finalizing. |
| Natural, Smile, Full and Small mouths | Keep Adult mouth candidates and skin palettes. Audit Wide smiles against the nasolabial endpoints. | Keep all shapes as candidates, with a locally confirmed lip line. Avoid extracted creases under the lip until all mouth variants have clearance. |
| Basic outfits and purchased clothing | Can reuse Adult geometry if Adult neck is retained. The prototype formal suit is the measured example. | Reuse silhouettes and garment art as candidates. Match collar/neck independently before approving fitted representations. |
| Upper-body extensions, front collars and garment apertures | Reuse the existing pass and neck aperture contract. Inspect high collars and open jackets individually. | Check any changed lower-neck or collar coordinates against corresponding apertures and upper-body fits. Keep garment body and collar together. |
| Headwear and eyewear | Crown, temple, bridge and ears align sufficiently to begin reuse; run hair-occlusion and bridge QA. | Headwear depends on an unobserved scalp. Keep Adult articulation when reusing the base and recheck glasses if pupils or bridge move. |
| Earrings, neck jewelry and piercings | Reuse Adult anchors when retaining Adult anatomy. Check earlobe occlusion and necklace positioning with changed outfits. | Earlobes are hidden and pendant position depends on the neckline fit. Treat these as follow-up checks. |
| Facial hair, freckles, makeup and tattoos | Preserve Adult passes, palettes and clipping. Review combinations where facial hair occludes lower folds or makeup reduces contrast. | Preserve Adult passes as candidates. Cross-check color, relative position and occlusion after the local fitting decisions. |

A basic outfit remains a basic outfit. Purchased clothing and equipment keep their existing IDs and ownership. The previously documented Adult neckline risks still apply, including local clipping at high collars and layered jackets, mismatch with open necklines or upper-body extensions, and hair/necklace overlap. The formal prototype does not certify those combinations. See the [Adult fitting notes and catalog](README.md) and [coverage tables](COVERAGE.md).

## Aging detail extraction

`node scripts/audit-mature-avatars.mjs` prints the pixel audit and generates six masks under `diagnostics/mature/`. Append `--check` for a write-free byte comparison. The source is sampled inside explicit local polygons. The masks retain relative warm shadow opacity only. The stock Adult head supplies all skin RGB. The filter uses a source alpha floor of 245, warm pigment bounds and a minimum local green-channel delta of 15. Male and Female neutral green references are 200 and 195. Opacity is capped at 120/255. Every retained pixel lies on near-opaque Adult skin.

| Region | Male result | Female result |
| --- | --- | --- |
| Forehead / glabella | Partial exposed forehead lines, 645 pixels, bounds (700,472)–(736,521), translation (−8,+10). No source for concealed forehead. | Lower glabellar creases, 484 pixels, bounds (584,563)–(663,585), translation (+17,+24). The window excludes two vertical fragments from adjacent shading. The upper forehead is hidden behind Bob fringe. |
| Under-eye | Retained central crease pigment, 1,110 pixels across both sides, bounds (460,660)–(780,683), translation (−8,+10). The window excludes flecks from the adjacent side shading. | Retained central crease pigment, 859 pixels, bounds (461,672)–(786,692), translation (+18,+27). |
| Nasolabial | Paired folds, 1,008 pixels, bounds (535,740)–(710,806), translation (−8,+5). | Paired folds, 942 pixels, bounds (537,735)–(715,811), translation (+16,+22). |
| Outer-eye, cheek and lower-face | Outer markings near side strands and eyelid corners, longer cheek shadows sharing the Adult modeling, and short lines near the lip are withheld. | Visible lateral wrinkles touch the lash and hair-shadow zones. Cheek shading follows the existing light direction and the lower line sits close to the mouth. These regions are withheld. |

Extraction feasibility is demonstrated for visible local shadow detail. The exposed forehead/glabella patch is incomplete on Bald or uncovered hairstyles and remains a feasibility sample. Broad cheek shading has no clean independent boundary, and the source contains no detail under the fringe. No whole-image subtraction, isolated face plate or skin-colored patch enters a derivative.

## Shared rendering and pigmentation

The workbench uses the existing Adult scene and draws its gray-scale alpha masks directly after the base. A shared production follow-up should start with one stage-selected age-detail pass after the head and before tattoos, makeup, freckles, brows, eyes, nose and mouth. Facial hair, eyewear, foreground hair and headwear remain above it. Separate source regions remain useful for authoring and testing. The resolver can combine approved passes without introducing an equipped accessory or duplicating facial feature variants. When Elder work begins, the same ordering can use a different registry. Promote a pass only after verifying required-layer validation, decode fallback, skin palettes and feature/wardrobe intersections.

The workbench derives ink from the selected skin midtone at 68% per RGB channel and composites through a calibrated alpha mask. No existing color asset changes. This avoids an opaque light-source stain and preserves the base light direction. A later generator can use the same relative transform to bake small tint derivatives if profiling warrants it. Test in particular the number of shadow levels at 36 px and contrast on darker palettes, and gate each visible region if a facial feature crosses its intended range.

| Reuse area | Finding |
| --- | --- |
| Adult Male Tousled | Mature silhouette bounds at alpha ≥128 begin at y103, close to the Adult reference y106 and the fitted front raster y103. The existing front/rear registration is a good starting point. Review visible temple streaks without changing the style volume or crown. |
| Adult Female Bob | Mature hair spans x258–954 at y700. Adult front frame spans x266–987, with lower rear frame beginning at y620. The Mature Bob is left-shifted and ends higher than the approved Adult fit. Existing Adult Bob remains anatomically paired with its base. Recheck bangs, earlobes and collar clearance before moving the paired hair. |
| Other hairstyles | Short styles/fades reveal the unmeasured scalp, long silhouettes depend on garment geometry, and headwear has style-specific occlusion. Reuse the existing fit if keeping Adult anatomy and review these groups visually per template. |

Gray pigment should be a renderer-only stage overlay. Author sparse, hairstyle-specific strand masks in the fitted front/rear coordinate systems and pair their registration, especially at temples and part lines. Use the existing deterministic `Appearance.aging` profile and age to select whole authored strands in a stable order. Convert existing foreground and rear shading through a luminance-preserving neutral ramp with dark outlines and highlights protected. Preserve source alpha and neutral details such as hair ties. Ink offers high visible contrast and needs a softer ramp. Copper, Chestnut and Plum retain their dominant hue outside selected strands, while Honey and Ash need controlled contrast to keep gray distinct. Honor `Appearance.dyed` by suppressing natural gray, as the procedural renderer already does. This preserves `Appearance.hairColor`, dye behavior and inherited identity. The reference streaks are evidence for where the plan should start. Gray recoloring is outside this prototype.

## Workbench and artwork follow-up

Run `npm run web` and open `/avatar-preview.html`. Pick either Mature template. **Study composition** switches between the reused Adult geometry plus the three mask samples, the Adult clean head and the plain Adult modular portrait. **Comparison reference** switches between the original Mature file and corresponding original Adult file. Toggle **Show anchors**, adjust **Reference overlay**, and use **1:1 pixels** for native inspection. Each age-detail region and Adult layer has a separate visibility control. **Skin tone** exercises all six relative tints. The same stack appears at 144, 44 and 36 px. The status reports procedural gameplay at every Mature age.

In the browser renders, the folds and lower eyelid creases read clearly at native scale and more softly at 144 px. Much of the detail disappears at 44 and 36 px, where the reference's gray temple strands contribute more to apparent age. With hair removed, the Male forehead sample shows three short off-center lines and the Female sample shows only two glabellar lines. Both keep the intentional transparency on all six skin tones, with no visible light patches on the darkest swatches. The compact rendering and the exposed forehead remain open visual issues for the next phase.

| Proposed source filename | Target | Component and reason | Registration | Need |
| --- | --- | --- | --- | --- |
| `aging_mature_male_forehead.png` | `mature-male` | Independent full forehead/glabellar crease art if bare-head aging is required. Tousled conceals the left/central forehead in the reference. | Transparent 1254 × 1254 Adult Male origin. Crown (626,195), brow guides (516,560)/(736,560). Finish above brows and keep the rest empty. | Optional for the next prototype. Needed for a full forehead effect on exposed scalps. |
| `aging_mature_female_forehead.png` | `mature-female` | Independent full forehead lines if styles with a visible scalp/forehead need them. Bob supplies the glabella only. | Transparent 1254 × 1254 Adult Female clean-head origin. Crown (627,193). Confirm locally fitted brow registration before authoring. | Optional for the next prototype. Needed for a full forehead effect on exposed scalps. |
| `aging_mature_female_outer_eye.png` | `mature-female` | Separate crow's-feet if stronger outer-eye aging is desired. The reference merges portions with lashes and side strands. | Transparent 1254 × 1254 canvas. Place against the final paired eye guides, outside the widest accepted eye outline. | Optional. |

No dedicated clean head or replacement facial variants are required to advance the feasibility work. If Female validation later confirms a structural neck difference that cannot be represented by the existing neck/collar fits, first isolate the exact chin-to-neck/collar correction. A new full asset pack is outside the evidence from this comparison.

## Verification

- `node scripts/audit-mature-avatars.mjs` and its `--check` mode generated and reproduced all six localized masks.
- `npm run avatars:palettes -- --check` reproduced 1,085 existing palette variants (41.25 MiB). `npm run avatars:coverage` recorded Mature as a reference study with procedural gameplay.
- `npm run typecheck`, `npm run lint` and `npm test` passed. The suite contains 327 passing tests, including all 325 baseline tests.
- `npm run test:web:avatar-preview` passed the Adult, Teen, Child and Infant regressions and the Mature panel, aligned boards, overlay, layer controls, six tints and compact-size checks. Port 5173 refused connections while carrying a Vite instance lock, so verification used a separate local server on port 5183.
- `npm run build:web` succeeded with Vite's large-chunk warning. The build still lists 886 production avatar source keys, with no Mature references or masks among the deployed files or service-worker precache entries. The Adult/Teen allowlist and existing PNGs match baseline.
