# Lifespan web production release

Phase 12 enables the manifest-backed web renderer for all twelve anatomical IDs. The six age ranges and their boundaries come from `portraitAge()`.

| Stage | Ages | Production templates |
| --- | --- | --- |
| Infant | 0–2 | `infant-male`, `infant-female` |
| Child | 3–11 | `child-male`, `child-female` |
| Teen | 12–17 | `teen-male`, `teen-female` |
| Adult | 18–44 | `adult-male`, `adult-female` |
| Mature | 45–64 | `mature-male`, `mature-female` |
| Elder | 65+ | `elder-male`, `elder-female` |

The activation checks ran first against a build enabling Adult, Teen, Infant and Child. Production coverage for Mature and Elder uses the same renderer, catalog and required-layer resolution. Nonbinary characters use the intended complete procedural portrait.

## Gameplay portrait audit

| Surface | Identity and renderer source |
| --- | --- |
| Journal header, player profile, Saved Lives | The shared web `Portrait` resolves current or stored age, gender and visible Appearance. Saved Lives reads these values from the save. |
| Custom Life and Appearance editing | `PortraitEditor` renders the active age. Its separately labeled future-age preview uses Adult anatomy at age 24. An unsupported selected trait is retained. |
| Family tree, descendants, friends, partners, individual profiles | `playPages.tsx` uses `Portrait` through `PersonRow` or the relationship row and passes the selected person's age and Appearance. |
| School, university and workplace | `PersonRow` reads the stored contact, including teachers and alumni. |
| Dating, community and library events | `eventView.ts` supplies the selected contact or pending snapshot to `play.tsx`. Birth and death notices display age at the event. |
| Adoption shortlist and inspection | Both use the candidate's existing founder appearance and actual age in `Portrait`. |
| Personal Style, wardrobe, accessories and medical previews | The current character or patient supplies age and gender. Supported basic outfits use the labels for their fitted template. Ownership, medical and age gates stay in their existing gameplay actions. |

The direct `portraitSrc()` uses in the workbench are labeled procedural examples or intentional fallbacks. Ordinary gameplay composes through `web/portraits.tsx` and `web/avatarPng.tsx`. Reading an NPC for rendering leaves its stored Appearance and genetic provenance intact. Rejected search candidates can still be discarded. Cleanup preserves contacts referenced by a biological profile or recorded pregnancy.

## Assets, fallback and offline behavior

`webAvatarRuntimeFiles()` derives the production source map from the catalog. All 1,579 runtime paths decoded as RGBA PNGs with their declared dimensions. They include 1,105 palette derivatives and resolve to 1,552 distinct content hashes. Direct image URLs replace base64 avatar art in the initial JavaScript. The build audit matched the cached files by checksum and verified that 196 workbench and source PNGs were absent by both URL and content.

The compositor retains its existing order for age details, cropped neck anatomy, collars, open garments, tucked necklaces, makeup and freckles, facial hair, eyewear, jewelry, piercings, and clipped headwear. Each required asset and pigment pass is resolved before the PNG scene can be visible. Mounted scenes are keyed by template, frames, sources and clipping. On decode failure the complete procedural portrait remains available. Later mounts can reload a failed image.

The service worker caches the required application shell as one step, then attempts optional images in batches of twelve. One missing image leaves the installed shell usable. A failed optional portrait falls back offline while the missing PNG is unavailable. A successful online request restores it to the cache. When an image cannot decode, the page reports its URL to the worker for eviction if it belongs to the current manifest. Cache-read or cache-write failure permits online network rendering. A failed shell installation leaves the prior worker available during an upgrade. Versioned cleanup only removes old Mortal web cache names. Saved lives are in IndexedDB, outside the image cache.

## Profiling method

Run `npm run benchmark:web:avatars -- <build-directory>` against each immutable build. The benchmark uses Edge at 1180 × 920 and a fixed seed. The relationship directory displays 20, 50 or 100 fixture contacts plus the existing family rows. The larger cases include remembered contacts to respect the live-contact capacity. Each case uses a fresh browser context with the service worker blocked. The cold and reopened list runs wait for all portraits to settle and two paint frames. Warm reopening uses the same page. Age Up ends when the new age reaches IndexedDB. Scroll measures the slowest of 24 frame waits. Chromium's JS heap includes application state and excludes image and GPU memory. Canvas backing bytes are calculated from live pixel dimensions.

Public image loads are measured with Resource Timing. `HTMLImageElement.decode()` and Canvas `drawImage()` counts come from temporary instrumentation. The optimized build memoizes stable `Portrait` and layer props and shares in-flight hair image decode. It keeps a least-recently-used cache of at most 16 composed canvases and 16 MiB of RGBA backing pixels. The raster key includes source, frame and active pigment passes, while each view applies its own CSS clip. Mounted display canvases still retain full-size pixel data. The benchmark uses localhost without transport compression or device throttling, so timings characterize this environment.

## Measured build and gameplay costs

| Build | Build bytes | Offline precache bytes / entries | Emitted PNG bytes / files | Main JS / gzip |
| --- | ---: | ---: | ---: | ---: |
| Phase 11 Adult and Teen | 49,971,570 | 49,939,678 / 529 | 47,934,457 / 523 | 1,751.18 / 777.18 kB |
| All stages before optimization | 73,474,660 | 73,421,369 / 861 | 70,597,509 / 855 | 2,569.82 / 1,294.43 kB |
| All stages optimized | 73,144,559 | 73,051,906 / 1,560 | 71,684,712 / 1,553 | 900.84 / 292.99 kB |

The optimized asset URL chunk is 212.22 kB, or 25.01 kB gzip. The Vite large-chunk warning remains on the main application chunk. The final precache is 22.04 MiB larger than Phase 11. It includes the newly activated lifespan art. Emitted PNGs are content-deduplicated by the build.

| Contacts | Phase 11 cold / warm list (ms) | All stages before optimization (ms) | All stages optimized (ms) | Final PNG portraits / DOM nodes / canvases | Final cold / warm hair compositions |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 20 | 1,142 / 392 | 1,621 / 645 | 2,112 / 727 | 22 / 495 / 6 | 6 / 0 |
| 50 | 964 / 359 | 1,897 / 950 | 2,793 / 954 | 52 / 1,102 / 18 | 6 / 0 |
| 100 | 1,823 / 930 | 3,153 / 1,217 | 2,919 / 1,191 | 102 / 2,048 / 34 | 6 / 0 |

The all-stage build before optimization composed hair 6, 18 and 34 times on both cold and warm opens. At 100 contacts, decode calls fell from 989 to 901 cold and from 980 to 878 on reopen. The final cold case recorded 452 distinct network image loads and the warm reopen recorded none. Cold settling grew in the 20- and 50-contact cases alongside the higher external PNG request count. The 100-contact case settled slightly faster on both opens. Final cold app times across the three fixtures were 660, 344 and 321 ms. Warm app times were 173, 140 and 161 ms. Final Age Up to IndexedDB took 335, 414 and 190 ms. The slowest measured scroll frame per fixture was 87, 301 and 293 ms. These sequential measurements ran after the browser regression jobs completed. They are single samples and represent this fixture and host.

At 100 contacts, the mounted hair canvases accounted for 73,085,864 bytes of RGBA backing pixels. After leaving that view and collecting garbage, the JS heap read 6,347,972 bytes in the optimized build, compared with 7,366,516 before optimization. Chromium's native image memory was unavailable in this measurement. The cache cuts repeated composition while leaving display resolution intact. Large directories can still require significant browser image and canvas memory.

## Compatibility and remaining visual limits

All 24,000 binary V2 founder appearances resolved. The 12,000 Nonbinary V2 samples used the intended procedural path. Legacy defaults resolved in 8,281 of 24,000 evaluations. The targeted custom selections resolved in 47 of 72 evaluations. Across 2,000 binary samples from the five biological cohorts, 1,152 resolved as Infant, 1,698 as Child and Teen, and all 2,000 as Adult, Mature and Elder. The separate adoption cohort resolved all 74 binary samples at every stage. These are seeded catalog checks with separate denominators.

Sharp Eyes lacks fitted Infant artwork. Freckles can be unresolved in Infant, Child and Teen. A saved selection retains its requested ID through fallback. Infant’s approved outfit representation draws its charcoal crewneck for all existing basic indices. Female Ribbon Bow needs supported front hair. The full cross-product of paid equipment and cosmetics remains outside visual QA.

The Adult upper-body joins and Mature/Elder sharing retain the existing fitted geometry. The faint join on the darkest Black Halter tones and the narrow Hanni Layered Tee sleeve silhouette are inherited artwork limits. Elder level-4 detail is fitted for Tousled and Bob. Forehead and neck aging, thinning, gray beard and eyebrow artwork, additional gray hairstyles, and missing freckle or Infant eye assets remain optional visual work. [Mature wardrobe audit](MATURE-OUTFIT-AUDIT.md) · [Elder integration audit](ELDER-INTEGRATION-AUDIT.md).

## Release validation

### Unit, code and asset checks

- `npm test` passed all 375 tests with the existing bounded Node concurrency.
- `npm run typecheck`, `npm run lint` and `npm run build:web` completed.
- `npm run avatars:palettes -- --check` verified all 1,105 variants. `npm run avatars:coverage` regenerated the coverage table.
- `report-lifespan-readiness.mjs`, `report-npc-appearance-v2.mjs`, `report-genetic-inheritance.mjs` and `report-lifespan-production-readiness.mjs` completed against the current catalog. The production report also verified the build and precache inventory.

### Gameplay and offline browser checks

The production lifespan browser tested all ten combinations of the five birthdays (2→3, 11→12, 17→18, 44→45 and 64→65) and the two anatomical families using Age Up. Each passed portable export and import, profile checks, reload and offline rendering. Same-stage Elder birthdays, gray rank 4, dyed and Bald choices, Child Prescription Frames and Square Frames, and the Adult, Mature and Elder Blue Dress with an exposed necklace also passed. Representative live captures were reviewed at 144, 44 and 36 px.

An update from the Phase 11 worker removed its obsolete cache and kept the stored life byte for byte. Independent first-install tests blocked one PNG or served corrupt bytes. Both allowed a complete procedural portrait offline and recovered the PNG after an online reload. Separate unit fixtures exercised cache storage and write-quota failure. The workbench browser verified slow and corrupt PNG fallback and confirmed pixel-exact alpha and unmasked color preservation in the gray compositor.

`test:web:avatar-preview`, `test:web:avatar-game`, `test:web:teen-activation`, `test:web:personal-style`, `test:web:social`, `test:web:world`, `test:web:education`, `test:web:career`, and `test:web:library-property` passed. The historical V1 and V3 browser fixtures exclude lifespan-only records and modern lifestyle data that belonged to the omitted health records. The legacy decoder and genetic validation keep their original rules.

## Separate development save reset

The reset requires new explicit authorization and identification of the intended development profile or origin. Export the lives that should remain recoverable, verify the exports in an isolated context, and limit the authorized reset to that development storage. Then validate a fresh Random Life and Custom Life, NPC V2 founders, at least one recorded biological birth and one adoption, the five age boundaries, equipment, save export and restore, and an offline reload. Phase 12 verification uses disposable test origins and leaves live storage in place.

Reproduce the release inventory with `node scripts/report-lifespan-production-readiness.mjs`. Set `MORTAL_LIFESPAN_PERFORMANCE_DIR` to include the three benchmark JSON files in this report. Reproduce the production browser checks with `npm run test:web:lifespan` and optionally set `MORTAL_LIFESPAN_BASELINE_WEB` to the Phase 11 build to exercise the worker upgrade.
