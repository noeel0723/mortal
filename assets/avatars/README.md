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

Game recipes are registered only once the supplied art covers the saved appearance they match. The game uses a complete procedural avatar if a matching recipe, its required PNGs, or a supported age template is unavailable. It also falls back as a whole if a selected layer cannot load. At this milestone the manifest contains the two adult base heads and zero complete recipes.
