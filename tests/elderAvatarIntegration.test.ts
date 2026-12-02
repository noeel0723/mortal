import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { readRgba } from '../scripts/lib/avatar-png.mjs';
import { eligibleHair } from '../scripts/lib/hair-pigment.mjs';
import { avatarManifest, femaleAvatarDefaults, maleAvatarDefaults } from '../src/portraits/avatarManifest.ts';
import type { AvatarLayerAsset, AvatarManifest } from '../src/portraits/avatarManifest.ts';
import { elderGrayPigmentFile, grayPigmentFile } from '../src/portraits/avatarHairPigmentation.ts';
import { avatarHairRamps, avatarVariantFile } from '../src/portraits/avatarPalettes.ts';
import { webAvatarRuntimeFiles } from '../src/portraits/avatarRuntimeFiles.ts';
import { resolveAvatarAppearance, resolvePlayableAvatar, webAvatarTemplateSupport } from '../src/portraits/avatarScene.ts';
import { portraitAging } from '../src/portraits/portraitAging.ts';
import type { Appearance } from '../src/engine/appearance.ts';

const root = new URL('../assets/avatars/', import.meta.url);
const support = ['elder-male', 'elder-female'] as const;
const fixtures = [
  { sex: 'male', id: 'elder-male', gender: 'man', defaults: maleAvatarDefaults },
  { sex: 'female', id: 'elder-female', gender: 'woman', defaults: femaleAvatarDefaults },
] as const;
const disk = (file: string) => new URL(file, root);
const files = new Set(webAvatarRuntimeFiles(avatarManifest, support));
const source = (path: string) => files.has(path) ? path : undefined;
const resolve = (id: typeof support[number], appearance: Appearance, age = 75, manifest = avatarManifest, lookup = source) =>
  resolvePlayableAvatar(appearance, age, id === 'elder-male' ? 'man' : 'woman', lookup, manifest, support);

test('Elder shares the approved Mature mappings and resolves 90 hair/garment pairs and all 17,280 basic faces', () => {
  const adult = new Set(webAvatarRuntimeFiles(avatarManifest, ['adult-male', 'adult-female']));
  const production = new Set(webAvatarRuntimeFiles());
  assert.equal(production.size, 886);
  assert.deepEqual(webAvatarTemplateSupport, ['adult-male', 'adult-female', 'teen-male', 'teen-female']);
  assert.equal(files.size, 617);
  assert.equal([...files].filter((path) => adult.has(path)).length, 524);
  assert.equal([...files].filter((path) => /\.gray-[1-4]\.png$/.test(path)).length, 79);
  assert.equal([...files].filter((path) => /aging_elder_/.test(path)).length, 12);
  assert.equal([...files].filter((path) => /\.elder-gray-4\.png$/.test(path)).length, 2);
  assert.ok([...files].every((path) => existsSync(disk(path)) && (adult.has(path) || !production.has(path))));
  let pairs = 0;
  const shapesByTemplate: Record<string, number> = {};
  for (const { id, sex, defaults } of fixtures) {
    const { hair: styles, outfit, eyes, eyebrows, nose, mouth } = avatarManifest.catalog[id]!;
    const mature = `mature-${sex}` as const;
    assert.deepEqual(avatarManifest.catalog[id], avatarManifest.catalog[mature]);
    const template = avatarManifest.templates[id]!;
    assert.equal(template.outfitDependencies, avatarManifest.templates[mature]!.outfitDependencies);
    assert.deepEqual(styles!.Bald, {});
    let shapes = 0;
    for (const hair of Object.keys(styles!) as Appearance['hair'][]) for (const basic of Object.keys(outfit!).filter((key) => /^\d$/.test(key))) {
      const appearance = { ...defaults, hair, outfit: Number(basic), aging: 0 };
      const aged = resolve(id, appearance);
      assert.equal(aged.mode, 'png');
      const shared = resolveAvatarAppearance(mature, appearance, (path) => path, avatarManifest, 63);
      const baseOnly = ({ slot, pigment }: (typeof aged.scene.layers)[number]) => slot !== 'aging' && !pigment;
      assert.deepEqual(aged.scene.layers.filter(baseOnly), shared.layers.filter(baseOnly));
      assert.ok(aged.scene.compatibility?.every(({ status }) => status === 'exact'));
      pairs++;
      for (const eye of Object.keys(eyes!)) for (const brow of Object.keys(eyebrows!)) {
        for (const tip of Object.keys(nose!)) for (const lips of Object.keys(mouth!)) {
          assert.equal(resolve(id, { ...appearance, eyes: eye, eyebrows: brow, nose: tip, mouth: lips } as Appearance).mode, 'png');
          shapes++;
        }
      }
    }
    shapesByTemplate[id] = shapes;
  }
  assert.equal(pairs, 90);
  assert.deepEqual(shapesByTemplate, { 'elder-male': 9600, 'elder-female': 7680 });
});

test('Elder natural ranks follow age and profile and preserve the stage-independent appearance', () => {
  for (const { id, defaults } of fixtures) {
    for (const [age, aging, dyed, gray] of [
      [65, 11, undefined, 1], [65, 4, undefined, 2], [65, 0, undefined, 3], [70, 0, undefined, 3],
      [71, 0, undefined, 4], [75, 4, undefined, 4], [75, 5, undefined, 3], [82, 11, undefined, 4],
      [90, 11, undefined, 4], [90, undefined, undefined, 3], [90, 0, true, 0],
    ] as const) {
      const appearance = Object.freeze({ ...defaults, aging, dyed });
      const saved = JSON.stringify(appearance);
      assert.equal(portraitAging(age, 'elder', appearance).gray, gray);
      const result = resolve(id, appearance, age);
      assert.equal(result.mode, 'png');
      assert.deepEqual(result, resolve(id, appearance, age));
      const passes = result.scene.layers.flatMap(({ pigment }) => pigment ? [pigment] : []);
      assert.deepEqual([...new Set(passes.map(({ level }) => level))].sort(), Array.from({ length: gray }, (_, i) => i + 1));
      assert.equal(passes.filter(({ elder }) => elder).length, gray === 4 ? 1 : 0);
      assert.equal(JSON.stringify(appearance), saved);
    }
  }
});

test('The two Elder extension masks are cumulative, preserve hair boundaries and work with all six palettes', () => {
  for (const { id, defaults } of fixtures) {
    const front = avatarManifest.catalog[id]!.hair![defaults.hair]!.frontHair!;
    const asset = avatarManifest.layers[front]!;
    const [width, height] = asset.size;
    const base = readRgba(disk(asset.file), asset.size);
    const [x, y, w, h] = avatarManifest.templates[id]!.elderGray4![front]!;
    const newCrop = readRgba(disk(elderGrayPigmentFile(front)), [w, h]);
    const union = new Uint8Array(width * height);
    let shared = 0, total = 0, extra = 0;
    for (const [level, x, y, w, h] of asset.grayPigment!) {
      const old = readRgba(disk(grayPigmentFile(front, level)), [w, h]);
      for (let row = 0; row < h; row++) for (let column = 0; column < w; column++) {
        if (!old[(row * w + column) * 4 + 3]) continue;
        const point = (y + row) * width + x + column;
        assert.equal(union[point], 0);
        union[point] = 1;
        shared++;
      }
    }
    for (let i = 0; i < base.length; i += 4) {
      if (eligibleHair(base[i], base[i + 1], base[i + 2], base[i + 3], true)) total++;
    }
    for (let row = 0; row < h; row++) for (let column = 0; column < w; column++) {
      const i = (row * w + column) * 4;
      if (!newCrop[i + 3]) continue;
      const point = (y + row) * width + x + column;
      const p = point * 4;
      assert.equal(union[point], 0);
      assert.ok(eligibleHair(base[p], base[p + 1], base[p + 2], base[p + 3], true));
      assert.ok(base[p]! >= 120 && base[p + 1]! >= 44 && newCrop[i + 3]! <= 228);
      extra++;
    }
    assert.ok(shared / total < .1 && (shared + extra) / total > .6);
    for (const hairColor of Object.keys(avatarHairRamps) as Appearance['hairColor'][]) {
      const colorPath = hairColor === asset.palette!.original ? asset.file : avatarVariantFile(asset.file, 'hair', hairColor);
      const color = readRgba(disk(colorPath), asset.size);
      for (let i = 3; i < base.length; i += 4) assert.equal(color[i], base[i]);
      const result = resolve(id, { ...defaults, hairColor, aging: 0 });
      assert.equal(result.mode, 'png');
      assert.equal(result.scene.layers.find(({ id }) => id === front)?.source, colorPath);
      assert.equal(result.scene.layers.find(({ pigment }) => pigment?.elder)?.source, elderGrayPigmentFile(front));
    }
  }
});

test('All Elder headwear pairs respect parent clipping and keep the documented Ribbon Bow exception', () => {
  let rendered = 0, rejected = 0;
  for (const { id, defaults } of fixtures) {
    const catalog = avatarManifest.catalog[id]!;
    for (const hat of Object.keys(catalog.hat!)) for (const hair of Object.keys(catalog.hair!)) {
      const appearance = { ...defaults, hair, aging: 0, wear: { hat } } as Appearance;
      const natural = resolve(id, appearance);
      if (hat === 'ribbon-bow' && hair === 'Bald') {
        assert.equal(natural.mode, 'procedural');
        assert.match(natural.issues.join(' '), /requires fitted hair/);
        rejected++;
        continue;
      }
      assert.equal(natural.mode, 'png');
      const dyed = resolve(id, { ...appearance, dyed: true });
      assert.equal(dyed.mode, 'png');
      assert.deepEqual(natural.scene.layers.filter(({ pigment }) => !pigment), dyed.scene.layers);
      assert.equal(natural.scene.layers.at(-1)?.slot, 'headwear');
      rendered++;
    }
  }
  assert.equal(rendered, 203);
  assert.equal(rejected, 1);
});

test('Elder uses strict shared garment and pigment dependencies without dropping invalid selections', () => {
  const id = 'elder-female';
  const template = avatarManifest.templates[id]!;
  const catalog = avatarManifest.catalog[id]!;
  const open = catalog.outfit!['female-black-halter']!.outfit!;
  const garment = avatarManifest.layers[open]!;
  const front = catalog.hair!.Bob!.frontHair!, rear = catalog.hair!.Bob!.backHair!;
  const appearance = Object.freeze({ ...femaleAvatarDefaults, skin: 5, aging: 0, piercing: 'stud',
    wear: { outfit: 'female-black-halter', neck: 'heart-pendant', glasses: 'rose-clear-frames' } } satisfies Appearance);
  const original = JSON.stringify(appearance);
  const scene = resolve(id, appearance);
  assert.equal(scene.mode, 'png');
  const slots = scene.scene.layers.map(({ slot }) => slot);
  assert.equal(slots[slots.indexOf('head') + 1], 'aging');
  assert.ok(slots.indexOf('upperBody') < slots.indexOf('head') && slots.indexOf('neckAccessory') < slots.indexOf('outfit'));
  assert.ok(slots.indexOf('aging') < slots.indexOf('glasses') && slots.indexOf('aging') < slots.indexOf('piercing'));
  const layer = (key: string, change: Partial<AvatarLayerAsset>): AvatarManifest => ({
    ...avatarManifest, layers: { ...avatarManifest.layers, [key]: { ...avatarManifest.layers[key]!, ...change } },
  });
  const changeTemplate = (change: Partial<typeof template>) => ({
    ...avatarManifest, templates: { ...avatarManifest.templates, [id]: { ...template, ...change } },
  });
  const absent = (needle: string) => (file: string) => file.includes(needle) ? undefined : source(file);
  const formal = catalog.outfit!['0']!;
  const clearOutfit = { ...appearance, wear: { ...appearance.wear, outfit: undefined } };
  const missingCollar = { ...avatarManifest, catalog: { ...avatarManifest.catalog,
    [id]: { ...catalog, outfit: { ...catalog.outfit, '0': { outfit: formal.outfit } } } } };
  for (const [outcome, message] of [
    [resolve(id, appearance, 75, layer(open, { upperBody: undefined })), /required upper-body fit/],
    [resolve(id, appearance, 75, layer(open, { upperBody: { ...garment.upperBody!, exposedSkin: [[-10, 200], [20, 30], [40, 50]] } })), /invalid required upper-body fit/],
    [resolve(id, appearance, 75, layer(open, { neckAperture: [[0, 0], [20, 0], [10, 1300]] })), /invalid neck aperture/],
    [resolve(id, appearance, 75, avatarManifest, absent('body_female_adult_upper')), /Missing PNG.*upper/],
    [resolve(id, clearOutfit, 75, missingCollar), /Missing required collar/],
    [resolve(id, clearOutfit, 75, avatarManifest, absent('collar_female_basic_formal')), /Missing PNG.*collar/],
    [resolve(id, appearance, 75, changeTemplate({ hairPigmentation: undefined })), /required hair pigmentation/],
    [resolve(id, appearance, 75, changeTemplate({ elderGray4: undefined })), /Missing Elder gray level 4 registration/],
    [resolve(id, appearance, 75, changeTemplate({ elderGray4: { ...template.elderGray4, [front]: [0, 0, 2000, 10] } })), /Invalid Elder gray pigment frame/],
    [resolve(id, appearance, 75, avatarManifest, absent('.elder-gray-4')), /Missing PNG.*elder-gray-4/],
    [resolve(id, appearance, 75, avatarManifest, absent('.gray-2')), /Missing PNG.*gray-2/],
    [resolve(id, appearance, 75, layer(rear, { grayPigment: undefined })), /No gray pigment mapping/],
  ] as const) {
    assert.equal(outcome.mode, 'procedural');
    assert.match(outcome.issues.join(' '), message);
  }
  assert.equal(JSON.stringify(appearance), original);
  assert.deepEqual(avatarManifest.layers[rear]!.grayPigment, []);
  assert.equal(avatarManifest.templates[id]!.elderGray4![rear], null);
  assert.ok(avatarManifest.layers[front]!.templates.includes(id));
});
