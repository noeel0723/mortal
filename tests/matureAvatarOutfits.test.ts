import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import type { Appearance } from '../src/engine/appearance.ts';
import { avatarManifest, femaleAvatarDefaults, maleAvatarDefaults } from '../src/portraits/avatarManifest.ts';
import type { AvatarLayerAsset, AvatarManifest, AvatarSlot } from '../src/portraits/avatarManifest.ts';
import { webAvatarRuntimeFiles } from '../src/portraits/avatarRuntimeFiles.ts';
import { resolveAvatarAppearance, resolvePlayableAvatar, webAvatarTemplateSupport } from '../src/portraits/avatarScene.ts';
import type { AvatarLayer } from '../src/portraits/avatarScene.ts';

const root = new URL('../assets/avatars/', import.meta.url);
const fixtures = [
  { adult: 'adult-male', mature: 'mature-male', gender: 'man', defaults: maleAvatarDefaults },
  { adult: 'adult-female', mature: 'mature-female', gender: 'woman', defaults: femaleAvatarDefaults },
] as const;
const basics = ['0', '1', '2', '3', '4'];
const supported = fixtures.map(({ mature }) => mature);
const files = new Set(webAvatarRuntimeFiles(avatarManifest, [...webAvatarTemplateSupport, ...supported]));
const source = (path: string) => files.has(path) ? path : undefined;
const bySlot = (scene: { layers: AvatarLayer<string>[] }) => (slot: AvatarSlot) => scene.layers.find((layer) => layer.slot === slot);
const replacements = (id: string, asset: AvatarLayerAsset): AvatarManifest =>
  ({ ...avatarManifest, layers: { ...avatarManifest.layers, [id]: asset } });

test('Mature preserves reviewed Adult wardrobe IDs, artwork and dependencies in production', () => {
  const production = new Set(webAvatarRuntimeFiles());
  const adultInventory = new Set(webAvatarRuntimeFiles(avatarManifest, ['adult-male', 'adult-female']));
  const maturePaths = webAvatarRuntimeFiles(avatarManifest, supported);
  const shared = maturePaths.filter((path) => adultInventory.has(path));
  const exclusive = maturePaths.filter((path) => !adultInventory.has(path));
  assert.equal(maturePaths.length, 615);
  assert.equal(shared.length, 524);
  assert.equal(exclusive.length, 91);
  assert.ok(exclusive.every((path) => path.includes('aging_mature_') || path.startsWith('layers/pigment/')));
  assert.ok(maturePaths.every((path) => production.has(path) && existsSync(new URL(path, root))));
  for (const { adult, mature } of fixtures) {
    const adultCatalog = avatarManifest.catalog[adult]!;
    const reviewed = avatarManifest.catalog[mature]!;
    assert.deepEqual(reviewed, adultCatalog);
    const templates = [adult, mature, adult.replace('adult-', 'elder-')];
    for (const group of Object.values(reviewed)) for (const choice of Object.values(group)) {
      for (const id of Object.values(choice)) assert.deepEqual(avatarManifest.layers[id]?.templates, templates);
    }
    for (const [index, garment] of Object.entries(reviewed.outfit!)) {
      const art = avatarManifest.layers[garment.outfit!]!;
      assert.deepEqual(avatarManifest.templates[mature]?.outfitDependencies?.[garment.outfit!],
        { collar: garment.collar, upperBody: art.upperBody?.asset }, index);
      if (art.upperBody) assert.deepEqual(avatarManifest.layers[art.upperBody.asset]?.templates, templates);
    }
  }
});

test('All 90 basic hair and outfit pairs and 17,280 basic shapes resolve with the required aging layer', () => {
  let pairs = 0;
  let shapes = 0;
  for (const { adult, mature, gender, defaults } of fixtures) {
    const { hair, outfit, eyes, eyebrows, nose, mouth } = avatarManifest.catalog[mature]!;
    assert.deepEqual(Object.keys(outfit!).filter((choice) => /^[0-4]$/.test(choice)), basics);
    for (const style of Object.keys(hair!)) for (const index of basics) {
      const appearance = Object.freeze({ ...defaults, outfit: Number(index), hair: style, aging: 0 }) as Appearance;
      const legacy = resolveAvatarAppearance(adult, appearance, source, avatarManifest, 44);
      const aged = resolveAvatarAppearance(mature, appearance, source, avatarManifest, 64);
      assert.deepEqual(aged.issues, []);
      assert.deepEqual(aged.layers.filter(({ slot, pigment }) => slot !== 'aging' && !pigment), legacy.layers);
      assert.ok(bySlot(aged)('aging'));
      assert.equal(aged.layers.some(({ pigment }) => !!pigment), style !== 'Bald');
      pairs++;
      for (const eye of Object.keys(eyes!)) for (const brow of Object.keys(eyebrows!)) {
        for (const tip of Object.keys(nose!)) for (const lips of Object.keys(mouth!)) {
          const result = resolvePlayableAvatar({ ...appearance, eyes: eye, eyebrows: brow, nose: tip, mouth: lips } as Appearance,
            64, gender, source, avatarManifest, supported);
          assert.equal(result.mode, 'png', [mature, style, index, eye, brow, tip, lips].join('/'));
          shapes++;
        }
      }
    }
  }
  assert.equal(pairs, 90);
  assert.equal(shapes, 17280);
});

test('Open skin and closed collars retain exact dependency, necklace and aging order', () => {
  for (const { mature, defaults } of fixtures) for (const [outfit, group] of Object.entries(avatarManifest.catalog[mature]!.outfit!)) {
    const appearance: Appearance = {
      ...defaults, skin: 5, tattoo: 'sprig', wear: { neck: 'moon-chain', ...(basics.includes(outfit) ? {} : { outfit: outfit as NonNullable<Appearance['wear']>['outfit'] }) },
      outfit: basics.includes(outfit) ? Number(outfit) : 0,
    };
    const scene = resolveAvatarAppearance(mature, appearance, source);
    assert.deepEqual(scene.issues, []);
    const layer = bySlot(scene);
    const index = (slot: AvatarSlot) => scene.layers.indexOf(layer(slot)!);
    const { upperBody: body, necklaceOverCollar } = avatarManifest.layers[group.outfit!]!;
    assert.equal(/_tucked\.png$/.test(layer('neckAccessory')!.source), !necklaceOverCollar);
    assert.equal(index('aging'), index('head') + 1);
    assert.ok(index('aging') < index('tattoo'));
    if (body) {
      const skin = layer('upperBody')!;
      assert.equal(skin.id, body.asset);
      assert.match(skin.source, /\.skin-5\.png$/);
      assert.deepEqual(skin.clipShape, body.exposedSkin);
      assert.equal(layer('head')!.clipShape?.[2]?.[1], body.neckJoin);
      assert.equal(index('neckAccessory') > index('outfit'), !!necklaceOverCollar);
      assert.equal(layer('collar'), undefined);
    } else {
      assert.equal(layer('upperBody'), undefined);
      assert.equal(layer('collar')?.id, group.collar);
      assert.equal(index('neckAccessory') > index('collar'), !!necklaceOverCollar);
    }
  }
});

test('Known Mature hats clip the same Adult parent frames for every hairstyle and leave aging beneath facial equipment', () => {
  let pairs = 0;
  for (const { mature, adult, defaults } of fixtures) {
    for (const hat of Object.keys(avatarManifest.catalog[mature]!.hat!)) for (const hair of Object.keys(avatarManifest.catalog[mature]!.hair!)) {
      // All authored hat choices pass through the same renderer key as a saved accessory or purchased item.
      const appearance = { ...defaults, hair, aging: 0, wear: { hat } } as Appearance;
      const aged = resolveAvatarAppearance(mature, appearance, source, avatarManifest, 64);
      const plain = resolveAvatarAppearance(mature, { ...appearance, dyed: true }, source, avatarManifest, 64);
      const legacy = resolveAvatarAppearance(adult, appearance, source, avatarManifest, 44);
      if (mature === 'mature-female' && hair === 'Bald' && hat === 'ribbon-bow') {
        assert.match(aged.issues.join(' '), /Ribbon Bow.*requires fitted hair/i);
        assert.equal(bySlot(aged)('headwear'), undefined);
        const rejected = resolvePlayableAvatar(appearance, 64, 'woman', source, avatarManifest, supported);
        assert.equal(rejected.mode, 'procedural');
        assert.equal(appearance.wear?.hat, 'ribbon-bow');
        continue;
      }
      assert.deepEqual(aged.issues, []);
      assert.deepEqual(aged.layers.filter(({ slot, pigment }) => slot !== 'aging' && !pigment), legacy.layers);
      assert.deepEqual(aged.layers.filter(({ pigment }) => !pigment), plain.layers);
      assert.equal(aged.layers.at(-1)?.slot, 'headwear');
      for (const pass of aged.layers.filter(({ pigment }) => !!pigment)) {
        const parent = aged.layers.find(({ id }) => id === pass.pigment!.parent)!;
        assert.equal(pass.slot, parent.slot);
        assert.ok(aged.layers.indexOf(pass) > aged.layers.indexOf(parent));
      }
      pairs++;
    }
    const appearance: Appearance = { ...defaults, makeup: true, freckles: 'Freckles', piercing: 'ring', tattoo: 'comet',
      beard: mature === 'mature-male' ? 'Full Beard' : undefined, hair: 'Bald', wear: { glasses: 'tide-frames' } };
    const face = resolveAvatarAppearance(mature, appearance, source);
    assert.deepEqual(face.issues, []);
    for (const slot of ['makeup', 'freckles', 'piercing', 'tattoo', 'glasses', ...(appearance.beard ? ['facialHair'] : [])] as AvatarSlot[]) {
      const index = face.layers.findIndex((layer) => layer.slot === slot);
      assert.ok(index > face.layers.findIndex((layer) => layer.slot === 'aging'));
    }
  }
  assert.equal(pairs, 203);
});

test('Damaged dependencies, unsupported equipment and required Mature pigment metadata force intact procedural fallback', () => {
  const mature = 'mature-female' as const;
  const matureTemplate = avatarManifest.templates[mature]!;
  const outfit = avatarManifest.catalog[mature]!.outfit!['4']!.outfit!;
  const outfitAsset = avatarManifest.layers[outfit]!;
  const extensionId = outfitAsset.upperBody!.asset;
  const extension = avatarManifest.layers[extensionId]!;
  const formal = avatarManifest.catalog[mature]!.outfit!['0']!;
  const frontId = avatarManifest.catalog[mature]!.hair!.Bob!.frontHair!;
  const front = avatarManifest.layers[frontId]!;
  const bob = Object.freeze({ ...femaleAvatarDefaults, skin: 5, outfit: 4, aging: 0, wear: { neck: 'heart-pendant' as const } });
  const resolve = (appearance: Appearance, manifest = avatarManifest, lookup = source) =>
    resolvePlayableAvatar(appearance, 64, 'woman', lookup, manifest, supported);
  assert.equal(resolve(bob).mode, 'png');
  const before = JSON.stringify(bob);
  const badCases = [
    [resolve(bob, replacements(outfit, { ...outfitAsset, upperBody: undefined })), /required upper-body fit/],
    [resolve(bob, replacements(extensionId, { ...extension, templates: ['adult-female'] })), /incompatible.*upperBody/],
    [resolve(bob, replacements(extensionId, { ...extension, pivot: [Infinity, 0] })), /Invalid PNG frame/],
    [resolve(bob, avatarManifest, (file) => file.includes('body_female_adult_upper') ? undefined : source(file)), /Missing PNG.*body_female_adult_upper/],
    [resolve({ ...bob, outfit: 0 }, { ...avatarManifest, catalog: { ...avatarManifest.catalog, [mature]: {
      ...avatarManifest.catalog[mature], outfit: { 0: { outfit: formal.outfit } },
    } } }), /Missing required collar/],
    [resolve({ ...bob, outfit: 0 }, avatarManifest, (file) => file.includes('collar_female_basic_formal') ? undefined : source(file)), /Missing PNG.*collar/],
    [resolve({ ...bob, outfit: 0 }, avatarManifest, (file) => file.includes('heart_pendant_tucked') ? undefined : source(file)), /Missing PNG.*tucked/],
    [resolve(bob, { ...avatarManifest, templates: { ...avatarManifest.templates, [mature]: { ...matureTemplate, hairPigmentation: undefined } } }), /required hair pigmentation/],
    [resolve(bob, replacements(frontId, { ...front, grayPigment: undefined })), /No gray pigment mapping/],
    [resolve(bob, replacements(frontId, { ...front, grayPigment: [] })), /No gray pigment mapping/],
    [resolve(bob, replacements(frontId, { ...front, grayPigment: [[1, -1, 0, 20, 20], ...front.grayPigment!.slice(1)] })), /Invalid gray pigment frame/],
    [resolve({ ...bob, hair: 'Crop' }), /No PNG mapping for hair/],
    [resolve({ ...bob, wear: { outfit: 'leather-jacket' } }), /No PNG mapping for outfit/],
    [resolve({ ...bob, accessories: { hat: 'Sun Hat', glasses: 'None' } }), /No PNG mapping for hat/],
  ] as const;
  for (const [result, message] of badCases) {
    assert.equal(result.mode, 'procedural');
    assert.match(result.issues.join(' '), message);
  }
  assert.equal(JSON.stringify(bob), before);
  const bald = { ...bob, hair: 'Bald' } as const;
  assert.equal(resolve(bald).mode, 'png');
  const innerBob = avatarManifest.catalog[mature]!.hair!.Bob!.backHair!;
  assert.deepEqual(avatarManifest.layers[innerBob]?.grayPigment, []);
  const missingRear = resolve(bob, replacements(innerBob, { ...avatarManifest.layers[innerBob]!, grayPigment: undefined }));
  assert.equal(missingRear.mode, 'procedural');
  assert.match(missingRear.issues.join(' '), /No gray pigment mapping/);
});
