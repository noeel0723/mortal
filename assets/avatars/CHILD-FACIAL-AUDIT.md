# Child facial source and fitting audit

Run `node scripts/align-child-facial-features.mjs` and add `--check` to verify deterministic output. Coordinates use the upper-left origin and viewer-left/right convention.

## Source PNGs

Four original 1254 × 1254, non-interlaced 8-bit RGBA files were decoded. Bounds are inclusive. Component counts use eight neighbors. The RGB columns distinguish hidden pigment at α=0 from strongly cyan pixels with visible alpha. Semitransparency includes ordinary edge pixels and soft source opacity.

| Original | Bounds at α≥1 / 32 / 128 / 245 | Opaque / semitransparent / hidden RGB / cyan pixels | Components at α≥1 / 128 (largest areas) | Dominant solid colors | Core outline RGB | Equal neighboring RGB | SHA-256 prefix |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `references/male_child_base.png` | 363,282,890,984 / 363,282,890,984 / 363,282,890,984 / 363,282,890,984 | 266132 / 0 / 0 / 0 | 1 (266132) / 1 (266132) | #fdc9a9, #5a1b20, #fcc8a8 | #5a1b20, #632026, #5a1f1f | 90% | 620c299a3218 |
| `references/male_child_reference.png` | 0,0,1217,1237 / 289,168,963,1223 / 290,169,963,1223 / 291,169,962,1222 | 482 / 505399 / 266 / 64 | 158 (505423, 85, 39) / 1 (488151) | #3d363f, #3e363f, #fdc9a8 | #1c191f, #1d191f, #201c23 | 15% | 6d3bbed95f5f |
| `references/female_child_base.png` | 378,285,873,1014 / 378,285,873,1014 / 378,285,873,1014 / 378,285,873,1014 | 261767 / 0 / 0 / 0 | 1 (261767) / 1 (261767) | #fbc6a1, #561924, #f2b18e | #561924, #511623, #56181d | 90% | 34ec2d6b2a85 |
| `references/female_child_reference.png` | 0,8,1201,1253 / 278,196,975,1253 / 279,197,975,1253 / 280,197,974,1253 | 1379 / 577198 / 198 / 17 | 306 (577468, 148, 96) / 1 (566509) | #413742, #423842, #413741 | #181219, #581824, #581723 | 19% | a47db88094d8 |

## Anatomy and cleanup

The reference pupils were measured from their dark cores. Male pupil boxes are (524,652)–(542,676) and (715,652)–(733,676). Female boxes are (519,651)–(536,676) and (718,651)–(735,676). The fitted spacings are 191 px and 199 px. Visible dark eye bounds are roughly 136–140 px across and 93–94 px high. The male reference nose measures about 33 × 23 px and the mouth 68 × 10 px. The female reference nose measures about 32 × 21 px and the mouth 69 × 12 px. The brow guides use the visible segments and the clear gap above each lid.

Both bases have clear facial planes with ears and neck attached. The male outer width changes from 504 px at y525 to 527 px at y541. The corresponding short-hair edge remains a future fit review. Female cheek and jaw skin edges match the reference closely at exposed rows. The silhouettes needed no geometry edits. The runtime bases retain every source pixel and original alpha. Neither base contained hidden RGB. Colored spill at the finished hair and garment outline stays in the original reference, which is comparison-only.

- male central skin at (628,732) is RGB 253,201,169. The prepared Teen at (626,691) is RGB 248,190,164. Nose and lip pigments receive RGB delta 5,11,5 before applying the shared skin palette. Alpha stays intact.
- female central skin at (628,732) is RGB 251,198,161. The prepared Teen at (626,691) is RGB 249,191,162. Nose and lip pigments receive RGB delta 2,7,-1 before applying the shared skin palette. Alpha stays intact.

| Base | y | Base alpha span | Base skin span | Reference skin span |
| --- | ---: | --- | --- | --- |
| male | 525 | 375–878 | 384–869 | 515–724 |
| male | 541 | 364–890 | 375–878 | 502–723 |
| male | 602 | 375–878 | 387–866 | 453–795 |
| male | 710 | 374–878 | 383–869 | 383–869 |
| male | 749 | 402–851 | 412–842 | 411–842 |
| male | 793 | 464–793 | 481–775 | 481–775 |
| male | 805 | 473–784 | 483–773 | 482–775 |
| male | 844 | 508–748 | 524–732 | 524–732 |
| male | 875 | 550–707 | 579–675 | 579–675 |
| male | 910 | 550–707 | 560–697 | 560–697 |
| female | 525 | 388–865 | 402–851 | 498–748 |
| female | 541 | 378–873 | 394–859 | 487–758 |
| female | 602 | 388–863 | 399–854 | 458–796 |
| female | 710 | 379–873 | 389–863 | 389–864 |
| female | 749 | 391–862 | 412–841 | 412–841 |
| female | 793 | 457–795 | 475–778 | 475–778 |
| female | 805 | 467–787 | 476–776 | 476–777 |
| female | 844 | 490–764 | 508–747 | 508–747 |
| female | 875 | 539–717 | 565–691 | 565–691 |
| female | 910 | 555–700 | 564–691 | 564–691 |

## Child anchors

| Anchor | Male | Female | Basis |
| --- | --- | --- | --- |
| origin | (0,0) | (0,0) | Canvas origin |
| crown | (627,282) | (627,285) | Measured on the clean base silhouette or its neck shadow |
| leftBrow | (528,586) | (524,581) | Provisional guide from visible landmarks and estimated overlap |
| rightBrow | (727,586) | (732,581) | Provisional guide from visible landmarks and estimated overlap |
| leftEye | (533,664) | (528,664) | Measured reference feature |
| rightEye | (724,664) | (727,664) | Measured reference feature |
| bridge | (629,655) | (628,655) | Provisional guide from visible landmarks and estimated overlap |
| nose | (629,754) | (628,761) | Measured reference feature |
| mouth | (629,802) | (628,812) | Measured reference feature |
| leftLobe | (452,765) | (448,765) | Measured on the clean base silhouette or its neck shadow |
| rightLobe | (803,765) | (807,765) | Measured on the clean base silhouette or its neck shadow |
| chin | (628,883) | (628,892) | Measured on the clean base silhouette or its neck shadow |
| neck | (629,975) | (629,1005) | Measured on the clean base silhouette or its neck shadow |
| leftCollar | (543,950) | (539,973) | Provisional guide from visible landmarks and estimated overlap |
| rightCollar | (713,950) | (719,973) | Provisional guide from visible landmarks and estimated overlap |

## Feature reuse matrix and runtime inventory

The default features use fitted Teen art. No reference extraction was necessary. The Teen derivatives contain crops and integer translations, allowing the Child fitting to resample only once with nearest-neighbor. The Teen Male Upturned Nose uses its cleaned PNG. Female Straight and Arched brows retain the approved runtime classification and original artwork dependency. Iris regions are transformed through the same sampling as the two eyes.

| Runtime ID | Original artwork | Clean Teen dependency | Status | Scale x/y | Teen → Child attachment | Runtime frame x/y/w/h |
| --- | --- | --- | --- | --- | --- | --- |
| `male_child_base` | `references/male_child_base.png` | — | Preserved clean base | 1 / 1 | (0,0) → (0,0) | 0, 0, 1254, 1254 |
| `eyes_child_male_almond_amber` | `layers/eyes/eyes_teen_male_almond_amber.png` | `layers/aligned/eyes_teen_male_almond_amber.png` | Successfully fitted | 0.97 / 1.02 | (528,587) → (533,664) / (728,589) → (724,664) | 448, 625, 358, 94 |
| `eyes_child_male_round_amber` | `layers/eyes/eyes_teen_male_round_amber.png` | `layers/aligned/eyes_teen_male_round_amber.png` | Successfully fitted | 0.97 / 0.99 | (528,587) → (533,664) / (728,589) → (724,664) | 449, 621, 357, 96 |
| `eyes_child_male_sharp_amber` | `layers/eyes/eyes_teen_male_sharp_amber.png` | `layers/aligned/eyes_teen_male_sharp_amber.png` | Successfully fitted | 0.95 / 1.04 | (528,587) → (533,664) / (728,589) → (724,664) | 450, 630, 355, 78 |
| `eyes_child_male_soft_amber` | `layers/eyes/eyes_teen_male_soft_amber.png` | `layers/aligned/eyes_teen_male_soft_amber.png` | Successfully fitted | 0.99 / 1.07 | (528,587) → (533,664) / (728,589) → (724,664) | 452, 625, 352, 91 |
| `eyebrows_child_male_classic` | `layers/eyebrows/eyebrows_teen_male_classic.png` | `layers/aligned/eyebrows_teen_male_classic.png` | Successfully fitted | 0.81 / 0.68 | (529,527) → (528,586) / (727,527) → (727,586) | 463, 579, 325, 18 |
| `eyebrows_child_male_straight` | `layers/eyebrows/eyebrows_teen_male_straight.png` | `layers/aligned/eyebrows_teen_male_straight.png` | Successfully fitted | 0.83 / 0.82 | (529,527) → (528,586) / (727,527) → (727,586) | 462, 577, 330, 21 |
| `eyebrows_child_male_arched` | `layers/eyebrows/eyebrows_teen_male_arched.png` | `layers/aligned/eyebrows_teen_male_arched.png` | Successfully fitted | 0.87 / 0.72 | (529,527) → (528,586) / (727,527) → (727,586) | 456, 576, 342, 20 |
| `nose_child_male_button` | `layers/noses/nose_teen_male_button.png` | `layers/aligned/nose_teen_male_button.png` | Successfully fitted | 0.97 / 1 | (626,697) → (629,754) | 613, 735, 33, 22 |
| `nose_child_male_straight` | `layers/noses/nose_teen_male_straight.png` | `layers/aligned/nose_teen_male_straight.png` | Successfully fitted | 0.88 / 0.72 | (626,697) → (629,754) | 611, 733, 37, 24 |
| `nose_child_male_wide` | `layers/noses/nose_teen_male_wide.png` | `layers/aligned/nose_teen_male_wide.png` | Successfully fitted | 0.77 / 0.82 | (626,697) → (629,754) | 608, 734, 43, 23 |
| `nose_child_male_upturned` | `layers/noses/nose_teen_male_upturned.png` | `layers/aligned/nose_teen_male_upturned.png` | Successfully fitted | 0.89 / 0.94 | (626,697) → (629,754) | 612, 736, 35, 21 |
| `mouth_child_male_natural` | `layers/mouths/mouth_teen_male_natural.png` | `layers/aligned/mouth_teen_male_natural.png` | Successfully fitted | 0.79 / 0.63 | (626,750) → (629,802) | 595, 797, 68, 10 |
| `mouth_child_male_smile` | `layers/mouths/mouth_teen_male_smile.png` | `layers/aligned/mouth_teen_male_smile.png` | Successfully fitted | 0.79 / 0.77 | (626,750) → (629,802) | 595, 794, 68, 14 |
| `mouth_child_male_full` | `layers/mouths/mouth_teen_male_full.png` | `layers/aligned/mouth_teen_male_full.png` | Successfully fitted | 0.74 / 0.65 | (626,750) → (629,802) | 597, 794, 64, 15 |
| `mouth_child_male_small` | `layers/mouths/mouth_teen_male_small.png` | `layers/aligned/mouth_teen_male_small.png` | Successfully fitted | 0.72 / 0.8 | (626,750) → (629,802) | 605, 796, 49, 10 |
| `female_child_base` | `references/female_child_base.png` | — | Preserved clean base | 1 / 1 | (0,0) → (0,0) | 0, 0, 1254, 1254 |
| `eyes_child_female_almond_amber` | `layers/eyes/eyes_teen_female_almond_amber.png` | `layers/aligned/eyes_teen_female_almond_amber.png` | Successfully fitted | 0.97 / 1.09 | (525,601) → (528,664) / (730,602) → (727,664) | 443, 623, 365, 93 |
| `eyes_child_female_round_amber` | `layers/eyes/eyes_teen_female_round_amber.png` | `layers/aligned/eyes_teen_female_round_amber.png` | Successfully fitted | 0.97 / 1.01 | (525,601) → (528,664) / (730,602) → (727,664) | 445, 620, 363, 99 |
| `eyes_child_female_sharp_amber` | `layers/eyes/eyes_teen_female_sharp_amber.png` | `layers/aligned/eyes_teen_female_sharp_amber.png` | Successfully fitted | 0.96 / 1.07 | (525,601) → (528,664) / (730,602) → (727,664) | 445, 628, 363, 81 |
| `eyes_child_female_soft_amber` | `layers/eyes/eyes_teen_female_soft_amber.png` | `layers/aligned/eyes_teen_female_soft_amber.png` | Successfully fitted | 1 / 1.08 | (525,601) → (528,664) / (730,602) → (727,664) | 447, 624, 362, 93 |
| `eyebrows_child_female_classic` | `layers/eyebrows/eyebrows_teen_female_classic.png` | `layers/aligned/eyebrows_teen_female_classic.png` | Successfully fitted | 0.86 / 0.68 | (525,524) → (524,581) / (730,524) → (732,581) | 454, 573, 339, 18 |
| `eyebrows_child_female_straight` | `layers/eyebrows/eyebrows_teen_female_arched.png` | `layers/aligned/eyebrows_teen_female_straight.png` | Successfully fitted | 0.9 / 0.83 | (525,524) → (524,581) / (730,524) → (732,581) | 453, 574, 349, 16 |
| `eyebrows_child_female_arched` | `layers/eyebrows/eyebrows_teen_female_straight.png` | `layers/aligned/eyebrows_teen_female_arched.png` | Successfully fitted | 0.83 / 0.73 | (525,524) → (524,581) / (730,524) → (732,581) | 457, 573, 340, 21 |
| `nose_child_female_button` | `layers/noses/nose_teen_female_button.png` | `layers/aligned/nose_teen_female_button.png` | Successfully fitted | 1.03 / 0.95 | (626,706) → (628,761) | 613, 743, 31, 21 |
| `nose_child_female_straight` | `layers/noses/nose_teen_female_straight.png` | `layers/aligned/nose_teen_female_straight.png` | Successfully fitted | 0.79 / 0.72 | (626,706) → (628,761) | 611, 741, 35, 23 |
| `nose_child_female_wide` | `layers/noses/nose_teen_female_wide.png` | `layers/aligned/nose_teen_female_wide.png` | Successfully fitted | 0.87 / 0.87 | (626,706) → (628,761) | 607, 743, 43, 22 |
| `nose_child_female_upturned` | `layers/noses/nose_teen_female_upturned.png` | `layers/aligned/nose_teen_female_upturned.png` | Successfully fitted | 0.81 / 0.9 | (626,706) → (628,761) | 609, 740, 39, 24 |
| `mouth_child_female_natural` | `layers/mouths/mouth_teen_female_natural.png` | `layers/aligned/mouth_teen_female_natural.png` | Successfully fitted | 0.87 / 0.77 | (626,757) → (628,812) | 595, 805, 68, 12 |
| `mouth_child_female_smile` | `layers/mouths/mouth_teen_female_smile.png` | `layers/aligned/mouth_teen_female_smile.png` | Successfully fitted | 0.86 / 0.83 | (626,757) → (628,812) | 595, 803, 67, 14 |
| `mouth_child_female_full` | `layers/mouths/mouth_teen_female_full.png` | `layers/aligned/mouth_teen_female_full.png` | Successfully fitted | 0.8 / 0.68 | (626,757) → (628,812) | 598, 804, 62, 16 |
| `mouth_child_female_small` | `layers/mouths/mouth_teen_female_small.png` | `layers/aligned/mouth_teen_female_small.png` | Successfully fitted | 0.82 / 0.83 | (626,757) → (628,812) | 604, 806, 50, 10 |

## Preview and support

Child Male and Child Female expose Clean Base Head and Facial Calibration in `/avatar-preview.html` at representative age 7. Each template has 15 fitted features and its head. Five extra variants per layer add 160 palette PNGs. Six backgrounds use the existing canvas colors. Child gameplay remains procedural. The production asset list is generated from the Adult and Teen allowlist.

For the reference comparison, select either Child template, choose Facial Calibration, and use skin tone 1, Copper eyebrows, Almond eyes in Amber, Classic eyebrows, Button Nose, and Natural Mouth. Enable 1:1 pixels for the source scale. The Portrait sizes panel shows 144, 44, and 36 px. Compare with Teen source shows the selected features at their Teen positions. The original Child reference supports a variable-opacity overlay.

Browser visual review covered the defaults at 1254, 144, 44, and 36 px and every feature choice individually at 200 px with three representative palettes. The fitted Almond eyes have slightly squarer upper lids than the finished references, and the fitted Male Natural mouth is lighter. Round and Soft separate more clearly at source scale, while differences between nose and lip variants become subtle at 44 and 36 px. The darkest tested skin retains continuous skin-to-feature shading, with low contrast on the smallest nose and lip details.

The face preview cannot validate hairline or collar overlap. Future work should fit shared front and rear hair against each actual scalp and temple profile, then fit closed-neckline garments against the Child neck and shoulder contours. Start with reference-aligned Tousled and Bob candidates and check the short-hair temple steps before expanding those catalogs.
