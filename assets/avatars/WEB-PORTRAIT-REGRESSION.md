# Web portrait visual regression

## Reproduction

On baseline `f735ab2`, the Vite Custom Life form rendered the default Female Tousled / Ink / Almond / Blue selection as two modular PNG portraits. `infant-female` and `adult-female` each rendered nine decoded layers at 128 × 128 CSS pixels. The adult used the Ink variants of both Short Wolf Cut passes. The clean run showed no PNG request failures and had no active service worker.

The visual regression came from the unconditional `smooth` prop introduced by `c25c1f9`. Each layer used Chromium's `auto` interpolation in the gameplay UI. The approved renderer at `a30fc88` used `pixelated`. A separate reproduction returned a single HTTP 503 for the infant's front hair. Before the fix, the infant remained on the complete procedural portrait while the adult rendered successfully.

## Sampling and fallback

Custom Life, My Appearance, and full portraits use `pixelated` sampling. Face-focused header and relationship thumbnails keep explicit smooth sampling, their 52 and 56 CSS pixel sizes, and their existing crop. Gameplay portraits remain transparent.

Each required raster is decoded for its current scene. A failed URL gets one fresh request. In production, the service worker bypasses a stale cached response for that retry and stores a successful response under the canonical asset URL. Pigmented hair retries failed source rasters as well. The renderer shows the procedural portrait while the required layers load and after a persistent failure. A failed or detached scene cannot replace the image readiness of a newer scene.

On Vite, inspect a portrait's `data-avatar-target-template`, `data-avatar-state`, `data-avatar-required-layers`, and `data-avatar-issue` attributes. These distinguish loading, a complete PNG portrait, unsupported selections, missing source mappings, image load/decode failures, and hair composition failures. Runtime image errors identify the layer and source. Chromium exposes the HTTP status separately in the Network panel. The production renderer continues to expose `data-avatar-renderer` and the resolved `data-avatar-template` on complete PNG portraits.

The manifest still resolves 1,579 runtime PNG paths for twelve production templates. The changes use the approved files, palette mappings, frames, and anatomical guides.

## Regression checks

- Set `MORTAL_WEB_URL` to the production server and run `npm run test:web:portrait-rendering`. For Vite, also set `MORTAL_PORTRAIT_DEV=1` to assert development diagnostics. `MORTAL_PORTRAIT_SCREENSHOTS` captures the browser-rendered comparisons.
- The Custom Life suite checks both genders, all four infant hairstyles, the matched adult portraits, the exact reported Female palette, a delayed request across rapid changes, recovery after one failed download, and complete fallback after two corrupt responses.
- The lifespan suite covers all six stages, 144 px profile captures when `MORTAL_LIFESPAN_SCREENSHOTS` is set, and an isolated production cache corrupted on purpose. The cached image must repair without navigating away and remain available on the next offline load.
- The equivalent Custom Life and workbench compositions rendered the same nine files in the same order for each Female template. The compact header and relationship frames were measured at 52 and 56 px.
- Typecheck, lint, the web build, and all 388 unit tests passed. Browser suites passed for avatar preview, avatar game, lifespan, personal style, social, and portrait rendering. The portrait rendering suite passed against Vite and the production build.

## Files changed

| File | Change |
|---|---|
| `web/portraits.tsx` | Full-portrait sampling, explicit compact smoothing, and catalog diagnostics |
| `web/avatarPng.tsx` | Per-scene decoding, raster retry, and loading diagnostics |
| `web/avatarHairCanvas.ts` | Shared retry URL and hair source recovery |
| `web/offline.js` | Cache bypass on retry and replacement under the canonical URL |
| `scripts/test-portrait-rendering-browser.mjs` | Custom Life image and fallback regressions |
| `scripts/test-lifespan-avatar-browser.mjs` | Corrupt-cache recovery and offline regression |
| `package.json` | Portrait rendering test command |
| `assets/avatars/WEB-PORTRAIT-REGRESSION.md` | Reproduction and validation record |
