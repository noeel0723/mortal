# Avatar PNG templates

The four PNGs under `references/` are the source of truth. The preview displays the two complete portraits beside the corresponding clean heads. Game composition uses the clean heads. Keep all four files at their original sizes and preserve their alpha and pixel edges.

| File | Source pixels | PNG color | Alpha behavior | Bounds at alpha ≥ 128 |
| --- | --- | --- | --- | --- |
| `male_reference.png` | 1254 × 1254 | 8-bit RGBA | Zero, partial and opaque alpha | (181, 106) to (1073, 1253) |
| `female_reference.png` | 1200 × 1200 | 8-bit RGBA | Binary alpha, 0 or 255 | (190, 114) to (1014, 1199) |
| `male_adult_base.png` | 1254 × 1254 | 8-bit RGBA | Zero, partial and opaque alpha | (340, 195) to (911, 1088) |
| `female_adult_base.png` | 1254 × 1254 | 8-bit RGBA | Zero, partial and opaque alpha | (342, 193) to (911, 1091) |

None of these PNGs declares a physical DPI in a pHYs chunk. Both heads have visible stair steps of roughly 14–16 source pixels along their silhouettes, with smaller antialiasing transitions. The complete portraits show similar enlarged pixel clusters, with visibly smaller blocks in the 1200 px image. Use the source-pixel coordinates in the manifest for alignment. A single inferred sprite grid would move some edges off their original positions. Subtle alpha outside the visible silhouette is preserved. Threshold bounds above are inspection measurements and are never used to crop or render the files.

## Preview

Run `npm run web` and open `http://127.0.0.1:5173/avatar-preview.html`. Choose a template, toggle the base head and guides, select an anchor to highlight it, or switch to 1:1 source pixels. When optional PNG components are registered, the preview lists compatible entries for that template and lets you show or hide them independently. Run `npm run test:web:avatar-preview` while the development server is running to verify the preview. The finished references are included in this development page. The production game build uses the usual entry page.

## Registering components

The shared manifest lives in `src/portraits/avatarManifest.ts`. Both adult templates have a 1254 × 1254 canvas. Coordinates start at the upper-left canvas corner and are expressed in source pixels. Left and right refer to the viewer. The base heads use a 1:1 frame, centered near x=626–627 without scaling or cropping. Crown, earlobe, chin, and collar points follow the clean heads. Brow, eye, glasses, nose, and mouth placements are working guides aligned from the complete reference portraits.

Place supplied layers in `assets/avatars/layers/` and register each by a stable ID, slot, compatible template IDs, actual pixel size, target anchor, and source pivot. The pivot is where that feature attaches within the supplied PNG. Placement is the target anchor minus the source pivot times the optional scale. Use `origin` with a zero pivot for a layer authored on the full canvas. A shared asset uses one PNG and pivot with the corresponding anchor on each template. Assets with different eye spacing, fitting or silhouettes can declare only the matching template. The shared slot order places back hair and outfits behind the clean head, and puts eyewear beneath front hair.

Game recipes are registered only once the supplied art covers the saved appearance they match. The game uses a complete procedural avatar if a matching recipe, its required PNGs, or a supported age template is unavailable. It also falls back as a whole if a selected layer cannot load. The manifest contains two adult base heads and one complete prototype recipe awaiting visual approval.

## Complete Male Face preset

The preset is for adult male alignment in the development preview. It shows the base plus eyes, eyebrows, nose, and mouth alongside the original finished portrait. Select **Base Head** to inspect the template alone. Each layer and each anchor marker has its own visibility control. The preview also renders the composition beside the reference at **144 px**, **44 px**, and **36 px**.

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

## Complete Male Avatar prototype

The development preview opens **Complete Male Avatar** for the male adult. **Complete Male Face** and **Base Head** remain available. The two hair passes, suit body, collar, head, and existing face layers each have their own toggle. The side-by-side view uses the original reference and exposes 1:1, 144 px, 44 px, and 36 px views.

All three supplied sources are non-interlaced 8-bit RGBA, 1254 × 1254, with partial alpha at some edges. None declares a physical DPI. The original contours are built from enlarged pixel steps. Representative edges hold for 12–15 rows on the rear hair, 13–16 on the foreground hair, and 12–15 on the shoulders. Transparent areas carry faint matte specks. The preparation script keeps adjacent soft edges and clears detached fringe pixels with almost no opacity.

| Source | Visible bounds at alpha ≥ 128 | Alignment |
| --- | --- | --- |
| `hair_male_tousled_back.png` | (250,105)–(1009,934) | 100%, source origin retained |
| `hair_male_tousled_front.png` | (175,111)–(1086,858) | 83% nearest-neighbor, source origin maps to (102,12) |
| `outfit_male_formal_suit.png` | (182,916)–(1073,1253) | 100%, translated (−8,0) |

The rear hair stays behind the head. The preparation cuts it off from y=824 and masks the portion inside the lower jaw silhouette from y=765. Side strands outside that silhouette remain. Foreground hair studies at 80%, 83%, and 85% were checked against the finished reference and the approved face. The 83% registration tracks the crown and temple contours and keeps both pupils visible under the bangs. The approved face layers, original base head, and anchors retain their original placement.

The outfit uses the existing neck and collar alignment. Its collar pass covers x=416–836 through y=1101, past the soft edge of the neck raster. The shoulders and remaining bust use the outfit pass behind the head. Every retained suit pixel belongs to a single pass, and both use the same 894 × 339 frame so their boundary stays aligned at smaller sizes. The generated layers are `hair_male_tousled_back.png`, `hair_male_tousled_front.png`, `outfit_male_formal_suit.png`, and `collar_male_formal_suit.png` under `layers/aligned/`. Run `node scripts/align-male-avatar-bust.mjs` to regenerate them.

The complete recipe is registered with `enabled: false` pending visual approval. Its intended match is the adult male base with skin and background index 0, the basic Ink Layers outfit, copper Tousled hair, almond amber eyes, classic brows, button nose, and natural mouth. Cosmetic overrides and additional equipment use the procedural fallback. The compiled game continues using the procedural portrait for this recipe while it is disabled. Other ages and unsupported appearances continue using their existing fallback.
