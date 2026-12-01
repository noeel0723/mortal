# Infant facial source and fitting audit

Run `node scripts/align-infant-facial-features.mjs` and add `--check` to verify the generated files. Coordinates use viewer-left/right and a 1254 × 1254 upper-left origin.

## Source audit

Decoded four 1254 × 1254 non-interlaced, 8-bit RGBA sources. The Female reference filename was corrected with its bytes intact. Bounds are inclusive and component counts use eight neighbors. Edge colors sample opaque pixels next to the alpha threshold. Neighbor equality records the fraction of identical horizontal solid color pairs.

| Original | Bounds at α≥1 / 32 / 128 / 245 | Opaque / semitransparent / hidden RGB / cyan pixels | Components at α≥1 / 128 (largest areas) | Dominant solid colors | Core outline RGB | Equal neighboring RGB | SHA-256 prefix |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `references/male_infant_base.png` | 49,21,1197,1133 / 348,393,905,1033 / 348,393,904,1032 / 349,394,904,1032 | 675 / 269300 / 293 / 21 | 57 (269504, 244, 103) / 1 (263571) | #fac0a3, #fac0a2, #fac1a3 | #642225, #632225, #632124 | 31% | 397fef0fd645 |
| `references/male_infant_reference.png` | 0,32,1215,1230 / 318,316,917,1180 / 319,317,916,1179 / 323,318,915,1178 | 1236 / 390996 / 276 / 42 | 193 (391773, 50, 32) / 1 (377539) | #433a43, #fcc4a5, #fcc3a4 | #1e1a20, #1f1a20, #1c181e | 18% | bbd910d0d035 |
| `references/female_infant_base.png` | 41,86,1217,1197 / 346,337,907,1026 / 347,338,906,1026 / 348,338,905,1025 | 911 / 299251 / 103 / 49 | 72 (299498, 123, 116) / 1 (293999) | #fac2a6, #fac1a5, #fac2a5 | #5e2629, #5e2528, #5e2529 | 13% | 7b98ed4ab782 |
| `references/female_infant_reference.png` | 0,29,1233,1221 / 307,338,941,1214 / 307,338,940,1213 / 308,339,939,1212 | 858 / 411940 / 219 / 33 | 118 (412382, 82, 56) / 1 (397763) | #fcc3a4, #fcc3a5, #423943 | #19161d, #1b171f, #1a171e | 21% | b3a9dfeab622 |

## Geometry and cleanup

The prepared bases retain their shared x≈627 center and original low vertical framing. The upper skull and temples are reconstructed under the hair. Only exposed areas can be compared directly. At y770 the Male warm base span extends 12 px left and 22 px right past the exposed reference span, which includes hair occlusion. The Female clean crown sits 55 px above the Male crown, and her chin shadow begins around 11 px above the Female reference. The lower Female cheeks align closely around y850 and y900. The exposed neck has the original short Infant silhouette.

Cleanup applies to the two clean runtime bases. Fully transparent RGB is zeroed. Pixels below alpha 32 are retained within two pixels of the alpha-32 contour, except confirmed strong red/cyan spill. The original sources and completed comparison references retain their bytes.

- male removed 293 hidden-RGB pixels, 1040 detached low-alpha pixels and 1077 saturated fringe pixels. It retained 267183 semitransparent pixels. The α≥32 footprint and all surviving pixel values stayed fixed. Median center skin RGB is (250, 192, 162), compared with Teen (248, 190, 164).
- male reference eye apertures measure 134 × 98 / 128 × 98 px including the lower edge. Pupil spacing is 191 px, with 46 / 46 px from brow guides to upper eye edge. Nose bounds (612,820,644,837) and mouth bounds (600,876,654,889) reflect the visible pigment. The clean chin transition starts near y972, compared with y974 in the completed reference.
- male reference garment appears at the center near y1032. Shoulder probes at y1040, 1075, 1100 and 1150 measure x403–850 (448 px) / x386–868 (483 px) / x378–876 (499 px) / x358–894 (537 px).
- female removed 103 hidden-RGB pixels, 1370 detached low-alpha pixels and 156 saturated fringe pixels. It retained 297725 semitransparent pixels. The α≥32 footprint and all surviving pixel values stayed fixed. Median center skin RGB is (250, 193, 165), compared with Teen (250, 191, 162).
- female reference eye apertures measure 135 × 102 / 136 × 102 px including the lower edge. Pupil spacing is 185 px, with 41 / 41 px from brow guides to upper eye edge. Nose bounds (612,816,642,834) and mouth bounds (594,875,658,886) reflect the visible pigment. The clean chin transition starts near y955, compared with y966 in the completed reference.
- female reference garment appears at the center near y1032. Shoulder probes at y1040, 1075, 1100 and 1150 measure x400–852 (453 px) / x379–872 (494 px) / x369–883 (515 px) / x358–894 (537 px).

| Template | y | Solid base span | Warm base span | Warm reference span |
| --- | ---: | --- | --- | --- |
| male | 393 | 575–677 (103 px) | — | — |
| male | 458 | 449–804 (356 px) | 460–792 | 446–814 |
| male | 540 | 383–870 (488 px) | 400–852 | 456–776 |
| male | 650 | 366–887 (522 px) | 375–878 | 408–843 |
| male | 700 | 374–878 (505 px) | 383–870 | 399–843 |
| male | 770 | 349–904 (556 px) | 357–895 | 369–873 |
| male | 810 | 357–896 (540 px) | 366–887 | 363–879 |
| male | 850 | 375–878 (504 px) | 392–861 | 381–860 |
| male | 875 | 403–849 (447 px) | 449–800 | 415–830 |
| male | 900 | 449–801 (353 px) | 466–784 | 455–792 |
| male | 930 | 473–776 (304 px) | 490–761 | 484–767 |
| male | 945 | 494–754 (261 px) | 518–735 | 516–736 |
| male | 955 | 512–738 (227 px) | 538–715 | 540–714 |
| male | 975 | 545–708 (164 px) | 554–698 | 554–699 |
| male | 995 | 536–716 (181 px) | 545–707 | 540–714 |
| male | 1015 | 553–699 (147 px) | 568–686 | 561–692 |
| female | 338 | 570–683 (114 px) | — | — |
| female | 403 | 449–804 (356 px) | 463–786 | — |
| female | 540 | 358–895 (538 px) | 372–880 | 560–806 |
| female | 650 | 347–906 (560 px) | 372–880 | 432–808 |
| female | 700 | 369–883 (515 px) | 382–869 | 411–836 |
| female | 770 | 351–902 (552 px) | 363–890 | 386–866 |
| female | 810 | 361–891 (531 px) | 372–880 | 381–871 |
| female | 850 | 391–861 (471 px) | 409–844 | 408–845 |
| female | 875 | 438–813 (376 px) | 457–796 | 458–791 |
| female | 900 | 449–803 (355 px) | 475–779 | 473–778 |
| female | 930 | 499–755 (257 px) | 522–732 | 499–750 |
| female | 945 | 521–731 (211 px) | 573–681 | 542–709 |
| female | 955 | 545–708 (164 px) | 560–694 | 571–682 |
| female | 975 | 529–724 (196 px) | 542–711 | 560–694 |
| female | 995 | 539–714 (176 px) | 549–704 | 547–707 |
| female | 1015 | 556–698 (143 px) | — | 573–683 |

## Anatomical anchors

| Anchor | Male | Female | Basis |
| --- | --- | --- | --- |
| origin | (0,0) | (0,0) | Measured base or canvas landmark |
| crown | (627,393) | (627,338) | Measured clean scalp, under the reference hair |
| leftBrow | (520,668) | (520,668) | Provisional visual guide |
| rightBrow | (734,668) | (732,668) | Provisional visual guide |
| leftEye | (533,755) | (534,752) | Measured reference feature |
| rightEye | (724,755) | (719,752) | Measured reference feature |
| bridge | (629,749) | (627,746) | Provisional visual guide |
| nose | (628,835) | (628,831) | Measured reference feature |
| mouth | (628,883) | (627,882) | Measured reference feature |
| leftLobe | (422,877) | (424,864) | Measured base or canvas landmark |
| rightLobe | (831,877) | (829,864) | Measured base or canvas landmark |
| chin | (627,972) | (627,955) | Measured base or canvas landmark |
| neck | (627,1024) | (627,1012) | Measured base or canvas landmark |
| leftCollar | (544,989) | (542,987) | Provisional visual guide |
| rightCollar | (710,989) | (713,987) | Provisional visual guide |

## Reuse decisions and runtime layers

Child metadata supplies the original dependency and scale. The Child and Infant fitting factors are composed and sampled against the cleaned Teen raster in one nearest-neighbor pass. Corresponding Teen iris coordinates undergo the same eye transforms. Nose and mouth shading follows the measured median base color difference. The brow pigment is softened toward the Infant skin prior to applying the common hair ramp.

The first Child-derived Almond eyes and Classic brows had flatter lids and heavier brows than the approved Infant references. Both default pairs now use bounded pigment recovered at the original reference coordinates. This keeps the Infant outline and shading at native scale. Eye extraction retains the main connected shape. Brow extraction keeps the connected head and separate fine tails while dropping small speckles. The recovered eye masks target the measured iris windows.

| Template | Component · choice | Decision | Source | Infant runtime ID, frame, scale X/Y and attachments |
| --- | --- | --- | --- | --- |
| male | eyes · Almond | Recovered from Infant reference | `references/male_infant_reference.png` | `eyes_infant_male_almond_amber` · [446,713,359,99] · sampled at original coordinates |
| male | eyes · Round | Fitted | `layers/eyes/eyes_teen_male_round_amber.png` via `layers/aligned/eyes_teen_male_round_amber.png` | `eyes_infant_male_round_amber` · [450,709,355,103] · scale [0.9506,1.0593] · (528,587) → (533,755) / (728,589) → (724,755) |
| male | eyes · Sharp | Incompatible · heavy, flat upper lid, angular corners | `eyes_child_male_sharp_amber` | — |
| male | eyes · Soft | Fitted | `layers/eyes/eyes_teen_male_soft_amber.png` via `layers/aligned/eyes_teen_male_soft_amber.png` | `eyes_infant_male_soft_amber` · [456,715,344,94] · scale [0.9405,1.1021] · (528,587) → (533,755) / (728,589) → (724,755) |
| male | eyebrows · Classic | Recovered from Infant reference | `references/male_infant_reference.png` | `eyebrows_infant_male_classic` · [445,654,359,40] · sampled at original coordinates |
| male | eyebrows · Straight | Fitted | `layers/eyebrows/eyebrows_teen_male_straight.png` via `layers/aligned/eyebrows_teen_male_straight.png` | `eyebrows_infant_male_straight` · [460,662,332,13] · scale [0.747,0.5576] · (529,527) → (520,668) / (727,527) → (734,668) |
| male | eyebrows · Arched | Fitted | `layers/eyebrows/eyebrows_teen_male_arched.png` via `layers/aligned/eyebrows_teen_male_arched.png` | `eyebrows_infant_male_arched` · [455,659,343,18] · scale [0.783,0.6336] · (529,527) → (520,668) / (727,527) → (734,668) |
| male | nose · Button | Fitted | `layers/noses/nose_teen_male_button.png` via `layers/aligned/nose_teen_male_button.png` | `nose_infant_male_button` · [612,820,32,17] · scale [0.9409,0.8] · (626,697) → (628,835) |
| male | nose · Straight | Fitted | `layers/noses/nose_teen_male_straight.png` via `layers/aligned/nose_teen_male_straight.png` | `nose_infant_male_straight` · [611,817,34,21] · scale [0.792,0.612] · (626,697) → (628,835) |
| male | nose · Wide | Fitted | `layers/noses/nose_teen_male_wide.png` via `layers/aligned/nose_teen_male_wide.png` | `nose_infant_male_wide` · [609,818,38,20] · scale [0.6853,0.6888] · (626,697) → (628,835) |
| male | nose · Upturned | Fitted | `layers/noses/nose_teen_male_upturned.png` via `layers/aligned/nose_teen_male_upturned.png` | `nose_infant_male_upturned` · [613,819,31,19] · scale [0.8099,0.846] · (626,697) → (628,835) |
| male | mouth · Natural | Fitted | `layers/mouths/mouth_teen_male_natural.png` via `layers/aligned/mouth_teen_male_natural.png` | `mouth_infant_male_natural` · [599,877,59,11] · scale [0.6873,0.6552] · (626,750) → (628,883) |
| male | mouth · Smile | Fitted | `layers/mouths/mouth_teen_male_smile.png` via `layers/aligned/mouth_teen_male_smile.png` | `mouth_infant_male_smile` · [599,877,58,10] · scale [0.6794,0.5775] · (626,750) → (628,883) |
| male | mouth · Full | Fitted | `layers/mouths/mouth_teen_male_full.png` via `layers/aligned/mouth_teen_male_full.png` | `mouth_infant_male_full` · [600,877,56,12] · scale [0.6512,0.494] · (626,750) → (628,883) |
| male | mouth · Small | Fitted | `layers/mouths/mouth_teen_male_small.png` via `layers/aligned/mouth_teen_male_small.png` | `mouth_infant_male_small` · [605,878,47,9] · scale [0.6912,0.704] · (626,750) → (628,883) |
| female | eyes · Almond | Recovered from Infant reference | `references/female_infant_reference.png` | `eyes_infant_female_almond_amber` · [447,705,359,106] · sampled at original coordinates |
| female | eyes · Round | Fitted | `layers/eyes/eyes_teen_female_round_amber.png` via `layers/aligned/eyes_teen_female_round_amber.png` | `eyes_infant_female_round_amber` · [451,705,349,105] · scale [0.97,1.0706] · (525,601) → (534,752) / (730,602) → (719,752) |
| female | eyes · Sharp | Incompatible · heavy, flat upper lid, angular corners | `eyes_child_female_sharp_amber` | — |
| female | eyes · Soft | Fitted | `layers/eyes/eyes_teen_female_soft_amber.png` via `layers/aligned/eyes_teen_female_soft_amber.png` | `eyes_infant_female_soft_amber` · [455,707,344,105] · scale [0.97,1.2204] · (525,601) → (534,752) / (730,602) → (719,752) |
| female | eyebrows · Classic | Recovered from Infant reference | `references/female_infant_reference.png` | `eyebrows_infant_female_classic` · [455,656,333,31] · sampled at original coordinates |
| female | eyebrows · Straight | Fitted | `layers/eyebrows/eyebrows_teen_female_arched.png` via `layers/aligned/eyebrows_teen_female_straight.png` | `eyebrows_infant_female_straight` · [456,663,339,12] · scale [0.81,0.6225] · (525,524) → (520,668) / (730,524) → (732,668) |
| female | eyebrows · Arched | Fitted | `layers/eyebrows/eyebrows_teen_female_straight.png` via `layers/aligned/eyebrows_teen_female_arched.png` | `eyebrows_infant_female_arched` · [460,661,330,19] · scale [0.747,0.6424] · (525,524) → (520,668) / (730,524) → (732,668) |
| female | nose · Button | Fitted | `layers/noses/nose_teen_female_button.png` via `layers/aligned/nose_teen_female_button.png` | `nose_infant_female_button` · [613,815,31,19] · scale [1.0197,0.836] · (626,706) → (628,831) |
| female | nose · Straight | Fitted | `layers/noses/nose_teen_female_straight.png` via `layers/aligned/nose_teen_female_straight.png` | `nose_infant_female_straight` · [612,815,33,19] · scale [0.7426,0.5904] · (626,706) → (628,831) |
| female | nose · Wide | Fitted | `layers/noses/nose_teen_female_wide.png` via `layers/aligned/nose_teen_female_wide.png` | `nose_infant_female_wide` · [610,816,37,18] · scale [0.7482,0.7395] · (626,706) → (628,831) |
| female | nose · Upturned | Fitted | `layers/noses/nose_teen_female_upturned.png` via `layers/aligned/nose_teen_female_upturned.png` | `nose_infant_female_upturned` · [612,812,33,22] · scale [0.7209,0.81] · (626,706) → (628,831) |
| female | mouth · Natural | Fitted | `layers/mouths/mouth_teen_female_natural.png` via `layers/aligned/mouth_teen_female_natural.png` | `mouth_infant_female_natural` · [595,876,65,10] · scale [0.8352,0.7084] · (626,757) → (627,882) |
| female | mouth · Smile | Fitted | `layers/mouths/mouth_teen_female_smile.png` via `layers/aligned/mouth_teen_female_smile.png` | `mouth_infant_female_smile` · [598,875,60,11] · scale [0.774,0.6391] · (626,757) → (627,882) |
| female | mouth · Full | Fitted | `layers/mouths/mouth_teen_female_full.png` via `layers/aligned/mouth_teen_female_full.png` | `mouth_infant_female_full` · [600,876,55,12] · scale [0.704,0.5168] · (626,757) → (627,882) |
| female | mouth · Small | Fitted | `layers/mouths/mouth_teen_female_small.png` via `layers/aligned/mouth_teen_female_small.png` | `mouth_infant_female_small` · [605,877,46,9] · scale [0.779,0.7304] · (626,757) → (627,882) |

The aligned inventory contains 30 PNGs including two heads. The palette pipeline adds 150 variants. Both templates have 14 selectable features and 144 resolved shape combinations each (3 eyes × 3 brows × 4 noses × 4 mouths). The six backgrounds follow the existing Appearance values.

## Workbench and production eligibility

Open `/avatar-preview.html`, select **Male infant** or **Female infant**, and choose **Facial Calibration** at representative age 1. The default uses Almond in Amber, Classic in Copper, Button, Natural, and the original skin (index 0, labeled Skin tone 1). **Clean Base Head**, the reference overlay, **Compare with Child fitting**, guides, bounds, and independent layer visibility are available. Use **1:1 pixels** to inspect the 1254 px canvas and **Portrait sizes** for 144, 44, and 36 px. Switching to Sharp Eyes reports an unresolved mapping.

The base, facial layers and palettes are development workbench assets. The production manifest and offline precache use the Adult and Teen allowlist. Ages 0–2 still resolve to complete procedural portraits in gameplay.

## Visual limitations and next fitting phase

Round and Soft are easier to distinguish at full size. The nose and lip shape differences are subtle in the compact previews, especially on the darkest skin tone. The source forehead heights and lower framing remain visible, particularly when the heads are shown without hair. Both Sharp options need dedicated Infant aperture and lash artwork with a gentler slope while retaining a recognizable Sharp silhouette.

Fit short Infant hair first, with separate Male and Female scalp, temple and ear registration. Check the Male ear step and the taller Female crown against the completed references before attempting longer front/rear styles. Fit an Infant closed-neckline garment per template around y1032 using the measured short neck and shoulder spans. Recheck hair and collar overlap in the same composition at all four portrait sizes.
