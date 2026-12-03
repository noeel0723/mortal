# PNG-first web appearance catalog

Phase 12.1 uses the active manifest, approved visual rules, and actual runtime paths. A renderability check uses the full proposed Appearance, including hair color and aging, headdress fit, piercing and earwear, and garment aperture, collar, and upper-body requirements. The web simulation applies the same check before committing changes. Existing pricing, age, health, ownership, and prescription checks continue to apply.

## Retired choices

| Group | IDs without usable PNG representation on any production template |
| --- | --- |
| Hairstyles | `Long`, `Tied`, `Curly Hair`, `Pompadour`, `Long Layers`, `Braided Hair`, `Shaved` |
| Headwear | `Ferrari Edition Cap`, `Knit Beanie`, `Bucket Hat`, `Sun Hat`, `rain-crown`, `lookout-hat` |
| Purchased garments | `canvas-crew`, `harbor-suit`, `track-zip`, `night-pass`, `shop-coat`, `festival-wrap`, `velvet-collar` |

The IDs remain valid in portable saves and diagnostic previews. Equipped legacy items can be removed, and owned incompatible items remain listed with their ownership and current fit status. Characters whose legacy selections prevent a complete PNG can adjust compatible traits incrementally. Their renderer continues using the complete procedural portrait until it has every required layer.

## Active selections

- Older Male templates have Tousled, Side Part, Buzz Cut, French Crop, Two Block, Taper Fade, Curtains, Low Fade, Mullet, and Bald. Older Female templates have Bob, Ponytail, Short Wolf Cut, Bun, Braided Shaggy Bob, Butterfly Bob, Two-Tone Long Layers, and Bald.
- Infant templates have Crop, Sweep, Tousled, and Bald. Applicable legacy Crop, Sweep, Middle Part, and Wavy Hair substitutions remain resolvable. Menus show the exact choice once in its destination template. Infant basic outfit 0 appears as the single garment, with indices 1–4 still recognized as age representations for existing selections.
- All 20 fitted purchased garment IDs remain available on compatible templates. Male fits include `casual-tee`, `ferrari-jacket`, `itadori-hoodie`, `jester-hoodie`, `korean-tshirt`, `leather-jacket`, `manchester-united`, `spidey-hoodie`, `spidey-shirt`, `white-hoodie`, and `white-sweatshirt`. Female fits include `female-bape-hoodie`, `female-blue-dress`, `female-formal-shirt`, `female-black-halter`, `female-fur-hoodie`, `female-newjeans-jersey`, `female-off-shoulder`, `female-sailor-tee`, and `female-sports-bra`.
- All six skin tones, iris and hair palettes, and backgrounds remain available to the renderer. Birth-time traits use the corresponding family’s shared physical pool. Eyes offer Almond, Round, and Soft. Sharp Eyes and Freckles remain valid legacy and supported later-stage artwork where registered. Prescription Frames remain obtainable through medical care, including procedural rendering when required. See [coverage by template](COVERAGE.md) for the exact artwork restrictions by accessory, beard, makeup, tattoo, and piercing.
- Custom Life shows birth and future Adult portraits. A female newborn’s short hairstyle can become unsupported at Child age. The saved haircut remains intact and the character can choose a fitted style through My Appearance or a salon. A separate random-player maturation policy is deferred because current Appearance has no reliable field for hairstyle authorship. A birthday therefore carries forward the selected hairstyle. NPC automatic grooming continues to use an age-aware pool. Nonbinary portraits use procedural rendering and fresh automatic styling draws from fitted designs for the destination age.

## Verification

The reproducible production inventory validated 1,579 paths and decoded 1,579 RGBA PNGs. It includes 1,105 palette derivatives and 1,552 unique production PNG hashes. It excludes 196 development-only hashes. All twelve templates remain enabled. The binary V2 default sample resolved 24,000 of 24,000 appearances. Inheritance remains a separate population measurement, with legacy Sharp Eyes and Freckles among the valid inherited traits that can lead to a procedural portrait at some ages. No production source artwork was removed.

The workbench still exposes every legacy and unresolved diagnostic choice. All portraits retain full procedural fallback for unsupported anatomy, legacy appearance, and image load or decode failures.

The production inheritance report counts exact and age-represented PNGs together in this table. Its five 600-person cohorts include 200 intentionally procedural nonbinary cases each. The adoption cohort contains 120 profiles and 46 intentionally procedural nonbinary cases.

| Cohort | Infant PNG | Elder PNG |
| --- | ---: | ---: |
| Two recorded biological parents | 89/600 | 400/600 |
| One recorded biological parent | 186/600 | 400/600 |
| Unknown biological parents | 400/600 | 400/600 |
| Legacy, dyed and partial | 400/600 | 400/600 |
| Multigenerational | 77/600 | 400/600 |
| Adoption | 74/120 | 74/120 |

The normal web precache remains approximately 73 MB, with 1,560 entries. The main Vite application chunk is approximately 906 kB minified and 295 kB gzip, above Vite’s default 500 kB warning threshold. This phase made no portrait cache or artwork changes, and the previous phase's render performance measurements remain in its release audit. [Lifespan production release](LIFESPAN-PRODUCTION-RELEASE.md).

The full unit suite passed 378 tests, including the 375 baseline tests. Browser tests passed for Avatar Preview, Avatar Game, Personal Style, Social, and World. The production lifespan test passed ten birthdays, portable save import, reload, offline portraits, and recovery after missing or corrupt PNGs. Browser fixtures use isolated profiles.
