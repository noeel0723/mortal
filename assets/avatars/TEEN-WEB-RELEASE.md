# Teen web release audit

Phase 4.14 enables `teen-male` and `teen-female` at ages 12–17 alongside `adult-male` and `adult-female` at ages 18–44. Actual eligibility comes from `webAvatarTemplateSupport`. [Catalog coverage](COVERAGE.md)

## Artwork and asset delivery

- Both Teen catalogs have a clean head, four eye shapes, three eyebrow shapes, four noses, four mouths, six skin tones, six eye colors, six hair colors, six backgrounds, and all five basic outfits with body and collar passes. The Male catalog has nine fitted hairstyles and Bald. The Female catalog has seven fitted styles and Bald.
- The Teen catalogs reach 362 distinct PNG paths, including 285 palette variants. The source list resolves only files reachable through the approved catalogs and their dependent layers. Vite includes small PNGs in the JavaScript and emits larger files separately. Completed references, original source garments, the avatar workbench, and unsupported future-stage assets stay outside the production precache.
- The release build precaches 529 files totaling 49,870,104 bytes. Baseline `ac5a6f7` precaches 301 files totaling 33,307,487 bytes. The change adds 228 files and 16,562,617 bytes, including an increase from 1,323,546 to 1,681,607 bytes in the uncompressed app entry chunk. Precache sizes are uncompressed on-disk bytes. The browser downloads image layers on demand during play and the service worker precaches the full release for offline use.

## Gameplay contexts and persistent identity

| Context | Portrait input and renderer |
| --- | --- |
| Header and My Profile | The active Character supplies age, gender and the stored Appearance. |
| Saved Lives | The list reads the stored portrait fields on demand. Records without a valid stored appearance show initials until the player saves the migrated life or imports it. |
| Parents, siblings, children, friends, dating and relationship details | Each portrait uses the displayed contact's own age, gender and Appearance. |
| School, university, workplace and community | Class, campus and coworker rows use the shared person row. Social profiles, adoption candidates and community events use the same portrait renderer. Menus that use an icon continue to use the existing icon. |
| Personal Style, hairstyle editor, salon and wardrobe | The previews use the current character's age and gender with the existing pending choice. Teen basic outfit names come from the fitted catalog. |

Rendering and Saved Lives portrait reads leave the save payload untouched. The existing NPC generation, `syncNpcs()`, save version, IndexedDB records, native SQLite, import/export, and historical migrations remain in the existing gameplay and storage paths. A layered portrait is visible only after all selected images decode. Unsupported choices, invalid frames, unavailable files, and failed decodes use the complete procedural portrait.

| Boundary | Compatible result |
| --- | --- |
| 2 → 3 | Infant procedural → Child procedural |
| 11 → 12 | Child procedural → Teen PNG |
| 17 → 18 | Teen PNG → Adult PNG |
| 44 → 45 | Adult PNG → Mature procedural |
| 64 → 65 | Mature procedural → Elder procedural |

Nonbinary characters and unsupported combinations use the procedural renderer for the current age. The deterministic sample uses the production resolver on 8,000 existing generator results. It finds 1,311 exact PNG matches, 1,329 approved substitutions, and 5,360 procedural portraits. The accepted coverage limitations are concentrated in unsupported hairstyles. Equipped accessories and purchased wardrobe items still require compatible artwork. [Compatibility matrix and fallback reasons](TEEN-VISUAL-COMPATIBILITY.md)

## Reproducing verification

1. Open `/avatar-preview.html` in the Vite dev server. Select each Teen template and **Complete Teen Avatar**. Use **1:1 pixels**, **Show anchors**, and **Show bounds**. Check all five outfits, Bald, fitted short and long styles, palette extremes, and the 144, 44 and 36 px views. The gameplay status identifies exact PNG, substituted PNG, and procedural fallback.
2. Run `npm run build:web` and `npm run test:web:teen-activation`. The production scenario uses a temporary HTTP server and fresh browser contexts. It exercises Age Up, Saved Lives, class and relationship portraits, wardrobe previews, legacy import, offline reload, and missing, corrupt, delayed, or rejected image decodes. Set `MORTAL_TEEN_SCREENSHOTS` to a writable directory to retain portrait screenshots.
3. For the actual service-worker update scenario, point `MORTAL_BASELINE_WEB` at a web build of `ac5a6f7`. The test installs the old worker, switches the same origin to the new build, waits for the new worker to activate, verifies retirement of the old cache, and checks that the existing save payload and revision still match.

The release run verified the worker upgrade, byte-identical save payload and revision, offline Teen and Adult portraits, and whole-portrait fallback while a layer was delayed or after it failed. The serial unit run passed 288 of 289 tests. The existing procedural hair assertion still reports 18 distinct silhouettes for 22 options.

In one local production run, the seven classroom portraits settled in 969 ms from navigation, including three PNG portraits. The measurement includes routing and local asset reads. Every visible PNG portrait still creates multiple image elements and decode readiness callbacks. Large NPC directories and cold precache installation remain areas to measure in the later optimization phase.

## Child Avatar System handoff

1. Supply transparent clean heads `references/male_child_base.png` and `references/female_child_base.png` and completed comparisons `references/male_child_reference.png` and `references/female_child_reference.png`. Use the existing 1254 × 1254 RGBA working canvas for modular sources and include a reference composition showing the intended proportions.
2. Measure the Child head silhouettes and register independent crown, temples, pupils, brows, eyewear bridge, nose, mouth, ears, chin, neck and collar landmarks. Label provisional points where the reference covers anatomy.
3. Supply aligned or independently recoverable Child facial artwork for the existing four eye IDs, three eyebrow IDs, four nose IDs and four mouth IDs. The assets need palette calibration and iris-only masks. Only reuse older-stage hair and closed garments after testing the fit against Child anatomy. Approve a Child-specific fit or request dedicated artwork where reuse fails.
4. Add Child-only development previews and composition tests for both templates. Validate palette variants, 1:1 and compact portraits, complete fallback, and the existing 2→3 and 11→12 boundaries. Move Child assets into the production list only after their own visual and runtime checks.
