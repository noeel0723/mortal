# Shared adult garment audit and Teen fitting

Regenerate with `node scripts/align-teen-outfits.mjs`. Add `--check` to verify metadata, the audit, and the four prepared PNGs.
There are 30 Adult source garments. Source canvases and core alpha bounds are measured from the decoded originals. Adult runtime frames use the current manifest placement (x, y, width, height).
Closed silhouettes are future fitting candidates. Open garments with an Adult upper-body extension need a Teen equivalent and an aperture. Only the two fittings listed below were prepared for this phase.

## Adult source inventory and reuse classification

| Template · Appearance ID | Source PNG in layers/outfits · canvas · α≥128 bounds | Layers and adult frames | Type | Teen fitting review |
| --- | --- | --- | --- | --- |
| adult-male · basic 0 | `outfit_male_basic_formal_suit.png` · 1254×1254 · 182, 916, 892, 338 | outfit [173, 915, 894, 339] / collar [173, 915, 894, 339] | Formal · shirt, tie and blazer | Refit collar points and keep the tie centered. |
| adult-male · basic 1 | `outfit_male_basic_blue_layers.png` · 1254×1254 · 158, 918, 938, 336 | outfit [172, 916, 908, 338] / collar [172, 916, 908, 338] | Layered button shirt | Fit the undershirt rim and overshirt points independently. |
| adult-male · basic 2 | `outfit_male_basic_casual_tee.png` · 1254×1254 · 92, 812, 1071, 442 | outfit [183, 925, 886, 329] / collar [183, 925, 886, 329] | Raglan crew-neck tee | Fitted as Teen basic 0. Lift the shoulder contour around the neck flare. |
| adult-male · basic 3 | `outfit_male_basic_denim_jacket.png` · 1254×1254 · 129, 746, 995, 508 | outfit [160, 864, 931, 390] / collar [160, 864, 931, 390] | Buttoned denim jacket | Raise and narrow the front collar without warping the buttons or seams. |
| adult-male · basic 4 | `outfit_male_basic_hoodie.png` · 1254×1254 · 81, 625, 1092, 629 | outfit [181, 809, 890, 445] / collar [181, 809, 890, 445] | Hoodie with an open hood | Keep the rear hood over the shoulders and the front cord seam clear. |
| adult-male · wardrobe casual-tee | `outfit_male_wardrobe_casual_tee.png` · 1254×1254 · 52, 694, 1150, 560 | outfit [188, 916, 875, 338] / collar [188, 916, 875, 338] | Sports crew-neck tee | Adult preview shows a low fold under the flared neck. Remeasure the rim. |
| adult-male · wardrobe ferrari-jacket | `outfit_male_wardrobe_ferrari_jacket.png` · 1254×1254 · 201, 607, 852, 647 | outfit [211, 882, 830, 372] / collar [211, 882, 830, 372] | High stand collar jacket | Preserve zipper and logos. Refit the existing neckline warp. |
| adult-male · wardrobe itadori-hoodie | `outfit_male_wardrobe_itadori_hoodie.png` · 1254×1254 · 161, 775, 932, 479 | outfit [185, 828, 882, 426] / collar [185, 828, 882, 426] | Raised hood | Review hood depth and hair overlap. |
| adult-male · wardrobe jester-hoodie | `outfit_male_wardrobe_jester_hoodie.png` · 1254×1254 · 79, 579, 1097, 675 | outfit [174, 738, 904, 516] / collar [174, 738, 904, 516] | Raised two-tone hood | Separate hood tips from the front opening. |
| adult-male · wardrobe korean-tshirt | `outfit_male_wardrobe_korean_tshirt.png` · 1254×1254 · 126, 818, 997, 436 | outfit [182, 884, 881, 370] / collar [182, 884, 881, 370] | Button shirt and tie | Preserve stripes and tie. Remeasure the existing collar joins. |
| adult-male · wardrobe leather-jacket | `outfit_male_wardrobe_leather_jacket.png` · 1254×1254 · 162, 867, 930, 387 | outfit [181, 874, 890, 380] / collar [181, 874, 890, 380] | Wide turn-down collar jacket | Refit the pointed collar and zipper. Adult fitting already has a local warp. |
| adult-male · wardrobe manchester-united | `outfit_male_wardrobe_manchester_united.png` · 1254×1254 · 152, 818, 950, 436 | outfit [177, 851, 898, 403] / collar [177, 851, 898, 403] | Collared jersey | Contain the neck inside the pointing collar while preserving emblems. |
| adult-male · wardrobe spidey-hoodie | `outfit_male_wardrobe_spidey_hoodie.png` · 1254×1254 · 137, 758, 980, 496 | outfit [183, 873, 886, 381] / collar [183, 873, 886, 381] | Hooded shirt and tie | Preserve three visible depths around the neck. |
| adult-male · wardrobe spidey-shirt | `outfit_male_wardrobe_spidey_shirt.png` · 1254×1254 · 158, 943, 938, 311 | outfit [173, 947, 906, 307] / collar [173, 947, 906, 307] | Crew-neck graphic shirt | A future candidate. Remeasure the rim and protect the chest graphic. |
| adult-male · wardrobe white-hoodie | `outfit_male_wardrobe_white_hoodie.png` · 1254×1254 · 142, 800, 970, 454 | outfit [198, 914, 856, 340] / collar [198, 914, 856, 340] | Layered open hoodie | Adult preview shows repeated dark folds at the opening. Reassess body and rim coverage. |
| adult-male · wardrobe white-sweatshirt | `outfit_male_wardrobe_white_sweatshirt.png` · 1254×1254 · 156, 720, 942, 534 | outfit [199, 895, 853, 359] / collar [199, 895, 853, 359] | High quarter-zip sweatshirt | Preserve the zipper against a new front rim. |
| adult-female · basic 0 | `outfit_female_basic_formal_suit.png` · 1254×1254 · 198, 942, 857, 312 | outfit [198, 936, 857, 318] / collar [198, 936, 857, 318] | Formal · shirt, tie and blazer | Fit the narrow neck to the pointed Adult opening and retain the lapels. |
| adult-female · basic 1 | `outfit_female_basic_blouse.png` · 1254×1254 · 186, 942, 881, 312 | outfit [190, 944, 873, 310] / collar [428, 944, 398, 149] | Ribbon blouse | Fit the raised collar and preserve the ribbon and stripes. |
| adult-female · basic 2 | `outfit_female_basic_halfzip.png` · 1254×1254 · 198, 942, 857, 312 | outfit [198, 939, 857, 315] / collar [428, 939, 398, 154] | Half-zip with turned-down points | Refit both collar points and keep the zipper vertical. |
| adult-female · basic 3 | `outfit_female_basic_hanni.png` · 1254×1254 · 124, 521, 1007, 733 | outfit [279, 938, 697, 316] / collar [428, 942, 398, 151] | Crew-neck layered tee | Fitted as Teen basic 0. Lift the shoulder contour around the flare and crop the lower print at the canvas edge. |
| adult-female · basic 4 | `outfit_female_basic_tanktop.png` · 1254×1254 · 339, 963, 576, 291 | outfit [339, 978, 576, 276] / Adult upper body + skin aperture | Open tank top | Existing Adult preview shows a dark join across exposed skin. Needs Teen upper-body art and a fitted aperture. |
| adult-female · wardrobe female-bape-hoodie | `outfit_female_wardrobe_bape_hoodie.png` · 1254×1254 · 198, 942, 857, 312 | outfit [207, 935, 839, 319] / collar [428, 947, 398, 146] | Zip hoodie | Refit the two hood tips around the neck and preserve the pattern. |
| adult-female · wardrobe female-blue-dress | `outfit_female_wardrobe_dress.png` · 1254×1254 · 238, 956, 778, 298 | outfit [238, 977, 778, 277] / Adult upper body + skin aperture | Off-shoulder dress | Requires a Teen upper-body extension and a garment-specific sleeve aperture. |
| adult-female · wardrobe female-formal-shirt | `outfit_female_wardrobe_formal.png` · 1254×1254 · 198, 942, 857, 312 | outfit [198, 939, 857, 315] / collar [428, 942, 398, 151] | Formal shirt and tie | Refit folded collar on the narrower Teen neck. |
| adult-female · wardrobe female-black-halter | `outfit_female_wardrobe_halter_black.png` · 1254×1254 · 265, 327, 724, 919 | outfit [312, 944, 629, 310] / Adult upper body + skin aperture | Deep halter neckline | Requires Teen shoulders and an aperture behind the crossed top. |
| adult-female · wardrobe female-fur-hoodie | `outfit_female_wardrobe_hoodie.png` · 1254×1254 · 116, 473, 1022, 781 | outfit [243, 915, 767, 339] / collar [414, 946, 427, 154] | Fur-lined hood and folded collar | Existing hood uses a traced front lip. Fit the rear fur and inner lip separately. |
| adult-female · wardrobe female-newjeans-jersey | `outfit_female_wardrobe_newjeans.png` · 1254×1254 · 198, 942, 857, 312 | outfit [207, 946, 839, 308] / collar [428, 946, 398, 147] | V-neck jersey | Review neckline depth and preserve the front graphic. |
| adult-female · wardrobe female-off-shoulder | `outfit_female_wardrobe_off_shoulder.png` · 1254×1254 · 345, 1060, 564, 194 | outfit [317, 1050, 620, 204] / Adult upper body + skin aperture | Open strapless neckline | Needs Teen upper-body art before fitting the top rim. |
| adult-female · wardrobe female-sailor-tee | `outfit_female_wardrobe_shirt_tee.png` · 1254×1254 · 198, 942, 857, 312 | outfit [198, 945, 857, 309] / collar [428, 945, 398, 148] | Layered sailor shirt | Fit the inner crew rim and the outer sailor collar separately. |
| adult-female · wardrobe female-sports-bra | `outfit_female_wardrobe_sports_bra.png` · 1254×1254 · 337, 960, 580, 294 | outfit [331, 977, 592, 277] / Adult upper body + skin aperture | Scoop neckline | Requires Teen shoulders and an aperture aligned to the straps. |

## Teen prototypes

Basic index 0 is the existing Teen default slot. It uses an age-specific representation from Adult basic clothing. This mapping grants no wardrobe inventory.
The transform samples the raw PNG once with nearest-neighbor. Horizontal scaling fits the shoulders. Vertical reference rows fit the rim and torso. Symmetric lift affects the area beside the neck only and reaches zero at y1045.
Body and collar are complementary. The front pass contains only fabric over visible neck pixels; the garment body sits behind the head and in front of rear hair. Skin and garments keep separate PNGs with their original colors. The clean head is unchanged.

### Male teen · Raglan Crewneck

- Adult source: `layers/outfits/outfit_male_basic_casual_tee.png` (basic 2). Torso width probe (first/last fabric x): y913: 328, 926 / y1253: 143, 1110.
- Teen clean head neck probes (first/last x at α≥128): y880: 517, 735 / y901: 508, 744 / y912: 498, 755 / y923: 483, 770 / y944: 483, 770 / y964: 495, 759 / y981: 543, 710 / y997: 582, 673.
- Chin (626, 846), neck anchor (627, 999), provisional collar guides (518, 911) and (735, 911). The fitted front opening begins at center y981; the reference starts around y1002. The reference includes shoulder and neck artwork below the clean head.
- X scale 0.768 about source x627 to target x627. Source → target rows: 812 → 916, 913 → 981, 1254 → 1254. Lift (distance from center, px): [0, 0], [103, 0], [117, 7], [135, 19], [151, 15], [174, 0].
- Fitted shoulders (first/last x of solid fabric): y1010: 317, 936 / y1050: 279, 974 / y1100: 251, 1002 / y1160: 237, 1015 / y1253: 255, 998. The opening overlaps solid neck in each of 173 center columns and the torso reaches the bottom edge.
- Checked hairstyle pairings with basic 0, inspected in Copper and Ink on the lightest and darkest skin palettes:
  - Mullet. The two rear locks stay behind the neck and remain visible above the raglan shoulders.

| Runtime ID | Slot | Frame | Neck pivot |
| --- | --- | --- | --- |
| `outfit_teen_male_basic_0` | outfit | 215, 905, 825, 349 | 412, 94 |
| `collar_teen_male_basic_0` | collar | 482, 906, 290, 100 | 145, 93 |

### Female teen · Hanni Layered Tee

- Adult source: `layers/outfits/outfit_female_basic_hanni.png` (basic 3). Torso width probe (first/last fabric x): y598: 320, 933 / y1014: 157, 1096.
- Teen clean head neck probes (first/last x at α≥128): y880: 533, 720 / y901: 523, 729 / y912: 515, 738 / y923: 482, 771 / y944: 467, 785 / y964: 481, 772 / y981: 537, 715 / y997: 582, 671.
- Chin (626, 846), neck anchor (626, 999), provisional collar guides (532, 912) and (721, 912). The fitted front opening begins at center y981; the reference starts around y1018. The reference includes shoulder and neck artwork below the clean head.
- X scale 0.74 about source x627 to target x626. Source → target rows: 521 → 925, 598 → 981, 1015 → 1254. Lift (distance from center, px): [0, 0], [98, 0], [110, 13], [132, 30], [156, 27], [180, 15], [203, 0].
- Fitted shoulders (first/last x of solid fabric): y1010: 373, 880 / y1050: 351, 900 / y1100: 323, 928 / y1160: 289, 958 / y1253: 278, 973. The opening overlaps solid neck in each of 173 center columns and the torso reaches the bottom edge.
- Checked hairstyle pairings with basic 0, inspected in Copper and Ink on the lightest and darkest skin palettes:
  - Ponytail. The tail stays behind the right shoulder, with the tip visible beside the sleeve.
  - Short Wolf Cut. The rear ends frame the neck above the sleeves and the crew rim stays visible.
  - Braided Shaggy Bob. The braid stays in front and the lower locks meet the shoulders without a break.
  - Butterfly Bob. The swept ends stay outside the opening and retain their outline over the shoulders.
  - Two-Tone Long Layers. The rear curtain sits behind the tee. The two front locks cross the fabric and reach the portrait edge.

| Runtime ID | Slot | Frame | Neck pivot |
| --- | --- | --- | --- |
| `outfit_teen_female_basic_0` | outfit | 252, 909, 748, 345 | 374, 90 |
| `collar_teen_female_basic_0` | collar | 466, 915, 321, 91 | 160, 84 |

These previews do not validate any other Teen outfit. Open-neckline designs still need dedicated upper-body art and individually verified apertures.
