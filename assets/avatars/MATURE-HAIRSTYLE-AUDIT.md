# Mature hairstyles and hair pigmentation

Phase 7.5 follows baseline `e706f68331da9f02f5d62ca97ce1576db50d1f16`. Mature Male and Female retain the corresponding Adult head, scalp, pupils, earlobes and other guides. The workbench shares the eligible Adult hairstyle records, including original raster registration, palettes, hairstyle IDs and front/rear relationship. Mature gameplay remains procedural.

## Shared hairstyle inventory

The accepted IDs come from the Adult manifest. Each raster pass has an explicit Mature registration reviewed against its corresponding Adult template. No scaling, translation, or refitting is applied to the hairstyle. Bald resolves with an empty group per template.

| Template | Appearance ID | Shared Adult prepared raster stem or stems | Pigment placement |
| --- | --- | --- | --- |
| Male | Bald | — | No scalp hair |
| Male | Tousled | `hair_male_tousled_front`, `hair_male_tousled_back` | Temple sweeps, crown and fringe. Dark rear pass stays unchanged |
| Male | Side Part | `hair_male_side_part_front` | Sideburns, followed by side part and swept highlights |
| Male | Buzz Cut | `hair_male_buzz_cut_front` | Short clusters at temples and upper crown |
| Male | French Crop | `hair_male_french_crop_front` | Temple roots, then short fringe and crown locks |
| Male | Two Block | `hair_male_two_block_front` | Sideburns and selected loose fringe locks |
| Male | Taper Fade | `hair_male_taper_fade_front` | Upper temple strands and crown. Pale fade edge stays intact |
| Male | Curtains | `hair_male_curtains_front` | Temple streaks and staggered part-line sweeps |
| Male | Low Fade | `hair_male_low_fade_front` | Sideburn pigment and stem of the swept top |
| Male | Mullet | `hair_male_mullet_front`, `hair_male_mullet_back` | Temples and top first. Discrete rear-nape strands from level 3 |
| Female | Bald | — | No scalp hair |
| Female | Bob | `hair_female_bob_front`, `hair_female_bob_back` | Tapered temple locks with later fringe streaks. Dark inner bob stays unchanged |
| Female | Ponytail | `hair_female_ponytail_front`, `hair_female_ponytail_back` | Sides and sweep, then the tail. Neutral tie is protected |
| Female | Short Wolf Cut | `hair_female_short_wolfcut_front`, `hair_female_short_wolfcut_back` | Temple sweep and selected strands in the rear volume |
| Female | Bun | `hair_female_messy_bun_front`, `hair_female_messy_bun_back` | Temple and side sweep first, then arcs at the bun |
| Female | Braided Shaggy Bob | `hair_female_braided_bob_front`, `hair_female_braided_bob_back` | Temple locks and rear tips. The braid remains recognizable |
| Female | Butterfly Bob | `hair_female_butterfly_bob_front`, `hair_female_butterfly_bob_back` | Forward temple waves and selected rear tips |
| Female | Two-Tone Long Layers | `hair_female_two_tone_long_front`, `hair_female_two_tone_long_back` | Selected roots and dark outer strands. Existing light accent ramp is protected |

All 18 Adult selections passed geometry reuse for the corresponding template. This represents 25 Adult prepared passes and 125 existing palette variants, with no duplicated base or palette hair PNGs. Names missing from the matching Adult catalog, including Crop, Sweep, Middle Part, and Wavy Hair, stay unresolved. No cross-template or youth substitution is registered. The [Adult source and frame inventory](TEEN-HAIRSTYLE-AUDIT.md#source-and-runtime-inventory) lists source canvases, Adult coordinates and crown pivots for every listed pass.

The previous 384 Mature facial combinations still resolve. Adding hair gives 1,920 Male and 1,536 Female shape combinations, 3,456 total. These counts include Bald and exclude palette combinations.

## Aging policy

| Inputs | Shared result |
| --- | --- |
| Defined profile | Clamp `floor((age - 39 - Appearance.aging) / 8)` to 0–4 |
| Undefined profile | Level 0 at Mature ages. Level 3 on Elder under the original procedural rule |
| Active dye | Level 0 scalp graying while the selected saved hair color stays in use |
| Mature at profile 0 | First levels at ages 47, 55 and 63. Level 4 begins at 71 and lies outside the Mature stage |
| Upper ranks | Cumulative. Strand positions and existing levels remain stable between renders |

`portraitAging()` also returns the same aging steps and thinning as the previous procedural formula. The procedural renderer still blends its full hair ramp and hands those shades to its face renderer as before. Mature modular pigmentation is scalp-only and uses measured strand masks on top of the selected Adult palette. Eyebrows still follow the original hair palette without gray treatment, and facial hair remains an unresolved Mature catalog choice. Modular graying leaves hairstyle volume and edge alpha intact. It does not implement the procedural thinning deform in PNG geometry.

The shared resolver gets the real age from `resolvePlayableAvatar()`. The Mature workbench supplies its age control, including 45–64; callers without an explicit age keep the original unpigmented paths. No persisted fields are added. The profile varies onset deterministically while the hairstyle owns the stable strand sequence.

## Crop strategy and rendering

`scripts/lib/mature-hair-strands.mjs` stores tapered, template-coordinate centerlines per Adult raster and marks the earliest age rank for each region. The first two prototypes use temple sweeps from the Mature reference art direction. Each prepared layer samples only existing near-opaque hair pigment within a local strand. A five-pixel sampling grid keeps visible edges stepped. The warm-pigment and alpha constraints protect deep outlines, fade edges, neutral ties and the existing Two-Tone accent ramp. Within a crop, the tint follows the source pixel's relative luminance. Hair outside all active crops keeps exactly the selected Adult palette. Rank files have disjoint pixel masks. Their additive selection gives the same result every time.

The shared web layer renderer draws the original enrolled hair PNG first and blends its crops with Canvas `source-atop`. Some Male prepared hair pixels have alpha 253, so this compositing operation preserves their original alpha. The same neutral crops are reusable across Copper, Ink, Chestnut, Honey, Ash and Plum. Hair with no active crops, including all dyed and level-0 selections, uses the existing standalone image. Both opacity and RGB outside the crops are independently compared to the original rendered PNG in browser testing.

The Mature source inventory gains 79 cropped images, 38 Male and 41 Female, under `layers/pigment/`, totaling 162,545 bytes. Every pigment path is inventoried through its parent asset and the template's pigmentation flag. Decode and frame checks complete before the regular web readiness mechanism can show a full scene. A required crop lookup failure sends the complete isolated gameplay fixture to procedural fallback. The shared readiness handler also rejects decode failures. Pigmentation uses the same parent paint position and hat clip geometry. Paired styles keep their original front/rear frames, with one neutral tint rule across passes. At most the original front and rear rasters need Canvas surfaces in an active scene. Future list-scale production use should measure the resulting memory and startup costs and consider a bounded cache.

## Workbench

Open `/avatar-preview.html`, choose either Mature template, and select **Mature Hairstyle Calibration**. **Mature preview age**, **Aging profile** and **Dyed hair** set the visual context and update the level indicator. Choose among the six existing hair palettes in **Appearance**. **Comparison reference** selects original unpigmented Mature hair, the Adult face and hairstyle using the same Appearance, or either completed reference. The Mature face-only and feasibility views remain available. **Layer visibility**, **Show hair frames**, **Show anchors**, the frame table and **1:1 pixels** help inspect registration. The active comparison is repeated at 144, 44 and 36 px.

## Rendered results

The Tousled and Bob prototypes were compared at their original geometry, with gray level 1 at age 55, gray level 3 at age 64, and dye at level 0. Both keep the crown coverage, ear occlusion and hairline of the Adult image. The new pigment follows the existing temple curves and reaches selected part or fringe strands at higher levels. It does not reproduce the generated reference's exact gray pattern. The remaining 16 choices including Bald were reviewed as original versus level 3. Mullet and Ponytail retain visible rear hair continuity, while their rear strands stay on the rear pass.

| Base palette | Appearance after pigmentation |
| --- | --- |
| Copper | Cool strands read distinctly against the copper temples and sweep. |
| Ink | Sparse lighter streaks are visible, while the dark outlines remain in place. |
| Chestnut | Moderate contrast against the brown base with the existing warm locks still dominant. |
| Honey | Cooler locks are visible against the gold, with some gray reading as darker pigment. |
| Ash | Lowest visual contrast because the base is already cool and light. |
| Plum | Restrained neutral contrast keeps the plum base dominant. |

Both prototypes show the clearest age difference at native size and 144 px. At 44 px, level 3 Bob retains a more recognizable cue than Tousled. At 36 px the difference depends strongly on the palette, and a level-1 portrait is easy to confuse with Adult. Bald and uncovered hairlines rely on the existing restrained facial marks. Optional isolated forehead or outer-eye pigment is justified if those appearances need more compact-size distinction. The current nasolabial marks retain their previous intensity.

## Verification

- The Mature reference and aging PNG check commands passed. `node scripts/prepare-mature-hair.mjs` and its `--check` mode prepared and reproduced all 79 crops and their frame registry.
- `npm run avatars:palettes -- --check` verified the existing 1,095 derivatives (41.28 MiB). `npm run avatars:coverage` regenerated the per-template inventory. The source-byte regression hashes 175 Adult source, fitted and hair palette paths.
- `npm run typecheck`, `npm run lint` and `npm test` passed with 335 unit tests, including the prior 330. The suite exercised the 3,456 hair and face combinations, the full rank boundary, paired frames, and the fixture fallback triggered by an absent or empty aging declaration, absent aging PNG or variant, incompatible age art, invalid frame, or missing pigmentation file.
- `npm run test:web:avatar-preview` passed. Edge rendered both Mature prototypes with the active masks and independently found zero changed alpha pixels and zero changed RGB pixels outside the crops. It also exercised six palettes, age/profile changes, dye, Bald, rear hair, frame guides and the existing Adult, Teen, Child and Infant previews.
- A comparison against the baseline procedural module reproduced all 208 sampled portrait PNG data URLs byte-for-byte, covering two genders, 13 ages, four aging profile states and both dye states.
- `npm run build:web` passed with Vite's large-chunk warning. The production inventory still contains 886 avatar paths and the built files and service worker contain no Mature pigment crops, aging overlays, or references.

## Next fitting requirements

- Map Mature basic outfits and purchased garments separately. Review fitted front collars, open-neckline apertures and any upper-body extension around the unchanged Adult neck and shoulders. Test Mullet nape, Ponytail, Short Wolf Cut, Braided Shaggy Bob, Butterfly Bob and Two-Tone Long Layers with each accepted garment geometry. The long two-tone rear pass already crosses the chest in the Adult face-only scene, which makes garment and upper-body checks especially important.
- Validate headwear offsets, crown clearance, and the existing brim clips with each covered hairstyle and its pigmented parent pass. Validate the eyewear bridge, temple arms, earlobe and piercing clearance, jewelry/necklace ordering, and coverage of the age detail beneath makeup, freckles and facial hair. Keep equipped IDs and saved Appearance intact.
- For Elder, keep the same age policy and revalidate strand masks on the selected Elder anatomy. Reuse the cropped-source format and cumulative levels where geometry agrees. Refit masks in the parent raster's coordinate system when Elder hair moves. Review level 4 and compact contrast on all six palettes. Keep bald or open-forehead aging marks separate from scalp pigment. The [aging audit](MATURE-AGING-AUDIT.md#artwork-requirements-and-next-integration) records the optional dedicated forehead and outer-eye assets and their target anchors.
