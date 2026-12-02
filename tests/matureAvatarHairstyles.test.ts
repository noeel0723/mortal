import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { readRgba } from '../scripts/lib/avatar-png.mjs';
import { grayPigmentFile } from '../src/portraits/avatarHairPigmentation.ts';
import { avatarManifest, femaleAvatarDefaults, maleAvatarDefaults } from '../src/portraits/avatarManifest.ts';
import type { AvatarManifest } from '../src/portraits/avatarManifest.ts';
import { avatarHairRamps, avatarVariantFile } from '../src/portraits/avatarPalettes.ts';
import { webAvatarRuntimeFiles } from '../src/portraits/avatarRuntimeFiles.ts';
import { resolveAvatarHairstyle, resolvePlayableAvatar, webAvatarTemplateSupport } from '../src/portraits/avatarScene.ts';
import { portraitAge } from '../src/portraits/portraitAge.ts';
import { portraitAging } from '../src/portraits/portraitAging.ts';

const root = new URL('../assets/avatars/', import.meta.url);
const available = (file: string) => existsSync(new URL(file, root)) ? file : undefined;
const fixtures = [
  { adult: 'adult-male', mature: 'mature-male', appearance: maleAvatarDefaults, gender: 'man' },
  { adult: 'adult-female', mature: 'mature-female', appearance: femaleAvatarDefaults, gender: 'woman' },
] as const;
const hairLayers = (scene: ReturnType<typeof resolveAvatarHairstyle<string>>) =>
  scene.layers.filter(({ slot }) => slot === 'frontHair' || slot === 'backHair');

test('Adult hairstyles share exact assets, palettes and frames with Mature and preserve all source bytes', () => {
  const paths = new Set<string>();
  for (const { adult, mature, appearance } of fixtures) {
    const adultStyles = avatarManifest.catalog[adult]!.hair!;
    const matureStyles = avatarManifest.catalog[mature]!.hair!;
    assert.deepEqual(matureStyles, adultStyles);
    assert.deepEqual(matureStyles.Bald, {});
    for (const [hair, choice] of Object.entries(matureStyles)) {
      for (const id of Object.values(choice)) {
        const asset = avatarManifest.layers[id]!;
        assert.deepEqual(asset.templates, [adult, mature]);
        assert.ok(asset.grayPigment);
        paths.add(asset.file);
        if (asset.sourceFile) paths.add(asset.sourceFile);
        for (const variant of asset.palette!.variants) paths.add(avatarVariantFile(asset.file, 'hair', variant));
      }
      for (const hairColor of Object.keys(avatarHairRamps)) {
        const app = { ...appearance, hair, hairColor, aging: 0 } as typeof appearance;
        const original = resolveAvatarHairstyle(adult, app, available, avatarManifest, 64);
        const zero = resolveAvatarHairstyle(mature, app, available, avatarManifest, 45);
        const dyed = resolveAvatarHairstyle(mature, { ...app, dyed: true }, available, avatarManifest, 64);
        assert.deepEqual(hairLayers(original), hairLayers(zero));
        assert.deepEqual(hairLayers(dyed), hairLayers(zero));
      }
    }
  }
  const hash = createHash('sha256');
  for (const path of [...paths].sort()) hash.update(path + '\0').update(readFileSync(new URL(path, root)));
  assert.equal(paths.size, 175);
  assert.equal(hash.digest('hex'), 'e0718283cfcf37115708bd78397a98466d8b1d02625a49967d5fda074c20aa78');
});

test('The shared aging policy preserves boundary, profile, dye and Elder defaults', () => {
  for (const [age, step] of [[0, 0], [39, 0], [45, 0], [46, 0], [47, 1], [54, 1], [55, 2], [63, 3], [70, 3], [71, 4], [115, 4]] as const) {
    const stage = portraitAge(age);
    assert.deepEqual(portraitAging(age, stage, { aging: 0 }), { steps: step, gray: step, thinning: 0 });
    assert.equal(portraitAging(age, stage, { aging: 0, dyed: true }).gray, 0);
  }
  assert.deepEqual(portraitAging(64, 'mature', { aging: 4 }), { steps: 2, gray: 2, thinning: 1 });
  assert.equal(portraitAging(55, 'mature', { aging: 11 }).gray, 0);
  assert.equal(portraitAging(64, 'mature', {}).gray, 0);
  assert.equal(portraitAging(65, 'elder', {}).gray, 3);
  assert.equal(portraitAging(65, 'elder', { dyed: true }).gray, 0);
});

test('All Mature hair and facial combinations resolve at age 64 with cumulative palette-independent passes', () => {
  let seen = 0;
  for (const { mature, appearance } of fixtures) {
    const catalog = avatarManifest.catalog[mature]!;
    for (const hair of Object.keys(catalog.hair!)) {
      for (const eyes of Object.keys(catalog.eyes!)) for (const eyebrows of Object.keys(catalog.eyebrows!)) {
        for (const nose of Object.keys(catalog.nose!)) for (const mouth of Object.keys(catalog.mouth!)) {
          const selection = Object.freeze({ ...appearance, hair, eyes, eyebrows, nose, mouth, aging: 0 }) as typeof appearance;
          const scene = resolveAvatarHairstyle(mature, selection, available, avatarManifest, 64);
          assert.deepEqual(scene.issues, [], [mature, hair, eyes, eyebrows, nose, mouth].join(' '));
          assert.equal(scene.layers.some(({ pigment }) => !!pigment), hair !== 'Bald');
          assert.ok(!scene.layers.some(({ pigment }) => pigment?.level === 4));
          seen++;
        }
      }
      const app = Object.freeze({ ...appearance, hair, aging: 0 }) as typeof appearance;
      const passes = (age: number, hairColor = app.hairColor) => resolveAvatarHairstyle(mature, { ...app, hairColor }, available, avatarManifest, age)
        .layers.filter(({ pigment }) => !!pigment);
      const level1 = passes(47);
      const level2 = passes(55);
      const level3 = passes(63);
      // Explicit resolver context tests the highest rank in the shared compositor.
      const level4 = passes(71);
      assert.deepEqual(passes(63), level3);
      assert.deepEqual(passes(63, 'Ink'), level3);
      assert.deepEqual(level2.filter(({ pigment }) => pigment!.level <= 1), level1);
      assert.deepEqual(level3.filter(({ pigment }) => pigment!.level <= 2), level2);
      assert.deepEqual(level4.filter(({ pigment }) => pigment!.level <= 3), level3);
      if (hair !== 'Bald') assert.ok(level4.some(({ pigment }) => pigment!.level === 4));
    }
    assert.match(resolveAvatarHairstyle(mature, { ...appearance, hair: 'Crop' }, available).issues.join(' '), /No PNG mapping for hair: Crop/);
  }
  assert.equal(seen, 3456);
});

test('Pigment crops stay within their original hair pixels, preserve paired frames and remain development-only', () => {
  const production = new Set(webAvatarRuntimeFiles());
  const found = new Set<string>();
  for (const { mature, appearance } of fixtures) {
    const inventory = new Set(webAvatarRuntimeFiles(avatarManifest, [mature]));
    for (const [hair, choice] of Object.entries(avatarManifest.catalog[mature]!.hair!)) {
      const scene = resolveAvatarHairstyle(mature, { ...appearance, hair, aging: 0 } as typeof appearance, available, avatarManifest, 71);
      for (const id of Object.values(choice)) {
        const asset = avatarManifest.layers[id]!;
        const base = scene.layers.find((layer) => layer.id === id)!;
        const raw = readRgba(new URL(asset.file, root), asset.size);
        const previous = new Set<number>();
        for (const [level, x, y, width, height] of asset.grayPigment!) {
          const file = grayPigmentFile(id, level);
          assert.ok(inventory.has(file) && !production.has(file));
          assert.ok(!found.has(file));
          found.add(file);
          const layer = scene.layers.find(({ source }) => source === file)!;
          assert.equal(layer.slot, base.slot);
          assert.deepEqual(layer.frame, { x: base.frame.x + x, y: base.frame.y + y, width, height });
          const patch = readRgba(new URL(file, root), [width, height]);
          for (let i = 3; i < patch.length; i += 4) {
            if (!patch[i]) continue;
            const point = (i - 3) / 4;
            const at = (y + Math.floor(point / width)) * asset.size[0] + x + point % width;
            assert.ok(!previous.has(at), 'Ranks must be disjoint');
            previous.add(at);
            const [r, g, b, a] = raw.subarray(at * 4, at * 4 + 4);
            assert.ok(a! >= 245 && r! >= 100 && r! <= 239 && r! - g! >= 28 && r! - b! >= 26);
            assert.ok(patch[i - 1]! >= patch[i - 3]!, 'The tint uses the same cool neutral ramp for both passes');
          }
        }
      }
    }
  }
  assert.equal(found.size, 79);
});

test('Opt-in Mature resolution requires the aging declaration, its palette and each active pigment source', () => {
  for (const { adult, mature, appearance, gender } of fixtures) {
    const matureTemplate = avatarManifest.templates[mature]!;
    const aging = matureTemplate.aging!;
    const agingAsset = avatarManifest.layers[aging]!;
    const adultGarment = avatarManifest.catalog[adult]!.outfit!['0']!.outfit!;
    const outfit = 'mature-fixture-outfit';
    const fixture: AvatarManifest = {
      ...avatarManifest,
      layers: { ...avatarManifest.layers, [outfit]: { ...avatarManifest.layers[adultGarment]!, templates: [mature] } },
      catalog: { ...avatarManifest.catalog,
        [mature]: { ...avatarManifest.catalog[mature], outfit: { 0: { outfit } } } },
    };
    const app = Object.freeze({ ...appearance, aging: 0, skin: 5 });
    assert.equal(resolvePlayableAvatar(app, 64, gender, available, fixture, webAvatarTemplateSupport).mode, 'procedural');
    const resolve = (manifest = fixture, source = available, age = 64, dyed?: true) =>
      resolvePlayableAvatar({ ...app, dyed }, age, gender, source, manifest, [mature]);
    const active = resolve();
    assert.equal(active.mode, 'png');
    const missingSource = (file: string) => file.startsWith('layers/pigment/') ? undefined : available(file);
    assert.equal(resolve(fixture, missingSource, 45).mode, 'png');
    assert.equal(resolve(fixture, missingSource, 64, true).mode, 'png');
    const missing = resolve(fixture, missingSource);
    assert.equal(missing.mode, 'procedural');
    assert.match(missing.issues.join(' '), /Missing PNG: layers\/pigment/);
    for (const invalid of [undefined, '']) {
      const result = resolve({ ...fixture, templates: { ...fixture.templates, [mature]: { ...matureTemplate, aging: invalid } } });
      assert.equal(result.mode, 'procedural');
      assert.match(result.issues.join(' '), /Missing required age-detail layer/);
    }
    const noSkin = resolve({ ...fixture, layers: {
      ...fixture.layers, [aging]: { ...agingAsset, palette: { ...agingAsset.palette!, variants: [1, 2, 3, 4] } },
    } });
    assert.equal(noSkin.mode, 'procedural');
    assert.match(noSkin.issues.join(' '), /has no skin palette for 5/);
  }
});
