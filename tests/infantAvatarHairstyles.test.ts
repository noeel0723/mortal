import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { appearanceOptions, creationAppearance, facialDetails } from '../src/engine/appearance.ts';
import { avatarManifest, hairstyleArtworkComparison } from '../src/portraits/avatarManifest.ts';
import { avatarVariantFile } from '../src/portraits/avatarPalettes.ts';
import { webAvatarRuntimeFiles } from '../src/portraits/avatarRuntimeFiles.ts';
import { composeAvatar, resolveAvatarHairstyle, resolvePlayableAvatar, webAvatarTemplateSupport } from '../src/portraits/avatarScene.ts';
import type { AvatarResolution } from '../src/portraits/avatarScene.ts';
import { infantFacialAnchors } from '../src/portraits/infantFacialFrames.ts';
import { infantHairstyleFrames } from '../src/portraits/infantHairstyleFrames.ts';

const root = new URL('../assets/avatars/', import.meta.url);
const sexes = ['male', 'female'] as const;
const canvas = [1254, 1254] as const;
const choices = ['Bald', 'Tousled', 'Crop', 'Sweep'] as const;
const { readRgba } = createRequire(import.meta.url)('../scripts/lib/avatar-png.mjs') as {
  readRgba: (url: URL, size: readonly [number, number]) => Uint8Array;
};
const workbench = new Set(webAvatarRuntimeFiles(avatarManifest, ['infant-male', 'infant-female'])
  .filter((file) => !/\/(outfit|collar)_infant_/.test(file)));
const source = (file: string) => workbench.has(file) ? file : undefined;
const base = { ...creationAppearance, skin: 0, hairColor: 'Copper', eyeColor: 'Amber' } as const;

test('Infant hair frames reconstruct original and nearest-neighbor source pixels without editing other stages', () => {
  const hashes = {
    'layers/hair/hair_male_french_crop_front.png': '8c9b49bcf9b7c78a06a1412d43911db7c9cb508d2f9ebae3e0a2ede754cb2bbe',
    'layers/hair/hair_male_side_part_front.png': 'e7d579312aad4a117f41c0b8ff5e297af029596aa66ad57dc722736dbd7d9ec7',
    'layers/aligned/hair_male_french_crop_front.png': '23868917533d31b51d51d4128ca4d73c8bf14e710b8dab46a2520b7d97797b24',
    'layers/aligned/hair_male_side_part_front.png': '9f300c84e1639aca0ae81a6c26ed6c2fec066fc641cdffb9be3adf073a8b27cc',
  };
  for (const [path, expected] of Object.entries(hashes)) {
    assert.equal(createHash('sha256').update(readFileSync(new URL(path, root))).digest('hex'), expected, path);
  }
  for (const sex of sexes) {
    const template = `infant-${sex}` as const;
    const { crown } = infantFacialAnchors[sex];
    for (const fit of Object.values(infantHairstyleFrames[template])) {
      const { transform, comparison } = fit;
      assert.equal(comparison.templateId, 'adult-male');
      for (const layer of fit.layers) {
        const { id, slot, frame: [left, top, width, height] } = layer;
        const asset = avatarManifest.layers[id]!;
        assert.deepEqual(asset.templates, [template]);
        assert.equal(asset.anchor, 'crown');
        assert.deepEqual(asset.pivot, [crown[0] - left, crown[1] - top]);
        assert.deepEqual(composeAvatar(template, { [slot]: id }, source).layers.find((entry) => entry.id === id)?.frame,
          { x: left, y: top, width, height });
        const fitted = readRgba(new URL(asset.file, root), [width, height]);
        const original = 'adultAsset' in layer ? avatarManifest.layers[layer.adultAsset] : undefined;
        const sourceFile = 'sourceFile' in layer ? layer.sourceFile : original?.sourceFile;
        assert.equal(asset.sourceFile, sourceFile);
        const sourceSize = original?.size ?? canvas;
        const sourceArt = readRgba(new URL(original?.file ?? sourceFile!, root), sourceSize);
        if ('identity' in transform && slot === 'frontHair') {
          // This original warm highlight is brighter than the main hair pigment gate.
          const highlight = ((443 - top) * width + 799 - left) * 4;
          assert.deepEqual([...fitted.subarray(highlight, highlight + 4)], [255, 178, 138, 253]);
        }
        let sampled = 0;
        for (let row = 0; row < height; row += 4) for (let col = 0; col < width; col += 5) {
          const index = (row * width + col) * 4;
          if (!fitted[index + 3]) continue;
          let x = col + left, y = row + top;
          if ('from' in transform && original) {
            x = Math.floor((x + .5 - transform.to[0]) / transform.scale[0]) + original.pivot[0];
            y = Math.floor((y + .5 - transform.to[1]) / transform.scale[1]) + original.pivot[1];
          } else if ('lift' in transform && slot === 'frontHair' && y < transform.fixedY) {
            const blend = Math.min(1, (transform.fixedY - y) / (transform.fixedY - transform.fromY));
            x = Math.round(crown[0] + (x - crown[0] - transform.shift * blend) / (1 + (transform.scaleX - 1) * blend));
            y = Math.round(y + transform.lift * blend);
          }
          const offset = (y * sourceSize[0] + x) * 4;
          const expected = sourceArt.subarray(offset, offset + 4);
          if (expected.some((value, channel) => value !== fitted[index + channel])) assert.fail(`Incorrect source pixel in ${id}`);
          sampled++;
        }
        assert.ok(sampled > (slot === 'backHair' ? 10 : 1_000), id);
      }
    }
  }
});

test('Infant Hairstyles resolve the intended IDs and every compatible face with ordered passes', () => {
  let combinations = 0;
  for (const sex of sexes) {
    const template = `infant-${sex}` as const;
    assert.deepEqual(Object.keys(avatarManifest.catalog[template]!.hair!).sort(), [...choices].sort());
    for (const hair of choices) {
      const expected = hair === 'Bald' ? [] : sex === 'female' && hair === 'Tousled' ? ['backHair', 'frontHair'] : ['frontHair'];
      for (const eyes of appearanceOptions.eyes.values.filter((value) => value !== 'Sharp')) {
        for (const eyebrows of facialDetails.eyebrows.values) for (const nose of appearanceOptions.nose.values) {
          for (const mouth of appearanceOptions.mouth.values) {
            const appearance = { ...base, hair, eyes, eyebrows, nose, mouth, skin: 5, hairColor: 'Honey' } as const;
            const scene = resolveAvatarHairstyle(template, appearance, source);
            const slots = scene.layers.map(({ slot }) => slot);
            assert.deepEqual(scene.issues, []);
            assert.deepEqual(slots.filter((slot) => /Hair$/.test(slot)), expected);
            if (expected.includes('backHair')) assert.ok(slots.indexOf('backHair') < slots.indexOf('head'));
            if (expected.includes('frontHair')) assert.ok(slots.indexOf('frontHair') > slots.indexOf('eyes'));
            assert.equal(scene.compatibility?.find(({ component }) => component === 'hair')?.status, 'exact');
            assert.ok(scene.layers.filter(({ slot }) => /Hair$/.test(slot) || slot === 'eyebrows')
              .every(({ source: path }) => path.includes('.hair-honey.png')));
            assert.equal(appearance.hair, hair);
            combinations++;
          }
        }
      }
    }
    assert.deepEqual(hairstyleArtworkComparison(template, 'Sweep'), { templateId: 'adult-male', style: 'Side Part' });
    assert.equal(hairstyleArtworkComparison(template, 'Bald'), undefined);
    for (const hair of ['Bob', 'French Crop', 'Side Part', 'Taper Fade'] as const) {
      const unsupported = resolveAvatarHairstyle(template, { ...base, hair }, source);
      assert.equal(unsupported.compatibility?.find(({ component }) => component === 'hair')?.status, 'unresolved');
      assert.ok(unsupported.layers.every(({ slot }) => !/Hair$/.test(slot)));
    }
    const missing = resolveAvatarHairstyle(template, { ...base, hair: 'Tousled' },
      (path) => path.includes('tousled_front') ? undefined : source(path));
    assert.equal(missing.compatibility?.find(({ component }) => component === 'hair')?.status, 'invalid-asset');
    assert.match(missing.issues.join(' '), /Missing PNG:.*tousled_front/);
    const other = sex === 'female' ? 'male' : 'female';
    assert.match(composeAvatar(template, { frontHair: `hair_infant_${other}_tousled_front` }, source).issues.join(' '), /incompatible/);
    const sharp = resolveAvatarHairstyle(template, { ...base, hair: 'Sweep', eyes: 'Sharp' }, source);
    assert.equal(sharp.compatibility?.find(({ component }) => component === 'eyes')?.status, 'unresolved');
  }
  assert.equal(combinations, 1_152);
});

test('Infant hair palettes preserve every alpha value and all seven passes stay outside production', () => {
  let variants = 0;
  for (const styles of Object.values(infantHairstyleFrames)) for (const fit of Object.values(styles)) for (const { id } of fit.layers) {
    const { file, size, palette } = avatarManifest.layers[id]!;
    assert.equal(palette?.original, 'Copper');
    assert.deepEqual(palette?.variants, ['Ink', 'Chestnut', 'Honey', 'Ash', 'Plum']);
    const copper = readRgba(new URL(file, root), size);
    for (const variant of palette!.variants) {
      const tinted = readRgba(new URL(avatarVariantFile(file, 'hair', variant), root), size);
      let changed = 0;
      for (let i = 0; i < copper.length; i += 4) {
        if (copper[i + 3] !== tinted[i + 3]) assert.fail('Alpha changed in ' + id);
        if (copper[i] !== tinted[i] || copper[i + 1] !== tinted[i + 1] || copper[i + 2] !== tinted[i + 2]) changed++;
      }
      assert.ok(changed > 100, id);
      variants++;
    }
  }
  assert.equal(variants, 35);
  assert.equal(workbench.size, 222);
  assert.deepEqual(webAvatarTemplateSupport, ['adult-male', 'adult-female', 'teen-male', 'teen-female']);
  for (const path of webAvatarRuntimeFiles()) assert.ok(!workbench.has(path), path);
  for (const sex of sexes) {
    const gender = sex === 'male' ? 'man' : 'woman';
    for (const age of [0, 1, 2]) {
      const game: AvatarResolution<string> = resolvePlayableAvatar({ ...base, hair: 'Tousled' }, age, gender,
        () => assert.fail('Infant PNG requested in gameplay.'), avatarManifest, webAvatarTemplateSupport);
      assert.equal(game.mode, 'procedural');
      assert.equal(game.templateId, `infant-${sex}`);
    }
    const fit = resolvePlayableAvatar({ ...base, hair: 'Tousled' }, 1, gender, source, avatarManifest, [`infant-${sex}`]);
    assert.equal(fit.mode, 'procedural');
    assert.match(fit.issues.join(' '), /Missing PNG:.*outfit_infant_.*_basic_0/);
    assert.equal(fit.preview?.compatibility?.find(({ component }) => component === 'outfit')?.status, 'invalid-asset');
  }
});
