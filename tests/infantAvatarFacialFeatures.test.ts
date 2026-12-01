import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { appearanceOptions, creationAppearance, facialDetails } from '../src/engine/appearance.ts';
import { avatarManifest } from '../src/portraits/avatarManifest.ts';
import { avatarVariantFile } from '../src/portraits/avatarPalettes.ts';
import { webAvatarRuntimeFiles } from '../src/portraits/avatarRuntimeFiles.ts';
import { composeAvatar, resolveAvatarFace, resolvePlayableAvatar, webAvatarTemplateSupport } from '../src/portraits/avatarScene.ts';
import type { AvatarResolution } from '../src/portraits/avatarScene.ts';
import { childFacialAnchors, childFacialFrames } from '../src/portraits/childFacialFrames.ts';
import { infantFacialAnchors, infantFacialFrames } from '../src/portraits/infantFacialFrames.ts';
import { teenFacialAnchors } from '../src/portraits/teenFacialFrames.ts';

const root = new URL('../assets/avatars/', import.meta.url);
const sexes = ['male', 'female'] as const;
type Sex = typeof sexes[number];
type Frames = typeof infantFacialFrames;
type Frame = Frames['male'][keyof Frames['male']] | Frames['female'][keyof Frames['female']];
const framesFor = (sex: Sex) => Object.entries(infantFacialFrames[sex]) as [string, Frame][];
const { readRgba } = createRequire(import.meta.url)('../scripts/lib/avatar-png.mjs') as {
  readRgba: (url: URL, size: readonly [number, number]) => Uint8Array;
};
const canvas = [1254, 1254] as const;
const workbench = new Set(webAvatarRuntimeFiles(avatarManifest, ['infant-male', 'infant-female'])
  .filter((file) => !/\/(hair|outfit|collar)_infant_/.test(file)));
const source = (file: string) => workbench.has(file) ? file : undefined;
const defaultFace = { ...creationAppearance, skin: 0, eyeColor: 'Amber', hairColor: 'Copper' } as const;
const originalHashes = {
  male_infant_base: '397fef0fd645ea985b82c0990a22cd1b440bd048dc6beb5d4f4b049a04ddd795',
  female_infant_base: '7b98ed4ab782d948d8274f7d8cbbdb69985e21ae467adb0bd1288cc173764b2a',
  male_infant_reference: 'bbd910d0d035da7e42f2531fde3032d4977dfb7c7f899b601248011db198933a',
  female_infant_reference: 'b3a9dfeab62295bac4fd76d83042f3fe594977b4c2ca7eafd0220e03cf27b54a',
};
const alphaOffset = (x: number, y: number) => (y * canvas[0] + x) * 4;

test('Infant originals retain their bytes and cleanup preserves attached anatomy and soft alpha', () => {
  assert.equal(existsSync(new URL('references/female_infant_referenc.png', root)), false);
  for (const [name, expected] of Object.entries(originalHashes)) {
    const url = new URL(`references/${name}.png`, root);
    assert.equal(createHash('sha256').update(readFileSync(url)).digest('hex'), expected, name);
    const original = readRgba(url, canvas);
    assert.ok(original.some((value, i) => i % 4 === 3 && value === 0));
    assert.ok(original.some((value, i) => i % 4 === 3 && value >= 128));
    if (!name.endsWith('_base')) continue;
    const cleaned = readRgba(new URL(`layers/aligned/${name}.png`, root), canvas);
    let removed = 0, retainedSoft = 0;
    for (let i = 0; i < cleaned.length; i += 4) {
      const before = original[i + 3]!, after = cleaned[i + 3]!;
      if (before && !after) {
        assert.ok(before < 32);
        removed++;
      }
      if (after && after < 255) retainedSoft++;
      if (before >= 32 || after) {
        for (let channel = 0; channel < 4; channel++) {
          if (cleaned[i + channel] !== original[i + channel]) assert.fail('Changed anatomical pixel in ' + name);
        }
      } else assert.equal(cleaned[i]! | cleaned[i + 1]! | cleaned[i + 2]!, 0);
    }
    assert.ok(removed > 100 && retainedSoft > 250_000, name);
  }
});

test('Infant frames reconstruct independently measured landmarks and preserve reference pigment', () => {
  for (const sex of sexes) {
    const id = `infant-${sex}` as const;
    const anchors = infantFacialAnchors[sex];
    assert.deepEqual(avatarManifest.templates[id]!.anchors, anchors);
    for (const key of ['crown', 'leftEye', 'rightEye', 'nose', 'mouth', 'chin', 'neck'] as const) {
      assert.notDeepEqual(anchors[key], childFacialAnchors[sex][key]);
      assert.notDeepEqual(anchors[key], teenFacialAnchors[sex][key]);
    }
    assert.equal(anchors.rightEye[0] - anchors.leftEye[0], sex === 'male' ? 191 : 185);
    const original = readRgba(new URL(`references/${sex}_infant_reference.png`, root), canvas);
    const head = readRgba(new URL(`layers/aligned/${sex}_infant_base.png`, root), canvas);
    const childCatalog = childFacialFrames[sex] as Record<string, { source: string; fittedFrom?: string }>;
    const eyes: number[] = [], brows: number[] = [];
    for (const [key, data] of framesFor(sex)) {
      const layer = avatarManifest.layers[key]!;
      const [x, y, w, h] = data.frame;
      const point = anchors[data.anchor];
      assert.deepEqual(layer.pivot, [point[0] - x, point[1] - y]);
      assert.deepEqual(layer.size, [w, h]);
      assert.deepEqual(layer.templates, [id]);
      assert.equal(layer.sourceFile, data.source);
      if (data.slot === 'head') continue;
      assert.deepEqual(composeAvatar(id, { [data.slot]: key }, source).layers.find(({ slot }) => slot === data.slot)?.frame,
        { x, y, width: w, height: h });
      if ('fittedFrom' in data) {
        assert.equal(data.source, childCatalog[data.childFit]?.source);
        assert.equal(data.fittedFrom, childCatalog[data.childFit]?.fittedFrom);
      }
      const raster = readRgba(new URL(layer.file, root), [w, h]);
      const recoveredBrowColumns = [new Set<number>(), new Set<number>()];
      let deepBrowPixels = 0;
      let pixels = 0;
      for (let i = 0; i < raster.length; i += 4) {
        if (!raster[i + 3]) continue;
        const column = x + i / 4 % w;
        const coordinate = alphaOffset(column, y + Math.floor(i / 4 / w));
        assert.ok(head[coordinate + 3]! >= 128, key);
        if ('referenceRegions' in data) {
          assert.deepEqual(raster.subarray(i, i + 4), original.subarray(coordinate, coordinate + 4), key);
          if (data.slot === 'eyebrows') {
            recoveredBrowColumns[column < anchors.chin[0] ? 0 : 1]!.add(column);
            if (raster[i + 1]! - raster[i + 2]! < 3) deepBrowPixels++;
          }
        }
        pixels++;
      }
      assert.ok(pixels > 100, key);
      if (data.slot === 'eyebrows' && 'referenceRegions' in data) {
        assert.ok(deepBrowPixels > 100);
        for (const columns of recoveredBrowColumns) {
          assert.ok(columns.size > 100);
          assert.equal(columns.size, Math.max(...columns) - Math.min(...columns) + 1, key);
        }
      }
      if (data.slot === 'eyes') eyes.push(y);
      if (data.slot === 'eyebrows') brows.push(y + h - 1);
    }
    assert.equal(framesFor(sex).length, 15);
    assert.ok(Math.min(...eyes) - Math.max(...brows) >= 10);
  }
});

test('Infant facial previews resolve 288 supported shape combinations with strict diagnostics', () => {
  let combinations = 0;
  for (const sex of sexes) {
    const id = `infant-${sex}` as const;
    for (const eyes of appearanceOptions.eyes.values.filter((value) => value !== 'Sharp')) {
      for (const eyebrows of facialDetails.eyebrows.values) for (const nose of appearanceOptions.nose.values) {
        for (const mouth of appearanceOptions.mouth.values) {
          const appearance = { ...defaultFace, eyes, eyebrows, nose, mouth, skin: 5, eyeColor: 'Violet', hairColor: 'Honey', background: 5 } as const;
          const face = resolveAvatarFace(id, appearance, source);
          assert.deepEqual(face.issues, []);
          assert.deepEqual(face.layers.map(({ slot }) => slot), ['head', 'eyebrows', 'eyes', 'nose', 'mouth']);
          assert.ok(face.compatibility?.every(({ status }) => status === 'exact'));
          combinations++;
        }
      }
    }
    const unresolved = resolveAvatarFace(id, { ...defaultFace, eyes: 'Sharp' }, source);
    assert.equal(unresolved.compatibility?.find(({ component }) => component === 'eyes')?.status, 'unresolved');
    assert.ok(!unresolved.layers.some(({ slot }) => slot === 'eyes'));
    const wrong = sex === 'male' ? 'female' : 'male';
    assert.match(composeAvatar(id, { eyes: `eyes_infant_${wrong}_almond_amber` }, source).issues.join(' '), /incompatible/);
    const missing = resolveAvatarFace(id, defaultFace, (file) => file.includes('eyes_infant_') ? undefined : source(file));
    assert.match(missing.issues.join(), /Missing PNG:.*eyes_infant/);
    assert.equal(missing.compatibility?.find(({ component }) => component === 'eyes')?.status, 'invalid-asset');
  }
  assert.equal(combinations, 288);
});

test('all 150 generated Infant palette variants preserve alpha and iris constraints', () => {
  let variants = 0;
  for (const sex of sexes) for (const [id, data] of framesFor(sex)) {
    const { file, size: [w, h], palette } = avatarManifest.layers[id]!;
    const original = readRgba(new URL(file, root), [w, h]);
    assert.equal(palette?.variants.length, 5);
    for (const variant of palette!.variants) {
      const png = readRgba(new URL(avatarVariantFile(file, palette!.family, variant), root), [w, h]);
      let changed = 0;
      for (let i = 0; i < original.length; i += 4) {
        if (original[i + 3] !== png[i + 3]) assert.fail('Changed alpha in ' + id);
        if (original[i] === png[i] && original[i + 1] === png[i + 1] && original[i + 2] === png[i + 2]) continue;
        changed++;
        if (!('iris' in data)) continue;
        const x = i / 4 % w, y = Math.floor(i / 4 / w);
        const r = original[i]!, g = original[i + 1]!, b = original[i + 2]!;
        assert.ok(r >= 76 && r - g >= 15 && g - b >= 12 && r - b >= 41, id);
        assert.ok(data.iris.some(([left, top, right, bottom]) => x >= left && x <= right && y >= top && y <= bottom), id);
      }
      assert.ok(changed > 100, id);
      variants++;
    }
  }
  assert.equal(variants, 150);
});

test('Infant gameplay never requests registered development assets and always falls back', () => {
  assert.deepEqual(webAvatarTemplateSupport, ['adult-male', 'adult-female', 'teen-male', 'teen-female']);
  const production = new Set(webAvatarRuntimeFiles());
  assert.equal(workbench.size, 180);
  for (const path of workbench) assert.ok(!production.has(path), path);
  for (const sex of sexes) {
    const gender = sex === 'male' ? 'man' : 'woman';
    const templateId = `infant-${sex}` as const;
    for (const age of [0, 1, 2]) {
      const game: AvatarResolution<string> = resolvePlayableAvatar(defaultFace, age, gender, () => assert.fail('Infant PNG requested in gameplay.'),
        avatarManifest, webAvatarTemplateSupport);
      assert.equal(game.templateId, templateId);
      assert.equal(game.mode, 'procedural');
    }
    const unsupported = resolvePlayableAvatar({ ...defaultFace, hair: 'Bald' }, 1, gender, source, avatarManifest, [templateId]);
    assert.equal(unsupported.mode, 'procedural');
    assert.equal(unsupported.preview?.layers.some(({ slot }) => slot === 'outfit' || slot === 'frontHair'), false);
  }
});
