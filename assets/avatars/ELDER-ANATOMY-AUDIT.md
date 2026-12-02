# Elder anatomy audit

Phase 8.2–8.4 compares the two supplied Elder Completed References with the registered Adult and Mature anatomy at a workbench age of 75. The baseline is `867366b81a737d33a828b0a06195f03aa697273d`. Elder starts at age 65. Coordinates use the original upper-left origin and viewer-left and viewer-right.

## Source integrity

Both Elder sources decode as non-interlaced 1254 × 1254, 8-bit RGBA PNGs. `node scripts/audit-elder-avatars.mjs` records hashes, alpha statistics, warm-skin scanlines and landmark offsets in [source-audit.json](diagnostics/elder/source-audit.json). Run the same script with `--check` to verify reproduction. The originals are preserved byte-for-byte.

| Elder source in `references/` | Bytes | Bounds at alpha ≥1 / ≥32 / ≥128 / ≥245 | Opaque / partial / hidden RGB / cool pixels | 8-connected components at ≥1 / ≥128 |
| --- | ---: | --- | --- | --- |
| `male_elder_reference.png` | 949,515 | (0,19)–(1239,1253) / (174,97)–(1082,1253) / (175,98)–(1081,1253) / (176,98)–(1080,1253) | 1,245 / 678,817 / 275 / 106 | 2,199 / 1 |
| `female_elder_reference.png` | 936,011 | (0,29)–(1233,1253) / (190,114)–(1037,1253) / (191,115)–(1036,1253) / (192,116)–(1036,1253) | 1,647 / 726,483 / 125 / 65 | 427 / 1 |

Male SHA-256 `ce6a415f621976e3f77d7a02f48e3913fd235bc47063825f25e028f763c71514`. Female SHA-256 `55285357afcbca07efba852b740f7af00e5d8d459195d2ea8ceb07a18da4a4e3`. The silhouette at alpha ≥128 contains 642,346 Male pixels and 708,643 Female pixels. Alpha-1 islands extend beyond the silhouette. The cool-pixel count is a fringe heuristic, since cool highlights can be intentional. The preparation samples only warm pigment inside the face at alpha ≥245, leaving the source fringe intact and outside runtime layers.

Horizontal neighboring RGB matches at alpha ≥128 are 17% Male and 19% Female. Neither PNG declares physical pixel density. The artwork uses large stepped outlines with color variation within a drawn step. Near-neutral suit edges dominate the most common silhouette outlines, `#090909` and `#0a0a0a` for Male, `#0d0b0d` and `#0f0d0f` for Female. Center skin at (629,680) is RGB (252,208,178) and (252,196,162). Neck at (627,952) is (234,161,127) and (236,168,134). Frontal cheek and forehead highlights and the shaded chin underside follow the Adult lighting direction. Raw shadows on the Elder references use different local contrast, so the overlay retains relative pigment opacity and uses the registered skin tint.

The Adult originals are `male_reference.png` and `female_reference.png`. The latter uses 1200 × 1200 and is compared visually at a uniform 1.045 presentation scale. The Adult base heads, the Mature references, and both Elder references use the same 1254 grid. Adult coordinates below are the registered clean-head and face anchors, which Mature also uses. The Mature and Elder columns are visible completed-reference measurements. Reference deviations were not copied into template metadata.

## Landmarks

| Template and landmark | Adult/Mature runtime | Mature reference | Elder reference | Elder Δ from runtime | Elder Δ from Mature ref. | Confidence |
| --- | --- | --- | --- | --- | --- | --- |
| Male left pupil | 526,618 | 534,610 | 534,611 | +8,−7 | 0,+1 | High, dark-core centroid |
| Male right pupil | 737,618 | 746,611 | 746,610 | +9,−8 | 0,−1 | High, dark-core centroid |
| Male nose | 626,730 | ~634,722 | ~634,724 | +8,−6 | 0,+2 | Medium, visible pigment |
| Male mouth | 626,793 | ~633,789 | ~634,788 | +8,−5 | +1,−1 | Medium, lip line |
| Male chin | 626,899 | ~634,890 | ~632,892 | +6,−7 | −2,+2 | Medium, skin-to-shadow transition |
| Female left pupil | 500,615 | 490,588 | 493,588 | −7,−27 | +3,0 | High, dark-core centroid |
| Female right pupil | 754,615 | 725,588 | 725,588 | −29,−27 | 0,0 | High, dark-core centroid |
| Female nose | 627,725 | ~611,701 | ~611,702 | −16,−23 | 0,+1 | Medium, visible pigment |
| Female mouth | 627,795 | ~611,771 | ~611,770 | −16,−25 | 0,−1 | Medium, lip line |
| Female chin | 627,894 | ~613,875 | ~612,876 | −15,−18 | −1,+1 | Medium, skin-to-shadow transition |

| Additional measure | Male, runtime → Mature reference → Elder reference | Female, runtime → Mature reference → Elder reference |
| --- | --- | --- |
| Pupil spacing and midpoint | 211 → 212 → 212 px, midpoint x631.5 → 640 → 640 | 254 → 235 → 232 px, midpoint x627 → 607.5 → 609 |
| Bright sclera and amber pixel bounds, left/right width × height | 141×58 / 139×58 → 108×33 / 103×41 → 138×58 / 140×45 | 139×74 / 139×74 → 125×53 / 123×61 → 120×52 / 117×52 |
| Clean crown and temple | Registered crown (626,195), y500 warm width 489. Hair top y103 → y98, with the actual crown and temples obscured. The y450 forehead opening is x707–751. | Registered crown (627,193), y500 warm width 494. Hair top y114 → y115. Bangs separate the visible forehead into patches, so a whole-forehead width cannot be measured. |
| Brows and bridge | Guides (516,560), (736,560), bridge (632,609). Brow fragments show through fringe. True centers and bridge attachments are obscured. | Guides (497,526), (758,526), bridge (627,603). The exposed glabella gives a central pigment reference. Brow ends and bridge fit are partly obscured. |
| Cheek at y750 / y800 | x458–793 / 483–766 → 475–793 / 499–771 → 475–791 / 497–768 | x451–800 / 489–764 → 443–778 / 477–741 → 440–779 / 473–754 |
| Lower jaw at y825 | x513–739 → 528–737 → 527–738 | x518–735 → 503–711 → 499–723 |
| Ears and earlobes | Guides (418,705) and (834,705), visible Elder warm span at y650 x370–894. Side locks cover parts of the joint. | Guides (423,702) and (831,702), Elder warm span at y650 x374–836. Hair covers the outer ear silhouette and much of the lobe. |
| Neck at y925 | x512–739 → 521–743 → 516–748, width 228 → 223 → 233 px | x533–720 → 541–688 → 529–696, width 188 → 148 → 168 px |
| Neck and collar | Neck guide (626,1011) and collar joins (494,963)/(758,963). The Elder V reaches about (634,1017). Fabric hides the exact joins. | Neck guide (627,1000) and collar joins (515,955)/(739,955). The Elder V reaches about (609,1004). Hair and fabric hide the exact joins. |
| Garment framing at y1040 / y1150 | x385–861 / 175–1060 → 380–876 / 183–1072 → 393–872 / 175–1081 | x390–866 / 198–1054 → 323–896 / 192–1028 → 356–868 / 191–1036 |

Warm scanlines can include ears and contract under narrow shadows or occlusion. Apertures are reproducible pigment bounds inside the corresponding eye window, and exclude the dark lash outline. Hair can hide their outer edges. Hair surface and garment silhouette measurements carry higher confidence than anatomical landmarks hidden below them. Neck widths apply to visible warm skin and do not establish the silhouette beneath a collar.

## Registration decisions

- **Male · A, direct clean anatomy reuse.** Elder and Mature reference pupil spacing is identical and their measured facial center varies by 0–2 px. The Elder offsets against runtime align broadly with the same reference translation. Cheek, lower jaw and exposed neck corroborate the same head geometry. Keep all shared anatomy and fit the extracted pigment.
- **Female · A, direct clean anatomy reuse.** The completed Elder and Mature references agree closely on nose, mouth, chin and vertical eye position. The 22 px narrower reference interocular distance and left-shifted center also appear in Mature. These do not establish a new Elder anatomical change. The existing Mature workbench already preserves modular Adult features. Elder keeps this identity by attaching each eye-region extraction to its own pupil and by registering the glabella and folds locally. No jaw, neck, or scalp edits were needed for the facial composition. Recheck exposed neck and hair intersections with Elder garments in the next phase.

`elder-male` and `elder-female` share the corresponding Adult and Mature base head, frame, origin, and anchors. All 15 facial choices per template keep their original asset IDs, palette masks, attachments and compatibility with their own template. No dedicated Elder clean head is required for the validated facial foundation. See the [aging audit](ELDER-AGING-AUDIT.md) for pigment transforms, supported skin tones, visual limits and the remaining artwork options.
