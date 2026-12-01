# Shared adult hairstyle audit and Teen fitting

Regenerate with `node scripts/align-teen-hairstyles.mjs`. Use `--check` to verify the report, frames, and binary PNGs.
All recorded source canvases are measured from the original PNG headers and decoded as 8-bit RGBA. Source and fit bounds are x, y, width, height. Original bounds use alpha ≥ 128. Frames include every visible pixel.
The fitter uses the cleaned adult layers as one input per pass. This retains the adult rim and fade cleanup and the reviewed front/rear composition, while avoiding intermediate Teen transforms. Both passes use one inverse nearest-neighbor sample per output pixel.
The Teen preview uses backHair → head and face → frontHair. Current adult brim clipping and item-specific offsets remain in the adult catalog. The Teen clothing and headwear fits need separate validation.

## Anatomy measured from clean heads

| Template | Scalp cross sections from crown +0 / +60 / +120 / +190 / +225 | Temple probe at brow +12 | Crown to brow | Earlobe span | Chin |
| --- | --- | --- | --- | --- | --- |
| adult-male | y195: x567–686 (120px) / y255: x466–786 (321px) / y315: x409–843 (435px) / y385: x381–871 (491px) / y420: x367–885 (519px) | y572: x381–871 (491px) | 365px | 416px | 626,899 |
| teen-male | y235: x573–680 (108px) / y295: x456–796 (341px) / y355: x408–844 (437px) / y425: x376–876 (501px) / y460: x376–876 (501px) | y539: x386–867 (482px) | 292px | 361px | 626,846 |
| adult-female | y193: x569–685 (117px) / y253: x472–781 (310px) / y313: x410–842 (433px) / y383: x380–873 (494px) / y418: x365–888 (524px) | y538: x380–873 (494px) | 333px | 408px | 627,894 |
| teen-female | y245: x570–682 (113px) / y305: x457–794 (338px) / y365: x412–839 (428px) / y435: x389–862 (474px) / y470: x381–870 (490px) | y536: x391–860 (470px) | 279px | 353px | 626,846 |

## Compatibility

| Appearance ID | Teen Male | Teen Female |
| --- | --- | --- |
| Crop | Missing source artwork | Missing source artwork |
| Sweep | Missing source artwork | Missing source artwork |
| Tousled | Fitted | Other template only · requires a compatible fit or dedicated art |
| Bob | Other template only · requires a compatible fit or dedicated art | Fitted |
| Long | Missing source artwork | Missing source artwork |
| Tied | Missing source artwork | Missing source artwork |
| Buzz Cut | Fitted | Other template only · requires a compatible fit or dedicated art |
| Side Part | Fitted | Other template only · requires a compatible fit or dedicated art |
| Middle Part | Missing source artwork | Missing source artwork |
| Curly Hair | Missing source artwork | Missing source artwork |
| Wavy Hair | Missing source artwork | Missing source artwork |
| Pompadour | Missing source artwork | Missing source artwork |
| Long Layers | Missing source artwork | Missing source artwork |
| Braided Hair | Missing source artwork | Missing source artwork |
| Ponytail | Other template only · requires a compatible fit or dedicated art | Fitted · outfit-specific occlusion |
| Bun | Other template only · requires a compatible fit or dedicated art | Fitted |
| Bald | Intentional bare head | Intentional bare head |
| Shaved | Missing source artwork | Missing source artwork |
| French Crop | Fitted | Other template only · requires a compatible fit or dedicated art |
| Two Block | Fitted | Other template only · requires a compatible fit or dedicated art |
| Taper Fade | Fitted | Other template only · requires a compatible fit or dedicated art |
| Curtains | Fitted | Other template only · requires a compatible fit or dedicated art |
| Low Fade | Fitted | Other template only · requires a compatible fit or dedicated art |
| Mullet | Fitted · outfit-specific occlusion | Other template only · requires a compatible fit or dedicated art |
| Short Wolf Cut | Other template only · requires a compatible fit or dedicated art | Fitted · outfit-specific occlusion |
| Braided Shaggy Bob | Other template only · requires a compatible fit or dedicated art | Fitted · outfit-specific occlusion |
| Butterfly Bob | Other template only · requires a compatible fit or dedicated art | Fitted · outfit-specific occlusion |
| Two-Tone Long Layers | Other template only · requires a compatible fit or dedicated art | Fitted · outfit-specific occlusion |

Every raster pass used a Teen-specific fit. Bald uses an empty group. The [visual compatibility report](TEEN-VISUAL-COMPATIBILITY.md) records the review per basic outfit and the explicit hairstyle substitutions. Each new garment needs its own occlusion review.

## Source and runtime inventory

| Appearance and pass | Original PNG in layers/hair/ · canvas · core bounds | Adult prepared PNG · frame · crown pivot | Teen derivative · frame · crown pivot | Transform |
| --- | --- | --- | --- | --- |
| Tousled · backHair | `hair_male_tousled_back.png` · 1254×1254 · 250, 105, 760, 830 | `hair_male_tousled_back.png` · 249, 104, 763, 720 · 377, 91 | `hair_teen_male_tousled_back.png` · 265, 147, 733, 619 · 362, 88 | 0.96, 0.86 · (626, 195) → (627, 225) |
| Tousled · frontHair | `hair_male_tousled_front.png` · 1254×1254 · 175, 111, 912, 748 | `hair_male_tousled_front.png` · 246, 103, 760, 623 · 380, 92 | `hair_teen_male_tousled_front.png` · 262, 146, 730, 536 · 365, 89 | 0.96, 0.86 · (626, 195) → (627, 225) |
| Side Part · frontHair | `hair_male_side_part_front.png` · 1254×1254 · 281, 156, 677, 571 | `hair_male_side_part_front.png` · 299, 134, 654, 513 · 327, 61 | `hair_teen_male_side_part_front.png` · 313, 176, 628, 440 · 314, 59 | 0.96, 0.86 · (626, 195) → (627, 227) |
| Buzz Cut · frontHair | `hair_male_buzz_cut_front.png` · 1254×1254 · 351, 187, 552, 412 | `hair_male_buzz_cut_front.png` · 348, 181, 558, 416 · 278, 14 | `hair_teen_male_buzz_cut_front.png` · 352, 223, 552, 370 · 275, 12 | 0.99, 0.89 · (626, 195) → (627, 235) |
| French Crop · frontHair | `hair_male_french_crop_front.png` · 1254×1254 · 347, 186, 559, 431 | `hair_male_french_crop_front.png` · 340, 176, 574, 418 · 286, 19 | `hair_teen_male_french_crop_front.png` · 350, 212, 556, 368 · 277, 23 | 0.97, 0.88 · (626, 195) → (627, 229) |
| Two Block · frontHair | `hair_male_two_block_front.png` · 1254×1254 · 219, 108, 826, 569 | `hair_male_two_block_front.png` · 255, 111, 744, 523 · 371, 84 | `hair_teen_male_two_block_front.png` · 271, 157, 714, 443 · 356, 78 | 0.96, 0.85 · (626, 195) → (627, 227) |
| Taper Fade · frontHair | `hair_male_taper_fade_front.png` · 1254×1254 · 201, 107, 847, 609 | `hair_male_taper_fade_front.png` · 248, 102, 758, 542 · 378, 93 | `hair_teen_male_taper_fade_front.png` · 268, 147, 720, 466 · 359, 88 | 0.95, 0.86 · (626, 195) → (627, 227) |
| Curtains · frontHair | `hair_male_curtains_front.png` · 1254×1254 · 228, 111, 787, 586 | `hair_male_curtains_front.png` · 261, 122, 730, 527 · 365, 73 | `hair_teen_male_curtains_front.png` · 280, 166, 694, 441 · 347, 69 | 0.95, 0.84 · (626, 195) → (627, 227) |
| Low Fade · frontHair | `hair_male_low_fade_front.png` · 1254×1254 · 266, 121, 723, 519 | `hair_male_low_fade_front.png` · 288, 131, 677, 503 · 338, 64 | `hair_teen_male_low_fade_front.png` · 304, 172, 648, 448 · 323, 63 | 0.96, 0.89 · (626, 195) → (627, 229) |
| Mullet · frontHair | `hair_male_mullet_front.png` · 1254×1254 · 253, 113, 751, 561 | `hair_male_mullet_front.png` · 278, 118, 697, 521 · 348, 77 | `hair_teen_male_mullet_front.png` · 293, 159, 669, 459 · 334, 76 | 0.96, 0.88 · (626, 195) → (627, 227) |
| Mullet · backHair | `hair_male_mullet_back.png` · 1254×1254 · 348, 624, 550, 328 | `hair_male_mullet_back.png` · 329, 616, 594, 333 · 297, -421 | `hair_teen_male_mullet_back.png` · 342, 597, 570, 294 · 285, -362 | 0.96, 0.88 · (626, 195) → (627, 227) |
| Bob · frontHair | `hair_female_bob_front.png` · 1254×1254 · 266, 121, 722, 876 | `hair_female_bob_front.png` · 266, 121, 722, 876 · 361, 72 | `hair_teen_female_bob_front.png` · 287, 173, 678, 753 · 339, 72 | 0.94, 0.86 · (627, 193) → (626, 235) |
| Bob · backHair | `hair_female_bob_back.png` · 1254×1254 · 386, 620, 482, 282 | `hair_female_bob_back.png` · 386, 620, 482, 282 · 241, -427 | `hair_teen_female_bob_back.png` · 399, 602, 454, 243 · 227, -357 | 0.94, 0.86 · (627, 193) → (626, 235) |
| Ponytail · frontHair | `hair_female_ponytail_front.png` · 1254×1254 · 342, 126, 576, 639 | `hair_female_ponytail_front.png` · 342, 126, 576, 639 · 285, 67 | `hair_teen_female_ponytail_front.png` · 358, 184, 542, 536 · 268, 61 | 0.94, 0.84 · (627, 193) → (626, 240) |
| Ponytail · backHair | `hair_female_ponytail_back.png` · 1254×1254 · 657, 81, 432, 1125 | `hair_female_ponytail_back.png` · 657, 81, 432, 1125 · -30, 112 | `hair_teen_female_ponytail_back.png` · 654, 146, 406, 945 · -28, 99 | 0.94, 0.84 · (627, 193) → (626, 240) |
| Short Wolf Cut · frontHair | `hair_female_short_wolfcut_front.png` · 1254×1254 · 288, 117, 693, 639 | `hair_female_short_wolfcut_front.png` · 288, 117, 693, 639 · 339, 76 | `hair_teen_female_short_wolfcut_front.png` · 304, 172, 658, 549 · 322, 73 | 0.95, 0.86 · (627, 193) → (626, 237) |
| Short Wolf Cut · backHair | `hair_female_short_wolfcut_back.png` · 1254×1254 · 279, 441, 720, 558 | `hair_female_short_wolfcut_back.png` · 279, 441, 720, 558 · 348, -248 | `hair_teen_female_short_wolfcut_back.png` · 295, 450, 684, 480 · 331, -205 | 0.95, 0.86 · (627, 193) → (626, 237) |
| Bun · frontHair | `hair_female_messy_bun_front.png` · 1254×1254 · 342, 126, 585, 828 | `hair_female_messy_bun_front.png` · 342, 126, 585, 828 · 285, 67 | `hair_teen_female_messy_bun_front.png` · 358, 184, 550, 704 · 268, 61 | 0.94, 0.85 · (627, 193) → (626, 241) |
| Bun · backHair | `hair_female_messy_bun_back.png` · 1254×1254 · 459, 27, 378, 243 | `hair_female_messy_bun_back.png` · 459, 27, 378, 243 · 168, 166 | `hair_teen_female_messy_bun_back.png` · 468, 100, 355, 206 · 158, 145 | 0.94, 0.85 · (627, 193) → (626, 241) |
| Braided Shaggy Bob · frontHair | `hair_female_braided_bob_front.png` · 1254×1254 · 252, 126, 747, 765 | `hair_female_braided_bob_front.png` · 252, 126, 747, 765 · 375, 67 | `hair_teen_female_braided_bob_front.png` · 270, 180, 709, 650 · 356, 65 | 0.95, 0.85 · (627, 193) → (626, 237) |
| Braided Shaggy Bob · backHair | `hair_female_braided_bob_back.png` · 1254×1254 · 279, 423, 711, 558 | `hair_female_braided_bob_back.png` · 279, 423, 711, 558 · 348, -230 | `hair_teen_female_braided_bob_back.png` · 295, 432, 676, 475 · 331, -187 | 0.95, 0.85 · (627, 193) → (626, 237) |
| Butterfly Bob · frontHair | `hair_female_butterfly_bob_front.png` · 1254×1254 · 270, 117, 729, 747 | `hair_female_butterfly_bob_front.png` · 270, 117, 729, 747 · 357, 76 | `hair_teen_female_butterfly_bob_front.png` · 283, 173, 700, 628 · 343, 72 | 0.96, 0.84 · (627, 193) → (626, 237) |
| Butterfly Bob · backHair | `hair_female_butterfly_bob_back.png` · 1254×1254 · 279, 441, 711, 558 | `hair_female_butterfly_bob_back.png` · 279, 441, 711, 558 · 348, -248 | `hair_teen_female_butterfly_bob_back.png` · 292, 445, 682, 469 · 334, -200 | 0.96, 0.84 · (627, 193) → (626, 237) |
| Two-Tone Long Layers · frontHair | `hair_female_two_tone_long_front.png` · 1254×1254 · 270, 117, 747, 1137 | `hair_female_two_tone_long_front.png` · 270, 117, 747, 1137 · 357, 76 | `hair_teen_female_two_tone_long_front.png` · 290, 173, 703, 1081 · 336, 72 | 0.94, 0.84 · (627, 193) → (626, 237) · below adult y680, scale Y 1.059 to canvas edge |
| Two-Tone Long Layers · backHair | `hair_female_two_tone_long_back.png` · 1254×1254 · 189, 369, 963, 885 | `hair_female_two_tone_long_back.png` · 189, 369, 963, 885 · 438, -176 | `hair_teen_female_two_tone_long_back.png` · 214, 385, 905, 869 · 412, -140 | 0.94, 0.84 · (627, 193) → (626, 237) · below adult y680, scale Y 1.059 to canvas edge |

25 original adult passes → 25 fitted Teen layers → 125 additional hair palette PNGs. Copper is the fitted original. All passes and measurements are development-only for Teen.
