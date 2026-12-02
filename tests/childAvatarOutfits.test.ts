import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { avatarManifest, femaleAvatarDefaults, fittedBasicOutfitLabels, hairstyleReviewedForOutfit, maleAvatarDefaults } from '../src/portraits/avatarManifest.ts';
import type { AvatarCatalog, AvatarManifest, AvatarPoint } from '../src/portraits/avatarManifest.ts';
import { webAvatarRuntimeFiles } from '../src/portraits/avatarRuntimeFiles.ts';
import { resolveAvatarPrototype, resolvePlayableAvatar, webAvatarTemplateSupport } from '../src/portraits/avatarScene.ts';
import type { AvatarResolution } from '../src/portraits/avatarScene.ts';
import { childOutfitFrames } from '../src/portraits/childOutfitFrames.ts';
import type { Appearance } from '../src/engine/appearance.ts';

const root = new URL('../assets/avatars/', import.meta.url);
const require = createRequire(import.meta.url);
const { readRgba } = require('../scripts/lib/avatar-png.mjs') as {
  readRgba: (file: URL, size: readonly [number, number]) => Uint8Array;
};
const styles = [
  { id: 'child-male', gender: 'man', base: maleAvatarDefaults,
    labels: ['Raglan Crewneck', 'Blue Layers', 'Graphite Sports Tee', 'Denim Jacket', 'Ivory Quarter-Zip'] },
  { id: 'child-female', gender: 'woman', base: femaleAvatarDefaults,
    labels: ['Hanni Layered Tee', 'Layered Sailor Tee', 'Blue Half-Zip', 'NewJeans Jersey', 'Ribbon Blouse'] },
] as const;
const childFiles = new Set(webAvatarRuntimeFiles(avatarManifest, styles.map(({ id }) => id)));
const source = (path: string) => childFiles.has(path) ? path : undefined;

function contains(points: readonly AvatarPoint[], x: number, y: number) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, ay] = points[j]!, [bx, by] = points[i]!;
    if ((ay > y) !== (by > y) && x < ax + (bx - ax) * (y - ay) / (by - ay)) inside = !inside;
  }
  return inside;
}

test('Child outfit passes reconstruct the opaque fabric and retain only the bounded neck opening', () => {
  for (const { id, base } of styles) {
    const template = avatarManifest.templates[id]!;
    const [width, height] = template.size;
    const head = readRgba(new URL(avatarManifest.layers[template.base]!.file, root), template.size);
    const [center, yNeck] = template.anchors.neck;
    for (const [index, fit] of Object.entries(childOutfitFrames[id])) {
      const original = readRgba(new URL(fit.sourceFile, root), [1254, 1254]);
      const appearance = { ...base, outfit: Number(index), hair: 'Bald' } as const;
      const scene = resolveAvatarPrototype(id, appearance, source);
      const fabric = new Uint8Array(width * height);
      assert.deepEqual(scene.issues, []);
      assert.deepEqual(scene.layers.find(({ slot }) => slot === 'head')?.clipShape, fit.neckAperture);
      assert.ok(contains(fit.neckAperture, center + .5, fit.necklineY - .5));
      assert.ok(!contains(fit.neckAperture, center + .5, fit.necklineY + .5));
      for (const { id: layerId, slot, frame: [x, y, w, h] } of fit.layers) {
        const asset = avatarManifest.layers[layerId]!;
        const fitted = scene.layers.find(({ id }) => id === layerId)!;
        assert.deepEqual(asset.templates, [id]);
        assert.deepEqual(asset.pivot, [center - x, yNeck - y]);
        assert.equal(asset.sourceFile, fit.sourceFile);
        assert.deepEqual(fitted.frame, { x, y, width: w, height: h });
        const pixels = readRgba(new URL(asset.file, root), [w, h]);
        // Recheck the garment colors independently against the raw source palette.
        const pigments = new Set(new Uint32Array(original.buffer));
        let opaque = 0;
        for (let row = 0; row < h; row++) for (let col = 0; col < w; col++) {
          const i = (row * w + col) * 4;
          const a = pixels[i + 3]!;
          if (!a) continue;
          const cell = (y + row) * width + x + col;
          if (fabric[cell] || Boolean(head[cell * 4 + 3]) !== (slot === 'collar')) {
            assert.fail(`Noncomplementary pass at ${layerId}/${col},${row}`);
          }
          if (a >= 128) opaque++;
          fabric[cell] = a;
          const color = (pixels[i]! | pixels[i + 1]! << 8 | pixels[i + 2]! << 16 | a << 24) >>> 0;
          if (!pigments.has(color)) assert.fail(`Unexpected resampled pigment in ${layerId}`);
        }
        assert.ok(opaque > 1000, layerId);
      }
      for (let x = center - 60; x <= center + 60; x++) {
        const join = Array.from({ length: 180 }, (_, n) => n + template.anchors.chin[1])
          .find((y) => fabric[y * width + x]! >= 128);
        assert.notEqual(join, undefined);
        assert.ok(head[(join! * width + x) * 4 + 3]! >= 128);
        for (let y = Math.max(join!, fit.necklineY); y < height; y++) assert.ok(fabric[y * width + x]! >= 128);
      }
    }
  }
});

test('all 90 reviewed Child hair and basic outfit combinations compose and labels match the fitted garments', () => {
  let reviewed = 0;
  for (const { id, gender, base, labels } of styles) {
    assert.deepEqual(fittedBasicOutfitLabels(id), labels);
    assert.deepEqual(Object.keys(avatarManifest.catalog[id]!.outfit!), ['0', '1', '2', '3', '4']);
    assert.equal(hairstyleReviewedForOutfit(id, '5', base.hair), false);
    assert.equal(hairstyleReviewedForOutfit(id, 'leather-jacket', base.hair), false);
    for (let outfit = 0; outfit < 5; outfit++) for (const hair of Object.keys(avatarManifest.catalog[id]!.hair!) as Appearance['hair'][]) {
      const appearance = { ...base, outfit, hair, skin: 5, hairColor: 'Honey', eyeColor: 'Violet' } as const;
      const resolution: AvatarResolution<string> = resolvePlayableAvatar(appearance, 7, gender, source, avatarManifest, [id]);
      assert.equal(resolution.mode, 'png');
      assert.equal(hairstyleReviewedForOutfit(id, String(outfit), hair), true);
      assert.deepEqual(resolution.scene.layers.map(({ slot }) => slot), [
        ...(avatarManifest.catalog[id]!.hair![hair]?.backHair ? ['backHair'] : []),
        'outfit', 'head', 'collar', 'eyebrows', 'eyes', 'nose', 'mouth', ...(hair === 'Bald' ? [] : ['frontHair']),
      ]);
      reviewed++;
    }
  }
  assert.equal(reviewed, 90);
});

test('Child substitutions respect exact artwork, stored identities and strict missing-layer fallback', () => {
  const id = 'child-male';
  for (const [hair, substitute] of [['Crop', 'French Crop'], ['Sweep', 'Side Part']] as const) {
    const appearance = { ...maleAvatarDefaults, hair, hairColor: 'Plum' } as const;
    const preserved = structuredClone(appearance);
    const scene = resolveAvatarPrototype(id, appearance, source);
    assert.deepEqual(scene.issues, []);
    const hairDecision = scene.compatibility?.find(({ component }) => component === 'hair');
    assert.equal(hairDecision?.status, 'substituted');
    assert.equal(hairDecision?.requested, hair);
    assert.equal(hairDecision?.resolved, substitute);
    assert.match(scene.layers.find(({ slot }) => slot === 'frontHair')!.source, /hair-plum\.png$/);
    const catalog = avatarManifest.catalog[id]!;
    // Simulate exact artwork becoming available for the requested ID.
    const exact: AvatarCatalog = { ...catalog, hair: { ...catalog.hair, [hair]: catalog.hair!.Tousled! } };
    const manifest: AvatarManifest = { ...avatarManifest, catalog: { ...avatarManifest.catalog, [id]: exact } };
    assert.equal(resolveAvatarPrototype(id, appearance, source, manifest).compatibility?.find(({ component }) =>
      component === 'hair')?.status, 'exact');
    assert.deepEqual(appearance, preserved);
  }
  for (const [template, gender, appearance, component] of [
    [id, 'man', { ...maleAvatarDefaults, hair: 'Middle Part' }, 'hair'],
    ['child-female', 'woman', { ...femaleAvatarDefaults, hair: 'Wavy Hair' }, 'hair'],
    [id, 'man', { ...maleAvatarDefaults, wear: { outfit: 'leather-jacket' } }, 'outfit'],
    [id, 'man', { ...maleAvatarDefaults, wear: { hat: 'spidey-cap' } }, 'hat'],
  ] as const) {
    const saved = structuredClone(appearance);
    const resolution: AvatarResolution<string> = resolvePlayableAvatar(appearance, 7, gender, source, avatarManifest, [template]);
    assert.equal(resolution.mode, 'procedural');
    assert.equal(resolution.preview?.compatibility?.find((decision) => decision.component === component)?.status, 'unresolved');
    assert.deepEqual(appearance, saved);
  }
  const missing = resolvePlayableAvatar(maleAvatarDefaults, 7, 'man', (path) => path.includes('/collar_child_') ? undefined : source(path),
    avatarManifest, [id]);
  assert.equal(missing.mode, 'procedural');
  assert.equal(missing.preview?.compatibility?.find(({ component }) => component === 'outfit')?.status, 'invalid-asset');
  const catalog = avatarManifest.catalog[id]!;
  const invalid: AvatarManifest = { ...avatarManifest, catalog: { ...avatarManifest.catalog, [id]: {
    ...catalog, outfit: { ...catalog.outfit, 0: { outfit: catalog.outfit!['0']!.outfit } },
  } } };
  assert.match(resolveAvatarPrototype(id, maleAvatarDefaults, source, invalid).issues.join(), /No PNG mapping for outfit/);
});

test('complete Child outfits resolve from the production map at all Child ages', () => {
  assert.equal(childFiles.size, 366);
  assert.equal([...childFiles].filter((path) => /\/(outfit|collar)_child_/.test(path)).length, 20);
  const shared = webAvatarRuntimeFiles(avatarManifest, ['adult-male', 'adult-female', 'teen-male', 'teen-female']).filter((path) => childFiles.has(path));
  assert.equal(shared.length, 4);
  assert.ok(shared.every((path) => /\/eyewear_(?:male|female)_basic_(?:prescription|square_frames)\.png$/.test(path)));
  const production = new Set(webAvatarRuntimeFiles());
  for (const path of childFiles) assert.ok(production.has(path), path);
  for (const { id, gender, base } of styles) for (const age of [3, 7, 11]) {
    const resolution = resolvePlayableAvatar(base, age, gender, (file) => production.has(file) ? file : undefined, avatarManifest, webAvatarTemplateSupport);
    assert.equal(resolution.mode, 'png');
    assert.equal(resolution.templateId, id);
  }
});
