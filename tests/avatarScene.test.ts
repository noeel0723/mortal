import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { creationAppearance } from '../src/engine/appearance.ts';
import type { AvatarManifest, AvatarSelection, AvatarSlot } from '../src/portraits/avatarManifest.ts';
import { anchorLabels, avatarManifest, completeMaleAvatar, completeMaleFace } from '../src/portraits/avatarManifest.ts';
import { avatarFramePercent, composeAvatar, playableAvatar } from '../src/portraits/avatarScene.ts';

const diskSource = (file: string) => existsSync(new URL(`../assets/avatars/${file}`, import.meta.url)) ? file : undefined;

test('the original adult PNGs and art references match their declared dimensions', () => {
  for (const template of Object.values(avatarManifest.templates)) {
    const base = avatarManifest.layers[template.base]!;
    for (const asset of [base, template.reference]) {
      const path = new URL(`../assets/avatars/${asset.file}`, import.meta.url);
      if (!existsSync(path)) continue;
      const png = readFileSync(path);
      assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [...asset.size]);
      assert.equal(png[24], 8);
      assert.equal(png[25], 6);
    }
    assert.deepEqual(Object.keys(template.anchors).sort(), Object.keys(anchorLabels).sort());
    assert.ok(template.anchors.leftEye[0] < template.anchors.bridge[0]);
    assert.ok(template.anchors.rightEye[0] > template.anchors.bridge[0]);
    assert.ok(template.anchors.chin[1] < template.anchors.neck[1]);
  }
});

test('adult template preview uses the original canvas and reports a missing base without substituting reference artwork', () => {
  for (const id of ['adult-male', 'adult-female'] as const) {
    const preview = composeAvatar(id, {}, diskSource);
    if (preview.layers.length) {
      assert.equal(preview.layers.length, 1);
      assert.equal(preview.layers[0]!.slot, 'head');
      assert.notEqual(preview.layers[0]!.source, preview.template.reference.file);
      assert.deepEqual(avatarFramePercent(preview.layers[0]!.frame, preview.template), { left: '0%', top: '0%', width: '100%', height: '100%' });
    }
    const missing = composeAvatar(id, {}, () => undefined);
    assert.equal(missing.layers.length, 0);
    assert.match(missing.issues[0]!, /Missing PNG/);
  }
});

test('the complete male face registers the four derivatives without enabling a gameplay recipe', () => {
  const scene = composeAvatar('adult-male', completeMaleFace, diskSource);
  assert.deepEqual(scene.issues, []);
  assert.deepEqual(scene.layers.map(({ slot }) => slot), ['head', 'eyebrows', 'eyes', 'nose', 'mouth']);
  assert.deepEqual(scene.layers.slice(1).map(({ frame }) => [frame.x, frame.y, frame.width, frame.height]), [
    [440, 543, 375, 35], [419, 575, 426, 95], [605, 715, 42, 29], [573, 782, 106, 23],
  ]);
  for (const { id } of scene.layers.slice(1)) {
    const asset = avatarManifest.layers[id]!;
    const original = readFileSync(new URL(`../assets/avatars/${asset.sourceFile}`, import.meta.url));
    const derivative = readFileSync(new URL(`../assets/avatars/${asset.file}`, import.meta.url));
    assert.deepEqual([original.readUInt32BE(16), original.readUInt32BE(20)], [1254, 1254]);
    assert.deepEqual([derivative.readUInt32BE(16), derivative.readUInt32BE(20)], [...asset.size]);
    assert.equal(derivative[25], 6);
  }
  assert.equal(playableAvatar(creationAppearance, 25, 'man', diskSource), undefined);
  const unavailable = composeAvatar('adult-female', completeMaleFace, diskSource);
  assert.equal(unavailable.layers.length, 1);
  assert.equal(unavailable.issues.length, 4);
});

test('the complete male avatar supplies both hair passes and one suit with a separate collar', () => {
  const scene = composeAvatar('adult-male', completeMaleAvatar, diskSource);
  assert.deepEqual(scene.issues, []);
  assert.deepEqual(scene.layers.map(({ slot }) => slot), [
    'backHair', 'outfit', 'head', 'collar', 'eyebrows', 'eyes', 'nose', 'mouth', 'frontHair',
  ]);
  const face = composeAvatar('adult-male', completeMaleFace, diskSource);
  assert.deepEqual(scene.layers.filter(({ id }) => face.layers.some((layer) => layer.id === id)), face.layers);
  const frames = {
    backHair: [249, 104, 763, 720], frontHair: [246, 103, 760, 623],
    outfit: [173, 915, 894, 339], collar: [173, 915, 894, 339],
  };
  for (const [slot, expected] of Object.entries(frames)) {
    const layer = scene.layers.find((candidate) => candidate.slot === slot)!;
    const { frame } = layer;
    assert.deepEqual([frame.x, frame.y, frame.width, frame.height], expected);
    const asset = avatarManifest.layers[layer.id]!;
    const original = readFileSync(new URL(`../assets/avatars/${asset.sourceFile}`, import.meta.url));
    const derivative = readFileSync(new URL(`../assets/avatars/${asset.file}`, import.meta.url));
    assert.deepEqual([original.readUInt32BE(16), original.readUInt32BE(20)], [1254, 1254]);
    assert.deepEqual([derivative.readUInt32BE(16), derivative.readUInt32BE(20)], [...asset.size]);
  }
});

test('the complete avatar recipe stays disabled and an approved copy matches only supported adults', () => {
  const prototype = avatarManifest.recipes[0]!;
  const supported = { ...creationAppearance, hairColor: 'Copper', eyeColor: 'Amber', skin: 0 } as const;
  assert.equal(prototype.enabled, false);
  assert.ok(prototype.matches(supported));
  assert.equal(playableAvatar(supported, 25, 'man', diskSource), undefined);
  const enabled = { ...avatarManifest, recipes: [{ ...prototype, enabled: true }] };
  assert.ok(playableAvatar(supported, 25, 'man', diskSource, enabled));
  for (const age of [0, 10, 17, 45, 75]) assert.equal(playableAvatar(supported, age, 'man', diskSource, enabled), undefined);
  for (const gender of ['woman', 'nonbinary'] as const) assert.equal(playableAvatar(supported, 25, gender, diskSource, enabled), undefined);
  const unsupported = [
    { ...supported, skin: 1 }, { ...supported, background: 1 }, { ...supported, outfit: 2 },
    { ...supported, wear: { outfit: 'harbor-suit' } }, { ...supported, hairColor: 'Ink' }, { ...supported, eyeColor: 'Blue' },
    { ...supported, beard: 'Goatee' }, { ...supported, accessories: { hat: 'None', glasses: 'Round Frames' } },
  ] as const;
  for (const appearance of unsupported) assert.equal(playableAvatar(appearance, 25, 'man', diskSource, enabled), undefined);
  const collarMissing = (file: string) => file.includes('collar_male') ? undefined : diskSource(file);
  assert.equal(playableAvatar(supported, 25, 'man', collarMissing, enabled), undefined);
});

const selection: AvatarSelection = {
  frontHair: 'front-hair', backHair: 'back-hair', eyebrows: 'brows', eyes: 'eyes', outfit: 'outfit', mouth: 'mouth', nose: 'nose',
};
const fixtures: AvatarManifest = {
  ...avatarManifest,
  layers: {
    ...avatarManifest.layers,
    ...Object.fromEntries(Object.entries(selection).map(([slot, id]) => [id, {
      label: id, file: `layers/${id}.png`, size: [80, 60], slot: slot as AvatarSlot,
      templates: ['adult-male', 'adult-female'], anchor: slot === 'eyes' ? 'leftEye' : 'neck',
      pivot: [20, 10], scale: .5,
    }])),
  },
  recipes: [
    { template: 'adult-male', matches: () => true, selection },
    { template: 'adult-female', matches: () => true, selection },
  ],
};
const fixtureSource = (file: string) => file;

test('a shared layer is registered independently on both heads and paint order does not depend on selection order', () => {
  const male = composeAvatar('adult-male', selection, fixtureSource, fixtures);
  const female = composeAvatar('adult-female', selection, fixtureSource, fixtures);
  assert.deepEqual(male.layers.map(({ slot }) => slot), ['backHair', 'outfit', 'head', 'eyebrows', 'eyes', 'nose', 'mouth', 'frontHair']);
  const eyeFor = (result: typeof male) => result.layers.find(({ slot }) => slot === 'eyes')!;
  assert.equal(eyeFor(male).source, eyeFor(female).source);
  assert.deepEqual(eyeFor(male).frame, { x: 516, y: 613, width: 40, height: 30 });
  assert.deepEqual(eyeFor(female).frame, { x: 483, y: 610, width: 40, height: 30 });
  const wrongLayer = composeAvatar('adult-female', { eyes: 'male-adult-head' }, fixtureSource, fixtures);
  assert.equal(wrongLayer.layers.length, 1);
  assert.match(wrongLayer.issues[0]!, /incompatible/);
});

test('playable portraits only use a complete, matching adult scene and otherwise request the full fallback', () => {
  const canDraw = (age: number, gender: 'man' | 'woman' | 'nonbinary') => playableAvatar(creationAppearance, age, gender, fixtureSource, fixtures);
  assert.equal(playableAvatar(creationAppearance, 25, 'man', fixtureSource), undefined);
  assert.ok(canDraw(25, 'man'));
  assert.ok(canDraw(25, 'woman'));
  assert.equal(canDraw(25, 'nonbinary'), undefined);
  for (const age of [0, 10, 17, 45, 71]) assert.equal(canDraw(age, 'man'), undefined);
  const missingEyes = (file: string) => file === 'layers/eyes.png' ? undefined : file;
  assert.equal(playableAvatar(creationAppearance, 25, 'man', missingEyes, fixtures), undefined);
  const missingBase = (file: string) => file === 'references/male_adult_base.png' ? undefined : file;
  assert.equal(playableAvatar(creationAppearance, 25, 'man', missingBase, fixtures), undefined);
  const partial = { ...fixtures, recipes: [{ ...fixtures.recipes[0]!, selection: { eyes: 'eyes' } }] };
  assert.equal(playableAvatar(creationAppearance, 25, 'man', fixtureSource, partial), undefined);
  const glasses = { ...creationAppearance, accessories: { hat: 'None', glasses: 'Round Frames' } } as const;
  assert.equal(playableAvatar(glasses, 25, 'man', fixtureSource, fixtures), undefined);
});
