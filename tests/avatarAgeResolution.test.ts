import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { decodeLife } from '../src/database/codec.ts';
import { createLife } from '../src/engine/create.ts';
import { postTransaction } from '../src/engine/journal.ts';
import { applyStyle } from '../src/engine/personalStyle.ts';
import { advance } from '../src/engine/simulation.ts';
import { newWorld } from '../src/engine/world.ts';
import { avatarManifest, femaleAvatarDefaults, maleAvatarDefaults } from '../src/portraits/avatarManifest.ts';
import type { AvatarManifest, AvatarTemplateId } from '../src/portraits/avatarManifest.ts';
import { playableAvatar, resolveAvatarAppearance, resolvePlayableAvatar, webAvatarTemplateSupport } from '../src/portraits/avatarScene.ts';
import type { AvatarResolution } from '../src/portraits/avatarScene.ts';
import { portraitSrc } from '../src/portraits/portrait.ts';
import { portraitAge } from '../src/portraits/portraitAge.ts';

const fromDisk = (file: string) => existsSync(new URL(`../assets/avatars/${file}`, import.meta.url)) ? file : undefined;
const boundaries = [
  [0, 'infant'], [2, 'infant'], [3, 'child'], [11, 'child'], [12, 'teen'], [17, 'teen'],
  [18, 'adult'], [44, 'adult'], [45, 'mature'], [64, 'mature'], [65, 'elder'], [90, 'elder'],
] as const;

test('web lifespan boundaries select exact Teen and Adult anatomy and retain whole fallback at other stages', () => {
  assert.deepEqual(webAvatarTemplateSupport, ['adult-male', 'adult-female', 'teen-male', 'teen-female']);
  for (const [age, stage] of boundaries) {
    assert.equal(portraitAge(age), stage);
    for (const [gender, suffix, appearance] of [
      ['man', 'male', maleAvatarDefaults], ['woman', 'female', femaleAvatarDefaults],
    ] as const) {
      const supported = stage === 'adult' || stage === 'teen';
      const source = supported ? fromDisk : () => assert.fail('Tried to load PNG assets for a stage outside the gameplay allowlist.');
      const result: AvatarResolution<string> = resolvePlayableAvatar(appearance, age, gender, source, avatarManifest, webAvatarTemplateSupport);
      const id = `${stage}-${suffix}` as const;
      assert.equal(result.templateId, id);
      assert.equal(result.stage, stage);
      if (supported) {
        assert.equal(result.mode, 'png');
        assert.deepEqual(result.scene, resolveAvatarAppearance(id, appearance, fromDisk));
      } else {
        assert.equal(result.mode, 'procedural');
        if (stage === 'child') {
          assert.ok(avatarManifest.templates[id]);
          assert.match(result.issues.join(' '), /Renderer does not enable child-/);
        } else {
          assert.match(result.issues.join(' '), /planned.*no registered artwork/);
        }
        assert.equal(result.preview, undefined);
        assert.match(portraitSrc(appearance, age, gender), /^data:image\/png;base64,/);
      }
    }
    const nonbinary: AvatarResolution<string> = resolvePlayableAvatar(maleAvatarDefaults, age, 'nonbinary', () => assert.fail('Unexpected PNG lookup.'),
      avatarManifest, webAvatarTemplateSupport);
    assert.equal(nonbinary.mode, 'procedural');
    assert.equal(nonbinary.templateId, undefined);
  }
});

test('registered adult templates report compatibility and missing files while gameplay only receives complete scenes', () => {
  const noAsset = (file: string) => file.includes('female_adult_base') ? undefined : fromDisk(file);
  const missing = resolvePlayableAvatar(femaleAvatarDefaults, 24, 'woman', noAsset, avatarManifest, webAvatarTemplateSupport);
  assert.equal(missing.mode, 'procedural');
  assert.match(missing.issues.join(' '), /Missing PNG: references\/female_adult_base/);
  assert.equal(playableAvatar(femaleAvatarDefaults, 24, 'woman', noAsset, avatarManifest, true), undefined);
  const unsupported = playableAvatar({ ...femaleAvatarDefaults, wear: { outfit: 'leather-jacket' } }, 24, 'woman', fromDisk, avatarManifest, true);
  assert.equal(unsupported, undefined);
  assert.equal(playableAvatar(femaleAvatarDefaults, 24, 'woman', () => assert.fail('Default renderer opted in to female PNG.')), undefined);
  assert.ok(playableAvatar(maleAvatarDefaults, 24, 'man', fromDisk));
});

test('an independently registered stage needs exact template compatibility and an explicit renderer opt-in', () => {
  const id = 'teen-female' satisfies AvatarTemplateId;
  const adult = avatarManifest.templates['adult-female']!;
  const { head, eyes, eyebrows, nose, mouth, outfit } = avatarManifest.catalog['adult-female']!;
  const baseSelections = { head, eyes, eyebrows, nose, mouth, outfit };
  // Test-only registration deliberately uses a different frame and anchor.
  // This synthetic fixture supplies complete outfit and hair mappings to exercise the explicit opt-in.
  const aliases = new Map<string, string>();
  const layers = { ...avatarManifest.layers };
  for (const choices of Object.values(baseSelections)) for (const group of Object.values(choices!)) {
    for (const asset of Object.values(group)) {
      if (aliases.has(asset)) continue;
      const key = `test-teen-${asset}`;
      aliases.set(asset, key);
      layers[key] = { ...layers[asset]!, templates: [id], file: `test/${key}.png` };
    }
  }
  const catalog = Object.fromEntries(Object.entries(baseSelections).map(([part, choices]) => [part,
    Object.fromEntries(Object.entries(choices!).map(([key, group]) => [key,
      Object.fromEntries(Object.entries(group).map(([slot, asset]) => [slot, aliases.get(asset)!])),
    ])),
  ]));
  const template = { ...adult, label: 'Teen female test fixture', size: [900, 1100] as const,
    base: aliases.get(adult.base)!, anchors: { ...adult.anchors, leftEye: [350, 500] as const } };
  const fixture: AvatarManifest = {
    templates: { ...avatarManifest.templates, [id]: template }, layers,
    catalog: { ...avatarManifest.catalog, [id]: { ...catalog, hair: { Bald: {} } } },
  };
  const appearance = { ...femaleAvatarDefaults, hair: 'Bald' as const };
  const assetExists = (file: string) => file.startsWith('test/') ? file : undefined;
  const scene = playableAvatar(appearance, 15, 'woman', assetExists, fixture, [id]);
  assert.ok(scene);
  assert.equal(scene.template, template);
  assert.ok(scene.layers.every(({ source }) => source.startsWith('test/')));
  const originalEye = resolveAvatarAppearance('adult-female', appearance, fromDisk).layers.find(({ slot }) => slot === 'eyes')!;
  const teenEye = scene.layers.find(({ slot }) => slot === 'eyes')!;
  assert.equal(teenEye.frame.x - originalEye.frame.x, 350 - adult.anchors.leftEye[0]);
  assert.equal(teenEye.frame.y - originalEye.frame.y, 500 - adult.anchors.leftEye[1]);
  assert.equal(playableAvatar(appearance, 15, 'woman', () => assert.fail('Opt-in was bypassed.'), fixture, true), undefined);
  assert.equal(playableAvatar(appearance, 11, 'woman', assetExists, fixture, [id]), undefined);
  assert.equal(playableAvatar(appearance, 15, 'woman', assetExists, { ...fixture, catalog: {} }, [id]), undefined);
  const adultClothing = { ...fixture, catalog: { [id]: { ...fixture.catalog[id], outfit } } };
  const incompatible = resolvePlayableAvatar(appearance, 15, 'woman', (file) => file, adultClothing, [id]);
  assert.equal(incompatible.mode, 'procedural');
  assert.match(incompatible.issues.join(' '), /incompatible.*in outfit/);
});

test('Age Up and reload preserve facial identity, dye, selected clothing, ownership and family IDs at stage changes', () => {
  for (const [age, beforeTemplate, afterTemplate] of [
    [2, undefined, undefined], [11, undefined, 'teen-female'], [17, 'teen-female', 'adult-female'],
    [44, 'adult-female', undefined], [64, undefined, undefined], [11, undefined, undefined], [17, undefined, 'adult-female'],
  ] as const) {
    const life = createLife(16);
    life.character.age = age;
    life.character.gender = 'woman';
    life.character.appearance = { ...femaleAvatarDefaults, beard: undefined, skin: 4, eyes: 'Round', eyeColor: 'Green',
      eyebrows: 'Arched', nose: 'Wide', mouth: 'Small', hair: 'Ponytail', hairColor: 'Plum', dyed: true,
      ...(age >= 40 && { aging: 7 }) };
    life.year += age;
    life.family.forEach((person) => { person.age += age; });
    life.world = newWorld(life.seed, life.year, true);
    if (age >= 5) {
      postTransaction(life, 'Test savings', 50000, 'other');
      assert.equal(applyStyle(life, { type: 'personal-style', change: 'buy', item: 'french-beret' }), null);
      if ((age === 11 && !afterTemplate) || (age === 17 && !beforeTemplate)) {
        assert.equal(applyStyle(life, { type: 'personal-style', change: 'wear', slot: 'hat', item: 'french-beret' }), null);
      }
    }
    const before = decodeLife(JSON.stringify(life));
    const snapshot = JSON.stringify(before);
    const result = advance(before, { type: 'age' });
    assert.ok(result.life, result.error);
    const after = decodeLife(JSON.stringify(result.life));
    assert.equal(after.character.age, age + 1);
    assert.deepEqual(after.character.appearance, before.character.appearance);
    assert.deepEqual(after.personalCare?.style?.owned, before.personalCare?.style?.owned);
    assert.deepEqual(after.family.map(({ id, role }) => [id, role]), before.family.map(({ id, role }) => [id, role]));
    for (const [saved, expected] of [[before, beforeTemplate], [after, afterTemplate]] as const) {
      const { appearance, age, gender } = saved.character;
      const rendering = resolvePlayableAvatar(appearance, age, gender, fromDisk, avatarManifest, webAvatarTemplateSupport);
      assert.equal(rendering.mode, expected ? 'png' : 'procedural');
      if (rendering.mode === 'png') assert.equal(rendering.templateId, expected);
    }
    assert.equal(JSON.stringify(before), snapshot);
  }
});
