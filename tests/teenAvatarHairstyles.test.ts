import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { appearanceOptions } from '../src/engine/appearance.ts';
import type { Appearance } from '../src/engine/appearance.ts';
import { avatarManifest, femaleAvatarDefaults, hairstyleNeedsOutfitReview, maleAvatarDefaults } from '../src/portraits/avatarManifest.ts';
import { avatarVariantFile } from '../src/portraits/avatarPalettes.ts';
import { composeAvatar, resolveAvatarFace, resolveAvatarHairstyle, resolvePlayableAvatar, webAvatarTemplateSupport } from '../src/portraits/avatarScene.ts';
import { teenHairstyleFrames } from '../src/portraits/teenHairstyleFrames.ts';

const root = new URL('../assets/avatars/', import.meta.url);
const source = (path: string) => existsSync(new URL(path, root)) ? path : undefined;
const { readRgba } = createRequire(import.meta.url)('../scripts/lib/avatar-png.mjs') as {
  readRgba: (path: URL, size: readonly [number, number]) => Uint8Array;
};
const entries = [
  ['teen-male', 'adult-male', 'man', maleAvatarDefaults],
  ['teen-female', 'adult-female', 'woman', femaleAvatarDefaults],
] as const;
const hairSlots = ['backHair', 'frontHair'];
const isHair = ({ slot }: { slot: string }) => hairSlots.includes(slot);
const transparent = new Uint8Array(4);
const fitsFor = (id: 'teen-male' | 'teen-female') => id === 'teen-male' ?
  Object.entries(teenHairstyleFrames['teen-male']) : Object.entries(teenHairstyleFrames['teen-female']);

test('every adult hairstyle has an independently fitted Teen group under its existing Appearance ID', () => {
  let rasterCount = 0;
  for (const [id, adult, gender, appearance] of entries) {
    const adultTemplate = avatarManifest.templates[adult]!;
    const adultCatalog = avatarManifest.catalog[adult]!.hair!;
    const teenCatalog = avatarManifest.catalog[id]!.hair!;
    assert.deepEqual(Object.keys(teenCatalog).sort(), Object.keys(adultCatalog).sort());
    assert.deepEqual(teenCatalog.Bald, {});
    for (const [choice, fit] of fitsFor(id)) {
      const style = choice as Appearance['hair'];
      assert.ok(appearanceOptions.hair.values.includes(style));
      assert.equal(hairstyleNeedsOutfitReview(id, style), fit.outfitReview);
      assert.deepEqual(fit.transform.from, adultTemplate.anchors.crown);
      assert.deepEqual(fit.layers.map(({ slot }) => slot).sort(), Object.keys(adultCatalog[choice]!).sort());
      const face = resolveAvatarFace(id, appearance, source);
      const composition = resolveAvatarHairstyle(id, { ...appearance, hair: style }, source);
      assert.deepEqual(composition.issues, []);
      assert.deepEqual(composition.layers.filter((layer) => !isHair(layer)), face.layers);
      const headIndex = composition.layers.findIndex(({ slot }) => slot === 'head');
      for (const { id: assetId, slot, adultAsset, frame } of fit.layers) {
        rasterCount++;
        const asset = avatarManifest.layers[assetId]!;
        const adultLayer = avatarManifest.layers[adultAsset]!;
        const layer = composition.layers.find(({ id: layerId }) => layerId === assetId)!;
        assert.equal(teenCatalog[choice]?.[slot], assetId);
        assert.deepEqual(asset.templates, [id]);
        assert.deepEqual(adultLayer.templates, [adult, adult.replace('adult-', 'mature-'), adult.replace('adult-', 'elder-')]);
        assert.equal(asset.sourceFile, adultLayer.sourceFile);
        assert.equal(asset.palette, adultLayer.palette);
        assert.equal(asset.palette?.family, 'hair');
        const [x, y, width, height] = frame;
        assert.deepEqual(layer.frame, { x, y, width, height });
        assert.equal(composition.layers.indexOf(layer) < headIndex, slot === 'backHair');
        for (const variant of asset.palette!.variants) {
          assert.ok(source(avatarVariantFile(asset.file, 'hair', variant)));
        }
      }
    }
    const bald = resolveAvatarHairstyle(id, { ...appearance, hair: 'Bald' }, source);
    assert.deepEqual(bald.layers, resolveAvatarFace(id, appearance, source).layers);
    assert.deepEqual(bald.issues, []);
    const at17 = resolvePlayableAvatar(appearance, 17, gender, source, avatarManifest, webAvatarTemplateSupport);
    assert.equal(at17.mode, 'png');
    assert.equal(at17.templateId, id);
    assert.equal(resolvePlayableAvatar(appearance, 18, gender, source, avatarManifest, webAvatarTemplateSupport).mode, 'png');
  }
  assert.equal(rasterCount, 25);
});

test('shared transforms preserve original adult pixels and palette colors on every fitted pass', () => {
  for (const [id, adult] of entries) {
    const adultTemplate = avatarManifest.templates[adult]!;
    for (const [style, { transform, layers }] of fitsFor(id)) {
      const lower: readonly [number, number, number] | undefined = 'lower' in transform ? transform.lower : undefined;
      const { scale: [sx, sy], from: [fromX, fromY], to: [toX, toY] } = transform;
      for (const { id: assetId, adultAsset, frame: [x, y, width, height] } of layers) {
        const asset = avatarManifest.layers[assetId]!;
        const adultLayer = avatarManifest.layers[adultAsset]!;
        const [anchorX, anchorY] = adultTemplate.anchors[adultLayer.anchor];
        const [pivotX, pivotY] = adultLayer.pivot;
        const [adultWidth, adultHeight] = adultLayer.size;
        const original = readRgba(new URL(asset.file, root), asset.size);
        for (const color of ['Copper', style === 'Ponytail' ? 'Honey' : 'Ink'] as const) {
          const adultFile = color === 'Copper' ? adultLayer.file : avatarVariantFile(adultLayer.file, 'hair', color);
          const adultPixels = readRgba(new URL(adultFile, root), adultLayer.size);
          const file = color === 'Copper' ? asset.file : avatarVariantFile(asset.file, 'hair', color);
          const pixels = color === 'Copper' ? original : readRgba(new URL(file, root), asset.size);
          assert.equal(readFileSync(new URL(file, root)).subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
          let samples = 0;
          for (let row = 0; row < height; row += 17) {
            const ty = y + row + .5;
            const ay = Math.floor(lower && ty >= lower[1] ? lower[0] + (ty - lower[1]) / lower[2] : fromY + (ty - toY) / sy) - anchorY + pivotY;
            for (let col = 0; col < width; col += 19) {
              const ax = Math.floor(fromX + (x + col + .5 - toX) / sx) - anchorX + pivotX;
              const fitted = (row * width + col) * 4;
              const input = (ay * adultWidth + ax) * 4;
              const covered = ax >= 0 && ax < adultWidth && ay >= 0 && ay < adultHeight && adultPixels[input + 3];
              assert.deepEqual(pixels.subarray(fitted, fitted + 4), covered ? adultPixels.subarray(input, input + 4) : transparent);
              assert.equal(pixels[fitted + 3], original[fitted + 3]);
              if (covered) samples++;
            }
          }
          assert.ok(samples > 0, file);
        }
      }
    }
  }
});

test('Teen hairstyle diagnostics retain the face and reject incompatible and missing passes', () => {
  const appearance = { ...maleAvatarDefaults, hairColor: 'Ash' as const };
  const maleBack = 'hair_teen_male_tousled_back';
  const missing = resolveAvatarHairstyle('teen-male', appearance, (file) => file.includes(maleBack) ? undefined : source(file));
  assert.match(missing.issues.join(' '), /Missing PNG:.*tousled_back.*hair-ash/);
  assert.ok(missing.layers.some(({ slot }) => slot === 'head'));
  const unsupported = resolveAvatarHairstyle('teen-male', { ...appearance, hair: 'Bob' }, source);
  assert.match(unsupported.issues.join(' '), /No PNG mapping for hair: Bob/);
  assert.ok(!unsupported.layers.some(isHair));
  for (const template of ['teen-female', 'adult-male', 'adult-female'] as const) {
    const incompatible = composeAvatar(template, { backHair: maleBack }, source);
    assert.match(incompatible.issues.join(' '), /incompatible/);
  }
  const missingOutfit = resolvePlayableAvatar({ ...appearance, wear: { outfit: 'leather-jacket' } }, 15, 'man', source, avatarManifest, ['teen-male']);
  assert.equal(missingOutfit.mode, 'procedural');
  assert.match(missingOutfit.issues.join(' '), /No PNG mapping for outfit/);
});
