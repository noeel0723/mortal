# Child hairstyle and scalp audit

Regenerate with `node scripts/align-child-hairstyles.mjs`. Add `--check` to verify the report, metadata, and raster bytes. Coordinates use the approved 1254 × 1254 Child canvas and viewer-left/right convention.

The prepared Adult layers retain their cleanup, colors, and front/rear matches. Each Child pixel is sampled once from those layers with nearest-neighbor. The original and Teen layers are audited dependencies and comparison points. The Child runtime assets retain the original source identity for ponytail tie colors and Two-Tone Long Layers streaks.

## Scalp and temple measurements

| Template | Head alpha ≥128 across scalp and temple rows | Crown to brow | Earlobes | Chin / neck |
| --- | --- | ---: | --- | --- |
| child-male | y282: x569–685 (117px) / y342: x459–795 (337px) / y402: x411–842 (432px) / y472: x387–866 (480px) / y525: x375–878 (504px) / y541: x364–890 (527px) / y598: x375–878 (504px) | 304 px | (452,765) / (803,765) | (628,883) / (629,975) |
| child-female | y285: x564–690 (127px) / y345: x469–784 (316px) / y405: x427–825 (399px) / y475: x400–853 (454px) / y525: x388–865 (478px) / y541: x378–873 (496px) / y593: x378–873 (496px) | 296 px | (448,765) / (807,765) | (628,892) / (629,1005) |

The Male base widens from 504 px at y525 to 527 px at y541. Side Part, French Crop, Taper Fade, and Low Fade use small, tapered width adjustments around that transition. The first Buzz Cut fit left visible bulges at the temples. The final fit narrows its overhang locally around y518. The sideburns continue into the ear boundary with the existing head outline. The approved head PNGs and facial anchors were retained.

The initial Tousled and Bob fits preserve crown coverage, ear placement, and the original front/rear alignment. Both pupils stay visible. Tousled has longer loose bangs than the finished Child reference and Bob has slightly longer tips and a higher fringe. Ponytail, Bun, and Short Wolf Cut preserve the original open forehead at the part.

## Compatibility matrix

| Appearance ID | Child Male | Child Female |
| --- | --- | --- |
| Crop | No exact source artwork | No exact source artwork |
| Sweep | No exact source artwork | No exact source artwork |
| Tousled | Fitted | Artwork fitted for the other template |
| Bob | Artwork fitted for the other template | Fitted · garment occlusion pending |
| Long | No exact source artwork | No exact source artwork |
| Tied | No exact source artwork | No exact source artwork |
| Buzz Cut | Fitted | Artwork fitted for the other template |
| Side Part | Fitted | Artwork fitted for the other template |
| Middle Part | No exact source artwork | No exact source artwork |
| Curly Hair | No exact source artwork | No exact source artwork |
| Wavy Hair | No exact source artwork | No exact source artwork |
| Pompadour | No exact source artwork | No exact source artwork |
| Long Layers | No exact source artwork | No exact source artwork |
| Braided Hair | No exact source artwork | No exact source artwork |
| Ponytail | Artwork fitted for the other template | Fitted · garment occlusion pending |
| Bun | Artwork fitted for the other template | Fitted |
| Bald | Intentional bare head | Intentional bare head |
| Shaved | No exact source artwork | No exact source artwork |
| French Crop | Fitted | Artwork fitted for the other template |
| Two Block | Fitted | Artwork fitted for the other template |
| Taper Fade | Fitted | Artwork fitted for the other template |
| Curtains | Fitted | Artwork fitted for the other template |
| Low Fade | Fitted | Artwork fitted for the other template |
| Mullet | Fitted · garment occlusion pending | Artwork fitted for the other template |
| Short Wolf Cut | Artwork fitted for the other template | Fitted · garment occlusion pending |
| Braided Shaggy Bob | Artwork fitted for the other template | Fitted · garment occlusion pending |
| Butterfly Bob | Artwork fitted for the other template | Fitted · garment occlusion pending |
| Two-Tone Long Layers | Artwork fitted for the other template | Fitted · garment occlusion pending |

## Transform inventory

| Template · Appearance ID | Scale X/Y | Adult crown → fitted position | Local fitting |
| --- | --- | --- | --- |
| child-male · Tousled | 0.92, 0.88 | (626, 195) → (627, 264) | — |
| child-male · Side Part | 0.95, 0.875 | (626, 195) → (627, 269) | Y start/peak/end and added X scale 473, 543, 631, 0.025 |
| child-male · Buzz Cut | 0.985, 0.92 | (626, 195) → (627, 281) | Y start/peak/end and added X scale 439, 518, 603, -0.026 |
| child-male · French Crop | 0.955, 0.9 | (626, 195) → (627, 274) | Y start/peak/end and added X scale 475, 543, 633, 0.045 |
| child-male · Two Block | 0.925, 0.86 | (626, 195) → (627, 268) | — |
| child-male · Taper Fade | 0.91, 0.875 | (626, 195) → (627, 269) | Y start/peak/end and added X scale 468, 543, 642, 0.04 |
| child-male · Curtains | 0.91, 0.86 | (626, 195) → (627, 273) | — |
| child-male · Low Fade | 0.95, 0.9 | (626, 195) → (627, 271) | Y start/peak/end and added X scale 470, 543, 637, 0.04 |
| child-male · Mullet | 0.92, 0.885 | (626, 195) → (627, 268) | — |
| child-female · Bob | 0.965, 0.835 | (627, 193) → (627, 265) | — |
| child-female · Ponytail | 0.945, 0.86 | (627, 193) → (627, 275) | — |
| child-female · Short Wolf Cut | 0.94, 0.855 | (627, 193) → (627, 267) | — |
| child-female · Bun | 0.94, 0.85 | (627, 193) → (627, 280) | — |
| child-female · Braided Shaggy Bob | 0.95, 0.85 | (627, 193) → (627, 272) | — |
| child-female · Butterfly Bob | 0.935, 0.855 | (627, 193) → (627, 271) | — |
| child-female · Two-Tone Long Layers | 0.925, 0.85 | (627, 193) → (627, 269) | source y730 → fitted y725.45, then Y scale 1.009 to canvas edge |

## Source and fitted passes

Original bounds use alpha ≥128 and include a SHA-256 prefix. Runtime frames include all visible pixels. Dimensions, frames and pivots are in pixels. Both passes of a hairstyle share one transform.

| Template · Appearance ID · slot | Original · canvas · core bounds · SHA-256 | Prepared Adult · frame | Teen · frame | Child · frame · crown pivot |
| --- | --- | --- | --- | --- |
| child-male · Tousled · backHair | `layers/hair/hair_male_tousled_back.png` · 1254×1254 · 250, 105, 760, 830 · `5861fedb7ea8` | `layers/aligned/hair_male_tousled_back.png` · 249, 104, 763, 720 | `hair_teen_male_tousled_back.png` · 265, 147, 733, 619 | `hair_child_male_tousled_back.png` · 280, 184, 702, 634 · 347, 98 |
| child-male · Tousled · frontHair | `layers/hair/hair_male_tousled_front.png` · 1254×1254 · 175, 111, 912, 748 · `f6baf5f54654` | `layers/aligned/hair_male_tousled_front.png` · 246, 103, 760, 623 | `hair_teen_male_tousled_front.png` · 262, 146, 730, 536 | `hair_child_male_tousled_front.png` · 277, 183, 700, 548 · 350, 99 |
| child-male · Side Part · frontHair | `layers/hair/hair_male_side_part_front.png` · 1254×1254 · 281, 156, 677, 571 · `e7d579312aad` | `layers/aligned/hair_male_side_part_front.png` · 299, 134, 654, 513 | `hair_teen_male_side_part_front.png` · 313, 176, 628, 440 | `hair_child_male_side_part_front.png` · 313, 217, 625, 447 · 314, 65 |
| child-male · Buzz Cut · frontHair | `layers/hair/hair_male_buzz_cut_front.png` · 1254×1254 · 351, 187, 552, 412 · `8370f93efac2` | `layers/aligned/hair_male_buzz_cut_front.png` · 348, 181, 558, 416 | `hair_teen_male_buzz_cut_front.png` · 352, 223, 552, 370 | `hair_child_male_buzz_cut_front.png` · 356, 268, 544, 383 · 271, 14 |
| child-male · French Crop · frontHair | `layers/hair/hair_male_french_crop_front.png` · 1254×1254 · 347, 186, 559, 431 · `8c9b49bcf9b7` | `layers/aligned/hair_male_french_crop_front.png` · 340, 176, 574, 418 | `hair_teen_male_french_crop_front.png` · 350, 212, 556, 368 | `hair_child_male_french_crop_front.png` · 350, 257, 553, 376 · 277, 25 |
| child-male · Two Block · frontHair | `layers/hair/hair_male_two_block_front.png` · 1254×1254 · 219, 108, 826, 569 · `855e502446dd` | `layers/aligned/hair_male_two_block_front.png` · 255, 111, 744, 523 | `hair_teen_male_two_block_front.png` · 271, 157, 714, 443 | `hair_child_male_two_block_front.png` · 284, 196, 688, 450 · 343, 86 |
| child-male · Taper Fade · frontHair | `layers/hair/hair_male_taper_fade_front.png` · 1254×1254 · 201, 107, 847, 609 · `0f692ad87025` | `layers/aligned/hair_male_taper_fade_front.png` · 248, 102, 758, 542 | `hair_teen_male_taper_fade_front.png` · 268, 147, 720, 466 | `hair_child_male_taper_fade_front.png` · 283, 189, 690, 473 · 344, 93 |
| child-male · Curtains · frontHair | `layers/hair/hair_male_curtains_front.png` · 1254×1254 · 228, 111, 787, 586 · `4213668bc893` | `layers/aligned/hair_male_curtains_front.png` · 261, 122, 730, 527 | `hair_teen_male_curtains_front.png` · 280, 166, 694, 441 | `hair_child_male_curtains_front.png` · 295, 210, 664, 452 · 332, 72 |
| child-male · Low Fade · frontHair | `layers/hair/hair_male_low_fade_front.png` · 1254×1254 · 266, 121, 723, 519 · `bee791148eab` | `layers/aligned/hair_male_low_fade_front.png` · 288, 131, 677, 503 | `hair_teen_male_low_fade_front.png` · 304, 172, 648, 448 | `hair_child_male_low_fade_front.png` · 302, 213, 647, 453 · 325, 69 |
| child-male · Mullet · frontHair | `layers/hair/hair_male_mullet_front.png` · 1254×1254 · 253, 113, 751, 561 · `e32c5a47d800` | `layers/aligned/hair_male_mullet_front.png` · 278, 118, 697, 521 | `hair_teen_male_mullet_front.png` · 293, 159, 669, 459 | `hair_child_male_mullet_front.png` · 307, 200, 641, 461 · 320, 82 |
| child-male · Mullet · backHair | `layers/hair/hair_male_mullet_back.png` · 1254×1254 · 348, 624, 550, 328 · `c3ab2ce9b9c7` | `layers/aligned/hair_male_mullet_back.png` · 329, 616, 594, 333 | `hair_teen_male_mullet_back.png` · 342, 597, 570, 294 | `hair_child_male_mullet_back.png` · 354, 642, 546, 293 · 273, -360 |
| child-female · Bob · frontHair | `layers/hair/hair_female_bob_front.png` · 1254×1254 · 266, 121, 722, 876 · `94c1920815f1` | `layers/aligned/hair_female_bob_front.png` · 266, 121, 722, 876 | `hair_teen_female_bob_front.png` · 287, 173, 678, 753 | `hair_child_female_bob_front.png` · 279, 205, 696, 731 · 348, 80 |
| child-female · Bob · backHair | `layers/hair/hair_female_bob_back.png` · 1254×1254 · 386, 620, 482, 282 · `c5c20ea35c94` | `layers/aligned/hair_female_bob_back.png` · 386, 620, 482, 282 | `hair_teen_female_bob_back.png` · 399, 602, 454, 243 | `hair_child_female_bob_back.png` · 394, 622, 466, 235 · 233, -337 |
| child-female · Ponytail · frontHair | `layers/hair/hair_female_ponytail_front.png` · 1254×1254 · 342, 126, 576, 639 · `787bdb024f04` | `layers/aligned/hair_female_ponytail_front.png` · 342, 126, 576, 639 | `hair_teen_female_ponytail_front.png` · 358, 184, 542, 536 | `hair_child_female_ponytail_front.png` · 358, 217, 544, 550 · 269, 68 |
| child-female · Ponytail · backHair | `layers/hair/hair_female_ponytail_back.png` · 1254×1254 · 657, 81, 432, 1125 · `34dccf292a8f` | `layers/aligned/hair_female_ponytail_back.png` · 657, 81, 432, 1125 | `hair_teen_female_ponytail_back.png` · 654, 146, 406, 945 | `hair_child_female_ponytail_back.png` · 655, 179, 409, 967 · -28, 106 |
| child-female · Short Wolf Cut · frontHair | `layers/hair/hair_female_short_wolfcut_front.png` · 1254×1254 · 288, 117, 693, 639 · `79892b4e0ea5` | `layers/aligned/hair_female_short_wolfcut_front.png` · 288, 117, 693, 639 | `hair_teen_female_short_wolfcut_front.png` · 304, 172, 658, 549 | `hair_child_female_short_wolfcut_front.png` · 308, 202, 652, 546 · 319, 83 |
| child-female · Short Wolf Cut · backHair | `layers/hair/hair_female_short_wolfcut_back.png` · 1254×1254 · 279, 441, 720, 558 · `13971165ca8b` | `layers/aligned/hair_female_short_wolfcut_back.png` · 279, 441, 720, 558 | `hair_teen_female_short_wolfcut_back.png` · 295, 450, 684, 480 | `hair_child_female_short_wolfcut_back.png` · 300, 479, 677, 477 · 327, -194 |
| child-female · Bun · frontHair | `layers/hair/hair_female_messy_bun_front.png` · 1254×1254 · 342, 126, 585, 828 · `4b6a6c30d153` | `layers/aligned/hair_female_messy_bun_front.png` · 342, 126, 585, 828 | `hair_teen_female_messy_bun_front.png` · 358, 184, 550, 704 | `hair_child_female_messy_bun_front.png` · 359, 223, 550, 704 · 268, 62 |
| child-female · Bun · backHair | `layers/hair/hair_female_messy_bun_back.png` · 1254×1254 · 459, 27, 378, 243 · `8620142ba06b` | `layers/aligned/hair_female_messy_bun_back.png` · 459, 27, 378, 243 | `hair_teen_female_messy_bun_back.png` · 468, 100, 355, 206 | `hair_child_female_messy_bun_back.png` · 469, 139, 355, 206 · 158, 146 |
| child-female · Braided Shaggy Bob · frontHair | `layers/hair/hair_female_braided_bob_front.png` · 1254×1254 · 252, 126, 747, 765 · `c4537e321b35` | `layers/aligned/hair_female_braided_bob_front.png` · 252, 126, 747, 765 | `hair_teen_female_braided_bob_front.png` · 270, 180, 709, 650 | `hair_child_female_braided_bob_front.png` · 271, 215, 709, 650 · 356, 70 |
| child-female · Braided Shaggy Bob · backHair | `layers/hair/hair_female_braided_bob_back.png` · 1254×1254 · 279, 423, 711, 558 · `5c6011226142` | `layers/aligned/hair_female_braided_bob_back.png` · 279, 423, 711, 558 | `hair_teen_female_braided_bob_back.png` · 295, 432, 676, 475 | `hair_child_female_braided_bob_back.png` · 296, 467, 676, 475 · 331, -182 |
| child-female · Butterfly Bob · frontHair | `layers/hair/hair_female_butterfly_bob_front.png` · 1254×1254 · 270, 117, 729, 747 · `37b598d274f0` | `layers/aligned/hair_female_butterfly_bob_front.png` · 270, 117, 729, 747 | `hair_teen_female_butterfly_bob_front.png` · 283, 173, 700, 628 | `hair_child_female_butterfly_bob_front.png` · 293, 206, 682, 639 · 334, 79 |
| child-female · Butterfly Bob · backHair | `layers/hair/hair_female_butterfly_bob_back.png` · 1254×1254 · 279, 441, 711, 558 · `a90094a91f92` | `layers/aligned/hair_female_butterfly_bob_back.png` · 279, 441, 711, 558 | `hair_teen_female_butterfly_bob_back.png` · 292, 445, 682, 469 | `hair_child_female_butterfly_bob_back.png` · 302, 483, 664, 477 · 325, -198 |
| child-female · Two-Tone Long Layers · frontHair | `layers/hair/hair_female_two_tone_long_front.png` · 1254×1254 · 270, 117, 747, 1137 · `3185f89d1475` | `layers/aligned/hair_female_two_tone_long_front.png` · 270, 117, 747, 1137 | `hair_teen_female_two_tone_long_front.png` · 290, 173, 703, 1081 | `hair_child_female_two_tone_long_front.png` · 297, 204, 691, 1050 · 330, 81 |
| child-female · Two-Tone Long Layers · backHair | `layers/hair/hair_female_two_tone_long_back.png` · 1254×1254 · 189, 369, 963, 885 · `1fe31f598844` | `layers/aligned/hair_female_two_tone_long_back.png` · 189, 369, 963, 885 | `hair_teen_female_two_tone_long_back.png` · 214, 385, 905, 869 | `hair_child_female_two_tone_long_back.png` · 222, 419, 891, 835 · 405, -134 |

25 source passes audited. 25 Child hairstyle layers prepared. The fitted Copper artwork and 125 additional palette PNGs use the existing palette pipeline.

## Workbench and remaining fits

Open `/avatar-preview.html`, select Male child or Female child, and choose Hairstyle Calibration. Choose Copper and skin tone 1 for the prototype comparison, then use Hair comparison to switch among the completed Child reference, Adult source fit, and Teen source fit. Hide either hair pass in Layers to inspect the overlap. Use 1:1 pixels and the 144, 44, and 36 px samples to check readability.

The reviewed fits cover all 16 exact Adult/Teen candidates. Bald is available without a PNG. Legacy IDs with no exact artwork remain unresolved. There are no Child hairstyle substitutions. Any additional styles need compatible fitted source artwork before registration.

Garment-specific occlusion is provisional for Mullet, Bob, Ponytail, Short Wolf Cut, Braided Shaggy Bob, Butterfly Bob, and Two-Tone Long Layers. The Two-Tone ends are cropped intentionally at the canvas bottom and need shoulder and collar review. Start the next phase with one closed-neckline existing crewneck or layered tee per Child template. Measure around the approved neck and earlobes, fit the garment body and front collar independently, then validate all seven pending hairstyles with both garment passes. Child production remains procedural and these PNGs are workbench-only.
