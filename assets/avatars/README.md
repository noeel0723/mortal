# Avatar PNG templates

The four supplied adult PNGs under `references/` are the source of truth for adult artwork. The workbench displays the complete reference beside the composition. Game composition uses the clean heads. Keep the supplied files at their original sizes and preserve their alpha and pixel edges.

| File | Source pixels | PNG color | Alpha behavior | Bounds at alpha ≥ 128 |
| --- | --- | --- | --- | --- |
| `male_reference.png` | 1254 × 1254 | 8-bit RGBA | Zero, partial and opaque alpha | (181, 106) to (1073, 1253) |
| `female_reference.png` | 1200 × 1200 | 8-bit RGBA | Binary alpha, 0 or 255 | (190, 114) to (1014, 1199) |
| `male_adult_base.png` | 1254 × 1254 | 8-bit RGBA | Zero, partial and opaque alpha | (340, 195) to (911, 1088) |
| `female_adult_base.png` | 1254 × 1254 | 8-bit RGBA | Zero, partial and opaque alpha | (342, 193) to (911, 1091) |

None of these PNGs declares a physical DPI in a pHYs chunk. Both heads have visible stair steps of roughly 14–16 source pixels along their silhouettes, with smaller antialiasing transitions. The complete portraits show similar enlarged pixel clusters, with visibly smaller blocks in the 1200 px image. Use the source-pixel coordinates in the manifest for alignment. A single inferred sprite grid would move some edges off their original positions. Subtle alpha outside the visible silhouette is preserved. Threshold bounds above are inspection measurements and are never used to crop or render the files.

## Preview

Run `npm run web` and open `http://127.0.0.1:5173/avatar-preview.html`. Use **Gender**, **Age stage**, and **Representative age** to inspect the same appearance at stage boundaries. **Template** is a shortcut for a stage and gender. The workbench shows the exact template ID, registration status, and strict catalog compatibility. On a registered template, **Modular Appearance** exposes the selected components, palette swatches, and the procedural comparison for incompatible selections. Toggle layers and anchors or switch to 1:1 pixels for alignment. Full-size finished references are available in the development preview.

The Mature entries open age-55 Facial Calibration with shared Adult anatomy and a required, skin-aware aging PNG. Select **Mature Hairstyle Calibration** to inspect gray pigment and dye, or **Complete Mature Avatar** to combine the face and hair with five basic outfits per template, compatible purchased garments and accessories. The complete mode compares the same appearance on the Adult template, the original hair colors, or either completed reference. It also shows resolved requests and procedural fallback reasons. Compatible Mature appearances use the same assembly in web gameplay. See the [outfit and accessory audit](MATURE-OUTFIT-AUDIT.md), [technical validation and Elder handoff](MATURE-TECHNICAL-VALIDATION.md), [hairstyle audit](MATURE-HAIRSTYLE-AUDIT.md), [aging audit](MATURE-AGING-AUDIT.md) and [anatomy measurements](MATURE-ANATOMY-AUDIT.md).

The Elder entries open age-75 **Elder Facial Calibration**. **Complete Elder Avatar** adds the reviewed Mature hairstyles, five basic outfits per template, compatible purchased garments, accessories and facial hair. Select age, aging profile and dye to inspect the shared pigment ranks. Tousled and Bob add an Elder-only fourth-rank pass. Compare the same Appearance on Adult or Mature or against the original completed references. The diagnostic region and clean base modes remain available. Compatible Elder appearances use the same assembly in web gameplay. See the [integration audit](ELDER-INTEGRATION-AUDIT.md), [technical validation and cross-age handoff](ELDER-TECHNICAL-VALIDATION.md), [anatomy audit](ELDER-ANATOMY-AUDIT.md) and [aging audit](ELDER-AGING-AUDIT.md).

## Lifespan resolution

`src/portraits/portraitAge.ts` defines the age starts and representative workbench ages. The procedural and modular renderers use the same `portraitAge()`. The manifest can register `infant`, `child`, `teen`, `adult`, `mature`, and `elder` with `-male` or `-female`. A planned ID needs an independent template entry and appearance catalog before it can be enabled for web gameplay. [COVERAGE.md](COVERAGE.md) lists the currently registered templates, available choices, and missing artwork.

`resolvePlayableAvatar()` checks the exact template ID, catalog, renderer allowlist, and selected layers or palette files. Web gameplay and Custom Life use `resolveWebPortrait()` to render both templates across all six stages as PNGs. Unavailable choices on older saves receive a display-only adaptation from the current age template. Compatible features and palettes are retained where their layers are available. The saved Appearance and equipped item IDs stay intact.

The web renderer displays the composition once every layer decodes. On a failed request or an unavailable complete scene, it displays a bundled 120 px PNG derived from the same template's approved reference. This recovery image represents the stage and template. It uses the reference's styling. Rebuild the recovery assets with `node scripts/prepare-web-portrait-recovery.mjs` and verify them with `--check`. The workbench retains procedural imagery for catalog comparisons. See the [production release audit](LIFESPAN-PRODUCTION-RELEASE.md) for the earlier rollout.

The template resolver reads the character's saved `Appearance`. Skin, eyes, eyebrows, nose, mouth, hairstyle, dye, and equipment use the same IDs across age stages. Each template resolves those IDs against its anatomy and compatibility rules. The procedural renderer retains its existing graying and thinning behavior. Mature and Elder PNGs resolve template-owned aging overlays and hairstyle-specific gray pigment from the existing aging profile and dye state. Template and asset choices require no save fields.

Select **View → Cross-age comparison** to inspect one Appearance at all six representative ages. The cards show requested IDs, exact and substituted parts, Infant age representations, incompatibilities, required PNGs, and the full fallback when needed. The Stage workbench retains reference, alignment, and compact-size controls. `node scripts/report-lifespan-readiness.mjs` checks the shared inventory and compares the same generated looks before and after Phase 9. `--verify-build` also checks production and offline exclusions. See the [cross-age audit and NPC generation handoff](CROSS-AGE-COMPATIBILITY-AUDIT.md).

Fresh NPCs use `generateNpcAppearanceV2()` with their final age and gender. It queries the registered catalog and validates a complete scene through the shared resolver. Changing stages can advance an unsupported NPC hairstyle while preserving facial identity, hair color, dye, clothing and equipment. Legacy reconstruction retains its original generation path. [NPC Appearance V2 population audit](NPC-APPEARANCE-V2-AUDIT.md).

Web Custom Life, My Appearance, Personal Style, shops, accessories, and cosmetic previews use the current PNG catalog. New birth-time physical choices must fit all six stages. Active purchases and equipment use the character’s current template and outfit dependencies. The developer workbench still exposes legacy IDs and diagnostic fallback. [Final catalog cleanup audit](FINAL-CATALOG-CLEANUP-AUDIT.md).

New biological children, including random player starts, inherit phenotype from explicit birth records and receive independent V2 styling. Explicit player customization takes precedence. Phenotype provenance is optional in saves and separate from `Appearance`. Select **View → Inheritance diagnostics** to compare three siblings and inspect which traits came from each parent or an independent contribution. Run `node scripts/report-genetic-inheritance.mjs` for the reproducible cohort and compatibility report. [Genetic inheritance audit](GENETIC-INHERITANCE-AUDIT.md).

## Registering components

The shared manifest lives in `src/portraits/avatarManifest.ts`. Both adult templates have a 1254 × 1254 canvas. Coordinates start at the upper-left canvas corner and are expressed in source pixels. Left and right refer to the viewer. The base heads use a 1:1 frame, centered near x=626–627 without scaling or cropping. Crown, earlobe, chin, and collar points follow the clean heads. Brow, eye, glasses, nose, and mouth placements are working guides aligned from the complete reference portraits.

Keep supplied 8-bit RGBA PNGs under `assets/avatars/layers/<part>/` and use `layers/aligned/` for runtime derivatives. Preserve the supplied source files and existing adult paths. For new templates use `references/<male|female>_<stage>_base.png` for the clean head, `references/<male|female>_<stage>_reference.png` for the finished reference, and `<part>_<stage>_<male|female>_<appearance-id>.png` for layers. Use lowercase words separated by underscores and a 1254 × 1254 transparent source canvas. Register the actual canvas size and every measured anchor per template. A derivative may crop transparent padding when its recorded dimensions and pivot match the crop.

For each layer, register a stable ID, slot, compatible template IDs, pixel size, target anchor, and source pivot. Placement is the anchor minus the pivot times the optional scale. Use `origin` and pivot `[0, 0]` for artwork aligned to the full canvas. A shared file uses the same pivot against the anchor on each template and should be reviewed on each before adding compatibility. Matching canvas dimensions alone do not establish compatibility. Layers whose geometry only fits one template should list that template alone. A template can require a skin-palette `aging` layer immediately after the head. Use `node scripts/prepare-mature-aging.mjs` or `node scripts/prepare-elder-aging.mjs` to prepare that stage's overlays, then `npm run avatars:palettes` for the five additional tints of each. `node scripts/audit-elder-avatars.mjs --check --verify-build` checks the Elder source audit and production exclusions after building the web app.

`node scripts/prepare-elder-hair.mjs --check` verifies the two additive rank-4 pigment crops. `node scripts/report-elder-readiness.mjs` reports decoded runtime files, equipped fixtures and seeded Appearance coverage. Use `--inventory` for file sizes and `--verify-build` to verify production exclusions.

Map existing Appearance IDs to assets in the template’s `catalog`. See [COVERAGE.md](COVERAGE.md) for IDs and missing artwork. Slots live in `avatarComponentSlots` and paint order in `avatarSlots`. Group front and rear hair when both are required. Group an outfit and its collar if the collar overlaps the head or neck. Rear hair and clothes paint behind the head. The collar paints over the neck and eyewear paints beneath the front hair. A missing or incompatible selected group or failed PNG load sends the entire gameplay portrait to the procedural renderer. Keep the mapping absent until every required file is registered.

For colorable slots, record the palette family, the Appearance value that matches the source colors, and the variants. Hair, brows, and future facial hair use the shared hair ramps. Heads, noses, and mouths use the matching skin-tone transform. Add an iris mask for each eye artwork that marks the iris pigment in crop-local coordinates and protects the pupils, catchlights, sclera, and eyelids. When adding artwork with multiple materials, isolate the recolorable pixels before using the shared generators. Backgrounds use the same six colors as procedural portraits. A swatch never changes the frame, alpha, or any layer outside its palette family.

1. Run `node scripts/align-male-avatar-face.mjs` and `node scripts/align-male-avatar-bust.mjs` to regenerate the approved male derivatives when needed. Run `node scripts/align-male-avatar-pack.mjs` for the hairstyle pack, Sharp Eyes, and Blue Layers. Run `node scripts/align-male-facial-features.mjs` for the additional facial features, using the approved face and pack derivatives already in the checkout. Run `node scripts/align-male-wardrobe.mjs` for the remaining outfits, `node scripts/align-male-accessories.mjs` for headwear and glasses, and `node scripts/align-male-body-art.mjs` for jewelry, tattoos, piercings and makeup. Run `node scripts/align-female-avatar.mjs` for the female workbench prototype. The preparation scripts produce cropped frames for the manifest.
2. Run `npm run avatars:palettes` to generate palette PNGs and `npm run avatars:palettes -- --check` to verify pixels and reproducibility.
3. Run `npm run avatars:coverage` to refresh the catalog report.
4. With Vite running, run `npm run test:web:avatar-preview` and `npm run test:web:avatar-game`.

The web build collects each runtime file reached by the approved gameplay catalogs, including base heads, prepared layers, palette variants, and dependent garment passes. The service worker precaches the app shell and attempts the emitted images in bounded batches. Missing optional images can recover online and are cached for later offline use. Full reference portraits and uncropped clothing sources remain development assets. Each variant is a reusable layer. Saves store `Appearance` and, where known, optional physical provenance. Portraits are assembled from `Appearance` at render time. The procedural image cache holds up to 96 entries.

## Teen facial calibration

Both Teen templates use 1254 × 1254 canvases. The baseline contains 32 usable facial PNGs and two complete reference portraits. [The source audit](TEEN-FACIAL-AUDIT.md) records every filename, source alpha bounds at four thresholds, connected components, RGB characteristics, the prepared frame, and the exact source and destination attachment points. The preparation script validates dimensions and rejects duplicate files or unexpected Teen facial sources.

| Part | Each Teen template |
| --- | --- |
| Source head and finished reference | One clean head and one complete reference |
| Eyes | Almond, Round, Sharp, Soft |
| Eyebrows | Classic, Straight, Arched |
| Noses | Button, Straight, Wide, Upturned |
| Mouths | Natural, Smile, Full, Small |
| Prepared output | 16 aligned runtime PNGs, including the full-canvas cleaned head |
| Palettes | Six eye colors, six eyebrow colors via Hair color, six skin tones for head/nose/mouth, and six solid backgrounds |

### Inspect and reproduce

1. Run `node scripts/align-teen-facial-features.mjs` to rebuild layers, frame metadata, and the pixel audit. Add `--check` to verify their output.
2. Run `npm run avatars:palettes`, `npm run avatars:palettes -- --check`, and `npm run avatars:coverage`.
3. Open `/avatar-preview.html` in the running Vite project. In **Template**, select **Male teen** or **Female teen**, then **Facial Calibration**. A fresh template uses Almond/Amber, Classic/Copper, Button, Natural, and Skin tone 1 (Appearance value 0). The alternative **Clean Base Head** preset shows the underlying head.
4. Review at 1:1 source scale and in the 144 px, 44 px, and 36 px previews. Switch off anchors for a clean comparison. **Show bounds**, per-layer checkboxes, and **Reference overlay** make small offsets visible.

Sources, cleaned layer files, catalog registration, preview availability, and production eligibility are verified separately. Compatible binary appearances use the corresponding PNG anatomy at all six stages in web gameplay. A missing or unsupported component gives the character a complete procedural portrait for their age. Appearance IDs and save data are shared across ages.

### Calibrated coordinates

Coordinates use the upper-left origin and the viewer’s left/right. Measured landmarks follow the visible base or reference. Working guides are inferred where hair or clothing hides the attachment, and may be refined when the corresponding assets arrive.

| Landmark | Teen Male | Teen Female | Basis |
| --- | --- | --- | --- |
| Origin | 0, 0 | 0, 0 | Canvas |
| Crown | 627, 235 | 626, 245 | Visible clean scalp |
| Left brow | 529, 527 | 525, 524 | Classic source core and visible reference brow fragments |
| Right brow | 727, 527 | 730, 524 | Classic source core and visible reference brow fragments |
| Left pupil | 528, 587 | 525, 601 | Reference dark pupil sample |
| Right pupil | 728, 589 | 730, 602 | Reference dark pupil sample |
| Eyewear bridge | 628, 577 | 628, 591 | Working guide from pupil midpoint |
| Nose tip | 626, 697 | 626, 706 | Button tip shadow and reference centerline |
| Mouth center | 626, 750 | 626, 757 | Natural lip line |
| Left earlobe | 445, 710 | 449, 718 | Clean-head lower ear contour |
| Right earlobe | 806, 710 | 802, 718 | Clean-head lower ear contour |
| Chin | 626, 846 | 626, 846 | Chin-to-neck shadow |
| Neck | 627, 999 | 626, 999 | Lower clean-neck center; clothing attachment provisional |
| Left collar | 518, 911 | 532, 912 | Provisional around clean-neck flare |
| Right collar | 735, 911 | 721, 912 | Provisional around clean-neck flare |

### Source cleanup and limits

- Both clean heads retain their full canvas and original placement. Local alpha cleanup drops isolated soft artifacts outside the silhouette. The brows and several noses also had disconnected low-alpha pixels far beyond the visible feature. Crops preserve the intended artwork and its immediate edge alpha.
- Male Upturned Nose had 755,474 nonzero-alpha pixels across the full canvas. Anatomical isolation and removal of neutral background pixels left 624 in a 39 × 22 derivative. The original shading and the usable edge ramp remain in the prepared file.
- Female source **Straight** rises 23 px from the left outer endpoint to its top contour on the alpha-128 scan. Source **Arched** rises 13 px and uses a longer flat shelf. The workbench maps these files to **Arched** and **Straight**, respectively. Classic and the original filenames are preserved.
- No facial component was scaled. The four male eye assets share the same source pupil positions and receive the same independent translations, (−1, −1) and (+1, +1). The female eye assets already match their measured pupil coordinates. The spacing is 200 px for Teen Male and 205 px for Teen Female. The two Sharp sources each have exactly two connected eye components and preserve their corner sclera. Each shape has two Teen-specific iris windows with pigment gating, so the dark pupil, neutral highlights, and sclera keep their source colors.
- The nose variants align to the tip shadow, so the larger silhouettes extend upward by different amounts. Straight retains the original cross-shaped bridge. Round and Soft are easiest to distinguish at full size by the upper contour and lower white band. Their silhouettes are subtle at 44 px and 36 px.

## Teen hairstyle calibration

An Appearance hairstyle ID identifies the design across age stages. The catalog looks up its fitted front and rear layers for the exact template. The preparation script reuses the clean adult layers, reads their placement from the adult manifest, and anchors the new fit to the calibrated Teen crown. The observed differences in scalp width, temple shape, ear positions, and brow clearance give each style its own horizontal and vertical scales. Every paired pass uses the same transform. [The shared hair audit](TEEN-HAIRSTYLE-AUDIT.md) lists all 25 source layers, measured frames, transforms, and missing IDs.

- **Teen Male:** Tousled, Side Part, Buzz Cut, French Crop, Two Block, Taper Fade, Curtains, Low Fade, Mullet, and Bald.
- **Teen Female:** Bob, Ponytail, Short Wolf Cut, Bun, Braided Shaggy Bob, Butterfly Bob, Two-Tone Long Layers, and Bald.
- **Outfit-dependent:** Mullet, Ponytail, Short Wolf Cut, Braided Shaggy Bob, Butterfly Bob, and Two-Tone Long Layers. Their occlusion is recorded separately for each reviewed basic outfit. See the [visual compatibility matrix](TEEN-VISUAL-COMPATIBILITY.md).

The original art and adult frames stay in place. Teen passes are cropped derivatives in `layers/aligned/` with frame metadata in `src/portraits/teenHairstyleFrames.ts`. Copper uses the fitted raster. Five extra variants for each of the 25 passes retain the existing hair palette, including the two-tone streaks and the neutral Ponytail tie. Eyebrow color follows the same Appearance value. Bald uses an empty group and needs no PNG. IDs with missing artwork stay visible in the workbench diagnostics.

Tousled uses scale (0.96, 0.86) and Bob uses (0.94, 0.86), with the fitted crown offset 10 px upward for both. The prototype retains the adult Tousled’s long bangs and the adult Bob’s straighter fringe. Two-Tone Long Layers compresses above the cheeks and uses a shared lower scale below adult y680 so its cropped locks still reach the bottom of the portrait.

1. Run `node scripts/align-teen-hairstyles.mjs` to prepare both templates and regenerate the audit. Add `--check` to verify the outputs.
2. Run `npm run avatars:palettes`, `npm run avatars:palettes -- --check`, and `npm run avatars:coverage`.
3. In `/avatar-preview.html`, select either Teen template and **Hairstyle Calibration**. Use **Compare with adult source** to inspect the original adult placement, or use **Reference overlay** to compare against the supplied complete Teen reference. Toggle front and rear hair independently in **Layers** and inspect at 1:1, 144 px, 44 px, and 36 px. **Facial Calibration** remains available for a clean comparison.

## Complete Teen basic outfits

Both Teen templates use the existing basic outfit indices 0–4. The original prototypes are **Raglan Crewneck** and **Hanni Layered Tee**. The other four choices per template have their own fitted artwork. The workbench and web wardrobe show the age-specific names. The same Appearance index can use different artwork at another age. Purchased wardrobe choices remain separate and use the procedural portrait where unsupported.

The preparation script samples each original garment once with nearest-neighbor, using a fitted shoulder width, piecewise vertical registration and local shoulder lift. Both passes share the same transform. The garment body sits over rear hair and behind the head, while the front collar covers overlapping neck pixels. Indices 1–4 constrain the local neck flare to the opening traced from their own garment alpha. [The outfit audit](TEEN-OUTFIT-AUDIT.md) lists the 30 Adult source garments, the exact fits and the runtime frames.

1. Run `node scripts/align-teen-outfits.mjs` to regenerate both passes, the frames, and the audit. Add `--check` to verify every output. Update `npm run avatars:coverage` and `node scripts/report-teen-visual-compatibility.mjs` after catalog changes.
2. Open `/avatar-preview.html`, select a Teen template, then choose **Complete Teen Avatar**. The **Basic Outfits** selector, **Compare with source garment**, **Visual compatibility** table, and individual garment and hair pass toggles work alongside the reference, guides and 1:1, 144, 44 and 36 px previews.
3. Inspect the [compatibility report](TEEN-VISUAL-COMPATIBILITY.md) for the 90 reviewed hair/outfit pairs, age-specific substitutions and seeded Appearance coverage. Run `npm run build:web` followed by `npm run test:web:teen-activation` to verify gameplay and offline portraits. The [Teen release audit](TEEN-WEB-RELEASE.md) documents readiness and the requirements for Child assets.


## Complete Male Face preset

The preset is for adult male alignment in the development preview. It shows the base plus eyes, eyebrows, nose, and mouth alongside the original finished portrait. Select **Clean Base Head** to inspect the template alone. Each layer and each anchor marker has its own visibility control. The preview also renders the composition beside the reference at **144 px**, **44 px**, and **36 px**.

All four source components are 1254 × 1254, non-interlaced 8-bit RGBA with transparent surroundings. The files declare no physical DPI. The visible stepped contours typically hold at one x coordinate for 7–16 source rows, with a 23-row run on the outer left eyelid. Derivatives used by the renderer retain the same pixel density, with no scaling or recoloring. Visible bounds in the table use alpha ≥ 128. Coordinates and offsets refer to original source pixels, with left and right from the viewer’s perspective.

| Layer | Visible bounds in the source | Source attachment point | Aligned anchor | Translation Δx, Δy |
| --- | --- | --- | --- | --- |
| Left eye | (403,633)–(585,722) | (508,672), pupil | (526,618) | +18, −54 |
| Right eye | (669,633)–(850,722) | (745,672), pupil | (737,618) | −8, −54 |
| Left eyebrow | (433,626)–(583,656) | (508,641) | (516,560) | +8, −81 |
| Right eyebrow | (670,626)–(820,656) | (745,641) | (736,560) | −9, −81 |
| Nose | (609,679)–(644,704) | (627,692) | (626,730) | −1, +38 |
| Mouth | (574,751)–(679,773) | (627,762) | (626,793) | −1, +31 |

The pupil centers in the complete portrait are approximately (535,611) and (746,611). Registering the reference’s face center and chin to the clean head gives the aligned pupils above. Eye spacing is 211 px versus 237 px in the source cutout. Brows preserve their supplied color and curved shape. The unoccluded eyes and mouth retain their supplied widths, so they can look wider than the same features in the finished portrait with hair over the face.

Run `node scripts/align-male-avatar-face.mjs` to regenerate the four derivatives in `layers/aligned/`. The script copies connected source pixels at integer offsets and crops the transparent margins. It drops alpha-1 matte specks, including tiny red, green, and yellow edge fragments, and detached low-alpha debris. The committed derivatives omit 1,093 nonzero-alpha pixels from the eyes, 913 from the brows, and 146 from the nose. All 1,677 nonzero-alpha mouth pixels are retained. The four source PNGs remain the inputs.

The face-only preset remains available for alignment alongside the full avatar prototype.

## Child avatar calibration

The Child stage covers ages 3–11. In `/avatar-preview.html`, select **Male child** or **Female child** for the representative age of 7. **Clean Base Head** and **Facial Calibration** support anatomy guides and the adjustable completed reference overlay. Facial Calibration also supports all 15 fitted selections, shared palettes, component bounds, independent layer visibility, and **Compare with Teen source**. The composition can be checked at 1:1, 144, 44 and 36 px.

**Hairstyle Calibration** adds fitted hairstyles and Bald, with the same facial options, shared eyebrow and hair colors, and separate front and rear layer toggles. The **Hair comparison** control switches among the completed Child reference, prepared Adult source fit, and Teen source fit. Unsupported hairstyle IDs remain visible with compatibility diagnostics.

**Complete Child Avatar** adds five closed-neckline outfits per template. The body and front collar can be toggled independently. **Compare with source garment** shows the original Adult artwork. The review note records the selected hairstyle and basic outfit pair. Crop and Sweep on Child Male have reviewed substitutions. The compatibility table shows the requested choice, resolved selection, and any missing assets.

Run `node scripts/align-child-facial-features.mjs`, `node scripts/align-child-hairstyles.mjs`, or `node scripts/align-child-outfits.mjs` to regenerate the corresponding fitted assets and audit. Each supports `--check`. Face and hairstyle changes may require `npm run avatars:palettes`. Run `npm run avatars:coverage` after adding assets. See the [facial audit](CHILD-FACIAL-AUDIT.md), [hairstyle audit](CHILD-HAIRSTYLE-AUDIT.md), and [outfit audit](CHILD-OUTFIT-AUDIT.md) for the fitting records.

The manifest-backed production build includes Child PNGs for compatible appearances at ages 3–11. Run `node scripts/report-child-outfit-readiness.mjs` to audit installed PNGs and generated appearances with isolated renderer eligibility. The [Child technical validation](CHILD-TECHNICAL-VALIDATION.md) covers persisted identity at lifespan boundaries and the source artwork required for the Infant foundation.

## Infant avatar calibration

Select **Male infant** or **Female infant** in `/avatar-preview.html` to inspect the age-1 prototype. **Facial Calibration** starts with the original skin, Almond eyes in Amber, Classic eyebrows in Copper, Button Nose, and Natural Mouth. **Clean Base Head** exposes the independent anatomy. The completed reference and its adjustable overlay use the same 1254 px coordinate system. Use **Compare with Child fitting** to see the same appearance on Child anatomy. The workbench exposes all six palette values per family, 144/44/36 px samples, guides, bounds, and layer visibility.

Both Infant templates have 14 supported feature choices. Sharp Eyes are unresolved. The [Infant facial audit](INFANT-FACIAL-AUDIT.md) records the preserved source hashes, alpha cleanup, measured and provisional anchors, rejected fits, and exact layer dependencies.

**Hairstyle Calibration** adds Tousled, Crop, Sweep, and Bald on both templates. Tousled uses pigment isolated from the corresponding Infant reference. Crop and Sweep reuse fitted Adult artwork. The same hair color controls the eyebrows and hair layers. Use **Adult artwork comparison** for the prepared Adult artwork, or view the completed reference and variable-opacity overlay. The Female Tousled rear wisps can be toggled separately. See the [Infant hairstyle audit](INFANT-HAIRSTYLE-AUDIT.md) for source masks, fitting measurements, and the basic outfit requirements.

**Complete Infant Avatar** adds Charcoal Crewneck at basic index 0. Each template uses a separately fitted body and front collar recovered from its completed reference. The reference panel, overlay, anatomical guides, and layer toggles support collar and hair inspection. Indices 1–4 use that crewneck as an explicit Infant representation and keep their original saved index. Purchased wardrobe garments still require their own fit. The [Infant outfit audit](INFANT-OUTFIT-AUDIT.md) records the aperture, original silhouette, and per-hairstyle compatibility.

Run `node scripts/align-infant-facial-features.mjs`, `node scripts/align-infant-hairstyles.mjs`, `node scripts/align-infant-outfits.mjs`, `npm run avatars:palettes`, and `npm run avatars:coverage` to regenerate the Infant derivatives. Asset preparation and palette generation support `--check`. Infant gameplay at ages 0–2 uses the fitted PNGs for compatible appearances. Unsupported traits use the complete procedural portrait.

The [Infant technical validation](INFANT-TECHNICAL-VALIDATION.md) records the age 0–2 and age 2 → 3 fixtures, seeded compatibility results, visual limits, and Mature artwork requirements. Run `node scripts/report-infant-readiness.mjs` to reproduce the seeded and asset audit. Use `--inventory` to list every runtime PNG and `--verify-build` after `npm run build:web` to check the emitted production map and offline precache.

## Complete Male Avatar prototype

The development preview opens **Complete Male Avatar** for the male adult. **Complete Male Face** and **Clean Base Head** remain available. The two hair passes, suit body, collar, head, and existing face layers each have their own toggle. The side-by-side view uses the original reference and exposes 1:1, 144 px, 44 px, and 36 px views.

All three supplied sources are non-interlaced 8-bit RGBA, 1254 × 1254, with partial alpha at some edges. None declares a physical DPI. The original contours are built from enlarged pixel steps. Representative edges hold for 12–15 rows on the rear hair, 13–16 on the foreground hair, and 12–15 on the shoulders. Transparent areas carry faint matte specks. The preparation script keeps adjacent soft edges and clears detached fringe pixels with almost no opacity.

| Source | Visible bounds at alpha ≥ 128 | Alignment |
| --- | --- | --- |
| `hair_male_tousled_back.png` | (250,105)–(1009,934) | 100%, source origin retained |
| `hair_male_tousled_front.png` | (175,111)–(1086,858) | 83% nearest-neighbor, source origin maps to (102,12) |
| `outfit_male_basic_formal_suit.png` | (182,916)–(1073,1253) | 100%, translated (−8,0) |

The rear hair stays behind the head. The preparation cuts it off from y=824 and masks the portion inside the lower jaw silhouette from y=765. Side strands outside that silhouette remain. Foreground hair studies at 80%, 83%, and 85% were checked against the finished reference and the approved face. The 83% registration tracks the crown and temple contours and keeps both pupils visible under the bangs. The approved face layers, original base head, and anchors retain their original placement.

The outfit uses the existing neck and collar alignment. Its collar pass covers x=416–836 through y=1101, past the soft edge of the neck raster. The shoulders and remaining bust use the outfit pass behind the head. Every retained suit pixel belongs to a single pass, and both use the same 894 × 339 frame so their boundary stays aligned at smaller sizes. The generated layers are `hair_male_tousled_back.png`, `hair_male_tousled_front.png`, `outfit_male_formal_suit.png`, and `collar_male_formal_suit.png` under `layers/aligned/`. Run `node scripts/align-male-avatar-bust.mjs` to regenerate them.

The approved assets are active in gameplay for ages 18–44 when the selected appearance is covered. The original match uses skin and background index 0, Formal Suit, Copper Tousled hair, Almond Amber eyes, Classic brows, a Button nose, and a Natural mouth. The catalog also supports Bald using the clean head with no hair layers, all six palette values in each family, and all six background colors. The Complete Male Face and Avatar presets continue using the original colors for comparison.

## Adult male hairstyle pack

All 11 supplied pack PNGs are 1254 × 1254, non-interlaced 8-bit RGBA with no declared DPI. The enlarged pixel-art steps remain visible in the supplied edges, with partial-alpha transitions around strands and fades. The preparation keeps connected artwork and nearby soft edges, drops detached flecks, and uses nearest-neighbor sampling. The fade cleanup rejects pale skin-colored fragments in the lower temple regions so the original hair transparency reveals the selected head color.

Coordinates refer to the full source and destination canvas. Source bounds use alpha ≥ 128. The attachment can be a crown landmark or, for the rear Mullet, the top of the neck strands. Crop frames include the preserved soft edges and live in `src/portraits/malePackFrames.ts`.

| Source layer | Visible source bounds | Source → target attachment | Scale X × Y |
| --- | --- | --- | --- |
| Side Part front | (281,156)–(957,726) | (619,156) → (626,137) | .960 × .890 |
| Buzz Cut front | (351,187)–(902,598) | (626,187) → (626,182) | 1 × 1 |
| French Crop front | (347,186)–(905,616) | (626,186) → (626,178) | 1.018 × .960 |
| Two Block front | (219,108)–(1044,676) | (631,108) → (626,114) | .895 × .910 |
| Taper Fade front | (201,107)–(1047,715) | (624,107) → (626,105) | .890 × .880 |
| Curtains front | (228,111)–(1014,696) | (621,111) → (626,125) | .921 × .890 |
| Low Fade front | (266,121)–(988,639) | (627,121) → (626,134) | .930 × .960 |
| Mullet front | (253,113)–(1003,673) | (628,113) → (626,121) | .920 × .920 |
| Mullet rear | (348,624)–(897,951) | (623,624) → (626,618) | 1.070 × 1 |

Sharp Eyes shifts the left eye by (+17, −60) and the right eye by (−5, −62) to place the pupils at the existing adult male anchors. Its iris mask uses separate bounds for each eye and preserves dark pupils, eyelids, sclera, and bright catchlights. Blue Layers is outfit `1` and its source is `outfit_male_basic_blue_layers.png`. It uses 96.1% horizontal scaling about source x=627, aligned to x=626, and keeps its original vertical position. The collar pass covers x=416–836 through y=1101. Both clothing passes share the same crop to keep the seam aligned at small sizes.

The male catalog has nine hairstyles with artwork plus Bald. Copper for the new hairstyles and Amber for Sharp Eyes use the supplied source colors in the aligned derivatives. The remaining five colors are generated for each layer. Mullet reuses one hair color across both passes. Curtains and Middle Part retain separate IDs. The modular workbench groups hairstyles by the selected template's compatible PNG art.

## Adult male facial features

The 17 additional sources are 1254 × 1254, non-interlaced 8-bit RGBA with no declared DPI. The facial hair and noses use solid pixel blocks with binary alpha. The stubble includes distinct 6 px dots and the denser facial hair uses an approximately 8 px pixel step. The eyes, brows, mouth and freckles have soft alpha and contain occasional detached matte flecks. Round and Soft source filenames use a single `.png` extension. Facial hair sources retain the `facial_hair_male_` prefix under `layers/facial-hair/`.

Source bounds below use alpha ≥ 128 on the full canvas. Scales are X × Y. The preparation copies original RGBA values with nearest-neighbor sampling, removes alpha-1 matte and isolated weak specks, and preserves the small intentional freckle and stubble marks. The manifest gets the cropped output frames from `src/portraits/maleFacialFrames.ts`.

| Feature | Visible source bounds | Source → target attachment | Scale |
| --- | --- | --- | --- |
| Round eyes | (405,622)–(848,729) | (513,674) → (526,618), (741,674) → (737,618) | X 1, Y .74 above the pupil and .94 below |
| Soft eyes | (408,641)–(845,717) | (511,676) → (526,618), (743,676) → (737,618) | 1 × 1 |
| Arched brows | (423,625)–(830,662) | (505,644) → (516,560), (749,644) → (736,560) | 1 × 1 |
| Straight brows | (426,635)–(827,663) | (507,649) → (516,560), (747,649) → (736,560) | 1 × 1 |
| Straight nose | (614,702)–(637,757) | (626,750) → (626,730) | 1 × .85 |
| Wide nose | (598,714)–(653,745) | (626,731) → (626,730) | 1 × 1 |
| Upturned nose | (606,718)–(645,741) | (626,730) → (626,730) | 1 × 1 |
| Smile | (564,942)–(687,973) | (626,958) → (626,793) | 1 × .88 |
| Full mouth | (538,797)–(713,856) | (626,827) → (626,793) | .77 × .69 |
| Small mouth | (587,781)–(666,795) | (626,788) → (626,793) | 1 × 1 |
| Light Stubble | (446,709)–(805,888) | (626,899) → (626,896) | 1 × 1 |
| Heavy Stubble | (422,631)–(829,894) | (626,899) → (626,898) | .98 × .97 |
| Mustache | (546,745)–(705,776) | (626,793) → (626,789) | 1 × 1 |
| Goatee | (546,745)–(705,904) | (626,899) → (626,897) | .95 × 1 |
| Short Beard | (418,617)–(833,912) | (626,899) → (626,896) | .99 × .93 |
| Full Beard | (402,601)–(849,960) | (626,899) → (626,899) | .96 × .91 |
| Freckles | (381,664)–(875,792) | (627,700) → (626,681) | .91 × .70 |

Round has a separate upper fit to leave clearance beneath Classic, Straight, and Arched eyebrows. Round and Soft each use a row-by-row iris contour in `scripts/lib/male-eye-layout.mjs`. Pigment matching keeps the original dark pupils, white reflections, sclera, and outlines. Amber uses the prepared source pixels. The palette generator makes the other five colors without changing alpha.

The beard crops keep facial hair clear of the upper outer cheeks and preserve exposed eye, nose, and lip pixels for every supported shape. Full Beard keeps the lower silhouette past the chin. All other beards and freckles follow the opaque base-head contour. Eyebrows and facial hair follow the hair palette. Noses and mouths follow the base skin family. Freckle pigment scales with that skin family while retaining its original alpha. Clean Shaven and Freckles None leave their slots empty. All choices use the existing Appearance IDs and the same resolver for previews, gameplay and saves.

## Adult male Wardrobe

The 16 outfit sources are 1254 × 1254, 8-bit RGBA with no declared DPI. The garments use enlarged pixel steps across their seams, stitching, cuffs and logos. All sources include partial alpha at the artwork edge and faint isolated matte pixels elsewhere on the canvas. The preparation samples with nearest-neighbor interpolation and retains the fabric connected to the torso together with its soft edge. It crops at the existing portrait hem, keeping the recognizable upper-body artwork.

Formal Suit and Blue Layers keep the approved runtime IDs, positions and derivatives. The 14 remaining garments use source x=627 aligned to x=626. Each fitting uses its own neckline y anchor and X/Y scale. The cropped frames in `src/portraits/maleWardrobeFrames.ts` store the actual runtime placement. The body paints behind the head and the front collar paints below the jaw. A shared crop and exclusive alpha ownership keep the two passes aligned. On closed or deeper openings the front pass follows the rise of the collar toward the sides.

| Appearance key | Display name | Source suffix after `outfit_male_` | Source y → target y | X × Y |
| --- | --- | --- | --- | --- |
| `0` | Formal Suit | `basic_formal_suit` | Approved registration | 1 × 1 |
| `1` | Blue Layers | `basic_blue_layers` | Approved registration | .961 × 1 |
| `2` | Casual Tee | `basic_casual_tee` | 913 → 1016 | .84 × .89 |
| `3` | Denim Jacket | `basic_denim_jacket` | 905 → 1010 | .93 × .91 |
| `4` | Hoodie | `basic_hoodie` | 898 → 1032 | .83 × .81 |
| `casual-tee` | Charcoal Raglan Tee | `wardrobe_casual_tee` | 822 → 1026 | .80 × .84 |
| `ferrari-jacket` | Ferrari Racing Jacket | `wardrobe_ferrari_jacket` | 686 → 954 | .99 × .79 |
| `itadori-hoodie` | Itadori Hoodie | `wardrobe_itadori_hoodie` | 1002 → 1033 | .94 × .89 |
| `jester-hoodie` | Jester Hoodie | `wardrobe_jester_hoodie` | 960 → 1036 | .82 × .78 |
| `korean-tshirt` | Korean Striped Shirt & Tie | `wardrobe_korean_tshirt` | 925 → 1000 | .90 × .90 |
| `leather-jacket` | Black Leather Jacket | `wardrobe_leather_jacket` | 1027 → 1034 | .95 × .98 |
| `manchester-united` | Manchester United Jersey | `wardrobe_manchester_united` | 971 → 998 | .94 × .94 |
| `spidey-hoodie` | Spidey Hoodie | `wardrobe_spidey_hoodie` | 872 → 978 | .92 × .91 |
| `spidey-shirt` | Spidey Shirt | `wardrobe_spidey_shirt` | 1022 → 1028 | .96 × .99 |
| `white-hoodie` | White Graphic Hoodie | `wardrobe_white_hoodie` | 930 → 1035 | .91 × .91 |
| `white-sweatshirt` | White Quarter-Zip Sweatshirt | `wardrobe_white_sweatshirt` | 784 → 974 | .95 × .86 |

The Korean shirt, Ferrari jacket, and white quarter-zip use separate collar landmarks measured on the fitted garment. On the approved head, the neck spans x=497–754 from y=850 through y=960, then flares to x=479–774 at y=980. The chin reaches about y=899 and its underside shadow ends near y=929. Formal Suit and Blue Layers reach the sides of the neck around y=916–924. The custom fits match those side contact points while allowing each garment its own center opening.

| Outfit | Original issue | Refit |
| --- | --- | --- |
| Korean Striped Shirt & Tie | The folded collar met the neck too far inboard and left a deep gap above the tie. | The leaves meet both neck edges. The center rim and tie knot rise together to about y=951. The adjustment fades out by y=1112. |
| Ferrari Racing Jacket | The standing collar sat inside the neck outline and only met its edges lower down. | The collar wraps around both sides with its zipper centered at y=934 along the upper rim. The adjustment fades out by y=1010, above the chest patches. |
| White Quarter-Zip Sweatshirt | The upright ends sat inside the sides of the neck and left a stepped transition into the shoulders. | The ends reach the neck edges and the opening rolls down to y=943 at the gold zipper. The adjustment fades out by y=1080. |

The script samples both passes from the original garment using nearest-neighbor sampling. An individual upper and lower contour assigns each visible pixel to one pass. Rear tips stay behind the neck while the front rim covers the lower outlines. Transparent source pixels form the opening. The other thirteen outfits retain their previous derivatives.

The Spidey shirt starts lower and retains its neckline and chest pattern. The Basic, Itadori and Jester hoods are fitted open behind the head with their front folds across the lower neck. A hood worn over the head would require a separate compatible headwear asset. Outfit colors are fixed artwork.

The workbench separates Basic Outfits from Wardrobe Items and can show both directly. The game stores the selected basic index independently, checks ownership before equipping, and restores the same basic outfit when the wardrobe item is removed. The existing wardrobe IDs and default outfit labels for other portrait templates are preserved. The procedural renderer uses the existing clothing shapes when any selected PNG is unavailable.

## Adult male headwear and glasses

The 18 originals are 1254 × 1254, 8-bit RGBA. The first 13 layers use connected-art cleanup before fitting. The five smaller glasses ship with clean transparent surroundings, so their full source alpha is retained. The table lists the fitted attachment points and visible source bounds, measured at alpha ≥128 for the original group and ≥96 for the new glasses. The renderer uses the cropped frame relative to the adult male crown (626, 195) or eyewear bridge (632, 609).

| Appearance ID | Source suffix after `headwear_male_` or `eyewear_male_` | Source bounds | Attachment from → to | X × Y |
| --- | --- | --- | --- | --- |
| Black Cap | `basic_black_cap` | (195,189)–(1057,890) | (626,806) → (626,487) | .80 × .60 |
| White Cap | `basic_white_cap` | (172,193)–(1082,969) | (626,860) → (626,485) | .76 × .59 |
| New Era Cap | `basic_newera` | (164,194)–(1088,1057) | (626,948) → (626,490) | .73 × .55 |
| Fedora | `basic_fedora` | (57,250)–(1195,948) | (626,948) → (626,500) | .78 × .48 |
| `ducati-cap` | `wardrobe_ducati` | (170,171)–(1084,988) | (626,891) → (626,483) | .755 × .57 |
| `ferrari-racing-cap` | `wardrobe_ferrari` | (204,175)–(1049,946) | (626,864) → (626,486) | .785 × .58 |
| `monsters-university-cap` | `wardrobe_monster_university` | (167,185)–(1080,963) | (626,844) → (626,485) | .76 × .59 |
| `mugiwara-straw-hat` | `wardrobe_mugiwara` | (16,160)–(1237,846) | (626,846) → (626,488) | .77 × .52 |
| `nba-snapback` | `wardrobe_nba` | (266,260)–(987,902) | (626,902) → (626,505) | .91 × .64 |
| `spidey-cap` | `wardrobe_spidey` | (165,145)–(1087,1075) | (626,1075) → (626,504) | .73 × .46 |
| Cat-Eye Frames | `basic_cat_eye` | (77,495)–(1176,867) | (626,609) → (632,609) | .413 × .37 |
| Square Frames | `basic_square_frames` | (83,521)–(1170,888) | (626,622) → (632,609) | .419 × .37 |
| Tony Stark Glasses | `basic_tony_stark` | (77,493)–(1176,866) | (626,616) → (632,609) | .406 × .36 |
| Round Frames | `basic_round_frames` | (371,522)–(892,701) | (632,605) → (632,609) | .86 × .88 |
| Aviators | `basic_aviators` | (371,528)–(892,707) | (632,606) → (632,609) | .84 × .90 |
| Prescription Frames | `basic_prescription` | (371,546)–(892,689) | (632,607) → (632,609) | .85 × .91 |
| `tide-frames` | `wardrobe_tide_frames` | (365,552)–(898,695) | (632,611) → (632,609) | .84 × .91 |
| `dusk-frames` | `wardrobe_dusk_shades` | (371,534)–(892,689) | (632,606) → (632,609) | .83 × .90 |

The fitted alpha silhouette of each hat defines horizontal regions with a first visible hair row. The scene intersects these bands with both hair layers and preserves strands below the brim. Web draws a CSS polygon on each existing hair image. Native crops the same image to the corresponding rectangles. Hair choice and palettes stay intact, and the Fedora and straw hat use a single brim pass. The clear Cat-Eye and Square lenses expose the underlying eyes. Tony Stark retains the supplied near-opaque blue tint and reflections.

Use **Modular Appearance → Headwear** to compare Basic Headwear and Wardrobe Headwear. Toggle the headwear layer to compare masked and uncovered hair. The shop checks ownership in gameplay. The Ferrari Racing Cap is separate from the legacy Ferrari Edition Cap. The Round, Prescription, and Tide lenses have transparent centers. Aviators keep opaque green lenses. Dusk Shades keep their purple partial alpha and original reflections. Prescription eligibility and lens effects remain in the optometrist flow.

## Adult male jewelry, body art, and makeup

The 11 supplied sources use 1254 × 1254 RGBA canvases. Preparation crops their transparent margins and preserves detached details. Source paths and placement frames are registered under the existing Appearance IDs.

| Appearance ID | Source filename | Placement |
| --- | --- | --- |
| `seed-earclips` | `jewelry_male_amber_ear_clips.png` | Left (418, 705) and right (834, 705) lobes |
| `kite-earclips` | `jewelry_male_kite_ear_clips.png` | Same bilateral lobe placement |
| `moon-chain` | `jewelry_male_moon_pendant.png` | Shifted 4 px down to follow the neck |
| `woven-chain` | `jewelry_male_woven_cord.png` | Shifted 2 px down to meet the neck |
| `sprig` | `tattoo_male_fern_sprig.png` | Left neck. Shifted 10 px left and 3 px down |
| `comet` | `tattoo_male_tiny_comet.png` | Upper right neck beneath the jaw |
| `waves` | `tattoo_male_harbor_waves.png` | Central base of the neck |
| `stud` | `piercing_male_silver_stud.png` | Right lobe at (834, 705) |
| `ring` | `piercing_male_copper_ring.png` | Right lobe. Shifted 4 px down with the hoop opening retained |
| `gem` | `piercing_male_blue_gem.png` | Upper outer right ear at (882, 620) |
| `On` | `makeup_male_natural.png` | Two cheek regions. Maximum alpha reduced from 31 to 22 and chroma softened |

The workbench swaps earrings and piercings when a developer selects one of the two. Gameplay keeps using ownership and body-art validation. Foreground hair covers the jewelry wherever their pixels overlap. Tattoo and cheek alpha follow the head silhouette and blend over all six skin tones. Makeup sits under freckles and facial hair, and turning it off removes only its own layer.

Tattoo goes above the head and below the front collar. Necklaces have an open pass for tees and jerseys, plus a tucked pass cropped to the skin silhouette and layered below the front collar for other garments. Raised collars can completely cover the ink or chain. Those choices still resolve as supported PNG attire. Outfit geometry remains in the existing body and collar assets.

## Legacy choices and NPC appearance

The coverage report identifies legacy hair, outfits, and hats without a strict catalog mapping. Custom Life shows modular PNGs for the birth and adult previews and retains the selected IDs as the player ages.

`generateAppearance()` retains the original hairstyle pool for legacy reconstruction. V2 contacts use their age-specific style pools. New web lives offer Female and Male, and the existing compatibility handling still loads legacy records.

## Adult female workbench prototype

The Female adult template opens **Complete Female Avatar**. **Complete Female Face** uses the base head and four facial layers. **Modular Appearance** opens with the Copper Bob, Almond Amber eyes, Basic Formal Suit, Skin tone 1 and the Warm sand background. **Clean Base Head** isolates the template. The reference is a 1200 px PNG, displayed at the same width as the composition, including the 1254 px inspection mode.

All seven source files are 1254 × 1254, 8-bit RGBA. The table records visible source bounds at alpha ≥128. The aligned crop frames are generated in `src/portraits/femaleAvatarFrames.ts`.

| Source filename | Source bounds | Fitting |
| --- | --- | --- |
| `eyes_female_almond_amber.png` | (402,576)–(852,666) | Source pupils at x=493 and x=761 retain the approved 1.07 × 1.10 per-eye scale. Each fitted eye translates 7 px inward to (500,615) and (754,615). |
| `eyebrows_female_classic.png` | (438,508)–(817,542) | Original placement and brow shape. Guides at (497,526) and (758,526) mark the opaque-pixel centers. Foreground Bob bangs can cover the upper edges. |
| `nose_female_button.png` | (606,713)–(647,736) | Original placement and partial alpha. |
| `mouth_female_natural.png` | (582,783)–(671,806) | Original placement and partial alpha. |
| `hair_female_bob_front.png` | (266,121)–(987,996) | Original crown, side locks, and bangs. |
| `hair_female_bob_back.png` | (386,620)–(867,901) | Original smaller inner-hair silhouette behind the head. |
| `outfit_female_basic_formal_suit.png` | (198,942)–(1054,1253) | A local vertical fit lifts the collar sides by up to 6 px and lowers the tie join by up to 7 px. Body and collar have disjoint alpha and a shared crop. |

The female neck spans about 220 pixels near the collar anchor. The front pass follows the collar around its sides and the shoulder flare. The suit keeps its source shoulder width and reaches the bottom row. Neutral features, lashes, and hair edges follow the individual component sources, whose linework differs slightly from the finished reference.

The reference pupil spacing is about 254 px after scaling the 1200 px reference to the 1254 px workbench. The fitting study compared 254, 246, and 242 px against the previous 268 px. At canvas row y=700 the visible cheek skin measures about 458 px in the workbench and 440 px in the reference. The chosen 254 px spacing matches the measured pupil separation while retaining the supplied head and the approved 160 × 100 px eye footprints.

The same palette ramps produce 35 female derivatives. Bob front, Bob back, and Classic Eyebrows share the six hair colors. A dedicated female iris mask uses nine authored iris pigment colors and bilateral bounds. The pale amber band along the lower iris follows the selected eye color. The pupil, neutral reflections, sclera, lid tint, and lashes keep their source RGB values. The female head midtone is approximately (246,195,160), close to the existing light calibration, so its Button Nose and Natural Mouth use the existing skin transform. The Formal Suit retains its fixed colors.

## Adult female hair, face, and accessories

Run `node scripts/align-female-avatar.mjs` followed by `node scripts/align-female-catalog.mjs`, `npm run avatars:palettes`, and `npm run avatars:coverage`. The catalog script reads the 34 original 1254 × 1254, 8-bit RGBA sources and refits 28 existing designs from their approved male aligned layers. It writes 62 cropped layers, four additional tucked necklace passes, and position metadata in `src/portraits/femaleCatalogFrames.ts`. Source mappings and palette coverage are in [COVERAGE.md](COVERAGE.md) and the manifest. The original PNGs and the approved Bob, female base and Formal Suit keep their existing geometry.

| Component | Female fitting |
| --- | --- |
| Hair | Ponytail, Short Wolf Cut, Natural Messy Bun (`Bun`), Braided Shaggy Bob, Butterfly Bob, and Two-Tone Long Layers retain their authored 1:1 front and back positions. Bob and Bald remain available. |
| Eyes and brows | Sharp, Round, and Soft retain their source size. The right eye shifts 1 px right and both eyes shift 2 px down to the 254 px pupil spacing. Straight and Arched retain their authored positions above the eyes. Each eye shape has its own iris region and the authored highlight pixels remain fixed. |
| Noses | Straight is compressed vertically to 72% around its tip. Wide shifts up 4 px and Upturned down 3 px. Local color isolation removes neutral fringe while retaining warm shading. |
| Mouths | Small shifts up 9 px and Smile up 27 px. Full uses a local 90% × 73% fit around the lip center. Its original 2.1 MB canvas contains a widespread neutral semitransparent matte. The derivative keeps the warm lip pigment inside the lip bounds. |
| Headwear | The French Beret uses a 92% × 58% raster fit and below-brim hair clipping. Ribbon Headband uses a 79% × 46% fit. Ribbon Bow uses a 30% fit and per-hairstyle placement. Both ribbons retain the full hair silhouette. The ten refitted crown hats use female-specific brim bands. |
| Eyewear | Oval Gold uses a 57% fit. Rose Clear uses a 58% × 49% fit. Their bridge and clear apertures follow the female pupils. The eight reused frames scale horizontally by 120% and vertically by 94% around the female bridge. |
| Jewelry and body art | Pearls and stars follow the earlobes and sit behind the foreground hair. Chains use a skin-bounded tucked pass for the Formal Suit. Tattoo pigment is clipped to the head and neck silhouette and drawn below the collar. Refit piercings share the ear slot and preserve the existing exclusion with earrings. |
| Freckles and makeup | Disconnected freckles use skin-dependent pigment. The natural blush uses 56% of its original alpha and stays on skin. Both layers can be toggled independently. |

The pack adds 120 palette PNGs. Two-Tone Long Layers uses the six authored secondary pigments as a separate mask in both hair passes. Copper retains the source colors. Ink and Plum pair with Ash, Chestnut with Honey, Honey with Chestnut, and Ash with Ink. The existing Ponytail tie pixels retain their original color in every variant. Freckles, noses and mouths use all six skin tones and both cheek and nose shading remain visible through the makeup pass.

The preview exposes all 28 reused designs. The suit naturally covers low necklaces and some neck tattoos. Six legacy headwear choices, facial hair, and legacy hairstyle choices without fitted female artwork show Missing PNG. Procedural hair uses existing silhouette fallbacks, and decorative ribbons leave the fallback hair unchanged.

## Adult female wardrobe and body fitting

Run `node scripts/align-female-upper-body.mjs`, `node scripts/align-female-wardrobe.mjs`, `npm run avatars:palettes`, then `npm run avatars:coverage`. Both preparation scripts write cropped derivatives and measured frame metadata. They use 1254 × 1254 RGBA originals and retain the source files. The approved Formal Suit uses its existing derivatives.

| Choice | Garment | Upper body | Fit |
| --- | --- | --- | --- |
| `0` | Formal Suit | Closed | Approved separate body and collar. |
| `1` | Ribbon Blouse | Closed | Keeps the ribbon and collar in front of the neck. |
| `2` | Half-Zip | Closed | Raises the blue and cream collar 3 px at the tips. |
| `3` | Hanni Layered Tee | Closed | Uses 69% width and separate neckline and print landmarks. The blue sleeve layer remains visible at the frame edge. |
| `4` | Cherry Tank Top | Open | Lowers the strap tips 15 px to rest on the shoulders. |
| `female-bape-hoodie` | BAPE Hoodie | Closed | Retains the two collar sides, zipper, and front details. |
| `female-blue-dress` | Blue Dress | Open | Lowers strap tips 21 px and limits skin near the sheer sleeve silhouette. |
| `female-formal-shirt` | Formal Shirt & Tie | Closed | Places the folded collar above the original neck. |
| `female-black-halter` | Black Halter | Open | Moves the strap tips from y=326 to y=943. A local width fit brings the straps onto the neck and preserves the V opening. |
| `female-fur-hoodie` | Fur Collar Hoodie | Closed | Reframes the collar from y=473 to y=915 at 87% width. The column trace lifts the dark front rim to y=946 near the neck sides and y=988 in the center. The cream rear tips stay behind the neck. |
| `female-newjeans-jersey` | NewJeans Jersey | Closed | Preserves the dark neckline and logo. |
| `female-off-shoulder` | Black Off-Shoulder | Open | Widens the garment 10% and raises its top 10 px. |
| `female-sailor-tee` | Striped Sailor Tee | Closed | Preserves the layered collar, tie, and stripes. |
| `female-sports-bra` | Sports Bra | Open | Lowers the strap tips 17 px onto the torso and fits the lower edge into the portrait crop. |

The body joins the original head at y=930. The first body row shares the head's color and outline along the roughly 220 px neck. The next 38 rows transition into the calibrated shoulder and collarbone artwork. Below the transition, aligned row y samples source row y−30 at its authored width. At the bottom the opaque silhouette spans x=276–978. Each open garment has its own skin aperture. The four sleeveless fits retain the arms through the bottom of the portrait, while the Blue Dress aperture turns inward at the sleeve join around y=1111–1124 to keep skin underneath the fabric. The five generated body variants use the head's skin palette transformation. In open outfits fabric renders over exposed-skin tattoos. The halter covers tucked jewelry, while low necklines allow chains and pendants to lie over skin or fabric. Closed outfits keep their original head and neck silhouette and use the front collar to cover skin and tucked jewelry.

The male Leather Jacket uses its own traced front fold in the existing male wardrobe pipeline. The fold begins around y=912 at the sides of the measured neck, then follows the V to the original zipper meeting point at y=1034. The local fit leaves the upper rear tips behind the neck and preserves the body and zipper below the fitting window.

The web game uses adult female anatomy for ages 18–44. The Wardrobe shows the five basic options and the nine paid female choices, alongside already-owned clothing. The shared web portrait policy also covers legacy combinations and failed image loads. Existing lives retain their selected IDs and ownership. The outfit decides whether to load `upperBody`, so the save format needs no new field.
