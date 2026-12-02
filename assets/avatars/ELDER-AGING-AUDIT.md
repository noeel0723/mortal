# Elder facial aging overlays

This audit records the facial foundation from Phase 8.2–8.4. The following phase added hair, garments and accessories. See the [complete catalog audit](ELDER-INTEGRATION-AUDIT.md) and [technical validation](ELDER-TECHNICAL-VALIDATION.md).

Phase 8.2–8.4 registers `elder-male` and `elder-female` for the web workbench. Both reuse the corresponding Adult and Mature anatomy directly. The 15 existing facial choices per template yield 192 combinations each, or 384 total. The Elder templates own their required skin-palette layer in the existing `aging` slot immediately after the head. Brows, eyes, nose, lips, cosmetics and equipment use the existing paint order. The production allowlist is still Adult and Teen. See the [measurement and source audit](ELDER-ANATOMY-AUDIT.md).

## Extraction and fitting

Run `node scripts/prepare-elder-aging.mjs`, then `npm run avatars:palettes`. Verify reproduction with `node scripts/prepare-elder-aging.mjs --check` and `npm run avatars:palettes -- --check`. Each extraction window surrounds an observed crease in the original image. It accepts near-opaque warm source pixels at alpha ≥245 with enough green-channel deficit relative to that region's neutral skin. It derives alpha from the deficit and uses the existing relative skin shadow RGB. Pigment must land on near-opaque warm Adult skin and clear the union of all 15 face layers by three pixels in every direction. Each pigment channel must darken the corresponding base pixel in all six skin tones, which excludes already-dark Female ear shadows. Connected fragments smaller than 18 pixels are dropped. The runtime pass takes the maximum opacity across overlapping regions.

Frame coordinates below use `x,y / width × height`. Translations are from the original Elder reference to the clean-head grid. Per-side offsets preserve the properly spaced modular eyes even when the original completed reference has a narrower face.

| Template | Region | Translation per mask part | Retained pixels | Region frame |
| --- | --- | --- | ---: | --- |
| Male | Under-eye | (−8,+10), (−9,+11) | 1,967 | 462,672 / 334×29 |
| Male | Outer-eye and crow's feet | (+2,+14), (−17,+15) | 811 | 454,673 / 350×45 |
| Male | Nasolabial folds | (−8,+7) both sides | 1,791 | 530,710 / 189×116 |
| Male | Lower-face line and small chin creases | (−8,+8), (−6,+1) both chin sides | 704 | 576,820 / 112×45 |
| Female | Under-eye | (+7,+29), (+29,+29) | 2,197 | 448,661 / 363×59 |
| Female | Outer-eye and crow's feet | (+19,+34), (+18,+34) | 577 | 426,661 / 403×50 |
| Female | Nasolabial folds | (+16,+23) both sides | 1,684 | 537,714 / 181×121 |
| Female | Short glabella lines | (+16,+16) | 525 | 598,561 / 57×29 |
| Female | Lower-face crease | (+16,+27) | 637 | 589,821 / 77×18 |

The Elder layers contain additional measured line geometry and occupy 5,143 Male and 5,612 Female pixels, compared with 2,118 and 1,801 respectively on Mature. Opacity caps reach 170/255 for Male and 172/255 for Female, reserved for strong fold pigment. Lateral eye lines and the Female glabella have smaller caps. Selection excluded the densest Female outer-eye hatch and eyebrow-adjacent fragments. The three-pixel clearance protects the Sharp and Round outlines, all Arched brows, the Wide nose, and Smile and Full lips. The existing Mature preparation now imports the same clearance and crop helpers, and its generated outputs still match the baseline bytes.

Forehead fragments on Male and upper forehead fragments on Female end against the supplied fringe, so they are withheld from unobstructed facial previews. The Female glabella retains two short bends and the central crease while excluding the darker adjacent nose shadows. Broad cheek shadows cannot be isolated cleanly as independent age marks. The fine lower-face pigment retains the sub-lip crease and small Male chin marks. The actual neck lines are visible on both references, but the flat face overlay would retain them behind garment neck apertures. Defer them until a neck pass can follow the garment-specific head clip or upper-body exposed-skin geometry. Neck-aging omission is a phase boundary and the artwork remains visible in the original completed references.

## Runtime inventory and six skin tones

| Runtime asset | Frame | Pivot | Base PNG bytes | Base plus five tints |
| --- | --- | --- | ---: | ---: |
| `layers/aligned/aging_elder_male.png` | 454,672 / 350×193 | −454,−672 | 7,992 | 47,971 bytes |
| `layers/aligned/aging_elder_female.png` | 426,561 / 403×278 | −426,−561 | 8,771 | 52,699 bytes |

Each layer is eligible only for its matching Elder template. Skin 0 uses the prepared composite. Skins 1–5 use `layers/palettes/aging_elder_<sex>.skin-N.png`. These 12 runtime PNGs cost 100,670 bytes in total. The nine cropped region masks under `diagnostics/elder/` cost 15,708 bytes and are workbench guides. The existing 1,095 derivatives remain byte-identical. All six tones preserve alpha and tint only visible age pigment. Dark tones retain the underlying skin and receive a matching darker shadow. The shared renderer rejects missing declarations, incompatible template assignments, missing palette variants and out-of-canvas aging frames. The game still controls cosmetic equipment and persistence.

## Visual review

1. Open `/avatar-preview.html`, choose **Male elder** or **Female elder**, then **Elder Facial Calibration**. The display is a bald facial calibration by design, with hair and garments excluded from this phase.
2. Switch **Comparison reference** between **Adult face · age 30**, **Mature face · age 55**, **Original Mature reference**, and **Original Elder reference**. The assembled comparison face uses the same Appearance and the same background. The representative Elder age is 75.
3. Switch **Study composition** to **Reused Adult Clean Base Head** or **Anatomical feasibility · diagnostic regions**. Toggle the individual masks, runtime aging visibility in facial calibration, anchor and frame guides, and reference opacity.
4. Turn on **1:1 pixels** to inspect the 1254 × 1254 grid. The portrait-size panel shows 144, 44 and 36 px. At source scale and 144 px, Elder reads older without gray hair through the fuller lower lid, elongated mouth folds and skin-relative lower-face detail. At 44 px and especially 36 px, the difference from Mature remains subtle on dark or bald portraits. Keep compact-size readability in the next phase's gray-pigment and hair QA.

## Validation results

| Check | Observed result |
| --- | --- |
| `node scripts/audit-elder-avatars.mjs` and `--check` | Both reference PNGs decoded and reproduced their source-audit snapshot. |
| `node scripts/prepare-elder-aging.mjs` and `--check` | Both composites, all nine cropped diagnostic masks and their metadata reproduced byte-for-byte after the final skin-clearance pass. |
| `node scripts/audit-mature-avatars.mjs --check`, `node scripts/prepare-mature-aging.mjs --check` and `node scripts/prepare-mature-hair.mjs --check` | All passed, including the existing 79 pigment crops. |
| `npm run avatars:palettes`, `npm run avatars:palettes -- --check` and `npm run avatars:coverage` | Generated ten new Elder tints, verified 1,105 total palette derivatives and regenerated manifest-based coverage. |
| `npm run typecheck` and `npm run lint` | Passed. |
| `npm test` | 344 passed. The Elder tests enumerate all 384 face shapes and validate palette alpha, face clearance, protected Appearance and required-layer fallback. |
| `npm run test:web:avatar-preview` | Passed both Elder modes and original-reference comparisons, skin tones, layer and regional diagnostics, 1:1 and compact sizes, and the existing Adult through Mature workbench regressions. |
| `npm run build:web` | Passed with the existing Vite chunk-size warning. |
| `node scripts/audit-elder-avatars.mjs --check --verify-build` | 886 production image paths verified, with all 12 Elder runtime PNGs, both Elder references and nine diagnostic masks excluded from the offline bundle. |
| `node scripts/report-mature-readiness.mjs --verify-build` and `node scripts/report-infant-readiness.mjs --verify-build` | Passed. Mature's 91 stage-only paths and the 588 Child/Infant development paths still stay outside the production map. |

The first unit pass identified source pigment that lightened some Female ear shadows. Applying six-tone clearance removed those samples and the full unit suite passed on rerun. The original reference bytes and previously tracked PNGs remain intact.

## Elder hair, garment and accessory handoff

Start with the existing 25 Mature hair passes and 79 cropped pigment assets. Validate each hairstyle on the shared scalp, with the parent clip on both front and back under headwear. Preserve the existing `portraitAging` behavior for natural level 4, undefined-profile level 3, and dyed level 0. Review Bald and Ash at 44 and 36 px, where the contrast cannot depend on gray hair. Check higher gray levels against the silver-dominant references while retaining stored hair color. Thinning and beard graying remain optional.

Reuse Mature garment collars and open-neckline dependencies after inspecting the actual Elder hair/garment intersections. Begin with the formal outfit and an open-neckline garment per applicable template. Retain complete fallback for unavailable purchases and accessories. Recheck the earlobe clearance, eyewear arms and Ribbon Bow restriction with the Elder overlay and longer hair. The face overlays stay above the neck cutoff. If neck age pigment is added, apply it through a dedicated clipped pass based on the worn garment before approving the corresponding layers.

| Artwork path under `assets/avatars/` | Template | Priority and exact requirement |
| --- | --- | --- |
| `layers/aging/aging_elder_male_forehead.png` | `elder-male` | Optional for improved uncovered-forehead readability. Transparent 1254 RGBA at the shared origin, with restrained intact forehead lines above the registered brow anchors (516,560) / (736,560). Leave brow and hair transparent. The Elder source exposes only strand-bounded fragments. |
| `layers/aging/aging_elder_female_forehead.png` | `elder-female` | Optional for unobstructed upper-forehead detail. Transparent 1254 RGBA fitted above (497,526) / (758,526), without duplicating the recovered glabella or including hair or brow pixels. |
| `layers/aging/aging_elder_male_neck.png` and `layers/aging/aging_elder_female_neck.png` | Corresponding Elder templates | Optional after garment tests, only if existing neck marks cannot be isolated safely. Use transparent 1254 RGBA in the exact shared registration, below the Male chin (626,899) or Female chin (627,894). Keep age pigment within the exposed-skin aperture and supply no base shadow, collar or fabric pixels. |

The validated facial foundation requires no additional source artwork. Elder production gameplay stays procedural until the full lifespan integration phase.
