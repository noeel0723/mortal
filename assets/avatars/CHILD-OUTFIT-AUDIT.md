# Child garment fitting audit

Run `node scripts/align-child-outfits.mjs` to prepare the raster passes and metadata. Add `--check` to verify their bytes. All coordinates use the existing 1254 × 1254 canvas. Frames and bounds use x, y, width, height.

## Child anatomy and reference measurements

The neck spans use alpha ≥128 from the clean Child bases. The completed references provide a charcoal shoulder span and central rim via color and alpha sampling. Hair is excluded from that measurement. The Male reference finishes above the canvas bottom, while the modular body reaches the bottom to match the other templates.

| Template | Chin / neck / provisional collar guides | Last clean neck row | Clean neck spans | Reference rim and shoulders |
| --- | --- | ---: | --- | --- |
| child-male | (628,883) / (629,975) / (543,950) and (713,950) | y984 | y883 x550–707 (158 px) / y908 x550–707 (158 px) / y940 x530–729 (200 px) / y950 x532–728 (197 px) / y975 x561–696 (136 px) / y980 x594–663 (70 px) / y985 — | y977 · y950 x473–786 (314 px) / y975 x426–830 (405 px) / y1000 x389–865 (477 px) / y1035 x369–887 (519 px) / y1050 x358–897 (540 px) / y1100 x348–908 (561 px) / y1160 x337–918 (582 px) / y1220 x348–897 (550 px) |
| child-female | (628,892) / (629,1005) / (539,973) and (719,973) | y1014 | y892 x555–700 (146 px) / y917 x555–700 (146 px) / y963 x526–731 (206 px) / y973 x530–727 (198 px) / y1005 x570–690 (121 px) / y1010 x597–663 (67 px) / y1015 — | y1007 · y950 x513–741 (229 px) / y975 x479–777 (299 px) / y1000 x416–838 (423 px) / y1035 x370–883 (514 px) / y1050 x359–895 (537 px) / y1100 x336–919 (584 px) / y1160 x324–931 (608 px) / y1220 x313–942 (630 px) |

## Source and runtime inventory

The original Adult sources below supply the matching Teen artwork. The Child raster samples the raw Adult fabric once with nearest-neighbor. The fitter keeps connected fabric and its original close fringe, then splits it by overlap with the clean neck into body and front collar. The aperture traces the connected skin opening around the solid rim and retains the head above it. Basic index mappings carry no shop ownership.

| Template · basic index | Label | Adult dependency | Source canvas · solid frame · SHA-256 prefix | Child layers · frame · neck pivot |
| --- | --- | --- | --- | --- |
| child-male · 0 | Raglan Crewneck | adult-male/2 · `layers/outfits/outfit_male_basic_casual_tee.png` | 1254×1254 · 92, 812, 1071, 442 · `499e45a44782` | `outfit_child_male_basic_0` [297,908,665,346] pivot [332,67] / `collar_child_male_basic_0` [530,913,200,72] pivot [99,62] |
| child-male · 1 | Blue Layers | adult-male/1 · `layers/outfits/outfit_male_basic_blue_layers.png` | 1254×1254 · 158, 918, 938, 336 · `54fa53919471` | `outfit_child_male_basic_1` [300,909,659,345] pivot [329,66] / `collar_child_male_basic_1` [530,913,200,72] pivot [99,62] |
| child-male · 2 | Graphite Sports Tee | adult-male/casual-tee · `layers/outfits/outfit_male_wardrobe_casual_tee.png` | 1254×1254 · 52, 694, 1150, 560 · `4f86962f0c49` | `outfit_child_male_basic_2` [298,914,661,340] pivot [331,61] / `collar_child_male_basic_2` [530,915,200,70] pivot [99,60] |
| child-male · 3 | Denim Jacket | adult-male/3 · `layers/outfits/outfit_male_basic_denim_jacket.png` | 1254×1254 · 129, 746, 995, 508 · `7f6dc956f0c2` | `outfit_child_male_basic_3` [297,907,663,347] pivot [332,68] / `collar_child_male_basic_3` [530,911,200,74] pivot [99,64] |
| child-male · 4 | Ivory Quarter-Zip | adult-male/white-sweatshirt · `layers/outfits/outfit_male_wardrobe_white_sweatshirt.png` | 1254×1254 · 156, 720, 942, 534 · `15223b3c6c26` | `outfit_child_male_basic_4` [305,900,648,354] pivot [324,75] / `collar_child_male_basic_4` [530,901,200,84] pivot [99,74] |
| child-female · 0 | Hanni Layered Tee | adult-female/3 · `layers/outfits/outfit_female_basic_hanni.png` | 1254×1254 · 124, 521, 1007, 733 · `2b023bd0dce1` | `outfit_child_female_basic_0` [311,937,636,317] pivot [318,68] / `collar_child_female_basic_0` [526,938,206,77] pivot [103,67] |
| child-female · 1 | Layered Sailor Tee | adult-female/female-sailor-tee · `layers/outfits/outfit_female_wardrobe_shirt_tee.png` | 1254×1254 · 198, 942, 857, 312 · `b50913abe1de` | `outfit_child_female_basic_1` [312,932,634,322] pivot [317,73] / `collar_child_female_basic_1` [526,934,206,81] pivot [103,71] |
| child-female · 2 | Blue Half-Zip | adult-female/2 · `layers/outfits/outfit_female_basic_halfzip.png` | 1254×1254 · 198, 942, 857, 312 · `987f901dd945` | `outfit_child_female_basic_2` [307,926,643,328] pivot [322,79] / `collar_child_female_basic_2` [526,930,206,85] pivot [103,75] |
| child-female · 3 | NewJeans Jersey | adult-female/female-newjeans-jersey · `layers/outfits/outfit_female_wardrobe_newjeans.png` | 1254×1254 · 198, 942, 857, 312 · `505e412e5f72` | `outfit_child_female_basic_3` [314,936,630,318] pivot [315,69] / `collar_child_female_basic_3` [526,935,206,80] pivot [103,70] |
| child-female · 4 | Ribbon Blouse | adult-female/1 · `layers/outfits/outfit_female_basic_blouse.png` | 1254×1254 · 186, 942, 881, 312 · `d89df8e9a915` | `outfit_child_female_basic_4` [305,930,647,324] pivot [324,75] / `collar_child_female_basic_4` [526,933,206,82] pivot [103,72] |

## Fit measurements

| Template · basic index | X anchor and scale | Source → Child rows | Local shoulder lift (distance, pixels) | Closed center rim and aperture | Solid shoulder spans |
| --- | --- | --- | --- | --- | --- |
| child-male · 0 | 627 → 629 · 0.62 | 812 → 925 / 913 → 970 / 1254 → 1254 | [0,0] [62,0] [82,8] [102,19] [128,15] [156,0] · fade 960–1045 | y970 · 92 vertices | y950 x480–777 (298 px) / y975 x418–839 (422 px) / y1000 x379–878 (500 px) / y1035 x354–903 (550 px) / y1050 x342–916 (575 px) / y1100 x326–931 (606 px) / y1160 x314–943 (630 px) / y1220 x297–960 (664 px) |
| child-male · 1 | 627 → 629 · 0.7 | 918 → 925 / 1063 → 970 / 1254 → 1254 | [0,0] [62,0] [82,10] [107,21] [133,13] [167,0] · fade 964–1045 | y970 · 86 vertices | y950 x478–779 (302 px) / y975 x423–834 (412 px) / y1000 x389–868 (480 px) / y1035 x354–903 (550 px) / y1050 x332–925 (594 px) / y1100 x318–939 (622 px) / y1160 x306–951 (646 px) / y1220 x306–951 (646 px) |
| child-male · 2 | 627 → 629 · 0.605 | 694 → 931 / 730 → 968 / 1088 → 1254 | [0,0] [58,0] [80,11] [105,24] [127,19] [158,0] · fade 966–1038 | y968 · 84 vertices | y950 x516–741 (226 px) / y975 x494–763 (270 px) / y1000 x479–778 (300 px) / y1035 x425–832 (408 px) / y1050 x389–866 (478 px) / y1100 x351–906 (556 px) / y1160 x326–931 (606 px) / y1220 x307–950 (644 px) |
| child-male · 3 | 627 → 629 · 0.665 | 746 → 916 / 905 → 951 / 1254 → 1254 | [0,0] [62,0] [83,6] [107,15] [126,10] [158,0] · fade 951–1051 | y951 · 82 vertices | y950 x438–819 (382 px) / y975 x409–849 (441 px) / y1000 x362–896 (535 px) / y1035 x334–924 (591 px) / y1050 x325–933 (609 px) / y1100 x307–950 (644 px) / y1160 x298–959 (662 px) / y1220 x298–959 (662 px) |
| child-male · 4 | 627 → 629 · 0.705 | 720 → 910 / 784 → 945 / 1128 → 1254 | [0,0] [58,0] [76,7] [99,21] [124,20] [158,0] · fade 941–1048 | y945 · 58 vertices | y950 x516–741 (226 px) / y975 x494–763 (270 px) / y1000 x472–786 (315 px) / y1035 x398–859 (462 px) / y1050 x374–883 (510 px) / y1100 x345–912 (568 px) / y1160 x329–928 (600 px) / y1220 x314–943 (630 px) |
| child-female · 0 | 627 → 629 · 0.63 | 521 → 950 / 598 → 998 / 1015 → 1254 | [0,0] [61,0] [82,10] [105,21] [135,17] [166,0] · fade 984–1065 | y998 · 100 vertices | y950 x512–745 (234 px) / y975 x476–781 (306 px) / y1000 x434–821 (388 px) / y1035 x410–847 (438 px) / y1050 x400–857 (458 px) / y1100 x371–886 (516 px) / y1160 x346–911 (566 px) / y1220 x317–940 (624 px) |
| child-female · 1 | 627 → 629 · 0.74 | 942 → 945 / 1007 → 997 / 1254 → 1254 | [0,0] [61,0] [81,11] [105,23] [133,19] [170,0] · fade 981–1060 | y997 · 66 vertices | y950 x528–729 (202 px) / y975 x501–756 (256 px) / y1000 x482–776 (295 px) / y1035 x454–806 (353 px) / y1050 x435–826 (392 px) / y1100 x340–925 (586 px) / y1160 x312–945 (634 px) / y1220 x312–945 (634 px) |
| child-female · 2 | 627 → 629 · 0.75 | 942 → 938 / 1007 → 989 / 1254 → 1254 | [0,0] [59,0] [79,9] [106,20] [135,14] [169,0] · fade 974–1055 | y989 · 68 vertices | y950 x527–730 (204 px) / y975 x493–764 (272 px) / y1000 x471–788 (318 px) / y1035 x432–828 (397 px) / y1050 x403–848 (446 px) / y1100 x336–929 (594 px) / y1160 x307–949 (643 px) / y1220 x307–949 (643 px) |
| child-female · 3 | 627 → 629 · 0.735 | 942 → 946 / 1007 → 1001 / 1254 → 1254 | [0,0] [64,0] [86,12] [107,24] [133,20] [165,0] · fade 986–1068 | y1001 · 64 vertices | y950 x529–728 (200 px) / y975 x502–755 (254 px) / y1000 x483–775 (293 px) / y1035 x455–804 (350 px) / y1050 x436–824 (389 px) / y1100 x342–923 (582 px) / y1160 x314–943 (630 px) / y1220 x314–943 (630 px) |
| child-female · 4 | 627 → 629 · 0.735 | 942 → 941 / 1007 → 991 / 1254 → 1254 | [0,0] [60,0] [81,9] [109,21] [135,16] [168,0] · fade 976–1061 | y991 · 62 vertices | y950 x529–728 (200 px) / y975 x493–764 (272 px) / y1000 x474–783 (310 px) / y1035 x436–824 (389 px) / y1050 x408–844 (437 px) / y1100 x320–945 (626 px) / y1160 x314–943 (630 px) / y1220 x314–943 (630 px) |

The preparation verifies contact across 121 central columns, solid torso coverage below the rim, and a nonempty front collar. Open-neckline sources with Adult skin extensions are outside this fitting scope. Other Adult garment candidates and their layering requirements are listed in the [Adult source inventory](TEEN-OUTFIT-AUDIT.md#adult-source-inventory-and-reuse-classification).

## Garment source decisions

| Candidate family | Child decision |
| --- | --- |
| Male Raglan Crewneck and Female Hanni Layered Tee | Prototype fits. Both have a fully attached crew neckline and narrower shoulders than the corresponding Teen fit. |
| Blue Layers, Graphite Sports Tee and Layered Sailor Tee | Child-specific shoulder fitting and neck aperture. Preserve the inner shirt rim and the outer garment. |
| Denim Jacket, Ivory Quarter-Zip, Blue Half-Zip and Ribbon Blouse | Separate front collars and localized clipping around the rim. Preserve buttons, zipper and ribbon. |
| NewJeans Jersey | The inner shirt closes the V-neck. The Child version keeps that inner rim and the front graphic. |
| Adult tank top, off-shoulder dress, halter, strapless top and sports bra | Excluded. The opening requires age-specific shoulder or chest artwork. |
| Adult formal suits, open-hood garments and specialized wardrobe | Outside the Child basic wardrobe. Each would need separate collar or hood fitting and individual review. |

## Browser pairing review

Inspect the finished combinations in Complete Child Avatar using an Ink / light skin pass and a Honey / dark skin pass, with changed eyes and eyebrows. The enlarged collar views include both skin extremes. This review applies to the selected garment and hairstyle pair.

| Child template | Hairstyle | Basic 0 | Basic 1 | Basic 2 | Basic 3 | Basic 4 |
| --- | --- | --- | --- | --- | --- | --- |
| child-male | Bald | Pass | Pass | Pass | Pass | Pass |
| child-male | Tousled | Pass | Pass | Pass | Pass | Pass |
| child-male | Side Part | Pass | Pass | Pass | Pass | Pass |
| child-male | Buzz Cut | Pass | Pass | Pass | Pass | Pass |
| child-male | French Crop | Pass | Pass | Pass | Pass | Pass |
| child-male | Two Block | Pass | Pass | Pass | Pass | Pass |
| child-male | Taper Fade | Pass | Pass | Pass | Pass | Pass |
| child-male | Curtains | Pass | Pass | Pass | Pass | Pass |
| child-male | Low Fade | Pass | Pass | Pass | Pass | Pass |
| child-male | Mullet | Pass | Pass | Pass | Pass | Pass |
| child-female | Bald | Pass | Pass | Pass | Pass | Pass |
| child-female | Bob | Pass | Pass | Pass | Pass | Pass |
| child-female | Ponytail | Pass | Pass | Pass | Pass | Pass |
| child-female | Short Wolf Cut | Pass | Pass | Pass | Pass | Pass |
| child-female | Bun | Pass | Pass | Pass | Pass | Pass |
| child-female | Braided Shaggy Bob | Pass | Pass | Pass | Pass | Pass |
| child-female | Butterfly Bob | Pass | Pass | Pass | Pass | Pass |
| child-female | Two-Tone Long Layers | Pass | Pass | Pass | Pass | Pass |

Mullet ends remain behind the back of the neckline. Bob and the shorter layered styles stay continuous around the ears and collar. Ponytail drapes behind the shoulder. Both Two-Tone Long Layers passes retain their deliberate bottom crop, with the body under the front locks. All seven previously provisional styles pass with the five corresponding basic outfits. Purchased garments require a separate review.

## Child substitutions

| Requested ID | Candidate | Decision |
| --- | --- | --- |
| Male Crop | French Crop | Approved. Short sides and the compact forward fringe retain the identity. |
| Male Sweep | Side Part | Approved. The directional forelock and open side of the forehead remain recognizable. |
| Male Middle Part | Curtains | Rejected. The Child Curtains exposes the ears and loses the cheek-length silhouette. |
| Female Wavy Hair | Short Wolf Cut | Rejected. The Child Wolf Cut ends too high and loses the longer, fuller waves. |
| Female Long | Two-Tone Long Layers | Rejected. The pronounced streaks and face-framing lock change the original identity. |

Exact assets take precedence. These rules carry the requested ID and hair color through unchanged. Other unsupported styles, including Tied and Curly Hair, need matching artwork. No face, cosmetic or purchased wardrobe choice is substituted.

## Workbench and activation readiness

Select Male child or Female child at age 7 on `/avatar-preview.html`, then choose Complete Child Avatar. Switch outfit indices in Appearance. Inspect the source garment or completed Child reference, toggle the Outfit, Front collar, Back hair and Front hair layers, and select 1:1 pixels or compare the 144, 44 and 36 px sample renders.

The workbench includes ten closed-neckline basic choices and has no missing asset for the registered combinations. The Child production stage uses procedural portraits, and the Vite production asset map and service worker precache omit Child URLs. Run `node scripts/report-child-outfit-readiness.mjs` to count actual runtime files and sample seeded appearances with isolated opt-in.

Child production activation is deferred to final lifespan integration. The current age 2 → 3 and 11 → 12 checks run with isolated save fixtures and explicit test-only eligibility. At activation, opt in both Child IDs, check emitted PNGs and the offline cache, and verify the public web renderer across those boundaries. Unsupported hairstyles, hats, glasses, jewelry, makeup, freckles, facial hair, tattoos, piercings, and all purchased garments continue to require whole-portrait fallback. See the [Child technical validation](CHILD-TECHNICAL-VALIDATION.md) for scope and the Infant handoff.
