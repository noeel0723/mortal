# Avatar asset coverage

Regenerate with `npm run avatars:coverage`. The values in the tables are existing Appearance IDs.

1105 of 1105 palette derivatives present (41.36 MiB).
The six backgrounds are applied behind the layers as solid colors.

The [cross-age audit](CROSS-AGE-COMPATIBILITY-AUDIT.md) describes age-specific choices, joint equipment dependencies, and generator coverage.

The [NPC Appearance V2 audit](NPC-APPEARANCE-V2-AUDIT.md) compares fresh default generation under isolated eligibility. The [lifespan production release](LIFESPAN-PRODUCTION-RELEASE.md) records activation, offline and performance checks.

Each PNG portrait requires compatible assets for its exact age and gender template. Unavailable stages, nonbinary characters, and unsupported combinations use the complete procedural portrait for their age.

## Active web catalog policy

These IDs have no usable mapping across the production templates. Legacy saves and the workbench still recognize them. Active screens also check the complete selected appearance and hide duplicate age-specific aliases. [Catalog cleanup audit](FINAL-CATALOG-CLEANUP-AUDIT.md).

| Component | Retired IDs |
| --- | --- |
| Hairstyle | `Long`, `Tied`, `Curly Hair`, `Pompadour`, `Long Layers`, `Braided Hair`, `Shaved` |
| Outfit | `canvas-crew`, `harbor-suit`, `track-zip`, `night-pass`, `shop-coat`, `festival-wrap`, `velvet-collar` |
| Headwear | `Ferrari Edition Cap`, `Knit Beanie`, `Bucket Hat`, `Sun Hat`, `rain-crown`, `lookout-hat` |

## Web template availability

| Stage | Ages | Male | Female |
| --- | --- | --- | --- |
| Infant | 0–2 | `infant-male` · 1 basic outfit · PNG for supported combinations | `infant-female` · 1 basic outfit · PNG for supported combinations |
| Child | 3–11 | `child-male` · 5/5 basic outfits · PNG for supported combinations | `child-female` · 5/5 basic outfits · PNG for supported combinations |
| Teen | 12–17 | `teen-male` · 5/5 basic outfits · PNG for supported combinations | `teen-female` · 5/5 basic outfits · PNG for supported combinations |
| Adult | 18–44 | `adult-male` · registered, PNG for supported combinations | `adult-female` · registered, PNG for supported combinations |
| Mature | 45–64 | `mature-male` · [complete workbench](MATURE-TECHNICAL-VALIDATION.md), 6/6 aging palettes · PNG for supported combinations | `mature-female` · [complete workbench](MATURE-TECHNICAL-VALIDATION.md), 6/6 aging palettes · PNG for supported combinations |
| Elder | 65+ | `elder-male` · [complete workbench](ELDER-TECHNICAL-VALIDATION.md), 6/6 aging palettes · PNG for supported combinations | `elder-female` · [complete workbench](ELDER-TECHNICAL-VALIDATION.md), 6/6 aging palettes · PNG for supported combinations |

## Male adult

| Component | Exact PNG or intentionally bare | Approved substitute | Age-specific representation | Missing or invalid artwork |
| --- | --- | --- | --- | --- |
| Hairstyle | `Tousled`, `Buzz Cut`, `Side Part`, `Bald`, `French Crop`, `Two Block`, `Taper Fade`, `Curtains`, `Low Fade`, `Mullet` | Crop → French Crop, Sweep → Side Part, Middle Part → Curtains | — | `Bob`, `Long`, `Tied`, `Curly Hair`, `Wavy Hair`, `Pompadour`, `Long Layers`, `Braided Hair`, `Ponytail`, `Bun`, `Shaved`, `Short Wolf Cut`, `Braided Shaggy Bob`, `Butterfly Bob`, `Two-Tone Long Layers` |
| Eye shape | `Almond`, `Round`, `Sharp`, `Soft` | — | — | — |
| Eyebrows | `Classic`, `Straight`, `Arched` | — | — | — |
| Nose | `Button`, `Straight`, `Wide`, `Upturned` | — | — | — |
| Mouth | `Natural`, `Smile`, `Full`, `Small` | — | — | — |
| Facial hair | `Clean Shaven`, `Light Stubble`, `Heavy Stubble`, `Mustache`, `Goatee`, `Short Beard`, `Full Beard` | — | — | — |
| Outfit | `0`, `1`, `2`, `3`, `4`, `casual-tee`, `ferrari-jacket`, `itadori-hoodie`, `jester-hoodie`, `korean-tshirt`, `leather-jacket`, `manchester-united`, `spidey-hoodie`, `spidey-shirt`, `white-hoodie`, `white-sweatshirt` | — | — | `canvas-crew`, `harbor-suit`, `track-zip`, `night-pass`, `shop-coat`, `festival-wrap`, `velvet-collar`, `female-bape-hoodie`, `female-blue-dress`, `female-formal-shirt`, `female-black-halter`, `female-fur-hoodie`, `female-newjeans-jersey`, `female-off-shoulder`, `female-sailor-tee`, `female-sports-bra` |
| Headwear | `None`, `Fedora`, `Black Cap`, `White Cap`, `New Era Cap`, `ducati-cap`, `ferrari-racing-cap`, `monsters-university-cap`, `mugiwara-straw-hat`, `nba-snapback`, `spidey-cap` | — | — | `Ferrari Edition Cap`, `Knit Beanie`, `Bucket Hat`, `Sun Hat`, `rain-crown`, `lookout-hat`, `french-beret`, `ribbon-headband`, `ribbon-bow` |
| Eyewear | `None`, `Tony Stark Glasses`, `Round Frames`, `Aviators`, `Square Frames`, `Cat-Eye Frames`, `Prescription Frames`, `tide-frames`, `dusk-frames` | — | — | `oval-gold-frames`, `rose-clear-frames` |
| Earrings | `None`, `seed-earclips`, `kite-earclips` | — | — | `pearl-stud-earrings`, `silver-star-earrings` |
| Neck accessory | `None`, `moon-chain`, `woven-chain` | — | — | `heart-pendant`, `velvet-choker` |
| Makeup | `Off`, `On` | — | — | — |
| Freckles | `None`, `Freckles` | — | — | — |
| Tattoo | `(none)`, `sprig`, `comet`, `waves` | — | — | — |
| Piercing | `(none)`, `stud`, `ring`, `gem` | — | — | — |

## Female adult

| Component | Exact PNG or intentionally bare | Approved substitute | Age-specific representation | Missing or invalid artwork |
| --- | --- | --- | --- | --- |
| Hairstyle | `Bob`, `Ponytail`, `Bun`, `Bald`, `Short Wolf Cut`, `Braided Shaggy Bob`, `Butterfly Bob`, `Two-Tone Long Layers` | Wavy Hair → Short Wolf Cut | Crop → Bob, Sweep → Butterfly Bob, Tousled → Short Wolf Cut | `Long`, `Tied`, `Buzz Cut`, `Side Part`, `Middle Part`, `Curly Hair`, `Pompadour`, `Long Layers`, `Braided Hair`, `Shaved`, `French Crop`, `Two Block`, `Taper Fade`, `Curtains`, `Low Fade`, `Mullet` |
| Eye shape | `Almond`, `Round`, `Sharp`, `Soft` | — | — | — |
| Eyebrows | `Classic`, `Straight`, `Arched` | — | — | — |
| Nose | `Button`, `Straight`, `Wide`, `Upturned` | — | — | — |
| Mouth | `Natural`, `Smile`, `Full`, `Small` | — | — | — |
| Facial hair | `Clean Shaven` | — | — | `Light Stubble`, `Heavy Stubble`, `Mustache`, `Goatee`, `Short Beard`, `Full Beard` |
| Outfit | `0`, `1`, `2`, `3`, `4`, `female-bape-hoodie`, `female-blue-dress`, `female-formal-shirt`, `female-black-halter`, `female-fur-hoodie`, `female-newjeans-jersey`, `female-off-shoulder`, `female-sailor-tee`, `female-sports-bra` | — | — | `canvas-crew`, `harbor-suit`, `track-zip`, `night-pass`, `shop-coat`, `festival-wrap`, `velvet-collar`, `casual-tee`, `ferrari-jacket`, `itadori-hoodie`, `jester-hoodie`, `korean-tshirt`, `leather-jacket`, `manchester-united`, `spidey-hoodie`, `spidey-shirt`, `white-hoodie`, `white-sweatshirt` |
| Headwear | `None`, `Fedora`, `Black Cap`, `White Cap`, `New Era Cap`, `ducati-cap`, `ferrari-racing-cap`, `monsters-university-cap`, `mugiwara-straw-hat`, `nba-snapback`, `spidey-cap`, `french-beret`, `ribbon-headband`, `ribbon-bow` | — | — | `Ferrari Edition Cap`, `Knit Beanie`, `Bucket Hat`, `Sun Hat`, `rain-crown`, `lookout-hat` |
| Eyewear | `None`, `Tony Stark Glasses`, `Round Frames`, `Aviators`, `Square Frames`, `Cat-Eye Frames`, `Prescription Frames`, `tide-frames`, `dusk-frames`, `oval-gold-frames`, `rose-clear-frames` | — | — | — |
| Earrings | `None`, `seed-earclips`, `kite-earclips`, `pearl-stud-earrings`, `silver-star-earrings` | — | — | — |
| Neck accessory | `None`, `moon-chain`, `woven-chain`, `heart-pendant`, `velvet-choker` | — | — | — |
| Makeup | `Off`, `On` | — | — | — |
| Freckles | `None`, `Freckles` | — | — | — |
| Tattoo | `(none)`, `sprig`, `comet`, `waves` | — | — | — |
| Piercing | `(none)`, `stud`, `ring`, `gem` | — | — | — |

## Male teen

One clean base and 15 aligned facial feature PNGs, with five extra color variants per layer. The complete reference is separate.
Facial Calibration supports all 192 facial shape combinations. Hairstyle Calibration supports 9 fitted styles and Bald. Complete Teen Avatar has 5/5 fitted basic outfits with separate body and front collar PNGs.
The registered catalog references 174 runtime PNG paths including palettes. Web gameplay enables complete supported combinations.
See the [facial pixel audit](TEEN-FACIAL-AUDIT.md), [hairstyle audit](TEEN-HAIRSTYLE-AUDIT.md), [outfit audit](TEEN-OUTFIT-AUDIT.md), and [visual compatibility report](TEEN-VISUAL-COMPATIBILITY.md).

| Component | Exact PNG or intentionally bare | Approved substitute | Age-specific representation | Missing or invalid artwork |
| --- | --- | --- | --- | --- |
| Hairstyle | `Tousled`, `Buzz Cut`, `Side Part`, `Bald`, `French Crop`, `Two Block`, `Taper Fade`, `Curtains`, `Low Fade`, `Mullet` | Crop → French Crop, Sweep → Side Part, Middle Part → Curtains | — | `Bob`, `Long`, `Tied`, `Curly Hair`, `Wavy Hair`, `Pompadour`, `Long Layers`, `Braided Hair`, `Ponytail`, `Bun`, `Shaved`, `Short Wolf Cut`, `Braided Shaggy Bob`, `Butterfly Bob`, `Two-Tone Long Layers` |
| Eye shape | `Almond`, `Round`, `Sharp`, `Soft` | — | — | — |
| Eyebrows | `Classic`, `Straight`, `Arched` | — | — | — |
| Nose | `Button`, `Straight`, `Wide`, `Upturned` | — | — | — |
| Mouth | `Natural`, `Smile`, `Full`, `Small` | — | — | — |
| Facial hair | `Clean Shaven` | — | — | `Light Stubble`, `Heavy Stubble`, `Mustache`, `Goatee`, `Short Beard`, `Full Beard` |
| Outfit | `0`, `1`, `2`, `3`, `4` | — | — | `canvas-crew`, `harbor-suit`, `track-zip`, `night-pass`, `shop-coat`, `festival-wrap`, `velvet-collar`, `casual-tee`, `ferrari-jacket`, `itadori-hoodie`, `jester-hoodie`, `korean-tshirt`, `leather-jacket`, `manchester-united`, `spidey-hoodie`, `spidey-shirt`, `white-hoodie`, `white-sweatshirt`, `female-bape-hoodie`, `female-blue-dress`, `female-formal-shirt`, `female-black-halter`, `female-fur-hoodie`, `female-newjeans-jersey`, `female-off-shoulder`, `female-sailor-tee`, `female-sports-bra` |
| Headwear | `None` | — | — | `Ferrari Edition Cap`, `Knit Beanie`, `Bucket Hat`, `Fedora`, `Sun Hat`, `Black Cap`, `White Cap`, `New Era Cap`, `rain-crown`, `lookout-hat`, `ducati-cap`, `ferrari-racing-cap`, `monsters-university-cap`, `mugiwara-straw-hat`, `nba-snapback`, `spidey-cap`, `french-beret`, `ribbon-headband`, `ribbon-bow` |
| Eyewear | `None`, `Square Frames`, `Prescription Frames` | — | — | `Tony Stark Glasses`, `Round Frames`, `Aviators`, `Cat-Eye Frames`, `tide-frames`, `dusk-frames`, `oval-gold-frames`, `rose-clear-frames` |
| Earrings | `None` | — | — | `seed-earclips`, `kite-earclips`, `pearl-stud-earrings`, `silver-star-earrings` |
| Neck accessory | `None` | — | — | `moon-chain`, `woven-chain`, `heart-pendant`, `velvet-choker` |
| Makeup | `Off` | — | — | `On` |
| Freckles | `None` | — | — | `Freckles` |
| Tattoo | `(none)` | — | — | `sprig`, `comet`, `waves` |
| Piercing | `(none)` | — | — | `stud`, `ring`, `gem` |

## Male child

15/15 fitted facial features accompany the clean base. Hairstyle Calibration adds 9 fitted styles and Bald, with independent facial choices and the existing palette values.
Complete Child Avatar has 5/5 fitted basics with body and collar PNGs. The workbench catalog references 174 runtime PNG paths including palettes.
See the [Child facial audit](CHILD-FACIAL-AUDIT.md), [Child hairstyle audit](CHILD-HAIRSTYLE-AUDIT.md), and [Child outfit audit](CHILD-OUTFIT-AUDIT.md) for source dependencies, measurements and visual limitations.

| Component | Exact PNG or intentionally bare | Approved substitute | Age-specific representation | Missing or invalid artwork |
| --- | --- | --- | --- | --- |
| Hairstyle | `Tousled`, `Buzz Cut`, `Side Part`, `Bald`, `French Crop`, `Two Block`, `Taper Fade`, `Curtains`, `Low Fade`, `Mullet` | Crop → French Crop, Sweep → Side Part | — | `Bob`, `Long`, `Tied`, `Middle Part`, `Curly Hair`, `Wavy Hair`, `Pompadour`, `Long Layers`, `Braided Hair`, `Ponytail`, `Bun`, `Shaved`, `Short Wolf Cut`, `Braided Shaggy Bob`, `Butterfly Bob`, `Two-Tone Long Layers` |
| Eye shape | `Almond`, `Round`, `Sharp`, `Soft` | — | — | — |
| Eyebrows | `Classic`, `Straight`, `Arched` | — | — | — |
| Nose | `Button`, `Straight`, `Wide`, `Upturned` | — | — | — |
| Mouth | `Natural`, `Smile`, `Full`, `Small` | — | — | — |
| Facial hair | `Clean Shaven` | — | — | `Light Stubble`, `Heavy Stubble`, `Mustache`, `Goatee`, `Short Beard`, `Full Beard` |
| Outfit | `0`, `1`, `2`, `3`, `4` | — | — | `canvas-crew`, `harbor-suit`, `track-zip`, `night-pass`, `shop-coat`, `festival-wrap`, `velvet-collar`, `casual-tee`, `ferrari-jacket`, `itadori-hoodie`, `jester-hoodie`, `korean-tshirt`, `leather-jacket`, `manchester-united`, `spidey-hoodie`, `spidey-shirt`, `white-hoodie`, `white-sweatshirt`, `female-bape-hoodie`, `female-blue-dress`, `female-formal-shirt`, `female-black-halter`, `female-fur-hoodie`, `female-newjeans-jersey`, `female-off-shoulder`, `female-sailor-tee`, `female-sports-bra` |
| Headwear | `None` | — | — | `Ferrari Edition Cap`, `Knit Beanie`, `Bucket Hat`, `Fedora`, `Sun Hat`, `Black Cap`, `White Cap`, `New Era Cap`, `rain-crown`, `lookout-hat`, `ducati-cap`, `ferrari-racing-cap`, `monsters-university-cap`, `mugiwara-straw-hat`, `nba-snapback`, `spidey-cap`, `french-beret`, `ribbon-headband`, `ribbon-bow` |
| Eyewear | `None`, `Square Frames`, `Prescription Frames` | — | — | `Tony Stark Glasses`, `Round Frames`, `Aviators`, `Cat-Eye Frames`, `tide-frames`, `dusk-frames`, `oval-gold-frames`, `rose-clear-frames` |
| Earrings | `None` | — | — | `seed-earclips`, `kite-earclips`, `pearl-stud-earrings`, `silver-star-earrings` |
| Neck accessory | `None` | — | — | `moon-chain`, `woven-chain`, `heart-pendant`, `velvet-choker` |
| Makeup | `Off` | — | — | `On` |
| Freckles | `None` | — | — | `Freckles` |
| Tattoo | `(none)` | — | — | `sprig`, `comet`, `waves` |
| Piercing | `(none)` | — | — | `stud`, `ring`, `gem` |

## Male infant

14/15 fitted or recovered features accompany the clean base. Facial Calibration supports 144 shape combinations.
Complete Infant Avatar combines 4 hairstyle choices and 1 basic outfit with 144 faces for 576 complete shape combinations. The workbench catalog references 110 runtime PNG paths including palettes.
See the [Infant technical validation](INFANT-TECHNICAL-VALIDATION.md) for seeded coverage, transition fixtures and the original activation gate, and the [facial audit](INFANT-FACIAL-AUDIT.md), [hairstyle audit](INFANT-HAIRSTYLE-AUDIT.md) and [outfit audit](INFANT-OUTFIT-AUDIT.md) for fitting measurements.

| Component | Exact PNG or intentionally bare | Approved substitute | Age-specific representation | Missing or invalid artwork |
| --- | --- | --- | --- | --- |
| Hairstyle | `Crop`, `Sweep`, `Tousled`, `Bald` | — | Side Part → Sweep, French Crop → Crop | `Bob`, `Long`, `Tied`, `Buzz Cut`, `Middle Part`, `Curly Hair`, `Wavy Hair`, `Pompadour`, `Long Layers`, `Braided Hair`, `Ponytail`, `Bun`, `Shaved`, `Two Block`, `Taper Fade`, `Curtains`, `Low Fade`, `Mullet`, `Short Wolf Cut`, `Braided Shaggy Bob`, `Butterfly Bob`, `Two-Tone Long Layers` |
| Eye shape | `Almond`, `Round`, `Soft` | — | — | `Sharp` |
| Eyebrows | `Classic`, `Straight`, `Arched` | — | — | — |
| Nose | `Button`, `Straight`, `Wide`, `Upturned` | — | — | — |
| Mouth | `Natural`, `Smile`, `Full`, `Small` | — | — | — |
| Facial hair | `Clean Shaven` | — | — | `Light Stubble`, `Heavy Stubble`, `Mustache`, `Goatee`, `Short Beard`, `Full Beard` |
| Outfit | `0` | — | 1 → 0, 2 → 0, 3 → 0, 4 → 0 | `canvas-crew`, `harbor-suit`, `track-zip`, `night-pass`, `shop-coat`, `festival-wrap`, `velvet-collar`, `casual-tee`, `ferrari-jacket`, `itadori-hoodie`, `jester-hoodie`, `korean-tshirt`, `leather-jacket`, `manchester-united`, `spidey-hoodie`, `spidey-shirt`, `white-hoodie`, `white-sweatshirt`, `female-bape-hoodie`, `female-blue-dress`, `female-formal-shirt`, `female-black-halter`, `female-fur-hoodie`, `female-newjeans-jersey`, `female-off-shoulder`, `female-sailor-tee`, `female-sports-bra` |
| Headwear | `None` | — | — | `Ferrari Edition Cap`, `Knit Beanie`, `Bucket Hat`, `Fedora`, `Sun Hat`, `Black Cap`, `White Cap`, `New Era Cap`, `rain-crown`, `lookout-hat`, `ducati-cap`, `ferrari-racing-cap`, `monsters-university-cap`, `mugiwara-straw-hat`, `nba-snapback`, `spidey-cap`, `french-beret`, `ribbon-headband`, `ribbon-bow` |
| Eyewear | `None` | — | — | `Tony Stark Glasses`, `Round Frames`, `Aviators`, `Square Frames`, `Cat-Eye Frames`, `Prescription Frames`, `tide-frames`, `dusk-frames`, `oval-gold-frames`, `rose-clear-frames` |
| Earrings | `None` | — | — | `seed-earclips`, `kite-earclips`, `pearl-stud-earrings`, `silver-star-earrings` |
| Neck accessory | `None` | — | — | `moon-chain`, `woven-chain`, `heart-pendant`, `velvet-choker` |
| Makeup | `Off` | — | — | `On` |
| Freckles | `None` | — | — | `Freckles` |
| Tattoo | `(none)` | — | — | `sprig`, `comet`, `waves` |
| Piercing | `(none)` | — | — | `stud`, `ring`, `gem` |

## Female teen

One clean base and 15 aligned facial feature PNGs, with five extra color variants per layer. The complete reference is separate.
Facial Calibration supports all 192 facial shape combinations. Hairstyle Calibration supports 7 fitted styles and Bald. Complete Teen Avatar has 5/5 fitted basic outfits with separate body and front collar PNGs.
The registered catalog references 192 runtime PNG paths including palettes. Web gameplay enables complete supported combinations.
See the [facial pixel audit](TEEN-FACIAL-AUDIT.md), [hairstyle audit](TEEN-HAIRSTYLE-AUDIT.md), [outfit audit](TEEN-OUTFIT-AUDIT.md), and [visual compatibility report](TEEN-VISUAL-COMPATIBILITY.md).

| Component | Exact PNG or intentionally bare | Approved substitute | Age-specific representation | Missing or invalid artwork |
| --- | --- | --- | --- | --- |
| Hairstyle | `Bob`, `Ponytail`, `Bun`, `Bald`, `Short Wolf Cut`, `Braided Shaggy Bob`, `Butterfly Bob`, `Two-Tone Long Layers` | Wavy Hair → Short Wolf Cut | Crop → Bob, Sweep → Butterfly Bob, Tousled → Short Wolf Cut | `Long`, `Tied`, `Buzz Cut`, `Side Part`, `Middle Part`, `Curly Hair`, `Pompadour`, `Long Layers`, `Braided Hair`, `Shaved`, `French Crop`, `Two Block`, `Taper Fade`, `Curtains`, `Low Fade`, `Mullet` |
| Eye shape | `Almond`, `Round`, `Sharp`, `Soft` | — | — | — |
| Eyebrows | `Classic`, `Straight`, `Arched` | — | — | — |
| Nose | `Button`, `Straight`, `Wide`, `Upturned` | — | — | — |
| Mouth | `Natural`, `Smile`, `Full`, `Small` | — | — | — |
| Facial hair | `Clean Shaven` | — | — | `Light Stubble`, `Heavy Stubble`, `Mustache`, `Goatee`, `Short Beard`, `Full Beard` |
| Outfit | `0`, `1`, `2`, `3`, `4` | — | — | `canvas-crew`, `harbor-suit`, `track-zip`, `night-pass`, `shop-coat`, `festival-wrap`, `velvet-collar`, `casual-tee`, `ferrari-jacket`, `itadori-hoodie`, `jester-hoodie`, `korean-tshirt`, `leather-jacket`, `manchester-united`, `spidey-hoodie`, `spidey-shirt`, `white-hoodie`, `white-sweatshirt`, `female-bape-hoodie`, `female-blue-dress`, `female-formal-shirt`, `female-black-halter`, `female-fur-hoodie`, `female-newjeans-jersey`, `female-off-shoulder`, `female-sailor-tee`, `female-sports-bra` |
| Headwear | `None` | — | — | `Ferrari Edition Cap`, `Knit Beanie`, `Bucket Hat`, `Fedora`, `Sun Hat`, `Black Cap`, `White Cap`, `New Era Cap`, `rain-crown`, `lookout-hat`, `ducati-cap`, `ferrari-racing-cap`, `monsters-university-cap`, `mugiwara-straw-hat`, `nba-snapback`, `spidey-cap`, `french-beret`, `ribbon-headband`, `ribbon-bow` |
| Eyewear | `None`, `Square Frames`, `Prescription Frames` | — | — | `Tony Stark Glasses`, `Round Frames`, `Aviators`, `Cat-Eye Frames`, `tide-frames`, `dusk-frames`, `oval-gold-frames`, `rose-clear-frames` |
| Earrings | `None` | — | — | `seed-earclips`, `kite-earclips`, `pearl-stud-earrings`, `silver-star-earrings` |
| Neck accessory | `None` | — | — | `moon-chain`, `woven-chain`, `heart-pendant`, `velvet-choker` |
| Makeup | `Off` | — | — | `On` |
| Freckles | `None` | — | — | `Freckles` |
| Tattoo | `(none)` | — | — | `sprig`, `comet`, `waves` |
| Piercing | `(none)` | — | — | `stud`, `ring`, `gem` |

## Female child

15/15 fitted facial features accompany the clean base. Hairstyle Calibration adds 7 fitted styles and Bald, with independent facial choices and the existing palette values.
Complete Child Avatar has 5/5 fitted basics with body and collar PNGs. The workbench catalog references 192 runtime PNG paths including palettes.
See the [Child facial audit](CHILD-FACIAL-AUDIT.md), [Child hairstyle audit](CHILD-HAIRSTYLE-AUDIT.md), and [Child outfit audit](CHILD-OUTFIT-AUDIT.md) for source dependencies, measurements and visual limitations.

| Component | Exact PNG or intentionally bare | Approved substitute | Age-specific representation | Missing or invalid artwork |
| --- | --- | --- | --- | --- |
| Hairstyle | `Bob`, `Ponytail`, `Bun`, `Bald`, `Short Wolf Cut`, `Braided Shaggy Bob`, `Butterfly Bob`, `Two-Tone Long Layers` | — | Crop → Bob, Sweep → Butterfly Bob, Tousled → Short Wolf Cut | `Long`, `Tied`, `Buzz Cut`, `Side Part`, `Middle Part`, `Curly Hair`, `Wavy Hair`, `Pompadour`, `Long Layers`, `Braided Hair`, `Shaved`, `French Crop`, `Two Block`, `Taper Fade`, `Curtains`, `Low Fade`, `Mullet` |
| Eye shape | `Almond`, `Round`, `Sharp`, `Soft` | — | — | — |
| Eyebrows | `Classic`, `Straight`, `Arched` | — | — | — |
| Nose | `Button`, `Straight`, `Wide`, `Upturned` | — | — | — |
| Mouth | `Natural`, `Smile`, `Full`, `Small` | — | — | — |
| Facial hair | `Clean Shaven` | — | — | `Light Stubble`, `Heavy Stubble`, `Mustache`, `Goatee`, `Short Beard`, `Full Beard` |
| Outfit | `0`, `1`, `2`, `3`, `4` | — | — | `canvas-crew`, `harbor-suit`, `track-zip`, `night-pass`, `shop-coat`, `festival-wrap`, `velvet-collar`, `casual-tee`, `ferrari-jacket`, `itadori-hoodie`, `jester-hoodie`, `korean-tshirt`, `leather-jacket`, `manchester-united`, `spidey-hoodie`, `spidey-shirt`, `white-hoodie`, `white-sweatshirt`, `female-bape-hoodie`, `female-blue-dress`, `female-formal-shirt`, `female-black-halter`, `female-fur-hoodie`, `female-newjeans-jersey`, `female-off-shoulder`, `female-sailor-tee`, `female-sports-bra` |
| Headwear | `None` | — | — | `Ferrari Edition Cap`, `Knit Beanie`, `Bucket Hat`, `Fedora`, `Sun Hat`, `Black Cap`, `White Cap`, `New Era Cap`, `rain-crown`, `lookout-hat`, `ducati-cap`, `ferrari-racing-cap`, `monsters-university-cap`, `mugiwara-straw-hat`, `nba-snapback`, `spidey-cap`, `french-beret`, `ribbon-headband`, `ribbon-bow` |
| Eyewear | `None`, `Square Frames`, `Prescription Frames` | — | — | `Tony Stark Glasses`, `Round Frames`, `Aviators`, `Cat-Eye Frames`, `tide-frames`, `dusk-frames`, `oval-gold-frames`, `rose-clear-frames` |
| Earrings | `None` | — | — | `seed-earclips`, `kite-earclips`, `pearl-stud-earrings`, `silver-star-earrings` |
| Neck accessory | `None` | — | — | `moon-chain`, `woven-chain`, `heart-pendant`, `velvet-choker` |
| Makeup | `Off` | — | — | `On` |
| Freckles | `None` | — | — | `Freckles` |
| Tattoo | `(none)` | — | — | `sprig`, `comet`, `waves` |
| Piercing | `(none)` | — | — | `stud`, `ring`, `gem` |

## Female infant

14/15 fitted or recovered features accompany the clean base. Facial Calibration supports 144 shape combinations.
Complete Infant Avatar combines 4 hairstyle choices and 1 basic outfit with 144 faces for 576 complete shape combinations. The workbench catalog references 116 runtime PNG paths including palettes.
See the [Infant technical validation](INFANT-TECHNICAL-VALIDATION.md) for seeded coverage, transition fixtures and the original activation gate, and the [facial audit](INFANT-FACIAL-AUDIT.md), [hairstyle audit](INFANT-HAIRSTYLE-AUDIT.md) and [outfit audit](INFANT-OUTFIT-AUDIT.md) for fitting measurements.

| Component | Exact PNG or intentionally bare | Approved substitute | Age-specific representation | Missing or invalid artwork |
| --- | --- | --- | --- | --- |
| Hairstyle | `Crop`, `Sweep`, `Tousled`, `Bald` | — | Side Part → Sweep, French Crop → Crop | `Bob`, `Long`, `Tied`, `Buzz Cut`, `Middle Part`, `Curly Hair`, `Wavy Hair`, `Pompadour`, `Long Layers`, `Braided Hair`, `Ponytail`, `Bun`, `Shaved`, `Two Block`, `Taper Fade`, `Curtains`, `Low Fade`, `Mullet`, `Short Wolf Cut`, `Braided Shaggy Bob`, `Butterfly Bob`, `Two-Tone Long Layers` |
| Eye shape | `Almond`, `Round`, `Soft` | — | — | `Sharp` |
| Eyebrows | `Classic`, `Straight`, `Arched` | — | — | — |
| Nose | `Button`, `Straight`, `Wide`, `Upturned` | — | — | — |
| Mouth | `Natural`, `Smile`, `Full`, `Small` | — | — | — |
| Facial hair | `Clean Shaven` | — | — | `Light Stubble`, `Heavy Stubble`, `Mustache`, `Goatee`, `Short Beard`, `Full Beard` |
| Outfit | `0` | — | 1 → 0, 2 → 0, 3 → 0, 4 → 0 | `canvas-crew`, `harbor-suit`, `track-zip`, `night-pass`, `shop-coat`, `festival-wrap`, `velvet-collar`, `casual-tee`, `ferrari-jacket`, `itadori-hoodie`, `jester-hoodie`, `korean-tshirt`, `leather-jacket`, `manchester-united`, `spidey-hoodie`, `spidey-shirt`, `white-hoodie`, `white-sweatshirt`, `female-bape-hoodie`, `female-blue-dress`, `female-formal-shirt`, `female-black-halter`, `female-fur-hoodie`, `female-newjeans-jersey`, `female-off-shoulder`, `female-sailor-tee`, `female-sports-bra` |
| Headwear | `None` | — | — | `Ferrari Edition Cap`, `Knit Beanie`, `Bucket Hat`, `Fedora`, `Sun Hat`, `Black Cap`, `White Cap`, `New Era Cap`, `rain-crown`, `lookout-hat`, `ducati-cap`, `ferrari-racing-cap`, `monsters-university-cap`, `mugiwara-straw-hat`, `nba-snapback`, `spidey-cap`, `french-beret`, `ribbon-headband`, `ribbon-bow` |
| Eyewear | `None` | — | — | `Tony Stark Glasses`, `Round Frames`, `Aviators`, `Square Frames`, `Cat-Eye Frames`, `Prescription Frames`, `tide-frames`, `dusk-frames`, `oval-gold-frames`, `rose-clear-frames` |
| Earrings | `None` | — | — | `seed-earclips`, `kite-earclips`, `pearl-stud-earrings`, `silver-star-earrings` |
| Neck accessory | `None` | — | — | `moon-chain`, `woven-chain`, `heart-pendant`, `velvet-choker` |
| Makeup | `Off` | — | — | `On` |
| Freckles | `None` | — | — | `Freckles` |
| Tattoo | `(none)` | — | — | `sprig`, `comet`, `waves` |
| Piercing | `(none)` | — | — | `stud`, `ring`, `gem` |

## Male mature

The Adult clean head and 15 prepared Adult facial features retain their shared runtime IDs. Facial Calibration supports 192 shapes.
The workbench shares 10 Adult hairstyles including Bald, for 1920 facial and hairstyle combinations. 38/38 shared gray pigment passes are present.
Complete Mature Avatar shares 5/5 basic outfits and 11 purchased choices, for 50 basic outfit/hair pairings and 9600 complete basic shapes. See the [outfit audit](MATURE-OUTFIT-AUDIT.md) and [technical validation](MATURE-TECHNICAL-VALIDATION.md).
6/6 prepared skin variants for the required aging layer.

| Component | Exact PNG or intentionally bare | Approved substitute | Age-specific representation | Missing or invalid artwork |
| --- | --- | --- | --- | --- |
| Hairstyle | `Tousled`, `Buzz Cut`, `Side Part`, `Bald`, `French Crop`, `Two Block`, `Taper Fade`, `Curtains`, `Low Fade`, `Mullet` | Crop → French Crop, Sweep → Side Part, Middle Part → Curtains | — | `Bob`, `Long`, `Tied`, `Curly Hair`, `Wavy Hair`, `Pompadour`, `Long Layers`, `Braided Hair`, `Ponytail`, `Bun`, `Shaved`, `Short Wolf Cut`, `Braided Shaggy Bob`, `Butterfly Bob`, `Two-Tone Long Layers` |
| Eye shape | `Almond`, `Round`, `Sharp`, `Soft` | — | — | — |
| Eyebrows | `Classic`, `Straight`, `Arched` | — | — | — |
| Nose | `Button`, `Straight`, `Wide`, `Upturned` | — | — | — |
| Mouth | `Natural`, `Smile`, `Full`, `Small` | — | — | — |
| Facial hair | `Clean Shaven`, `Light Stubble`, `Heavy Stubble`, `Mustache`, `Goatee`, `Short Beard`, `Full Beard` | — | — | — |
| Outfit | `0`, `1`, `2`, `3`, `4`, `casual-tee`, `ferrari-jacket`, `itadori-hoodie`, `jester-hoodie`, `korean-tshirt`, `leather-jacket`, `manchester-united`, `spidey-hoodie`, `spidey-shirt`, `white-hoodie`, `white-sweatshirt` | — | — | `canvas-crew`, `harbor-suit`, `track-zip`, `night-pass`, `shop-coat`, `festival-wrap`, `velvet-collar`, `female-bape-hoodie`, `female-blue-dress`, `female-formal-shirt`, `female-black-halter`, `female-fur-hoodie`, `female-newjeans-jersey`, `female-off-shoulder`, `female-sailor-tee`, `female-sports-bra` |
| Headwear | `None`, `Fedora`, `Black Cap`, `White Cap`, `New Era Cap`, `ducati-cap`, `ferrari-racing-cap`, `monsters-university-cap`, `mugiwara-straw-hat`, `nba-snapback`, `spidey-cap` | — | — | `Ferrari Edition Cap`, `Knit Beanie`, `Bucket Hat`, `Sun Hat`, `rain-crown`, `lookout-hat`, `french-beret`, `ribbon-headband`, `ribbon-bow` |
| Eyewear | `None`, `Tony Stark Glasses`, `Round Frames`, `Aviators`, `Square Frames`, `Cat-Eye Frames`, `Prescription Frames`, `tide-frames`, `dusk-frames` | — | — | `oval-gold-frames`, `rose-clear-frames` |
| Earrings | `None`, `seed-earclips`, `kite-earclips` | — | — | `pearl-stud-earrings`, `silver-star-earrings` |
| Neck accessory | `None`, `moon-chain`, `woven-chain` | — | — | `heart-pendant`, `velvet-choker` |
| Makeup | `Off`, `On` | — | — | — |
| Freckles | `None`, `Freckles` | — | — | — |
| Tattoo | `(none)`, `sprig`, `comet`, `waves` | — | — | — |
| Piercing | `(none)`, `stud`, `ring`, `gem` | — | — | — |

## Female mature

The Adult clean head and 15 prepared Adult facial features retain their shared runtime IDs. Facial Calibration supports 192 shapes.
The workbench shares 8 Adult hairstyles including Bald, for 1536 facial and hairstyle combinations. 41/41 shared gray pigment passes are present.
Complete Mature Avatar shares 5/5 basic outfits and 9 purchased choices, for 40 basic outfit/hair pairings and 7680 complete basic shapes. See the [outfit audit](MATURE-OUTFIT-AUDIT.md) and [technical validation](MATURE-TECHNICAL-VALIDATION.md).
6/6 prepared skin variants for the required aging layer.

| Component | Exact PNG or intentionally bare | Approved substitute | Age-specific representation | Missing or invalid artwork |
| --- | --- | --- | --- | --- |
| Hairstyle | `Bob`, `Ponytail`, `Bun`, `Bald`, `Short Wolf Cut`, `Braided Shaggy Bob`, `Butterfly Bob`, `Two-Tone Long Layers` | Wavy Hair → Short Wolf Cut | Crop → Bob, Sweep → Butterfly Bob, Tousled → Short Wolf Cut | `Long`, `Tied`, `Buzz Cut`, `Side Part`, `Middle Part`, `Curly Hair`, `Pompadour`, `Long Layers`, `Braided Hair`, `Shaved`, `French Crop`, `Two Block`, `Taper Fade`, `Curtains`, `Low Fade`, `Mullet` |
| Eye shape | `Almond`, `Round`, `Sharp`, `Soft` | — | — | — |
| Eyebrows | `Classic`, `Straight`, `Arched` | — | — | — |
| Nose | `Button`, `Straight`, `Wide`, `Upturned` | — | — | — |
| Mouth | `Natural`, `Smile`, `Full`, `Small` | — | — | — |
| Facial hair | `Clean Shaven` | — | — | `Light Stubble`, `Heavy Stubble`, `Mustache`, `Goatee`, `Short Beard`, `Full Beard` |
| Outfit | `0`, `1`, `2`, `3`, `4`, `female-bape-hoodie`, `female-blue-dress`, `female-formal-shirt`, `female-black-halter`, `female-fur-hoodie`, `female-newjeans-jersey`, `female-off-shoulder`, `female-sailor-tee`, `female-sports-bra` | — | — | `canvas-crew`, `harbor-suit`, `track-zip`, `night-pass`, `shop-coat`, `festival-wrap`, `velvet-collar`, `casual-tee`, `ferrari-jacket`, `itadori-hoodie`, `jester-hoodie`, `korean-tshirt`, `leather-jacket`, `manchester-united`, `spidey-hoodie`, `spidey-shirt`, `white-hoodie`, `white-sweatshirt` |
| Headwear | `None`, `Fedora`, `Black Cap`, `White Cap`, `New Era Cap`, `ducati-cap`, `ferrari-racing-cap`, `monsters-university-cap`, `mugiwara-straw-hat`, `nba-snapback`, `spidey-cap`, `french-beret`, `ribbon-headband`, `ribbon-bow` | — | — | `Ferrari Edition Cap`, `Knit Beanie`, `Bucket Hat`, `Sun Hat`, `rain-crown`, `lookout-hat` |
| Eyewear | `None`, `Tony Stark Glasses`, `Round Frames`, `Aviators`, `Square Frames`, `Cat-Eye Frames`, `Prescription Frames`, `tide-frames`, `dusk-frames`, `oval-gold-frames`, `rose-clear-frames` | — | — | — |
| Earrings | `None`, `seed-earclips`, `kite-earclips`, `pearl-stud-earrings`, `silver-star-earrings` | — | — | — |
| Neck accessory | `None`, `moon-chain`, `woven-chain`, `heart-pendant`, `velvet-choker` | — | — | — |
| Makeup | `Off`, `On` | — | — | — |
| Freckles | `None`, `Freckles` | — | — | — |
| Tattoo | `(none)`, `sprig`, `comet`, `waves` | — | — | — |
| Piercing | `(none)`, `stud`, `ring`, `gem` | — | — | — |

## Male elder

The Adult clean head and 15 prepared Adult facial features retain their shared runtime IDs. Facial Calibration supports 192 shapes.
The workbench shares 10 Adult hairstyles including Bald, for 1920 facial and hairstyle combinations. 38/38 shared gray pigment passes are present. 1 Elder level-4 extension present.
Complete Elder Avatar shares 5/5 basic outfits and 11 purchased choices, for 50 basic outfit/hair pairings and 9600 complete basic shapes. See the [integration audit](ELDER-INTEGRATION-AUDIT.md) and [technical validation](ELDER-TECHNICAL-VALIDATION.md).
6/6 prepared skin variants for the required aging layer.

| Component | Exact PNG or intentionally bare | Approved substitute | Age-specific representation | Missing or invalid artwork |
| --- | --- | --- | --- | --- |
| Hairstyle | `Tousled`, `Buzz Cut`, `Side Part`, `Bald`, `French Crop`, `Two Block`, `Taper Fade`, `Curtains`, `Low Fade`, `Mullet` | Crop → French Crop, Sweep → Side Part, Middle Part → Curtains | — | `Bob`, `Long`, `Tied`, `Curly Hair`, `Wavy Hair`, `Pompadour`, `Long Layers`, `Braided Hair`, `Ponytail`, `Bun`, `Shaved`, `Short Wolf Cut`, `Braided Shaggy Bob`, `Butterfly Bob`, `Two-Tone Long Layers` |
| Eye shape | `Almond`, `Round`, `Sharp`, `Soft` | — | — | — |
| Eyebrows | `Classic`, `Straight`, `Arched` | — | — | — |
| Nose | `Button`, `Straight`, `Wide`, `Upturned` | — | — | — |
| Mouth | `Natural`, `Smile`, `Full`, `Small` | — | — | — |
| Facial hair | `Clean Shaven`, `Light Stubble`, `Heavy Stubble`, `Mustache`, `Goatee`, `Short Beard`, `Full Beard` | — | — | — |
| Outfit | `0`, `1`, `2`, `3`, `4`, `casual-tee`, `ferrari-jacket`, `itadori-hoodie`, `jester-hoodie`, `korean-tshirt`, `leather-jacket`, `manchester-united`, `spidey-hoodie`, `spidey-shirt`, `white-hoodie`, `white-sweatshirt` | — | — | `canvas-crew`, `harbor-suit`, `track-zip`, `night-pass`, `shop-coat`, `festival-wrap`, `velvet-collar`, `female-bape-hoodie`, `female-blue-dress`, `female-formal-shirt`, `female-black-halter`, `female-fur-hoodie`, `female-newjeans-jersey`, `female-off-shoulder`, `female-sailor-tee`, `female-sports-bra` |
| Headwear | `None`, `Fedora`, `Black Cap`, `White Cap`, `New Era Cap`, `ducati-cap`, `ferrari-racing-cap`, `monsters-university-cap`, `mugiwara-straw-hat`, `nba-snapback`, `spidey-cap` | — | — | `Ferrari Edition Cap`, `Knit Beanie`, `Bucket Hat`, `Sun Hat`, `rain-crown`, `lookout-hat`, `french-beret`, `ribbon-headband`, `ribbon-bow` |
| Eyewear | `None`, `Tony Stark Glasses`, `Round Frames`, `Aviators`, `Square Frames`, `Cat-Eye Frames`, `Prescription Frames`, `tide-frames`, `dusk-frames` | — | — | `oval-gold-frames`, `rose-clear-frames` |
| Earrings | `None`, `seed-earclips`, `kite-earclips` | — | — | `pearl-stud-earrings`, `silver-star-earrings` |
| Neck accessory | `None`, `moon-chain`, `woven-chain` | — | — | `heart-pendant`, `velvet-choker` |
| Makeup | `Off`, `On` | — | — | — |
| Freckles | `None`, `Freckles` | — | — | — |
| Tattoo | `(none)`, `sprig`, `comet`, `waves` | — | — | — |
| Piercing | `(none)`, `stud`, `ring`, `gem` | — | — | — |

## Female elder

The Adult clean head and 15 prepared Adult facial features retain their shared runtime IDs. Facial Calibration supports 192 shapes.
The workbench shares 8 Adult hairstyles including Bald, for 1536 facial and hairstyle combinations. 41/41 shared gray pigment passes are present. 1 Elder level-4 extension present.
Complete Elder Avatar shares 5/5 basic outfits and 9 purchased choices, for 40 basic outfit/hair pairings and 7680 complete basic shapes. See the [integration audit](ELDER-INTEGRATION-AUDIT.md) and [technical validation](ELDER-TECHNICAL-VALIDATION.md).
6/6 prepared skin variants for the required aging layer.

| Component | Exact PNG or intentionally bare | Approved substitute | Age-specific representation | Missing or invalid artwork |
| --- | --- | --- | --- | --- |
| Hairstyle | `Bob`, `Ponytail`, `Bun`, `Bald`, `Short Wolf Cut`, `Braided Shaggy Bob`, `Butterfly Bob`, `Two-Tone Long Layers` | Wavy Hair → Short Wolf Cut | Crop → Bob, Sweep → Butterfly Bob, Tousled → Short Wolf Cut | `Long`, `Tied`, `Buzz Cut`, `Side Part`, `Middle Part`, `Curly Hair`, `Pompadour`, `Long Layers`, `Braided Hair`, `Shaved`, `French Crop`, `Two Block`, `Taper Fade`, `Curtains`, `Low Fade`, `Mullet` |
| Eye shape | `Almond`, `Round`, `Sharp`, `Soft` | — | — | — |
| Eyebrows | `Classic`, `Straight`, `Arched` | — | — | — |
| Nose | `Button`, `Straight`, `Wide`, `Upturned` | — | — | — |
| Mouth | `Natural`, `Smile`, `Full`, `Small` | — | — | — |
| Facial hair | `Clean Shaven` | — | — | `Light Stubble`, `Heavy Stubble`, `Mustache`, `Goatee`, `Short Beard`, `Full Beard` |
| Outfit | `0`, `1`, `2`, `3`, `4`, `female-bape-hoodie`, `female-blue-dress`, `female-formal-shirt`, `female-black-halter`, `female-fur-hoodie`, `female-newjeans-jersey`, `female-off-shoulder`, `female-sailor-tee`, `female-sports-bra` | — | — | `canvas-crew`, `harbor-suit`, `track-zip`, `night-pass`, `shop-coat`, `festival-wrap`, `velvet-collar`, `casual-tee`, `ferrari-jacket`, `itadori-hoodie`, `jester-hoodie`, `korean-tshirt`, `leather-jacket`, `manchester-united`, `spidey-hoodie`, `spidey-shirt`, `white-hoodie`, `white-sweatshirt` |
| Headwear | `None`, `Fedora`, `Black Cap`, `White Cap`, `New Era Cap`, `ducati-cap`, `ferrari-racing-cap`, `monsters-university-cap`, `mugiwara-straw-hat`, `nba-snapback`, `spidey-cap`, `french-beret`, `ribbon-headband`, `ribbon-bow` | — | — | `Ferrari Edition Cap`, `Knit Beanie`, `Bucket Hat`, `Sun Hat`, `rain-crown`, `lookout-hat` |
| Eyewear | `None`, `Tony Stark Glasses`, `Round Frames`, `Aviators`, `Square Frames`, `Cat-Eye Frames`, `Prescription Frames`, `tide-frames`, `dusk-frames`, `oval-gold-frames`, `rose-clear-frames` | — | — | — |
| Earrings | `None`, `seed-earclips`, `kite-earclips`, `pearl-stud-earrings`, `silver-star-earrings` | — | — | — |
| Neck accessory | `None`, `moon-chain`, `woven-chain`, `heart-pendant`, `velvet-choker` | — | — | — |
| Makeup | `Off`, `On` | — | — | — |
| Freckles | `None`, `Freckles` | — | — | — |
| Tattoo | `(none)`, `sprig`, `comet`, `waves` | — | — | — |
| Piercing | `(none)`, `stud`, `ring`, `gem` | — | — | — |

## Palette files

| Family | Original PNG color | Generated variants | Used by |
| --- | --- | --- | --- |
| skin | `0` | `1`, `2`, `3`, `4`, `5` | Teen facial layers, Child facial layers, Infant facial layers, Upper body skin, Button nose, Natural mouth, Straight, Wide, Upturned, Small, Smile, Full, Freckles, Male base head, Button, Natural, Female base head, Mature aging detail, Elder aging detail |
| eye | `Amber` | `Brown`, `Blue`, `Green`, `Gray`, `Violet` | Teen facial layers, Child facial layers, Infant facial layers, Almond amber, Sharp, Round, Soft, Sharp amber |
| hair | `Copper` | `Ink`, `Chestnut`, `Honey`, `Ash`, `Plum` | Teen facial layers, Child facial layers, Infant facial layers, Classic eyebrows, Bob rear hair, Bob foreground hair, Ponytail front hair, Ponytail back hair, Short Wolf Cut front hair, Short Wolf Cut back hair, Natural Messy Bun front hair, Natural Messy Bun back hair, Braided Shaggy Bob front hair, Braided Shaggy Bob back hair, Butterfly Bob front hair, Butterfly Bob back hair, Two-Tone Long Layers front hair, Two-Tone Long Layers back hair, Straight, Arched, Side Part, Buzz Cut, French Crop, Two Block, Taper Fade, Curtains, Low Fade, Mullet, Mullet rear hair, Light Stubble, Heavy Stubble, Mustache, Goatee, Short Beard, Full Beard, Classic, Tousled rear hair, Tousled foreground hair, Teen fitted hairstyles, Child fitted hairstyles, Infant fitted hairstyles |
