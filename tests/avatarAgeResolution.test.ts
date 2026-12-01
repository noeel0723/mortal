import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { decodeLife } from '../src/database/codec.ts';
import { exportPortableLife, importPortableLife } from '../src/database/portableSave.ts';
import type { Appearance } from '../src/engine/appearance.ts';
import { createLife } from '../src/engine/create.ts';
import { postTransaction } from '../src/engine/journal.ts';
import { applyStyle } from '../src/engine/personalStyle.ts';
import { advance } from '../src/engine/simulation.ts';
import type { Life } from '../src/engine/types.ts';
import { newWorld } from '../src/engine/world.ts';
import { avatarManifest, femaleAvatarDefaults, maleAvatarDefaults } from '../src/portraits/avatarManifest.ts';
import type { AvatarManifest, AvatarTemplateId } from '../src/portraits/avatarManifest.ts';
import { playableAvatar, resolveAvatarAppearance, resolvePlayableAvatar, webAvatarTemplateSupport } from '../src/portraits/avatarScene.ts';
import type { AvatarResolution } from '../src/portraits/avatarScene.ts';
import { portraitSrc } from '../src/portraits/portrait.ts';
import { portraitAge } from '../src/portraits/portraitAge.ts';

const fromDisk = (file: string) => existsSync(new URL(`../assets/avatars/${file}`, import.meta.url)) ? file : undefined;
const childTransitionTemplates = [...webAvatarTemplateSupport, 'child-male', 'child-female'] as const satisfies readonly AvatarTemplateId[];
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
        if (stage === 'child' || stage === 'infant') {
          assert.ok(avatarManifest.templates[id]);
          assert.match(result.issues.join(' '), new RegExp(`Renderer does not enable ${stage}-`));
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

type FixtureGender = 'man' | 'woman';

function childTransitionFixture(age: number, gender: FixtureGender, hair: Appearance['hair'], wearHat = false) {
  const life = createLife(16);
  const base = gender === 'man' ? maleAvatarDefaults : femaleAvatarDefaults;
  life.character.age = age;
  life.character.gender = gender;
  life.character.appearance = { ...base, hair, hairColor: 'Plum', dyed: true, skin: 4, eyes: 'Round', eyeColor: 'Green',
    eyebrows: 'Arched', nose: 'Wide', mouth: 'Small', outfit: age % 5, beard: undefined };
  life.year += age;
  life.family.forEach((person) => { person.age += age; });
  life.world = newWorld(life.seed, life.year, true);
  if (age >= 5) {
    postTransaction(life, 'Fixture wardrobe budget', 50000, 'other');
    assert.equal(applyStyle(life, { type: 'personal-style', change: 'buy', item: 'french-beret' }), null);
    if (wearHat) assert.equal(applyStyle(life, { type: 'personal-style', change: 'wear', slot: 'hat', item: 'french-beret' }), null);
  }
  return importPortableLife(exportPortableLife(life));
}

function avatarIdentity(life: Life) {
  const { firstName, lastName, gender, birthYear, birthCity, country, appearance } = life.character;
  return {
    seed: life.seed, firstName, lastName, gender, birthYear, birthCity, country, appearance,
    householdParents: life.social.parents.self,
    parents: life.family.map(({ id, name, role, gender, appearance: { skin, eyes, eyeColor, nose, mouth } }) =>
      ({ id, name, role, gender, skin, eyes, eyeColor, nose, mouth })),
    wardrobe: life.personalCare?.style?.owned ?? {},
  };
}

function ageFixtureAndReload(before: Life) {
  const original = exportPortableLife(before);
  const identity = structuredClone(avatarIdentity(before));
  const result = advance(before, { type: 'age' });
  assert.ok(result.life, result.error);
  assert.equal(result.life.character.age, before.character.age + 1);
  assert.equal(result.life.year, before.year + 1);
  assert.deepEqual(avatarIdentity(result.life), identity);
  const reloaded = importPortableLife(exportPortableLife(result.life));
  assert.deepEqual(avatarIdentity(reloaded), identity);
  // NPC styling is simulated on birthdays. Reload preserves whatever the simulation stored.
  assert.deepEqual(reloaded.family.map(({ id, appearance }) => [id, appearance]),
    result.life.family.map(({ id, appearance }) => [id, appearance]));
  assert.equal(exportPortableLife(before), original);
  return reloaded;
}

const transitionFixtures = [
  { age: 2, stages: ['infant', 'child'], cases: [
    { gender: 'man', hair: 'Crop', selected: [undefined, 'French Crop'] },
    { gender: 'woman', hair: 'Bob', selected: [undefined, 'Bob'] },
  ] },
  { age: 11, stages: ['child', 'teen'], cases: [
    { gender: 'man', hair: 'Sweep', selected: ['Side Part', 'Side Part'] },
    { gender: 'woman', hair: 'Bob', selected: ['Bob', 'Bob'] },
  ] },
  { age: 17, stages: ['teen', 'adult'], cases: [
    { gender: 'man', hair: 'Tousled', selected: ['Tousled', 'Tousled'] },
    { gender: 'woman', hair: 'Ponytail', selected: ['Ponytail', 'Ponytail'] },
  ] },
] as const;

for (const { age, stages, cases } of transitionFixtures) {
  test(`Age ${age} → ${age + 1} selects exact stage anatomy under fixture-only Child eligibility`, () => {
    for (const { gender, hair, selected } of cases) {
      const suffix = gender === 'man' ? 'male' : 'female';
      const before = childTransitionFixture(age, gender, hair);
      const after = ageFixtureAndReload(before);
      const headIds: string[] = [];
      for (const [index, saved] of [before, after].entries()) {
        const stage = stages[index]!;
        const id = `${stage}-${suffix}` as const;
        const { appearance, age: savedAge } = saved.character;
        const result: AvatarResolution<string> = resolvePlayableAvatar(appearance, savedAge, gender,
          stage === 'infant' ? () => assert.fail('Infant requested a PNG outside fixture eligibility.') : fromDisk,
          avatarManifest, childTransitionTemplates);
        assert.equal(result.stage, stage);
        assert.equal(result.templateId, id);
        if (stage === 'infant') {
          assert.equal(result.mode, 'procedural');
          assert.match(portraitSrc(appearance, savedAge, gender), /^data:image\/png;base64,/);
          continue;
        }
        assert.equal(result.mode, 'png');
        assert.equal(result.scene.template, avatarManifest.templates[id]);
        assert.ok(result.scene.layers.every(({ id: asset }) => avatarManifest.layers[asset]?.templates.includes(id)));
        const hairChoice = selected[index]!;
        const front = result.scene.layers.find(({ slot }) => slot === 'frontHair')!;
        assert.equal(front.id, avatarManifest.catalog[id]?.hair?.[hairChoice]?.frontHair);
        assert.match(front.source, /\.hair-plum\.png$/);
        headIds.push(result.scene.layers.find(({ slot }) => slot === 'head')!.id);
        if (stage === 'child' || stage === 'teen') {
          const decision = result.scene.compatibility?.find(({ component }) => component === 'hair');
          assert.equal(decision?.requested, hair);
          assert.equal(decision?.resolved, hairChoice);
          assert.equal(decision?.status, hairChoice === hair ? 'exact' : 'substituted');
        }
        if (stage === 'child') {
          const production = resolvePlayableAvatar(appearance, savedAge, gender,
            () => assert.fail('Production attempted to load a Child layer.'), avatarManifest, webAvatarTemplateSupport);
          assert.equal(production.mode, 'procedural');
          assert.match(production.issues.join(' '), /Renderer does not enable child-/);
        }
      }
      assert.equal(new Set(headIds).size, headIds.length);
    }
  });
}

test('Age Up re-evaluates unsupported hair and equipped wardrobe without copying the prior stage mapping', () => {
  for (const { age, hair, wearHat, modes, diagnostic } of [
    { age: 11, hair: 'Wavy Hair', wearHat: false, modes: ['procedural', 'png'], diagnostic: 'hair' },
    { age: 17, hair: 'Bob', wearHat: true, modes: ['procedural', 'png'], diagnostic: 'hat' },
  ] as const) {
    const before = childTransitionFixture(age, 'woman', hair, wearHat);
    const after = ageFixtureAndReload(before);
    const render = (life: Life) => resolvePlayableAvatar(life.character.appearance, life.character.age, 'woman', fromDisk,
      avatarManifest, childTransitionTemplates);
    const first = render(before);
    const next = render(after);
    assert.deepEqual([first.mode, next.mode], modes);
    assert.equal(first.mode, 'procedural');
    assert.equal(first.preview?.compatibility?.find(({ component }) => component === diagnostic)?.status, 'unresolved');
    assert.equal(next.mode, 'png');
    if (diagnostic === 'hair') {
      const decision = next.scene.compatibility?.find(({ component }) => component === 'hair');
      assert.equal(decision?.status, 'substituted');
      assert.equal(decision?.resolved, 'Short Wolf Cut');
      assert.equal(after.character.appearance.hair, 'Wavy Hair');
    } else {
      assert.ok(next.scene.layers.some(({ slot }) => slot === 'headwear'));
      assert.equal(after.character.appearance.wear?.hat, 'french-beret');
    }
  }
});

test('Child destination falls back as a whole for missing passes, incompatible layers, or invalid pivots', () => {
  const before = childTransitionFixture(2, 'woman', 'Bob');
  const { character: { age, appearance, gender } } = ageFixtureAndReload(before);
  const id = 'child-female';
  for (const [missing, part] of [['/hair_child_female_bob_back', 'hair'], ['/collar_child_female_basic_', 'outfit']] as const) {
    const restricted = (file: string) => file.includes(missing) ? undefined : fromDisk(file);
    const result: AvatarResolution<string> = resolvePlayableAvatar(appearance, age, gender, restricted, avatarManifest, childTransitionTemplates);
    assert.equal(result.mode, 'procedural');
    assert.match(result.issues.join(' '), /Missing PNG/);
    assert.equal(result.preview?.compatibility?.find(({ component }) => component === part)?.status, 'invalid-asset');
    assert.equal(playableAvatar(appearance, age, gender, restricted, avatarManifest, childTransitionTemplates), undefined);
  }
  const childCatalog = avatarManifest.catalog[id]!;
  const teenEyes = avatarManifest.catalog['teen-female']!.eyes!;
  const incompatible: AvatarManifest = { ...avatarManifest, catalog: { ...avatarManifest.catalog, [id]: {
    ...childCatalog, eyes: { ...childCatalog.eyes, Round: teenEyes.Round! },
  } } };
  const result = resolvePlayableAvatar(appearance, age, gender, fromDisk, incompatible, childTransitionTemplates);
  assert.equal(result.mode, 'procedural');
  assert.match(result.issues.join(' '), /incompatible.*eyes/);
  assert.equal(result.preview?.compatibility?.find(({ component }) => component === 'eyes')?.status, 'invalid-asset');
  assert.equal(playableAvatar(appearance, age, gender, fromDisk, incompatible, childTransitionTemplates), undefined);

  const roundId = childCatalog.eyes!.Round!.eyes!;
  const invalidPivot: AvatarManifest = { ...avatarManifest, layers: { ...avatarManifest.layers, [roundId]: {
    ...avatarManifest.layers[roundId]!, pivot: [Number.NaN, 0],
  } } };
  const misplaced = resolvePlayableAvatar(appearance, age, gender, fromDisk, invalidPivot, childTransitionTemplates);
  assert.equal(misplaced.mode, 'procedural');
  assert.match(misplaced.issues.join(' '), /Invalid PNG frame/);
  assert.equal(misplaced.preview?.compatibility?.find(({ component }) => component === 'eyes')?.status, 'invalid-asset');
  assert.equal(playableAvatar(appearance, age, gender, fromDisk, invalidPivot, childTransitionTemplates), undefined);
});
