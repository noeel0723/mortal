import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { creationAppearance } from '../src/engine/appearance.ts';
import { avatarManifest, hairstyleNeedsOutfitReview } from '../src/portraits/avatarManifest.ts';
import { avatarVariantFile } from '../src/portraits/avatarPalettes.ts';
import { webAvatarRuntimeFiles } from '../src/portraits/avatarRuntimeFiles.ts';
import { composeAvatar, resolveAvatarHairstyle, resolvePlayableAvatar, webAvatarTemplateSupport } from '../src/portraits/avatarScene.ts';
import type { AvatarResolution } from '../src/portraits/avatarScene.ts';
import { childHairstyleFrames } from '../src/portraits/childHairstyleFrames.ts';
import { teenHairstyleFrames } from '../src/portraits/teenHairstyleFrames.ts';

const root = new URL('../assets/avatars/', import.meta.url);
const { readRgba } = createRequire(import.meta.url)('../scripts/lib/avatar-png.mjs') as {
  readRgba: (url: URL, size: readonly [number, number]) => Uint8Array;
};
const sexes = ['male', 'female'] as const;
const supported = {
  male: ['Tousled', 'Side Part', 'Buzz Cut', 'French Crop', 'Two Block', 'Taper Fade', 'Curtains', 'Low Fade', 'Mullet'],
  female: ['Bob', 'Ponytail', 'Short Wolf Cut', 'Bun', 'Braided Shaggy Bob', 'Butterfly Bob', 'Two-Tone Long Layers'],
};
type Fits = typeof childHairstyleFrames;
type Fit = Fits['child-male'][keyof Fits['child-male']] | Fits['child-female'][keyof Fits['child-female']];
const fitsFor = (sex: typeof sexes[number]) => Object.entries(childHairstyleFrames[`child-${sex}`]) as [string, Fit][];
const workbench = new Set(webAvatarRuntimeFiles(avatarManifest, ['child-male', 'child-female']));
const source = (path: string) => workbench.has(path) ? path : undefined;

test('Child hair passes use a common source transform and reconstruct the exact template frames', () => {
  for (const sex of sexes) {
    const id = `child-${sex}` as const;
    const template = avatarManifest.templates[id]!;
    const adult = avatarManifest.templates[`adult-${sex}`]!;
    const teen = teenHairstyleFrames[`teen-${sex}`] as Readonly<Record<string, { layers: readonly { adultAsset: string; slot: string }[] }>>;
    for (const [choice, { layers, transform }] of fitsFor(sex)) {
      assert.deepEqual(transform.from, adult.anchors.crown);
      assert.ok(Math.abs(transform.to[1] - template.anchors.crown[1]) < 32);
      for (const { id: assetId, adultAsset, frame: [x, y, w, h], slot } of layers) {
        const asset = avatarManifest.layers[assetId]!;
        const input = avatarManifest.layers[adultAsset]!;
        assert.ok(teen[choice]?.layers.some((entry) => entry.slot === slot && entry.adultAsset === adultAsset));
        assert.deepEqual(asset.templates, [id]);
        assert.equal(asset.slot, slot);
        assert.equal(asset.anchor, 'crown');
        assert.deepEqual(asset.pivot, [template.anchors.crown[0] - x, template.anchors.crown[1] - y]);
        assert.equal(asset.sourceFile, input.sourceFile);
        assert.equal(readFileSync(new URL(input.sourceFile!, root)).subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
        assert.deepEqual(asset.palette, input.palette);
        assert.deepEqual(composeAvatar(id, { [slot]: assetId }, source).layers.find((layer) => layer.slot === slot)?.frame,
          { x, y, width: w, height: h });
        const fitted = readRgba(new URL(asset.file, root), [w, h]);
        const original = readRgba(new URL(input.file, root), input.size);
        const left = adult.anchors.crown[0] - input.pivot[0], top = adult.anchors.crown[1] - input.pivot[1];
        let sampled = 0;
        for (let row = 3; row < h; row += 13) for (let col = 2; col < w; col += 11) {
          const index = (row * w + col) * 4;
          if (!fitted[index + 3]) continue;
          const targetY = y + row + .5;
          let scaleX: number = transform.scale[0];
          if ('temple' in transform) {
            const [start, peak, end, change] = transform.temple;
            if (targetY >= start && targetY <= end) {
              scaleX += change * (targetY < peak ? (targetY - start) / (peak - start) : (end - targetY) / (end - peak));
            }
          }
          const sourceY = 'lower' in transform && targetY >= transform.lower[1] ?
            transform.lower[0] + (targetY - transform.lower[1]) / transform.lower[2] :
            transform.from[1] + (targetY - transform.to[1]) / transform.scale[1];
          const sourceX = transform.from[0] + (x + col + .5 - transform.to[0]) / scaleX;
          const offset = ((Math.floor(sourceY) - top) * input.size[0] + Math.floor(sourceX) - left) * 4;
          const pixel = original.subarray(offset, offset + 4);
          if (pixel.some((value, channel) => value !== fitted[index + channel])) assert.fail(`Incorrect shared transform for ${assetId}`);
          sampled++;
        }
        assert.ok(sampled > 65, assetId);
      }
    }
  }
});

test('all fitted styles, Bald, and unsupported choices resolve with explicit Child diagnostics', () => {
  for (const sex of sexes) {
    const id = `child-${sex}` as const;
    const styles = fitsFor(sex);
    const catalog = avatarManifest.catalog[id]!.hair!;
    assert.deepEqual(Object.keys(catalog), ['Bald', ...supported[sex]]);
    for (const [choice, fit] of styles) {
      const hair = choice as typeof creationAppearance.hair;
      const appearance = { ...creationAppearance, hair, hairColor: 'Honey' } as const;
      const actual = resolveAvatarHairstyle(id, appearance, source);
      assert.deepEqual(actual.issues, []);
      assert.equal(actual.compatibility?.find(({ component }) => component === 'hair')?.status, 'exact');
      assert.deepEqual(actual.layers.filter(({ slot }) => /Hair$/.test(slot)).map(({ slot }) => slot),
        (fit.layers.length === 2 ? ['backHair', 'frontHair'] : ['frontHair']));
      assert.ok(actual.layers.every(({ slot, source }) => !/Hair$/.test(slot) || source.includes('.hair-honey.png')));
      assert.equal(hairstyleNeedsOutfitReview(id, hair), fit.outfitReview);
    }
    const bald = resolveAvatarHairstyle(id, { ...creationAppearance, hair: 'Bald' }, source);
    assert.deepEqual(bald.issues, []);
    assert.equal(bald.layers.length, 5);
    assert.equal(bald.compatibility?.find(({ component }) => component === 'hair')?.status, 'exact');
    const hair = sex === 'male' ? 'Middle Part' : 'Wavy Hair';
    const unsupported = resolveAvatarHairstyle(id, { ...creationAppearance, hair }, source);
    assert.equal(unsupported.compatibility?.find(({ component }) => component === 'hair')?.status, 'unresolved');
    assert.equal(unsupported.layers.length, 5);
    const sharedHair = sex === 'male' ? 'Tousled' : 'Bob';
    const missing = resolveAvatarHairstyle(id, { ...creationAppearance, hair: sharedHair },
      (path) => path.includes('/hair_child_') ? undefined : source(path));
    assert.equal(missing.compatibility?.find(({ component }) => component === 'hair')?.status, 'invalid-asset');
    const foreign = fitsFor(sex === 'male' ? 'female' : 'male')[0]![1].layers.find(({ slot }) => slot === 'frontHair')!;
    assert.match(composeAvatar(id, { frontHair: foreign.id }, source).issues.join(' '), /incompatible/);
  }
});

test('Child hair palettes preserve every alpha channel and source-specific neutral tie and colored streaks', () => {
  const accents = new Set([0x925659, 0xb97769, 0xd4937c, 0xe8ae92, 0xf5c5a7, 0xfbd9bc]);
  let variants = 0;
  for (const sex of sexes) for (const [, { layers }] of fitsFor(sex)) for (const { id } of layers) {
    const asset = avatarManifest.layers[id]!;
    const copper = readRgba(new URL(asset.file, root), asset.size);
    assert.equal(asset.palette?.variants.length, 5);
    for (const variant of asset.palette!.variants) {
      const recolored = readRgba(new URL(avatarVariantFile(asset.file, 'hair', variant), root), asset.size);
      let changed = 0, accentCount = 0, ties = 0;
      for (let i = 0; i < copper.length; i += 4) {
        if (copper[i + 3] !== recolored[i + 3]) assert.fail(`Changed alpha in ${id}`);
        if (!copper[i + 3]) continue;
        const pigment = copper[i]! << 16 | copper[i + 1]! << 8 | copper[i + 2]!;
        const color = recolored[i]! << 16 | recolored[i + 1]! << 8 | recolored[i + 2]!;
        if (color !== pigment) changed++;
        if (id.endsWith('_ponytail_back') && pigment === 0x29242e) {
          if (color !== pigment) assert.fail(`Recolored the neutral ponytail tie in ${id}`);
          ties++;
        }
        if (id.includes('_two_tone_long_') && accents.has(pigment) && color !== pigment) accentCount++;
      }
      assert.ok(changed > 100, id);
      if (id.endsWith('_ponytail_back')) assert.ok(ties > 0);
      if (id.includes('_two_tone_long_')) assert.ok(accentCount > 0);
      variants++;
    }
  }
  assert.equal(variants, 125);
});

test('Child assets stay outside production and age 3–11 portraits still use the whole procedural renderer', () => {
  assert.deepEqual(webAvatarTemplateSupport, ['adult-male', 'adult-female', 'teen-male', 'teen-female']);
  assert.equal([...workbench].filter((path) => /_child_/.test(path) && !/\/(outfit|collar)_child_/.test(path)).length, 342);
  const production = webAvatarRuntimeFiles();
  for (const path of production) if (workbench.has(path)) assert.match(path, /\/eyewear_(?:male|female)_basic_(?:prescription|square_frames)\.png$/);
  for (const sex of sexes) for (const age of [3, 7, 11]) {
    const hair = sex === 'male' ? 'Tousled' : 'Bob';
    const result: AvatarResolution<string> = resolvePlayableAvatar({ ...creationAppearance, hair }, age, sex === 'male' ? 'man' : 'woman',
      () => assert.fail('Child gameplay requested a PNG.'), avatarManifest, webAvatarTemplateSupport);
    assert.equal(result.mode, 'procedural');
    assert.equal(result.templateId, `child-${sex}`);
  }
});
