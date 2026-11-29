import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { decodeLife } from '../src/database/codec.ts';
import { adultMalePackStyles } from '../src/data/personalStyle.ts';
import { appearanceOptions, creationAppearance } from '../src/engine/appearance.ts';
import { createLife } from '../src/engine/create.ts';
import { newWorld } from '../src/engine/world.ts';
import type { AvatarManifest, AvatarSelection, AvatarSlot } from '../src/portraits/avatarManifest.ts';
import { anchorLabels, avatarManifest, completeMaleAvatar, completeMaleFace, maleAvatarDefaults } from '../src/portraits/avatarManifest.ts';
import { avatarBackgrounds, avatarSkinTones } from '../src/portraits/avatarPalettes.ts';
import { avatarFramePercent, composeAvatar, playableAvatar, resolveAvatarAppearance } from '../src/portraits/avatarScene.ts';
import { malePackFrames } from '../src/portraits/malePackFrames.ts';
import { portraitSrc } from '../src/portraits/portrait.ts';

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

test('the complete male face keeps the four approved derivatives and frames', () => {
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

test('the approved artwork now plays with its original files and only for covered adult appearances', () => {
  const supported = maleAvatarDefaults;
  const approved = composeAvatar('adult-male', completeMaleAvatar, diskSource);
  assert.deepEqual(playableAvatar(supported, 25, 'man', diskSource)?.layers, approved.layers);
  for (const age of [0, 10, 17, 45, 75]) assert.equal(playableAvatar(supported, age, 'man', diskSource), undefined);
  for (const gender of ['woman', 'nonbinary'] as const) assert.equal(playableAvatar(supported, 25, gender, diskSource), undefined);
  const unsupported = [
    { ...supported, outfit: 2 }, { ...supported, hair: 'Bob' }, { ...supported, eyes: 'Soft' }, { ...supported, mouth: 'Smile' },
    { ...supported, wear: { outfit: 'harbor-suit' } }, { ...supported, freckles: 'Freckles' }, { ...supported, eyebrows: 'Arched' },
    { ...supported, beard: 'Goatee' }, { ...supported, accessories: { hat: 'None', glasses: 'Round Frames' } },
    { ...supported, accessories: { hat: 'None', glasses: 'Prescription Frames' } }, { ...supported, wear: { neck: 'moon-chain' } },
    { ...supported, makeup: true }, { ...supported, tattoo: 'sprig' }, { ...supported, piercing: 'stud' },
  ] as const;
  for (const appearance of unsupported) assert.equal(playableAvatar(appearance, 25, 'man', diskSource), undefined);
  for (const missing of ['male_adult_base', 'collar_male', 'hair_male_tousled_back', 'eyebrows_male_classic']) {
    assert.equal(playableAvatar(supported, 25, 'man', (file) => file.includes(missing) ? undefined : diskSource(file)), undefined);
  }
  const bald = playableAvatar({ ...supported, hair: 'Bald' }, 25, 'man', diskSource)!;
  assert.deepEqual(bald.layers, approved.layers.filter(({ slot }) => slot !== 'frontHair' && slot !== 'backHair'));
});

test('the six independent palettes affect only their component layers and keep frame positions', () => {
  const resolve = (appearance = maleAvatarDefaults) => playableAvatar(appearance, 24, 'man', diskSource)!;
  const original = resolve();
  const changedSlots = (scene: typeof original) => {
    assert.deepEqual(scene.layers.map(({ frame }) => frame), original.layers.map(({ frame }) => frame));
    return scene.layers.filter(({ source }, index) => source !== original.layers[index]!.source).map(({ slot }) => slot);
  };
  for (const hairColor of appearanceOptions.hairColor.values) {
    assert.deepEqual(changedSlots(resolve({ ...maleAvatarDefaults, hairColor })), hairColor === 'Copper' ? [] : ['backHair', 'eyebrows', 'frontHair']);
  }
  for (const eyeColor of appearanceOptions.eyeColor.values) {
    assert.deepEqual(changedSlots(resolve({ ...maleAvatarDefaults, eyeColor })), eyeColor === 'Amber' ? [] : ['eyes']);
  }
  for (const skin of avatarSkinTones) {
    assert.deepEqual(changedSlots(resolve({ ...maleAvatarDefaults, skin })), skin === 0 ? [] : ['head', 'nose', 'mouth']);
  }
  assert.equal(new Set(avatarBackgrounds.map((_, background) => {
    const scene = resolve({ ...maleAvatarDefaults, background });
    assert.deepEqual(changedSlots(scene), []);
    return scene.background;
  })).size, 6);
  const missingBlue = (file: string) => file.includes('.eye-blue') ? undefined : diskSource(file);
  assert.equal(playableAvatar(creationAppearance, 25, 'man', missingBlue), undefined);
  assert.match(resolveAvatarAppearance('adult-male', { ...creationAppearance, hair: 'Bob' }, missingBlue).issues.join(' '),
    /No PNG mapping for hair: Bob.*Missing PNG.*eye-blue/);
});

test('all adult male hairstyles combine independently with both eye shapes and outfits and all palettes', () => {
  const styles = ['Tousled', 'Bald', 'Buzz Cut', 'Side Part', ...adultMalePackStyles] as const;
  assert.deepEqual(Object.keys(avatarManifest.catalog['adult-male']!.hair!).sort(), [...styles].sort());
  for (const hair of styles) for (const [index, hairColor] of appearanceOptions.hairColor.values.entries()) {
    const eyeColor = appearanceOptions.eyeColor.values[index]!;
    for (const eyes of ['Almond', 'Sharp'] as const) for (const outfit of [0, 1]) {
      const appearance = { ...maleAvatarDefaults, hair, hairColor, eyeColor, eyes, outfit, skin: index, background: 5 - index };
      const scene = playableAvatar(appearance, 24, 'man', diskSource);
      assert.ok(scene, JSON.stringify(appearance));
      const hairSlots = scene.layers.filter(({ slot }) => slot === 'backHair' || slot === 'frontHair');
      assert.equal(hairSlots.length, hair === 'Bald' ? 0 : hair === 'Mullet' || hair === 'Tousled' ? 2 : 1);
      if (hairColor !== 'Copper') {
        assert.ok(hairSlots.every(({ source }) => source.includes(`.hair-${hairColor.toLowerCase()}.png`)));
      }
      if (hair === 'Mullet') {
        assert.equal(scene.layers[0]?.slot, 'backHair');
        assert.equal(scene.layers.at(-1)?.slot, 'frontHair');
      }
      if (outfit === 1) {
        const blue = scene.layers.filter(({ slot }) => slot === 'outfit' || slot === 'collar');
        assert.ok(blue.every(({ source }) => source.includes('male_blue_layers')));
        assert.deepEqual(blue[0]?.frame, blue[1]?.frame);
      }
    }
  }
  const packed = { ...maleAvatarDefaults, hair: 'Mullet', eyes: 'Sharp', outfit: 1 } as const;
  for (const missing of ['hair_male_mullet_back', 'eyes_male_sharp', 'collar_male_blue_layers']) {
    assert.equal(playableAvatar(packed, 24, 'man', (file) => file.includes(missing) ? undefined : diskSource(file)), undefined);
  }
  assert.equal(playableAvatar({ ...packed, hair: 'Middle Part' }, 24, 'man', diskSource), undefined);
});

test('new prepared layers match their registered source frames and only fit the male template', () => {
  for (const [name, [x, y, width, height]] of Object.entries(malePackFrames)) {
    const entry = Object.entries(avatarManifest.layers).find(([, { file }]) => file === `layers/aligned/${name}.png`);
    assert.ok(entry, name);
    const [id, asset] = entry;
    assert.deepEqual(asset.templates, ['adult-male']);
    const result = composeAvatar('adult-male', { [asset.slot]: id }, diskSource);
    assert.deepEqual(result.issues, []);
    assert.deepEqual(result.layers.find((layer) => layer.id === id)?.frame, { x, y, width, height });
    assert.equal(composeAvatar('adult-female', { [asset.slot]: id }, diskSource).layers.length, 1);
    const derivative = readFileSync(new URL(`../assets/avatars/${asset.file}`, import.meta.url));
    assert.deepEqual([derivative.readUInt32BE(16), derivative.readUInt32BE(20), derivative[25]], [width, height, 6]);
  }
});

test('new hairstyle IDs survive saves and remain drawable outside the adult male template', () => {
  const life = createLife(16);
  for (const hair of adultMalePackStyles) {
    const appearance = { ...maleAvatarDefaults, hair };
    life.character.appearance = appearance;
    assert.deepEqual(decodeLife(JSON.stringify(life)).character.appearance, appearance);
    for (const [age, gender] of [[0, 'man'], [9, 'man'], [24, 'woman'], [70, 'man']] as const) {
      assert.equal(playableAvatar(appearance, age, gender, diskSource), undefined);
      assert.match(portraitSrc(appearance, age, gender), /^data:image\/png/);
    }
  }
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

test('registering a new eye shape or replacing its file leaves all other component mappings alone', () => {
  const catalog = avatarManifest.catalog['adult-male']!;
  const example: AvatarManifest = {
    ...avatarManifest,
    layers: { ...avatarManifest.layers, 'round-eyes': { ...avatarManifest.layers['male-almond-amber-eyes']!, file: 'layers/aligned/round.png' } },
    catalog: { 'adult-male': { ...catalog, eyes: { ...catalog.eyes, Round: { eyes: 'round-eyes' } } } },
  };
  const pair = { ...maleAvatarDefaults, eyes: 'Round' } as const;
  const result = playableAvatar(pair, 25, 'man', fixtureSource, example)!;
  const original = playableAvatar(maleAvatarDefaults, 25, 'man', fixtureSource)!;
  const rest = (scene: typeof result) => scene.layers.filter(({ slot }) => slot !== 'eyes');
  assert.deepEqual(rest(result), rest(original));
  assert.equal(result.layers.find(({ slot }) => slot === 'eyes')!.source, 'layers/aligned/round.png');
  const badMapping = { ...example, catalog: { 'adult-male': { ...catalog, eyes: { Round: { eyes: 'male-formal-suit' } } } } };
  assert.equal(playableAvatar(pair, 25, 'man', fixtureSource, badMapping), undefined);
});

test('the renderer uses existing saved appearance and identity without a migration or catalog fields in the save', () => {
  const life = createLife(16);
  life.character.age = 24;
  life.character.gender = 'man';
  life.year += 24;
  life.world = newWorld(life.seed, life.year, true);
  life.character.appearance = { ...creationAppearance, skin: 4, background: 5, dyed: true };
  const snapshot = JSON.stringify(life);
  const restored = decodeLife(snapshot);
  assert.deepEqual(restored.character.appearance, life.character.appearance);
  assert.deepEqual(restored.family, life.family);
  const render = ({ character }: typeof life) => playableAvatar(character.appearance, character.age, character.gender, diskSource);
  assert.ok(render(life));
  assert.deepEqual(render(restored), render(life));
  assert.equal(JSON.stringify(life), snapshot);
});
