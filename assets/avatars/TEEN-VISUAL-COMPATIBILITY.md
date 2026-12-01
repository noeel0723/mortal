# Teen visual compatibility and production readiness

Regenerate with `node scripts/report-teen-visual-compatibility.mjs`. The [garment audit](TEEN-OUTFIT-AUDIT.md) lists source geometry, all fitting parameters, neckline masks and runtime frames.

## Basic outfit and hair review

Each review is tied to a template, exact fitted hair ID and basic outfit index. Every listed pairing was inspected in the Vite workbench at 144 px with Honey / skin 1 and Ink / skin 6, using one-based skin labels. Bare heads isolate the collars for 1:1 inspection. The browser regression also renders 44 and 36 px portraits. Different wardrobes and future garment revisions require fresh review.

### Male teen

| Basic | Bald | Tousled | Side Part | Buzz Cut | French Crop | Two Block | Taper Fade | Curtains | Low Fade | Mullet |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0 · Raglan Crewneck | Checked | Checked | Checked | Checked | Checked | Checked | Checked | Checked | Checked | Checked |
| 1 · Blue Layers | Checked | Checked | Checked | Checked | Checked | Checked | Checked | Checked | Checked | Checked |
| 2 · Graphite Sports Tee | Checked | Checked | Checked | Checked | Checked | Checked | Checked | Checked | Checked | Checked |
| 3 · Denim Jacket | Checked | Checked | Checked | Checked | Checked | Checked | Checked | Checked | Checked | Checked |
| 4 · Ivory Quarter-Zip | Checked | Checked | Checked | Checked | Checked | Checked | Checked | Checked | Checked | Checked |

### Female teen

| Basic | Bald | Bob | Ponytail | Short Wolf Cut | Bun | Braided Shaggy Bob | Butterfly Bob | Two-Tone Long Layers |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0 · Hanni Layered Tee | Checked | Checked | Checked | Checked | Checked | Checked | Checked | Checked |
| 1 · Layered Sailor Tee | Checked | Checked | Checked | Checked | Checked | Checked | Checked | Checked |
| 2 · Blue Half-Zip | Checked | Checked | Checked | Checked | Checked | Checked | Checked | Checked |
| 3 · NewJeans Jersey | Checked | Checked | Checked | Checked | Checked | Checked | Checked | Checked |
| 4 · Ribbon Blouse | Checked | Checked | Checked | Checked | Checked | Checked | Checked | Checked |

## Visual mappings

The strict scene resolver checks exact mappings first. An explicit rule can substitute an approved hairstyle using fitted layers and the saved hair color. An exact entry with corrupt metadata, a missing file, or a failed decode retains whole-portrait fallback. No cosmetic omission is approved. Head anatomy, skin, eyes, nose, mouth, eyebrows and equipped items always require their own representation.

| Template | Requested hairstyle | Fitted art | Reason |
| --- | --- | --- | --- |
| teen-male | Crop | French Crop | Short sides and a compact forward fringe preserve the crop silhouette. |
| teen-male | Sweep | Side Part | The right-side part and long swept forelock follow the procedural Sweep. |
| teen-male | Middle Part | Curtains | Two center-parted forelocks keep the same open forehead. |
| teen-female | Wavy Hair | Short Wolf Cut | Medium-length waves, temple framing, and nape volume retain a similar outline. |

- teen-male unresolved · `Bob`, `Long`, `Tied`, `Curly Hair`, `Wavy Hair`, `Pompadour`, `Long Layers`, `Braided Hair`, `Ponytail`, `Bun`, `Shaved`, `Short Wolf Cut`, `Braided Shaggy Bob`, `Butterfly Bob`, `Two-Tone Long Layers`
- teen-female unresolved · `Crop`, `Sweep`, `Tousled`, `Long`, `Tied`, `Buzz Cut`, `Side Part`, `Middle Part`, `Curly Hair`, `Pompadour`, `Long Layers`, `Braided Hair`, `Shaved`, `French Crop`, `Two Block`, `Taper Fade`, `Curtains`, `Low Fade`, `Mullet`

Rejected fits include Long → Two-Tone Long Layers, which changes loose strand shape and adds a permanent streak pattern, and Tied → Ponytail, which changes the original short tied silhouette and tail length. Shaved → Buzz Cut leaves a fuller scalp silhouette. Curly Hair, Pompadour and Braided Hair lack a similarly textured or shaped fit. Assets fitted only to the other template require their own anatomy review.

## Deterministic generated appearances

The sample uses seeds 1–2000 for each row. It calls the unchanged generator with identity `player` or `npc:<seed>`. The resolver is isolated at age 15 with the corresponding template temporarily passed as a test argument. Files are checked against local registered assets. Live Teen eligibility remains disabled.
The sample measures automatic Appearance values. It does not simulate salon choices, equipped cosmetics, owned wardrobe items or browser decode failures.

| Template | Identity | Samples | Exact PNG | Substitute PNG | Procedural | Fallback reasons (counts) |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| teen-male | player | 2000 | 312 | 645 | 1043 | No PNG mapping for hair: Bob. (359)<br>No PNG mapping for hair: Long. (364)<br>No PNG mapping for hair: Tied. (320) |
| teen-male | NPC | 2000 | 332 | 684 | 984 | No PNG mapping for hair: Bob. (308)<br>No PNG mapping for hair: Long. (320)<br>No PNG mapping for hair: Tied. (356) |
| teen-female | player | 2000 | 359 | 0 | 1641 | No PNG mapping for hair: Crop. (300)<br>No PNG mapping for hair: Long. (364)<br>No PNG mapping for hair: Sweep. (345)<br>No PNG mapping for hair: Tied. (320)<br>No PNG mapping for hair: Tousled. (312) |
| teen-female | NPC | 2000 | 308 | 0 | 1692 | No PNG mapping for hair: Crop. (335)<br>No PNG mapping for hair: Long. (320)<br>No PNG mapping for hair: Sweep. (349)<br>No PNG mapping for hair: Tied. (356)<br>No PNG mapping for hair: Tousled. (332) |

## Wardrobe and optional cosmetic readiness

Equipped purchased wardrobe selections remain separate from the basic indices. The basic outfit representation cannot replace an equipped purchase. Ownership and equipped IDs survive fallback and reload.

| Component | Unresolved choices | Next fitting policy |
| --- | --- | --- |
| Facial hair | `Light Stubble`, `Heavy Stubble`, `Mustache`, `Goatee`, `Short Beard`, `Full Beard` | Inspect age-appropriate Adult art for quality. Dedicated derivatives may be needed for Teen jaw contours. Strict fallback today. |
| Headwear | `Ferrari Edition Cap`, `Knit Beanie`, `Bucket Hat`, `Fedora`, `Sun Hat`, `Black Cap`, `White Cap`, `New Era Cap`, `rain-crown`, `lookout-hat`, `ducati-cap`, `ferrari-racing-cap`, `monsters-university-cap`, `mugiwara-straw-hat`, `nba-snapback`, `spidey-cap`, `french-beret`, `ribbon-headband`, `ribbon-bow` | Adapt Adult headwear to Teen crown and review each brim against fitted hair. Strict fallback today. |
| Eyewear | `Tony Stark Glasses`, `Round Frames`, `Aviators`, `Square Frames`, `Cat-Eye Frames`, `Prescription Frames`, `tide-frames`, `dusk-frames`, `oval-gold-frames`, `rose-clear-frames` | Fit existing frames to Teen bridge and pupil spans. Preserve prescription eyewear throughout. Strict fallback today. |
| Earrings | `seed-earclips`, `kite-earclips`, `pearl-stud-earrings`, `silver-star-earrings` | Fit Adult jewelry to Teen earlobes and check ear coverage per hairstyle. Strict fallback today. |
| Neck accessory | `moon-chain`, `woven-chain`, `heart-pendant`, `velvet-choker` | Fit chains against each garment opening. Garments that conceal a chain need explicit occlusion. Strict fallback today. |
| Makeup | `On` | Recalibrate Adult face paint to Teen anatomy and inspect across skin tones. Strict fallback today. |
| Freckles | `Freckles` | Fit Teen-specific marks. Treat any proposed temporary omission as a separate explicit decision. Strict fallback today. |
| Tattoo | `sprig`, `comet`, `waves` | Fit existing face or neck art individually. Shoulder art needs age-specific upper-body geometry. Strict fallback today. |
| Piercing | `stud`, `ring`, `gem` | Fit Adult piercing artwork to Teen landmarks and check ear covers. Strict fallback today. |
| Equipped wardrobe | `canvas-crew`, `harbor-suit`, `track-zip`, `night-pass`, `shop-coat`, `festival-wrap`, `velvet-collar`, `casual-tee`, `ferrari-jacket`, `itadori-hoodie`, `jester-hoodie`, `korean-tshirt`, `leather-jacket`, `manchester-united`, `spidey-hoodie`, `spidey-shirt`, `white-hoodie`, `white-sweatshirt`, `female-bape-hoodie`, `female-blue-dress`, `female-formal-shirt`, `female-black-halter`, `female-fur-hoodie`, `female-newjeans-jersey`, `female-off-shoulder`, `female-sailor-tee`, `female-sports-bra` | Retain fallback until the exact garment is fitted. Open garments require dedicated Teen upper-body art and garment-specific apertures. |

## Web activation checklist

1. Review the five fitted garments per template and agree on a fallback target for the generated hairstyles still missing. Prioritize exact or shape-faithful Long and Tied fits, then Teen bridge alignment for prescription frames and crown alignment for headwear.
2. Review the shared resolver in `src/portraits/avatarScene.ts` and explicitly enable the approved Teen templates in `webAvatarTemplateSupport`. Remove the matching production asset exclusions in `web/avatarSources.ts` only for approved assets. Inspect build output and the offline precache in `vite.config.ts` and `web/offline.js`, including version changes and a cold offline launch.
3. Exercise the common `web/portraits.tsx` and `web/avatarPng.tsx` paths in character headers, My Profile, relationships, Personal Style and wardrobe previews. Use the fitted basic outfit names where the web Personal Style and wardrobe previews show PNG artwork. Verify that network errors, corrupt files and unsupported equipped pieces switch the entire portrait to procedural rendering.
4. Test custom creation and seeded creation (`src/engine/create.ts`), NPC generation (`appearance.ts`, `npcs.ts`, school, workplace and library), age transitions at 12 and 18, and save/reload (`src/database/codec.ts`). Check that stored appearance, hair color, accessories, and wardrobe ownership survive every transition. Recheck Adult, nonbinary and unsupported-age portraits.

Basic outfit readiness covers ten silhouettes at the reviewed hair pairings. Purchased garments, equipped cosmetics, and unresolved hairstyles still need explicit support or complete procedural fallback. Garments exposing more than the clean neck require supplied `body_teen_male_upper.png` or `body_teen_female_upper.png` with a measured neckline. No gameplay allowlist or save changes are required for this development phase.
