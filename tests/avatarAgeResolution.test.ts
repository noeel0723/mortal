import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { decodeLife } from '../src/database/codec.ts';
import { exportPortableLife, importPortableLife } from '../src/database/portableSave.ts';
import type { Appearance } from '../src/engine/appearance.ts';
import { agingProfile } from '../src/engine/appearance.ts';
import { createLife } from '../src/engine/create.ts';
import { playerPatient } from '../src/engine/healthTypes.ts';
import { postTransaction } from '../src/engine/journal.ts';
import { applyStyle } from '../src/engine/personalStyle.ts';
import { advance } from '../src/engine/simulation.ts';
import type { Life } from '../src/engine/types.ts';
import { newWorld } from '../src/engine/world.ts';
import { avatarManifest, femaleAvatarDefaults, maleAvatarDefaults } from '../src/portraits/avatarManifest.ts';
import type { AvatarManifest, AvatarTemplateId } from '../src/portraits/avatarManifest.ts';
import { playableAvatar, resolveAvatarAppearance, resolvePlayableAvatar, webAvatarTemplateSupport } from '../src/portraits/avatarScene.ts';
import { inspectAvatarAppearance } from '../src/portraits/avatarCatalogQueries.ts';
import type { AvatarResolution } from '../src/portraits/avatarScene.ts';
import { portraitSrc } from '../src/portraits/portrait.ts';
import { portraitAge } from '../src/portraits/portraitAge.ts';
import { portraitAging } from '../src/portraits/portraitAging.ts';

const fromDisk = (file: string) => existsSync(new URL(`../assets/avatars/${file}`, import.meta.url)) ? file : undefined;
const childTransitionTemplates = [...webAvatarTemplateSupport, 'child-male', 'child-female'] as const satisfies readonly AvatarTemplateId[];
const infantTransitionTemplates = [...childTransitionTemplates, 'infant-male', 'infant-female'] as const satisfies readonly AvatarTemplateId[];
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
        assert.ok(avatarManifest.templates[id]);
        assert.match(result.issues.join(' '), new RegExp(`Renderer does not enable ${stage}-`));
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

function avatarTransitionFixture(age: number, gender: FixtureGender, changes: Partial<Appearance>, wearHat = false) {
  const life = createLife(16);
  const base = gender === 'man' ? maleAvatarDefaults : femaleAvatarDefaults;
  life.character.age = age;
  life.character.gender = gender;
  life.character.appearance = { ...base, hairColor: 'Plum', dyed: true, skin: 4, eyes: 'Round', eyeColor: 'Green',
    eyebrows: 'Arched', nose: 'Wide', mouth: 'Small', outfit: age % 5, beard: undefined, ...changes };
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

function ageFixtureAndReload(before: Life, expectedAppearance = before.character.appearance) {
  const original = exportPortableLife(before);
  const identity = structuredClone({ ...avatarIdentity(before), appearance: expectedAppearance });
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

test('Adult → Mature → Elder replaces aging layers while Age Up and portable reload preserve equipped identity', () => {
  const eligibility = [...webAvatarTemplateSupport, 'mature-male', 'mature-female', 'elder-male', 'elder-female'] as const;
  for (const gender of ['man', 'woman'] as const) for (const age of [44, 64]) for (const dyed of [true, undefined] as const) {
    const male = gender === 'man';
    const sex = male ? 'male' : 'female';
    const before = avatarTransitionFixture(age, gender, {
      hair: male ? 'Mullet' : 'Ponytail', aging: 0, dyed, beard: male ? 'Short Beard' : undefined,
      freckles: 'Freckles',
    });
    const items = [
      ['outfit', male ? 'leather-jacket' : 'female-black-halter'],
      ['hat', 'nba-snapback'], ['glasses', male ? 'tide-frames' : 'rose-clear-frames'],
      ['neck', male ? 'moon-chain' : 'heart-pendant'], ['ear', 'seed-earclips'],
    ] as const;
    for (const [slot, item] of items) {
      assert.equal(applyStyle(before, { type: 'personal-style', change: 'buy', item }), null, item);
      assert.equal(applyStyle(before, { type: 'personal-style', change: 'wear', slot, item }), null, item);
    }
    assert.equal(applyStyle(before, { type: 'personal-style', change: 'tattoo', design: 'comet' }), null);
    const after = ageFixtureAndReload(before);
    const resolve = ({ character }: Life) =>
      resolvePlayableAvatar(character.appearance, character.age, gender, fromDisk, avatarManifest, eligibility);
    const first = resolve(before);
    const second = resolve(after);
    assert.equal(first.mode, 'png');
    assert.equal(first.templateId, `${age === 44 ? 'adult' : 'mature'}-${sex}`);
    if (age === 44) {
      assert.equal(second.mode, 'png');
      assert.equal(second.templateId, `mature-${sex}`);
      assert.equal(second.scene.template.anchors, first.scene.template.anchors);
      assert.deepEqual(second.scene.layers.filter(({ slot }) => slot !== 'aging'), first.scene.layers);
      assert.ok(second.scene.layers.some(({ slot }) => slot === 'aging'));
      assert.equal(portraitAging(45, 'mature', after.character.appearance).gray, 0);
    } else {
      assert.equal(first.scene.layers.some(({ pigment }) => !!pigment), !dyed);
      assert.equal(second.mode, 'png');
      assert.equal(second.templateId, `elder-${sex}`);
      assert.equal(second.scene.template.anchors, first.scene.template.anchors);
      assert.deepEqual(second.scene.layers.filter(({ slot }) => slot !== 'aging'), first.scene.layers.filter(({ slot }) => slot !== 'aging'));
      assert.deepEqual(second.scene.layers.filter(({ slot }) => slot === 'aging').map(({ id }) => id), [`aging_elder_${sex}`]);
      assert.equal(portraitAging(65, 'elder', after.character.appearance).gray, dyed ? 0 : 3);
      assert.equal(resolvePlayableAvatar(after.character.appearance, 65, gender, () => assert.fail('Production requested an Elder image'),
        avatarManifest, webAvatarTemplateSupport).mode, 'procedural');
    }
    const mature = age === 44 ? after : before;
    const off = resolvePlayableAvatar(mature.character.appearance, mature.character.age, gender,
      () => assert.fail('Production requested a Mature image'), avatarManifest, webAvatarTemplateSupport);
    assert.equal(off.mode, 'procedural');
  }
});

test('The Elder birthday preserves saved choices while the engine initializes a missing legacy aging profile', () => {
  for (const gender of ['man', 'woman'] as const) for (const hair of ['Bald', 'Crop', gender === 'man' ? 'Tousled' : 'Bob'] as const) {
    const sex = gender === 'man' ? 'male' : 'female';
    const before = avatarTransitionFixture(64, gender, { hair, aging: undefined, dyed: undefined });
    assert.equal(before.character.appearance.aging, undefined);
    const aging = agingProfile(before.seed, playerPatient);
    const after = ageFixtureAndReload(before, { ...before.character.appearance, aging });
    assert.equal(after.character.appearance.aging, aging);
    const mature = `mature-${sex}` as const, elder = `elder-${sex}` as const;
    const look = (life: Life, lookup = fromDisk) => resolvePlayableAvatar(life.character.appearance, life.character.age,
      gender, lookup, avatarManifest, [mature, elder]);
    const first = look(before), second = look(after);
    assert.equal(second.templateId, elder);
    if (hair === 'Crop' && gender === 'woman') {
      assert.equal(first.mode, 'procedural');
      assert.equal(second.mode, 'procedural');
      assert.match(second.issues.join(' '), /No PNG mapping for hair: Crop/);
      assert.equal(after.character.appearance.hair, 'Crop');
      continue;
    }
    assert.equal(first.mode, 'png');
    assert.equal(second.mode, 'png');
    if (hair === 'Crop') for (const result of [first, second]) {
      const choice = result.scene.compatibility?.find(({ component }) => component === 'hair');
      assert.deepEqual([choice?.requested, choice?.resolved, choice?.status], ['Crop', 'French Crop', 'substituted']);
    }
    assert.ok(first.scene.layers.every(({ pigment }) => !pigment));
    const ranks = [...new Set(second.scene.layers.flatMap(({ pigment }) => pigment ? [pigment.level] : []))];
    assert.deepEqual(ranks, hair === 'Bald' ? [] :
      Array.from({ length: portraitAging(65, 'elder', { aging }).gray }, (_, index) => index + 1));
    assert.equal(before.character.appearance.aging, undefined);
    assert.deepEqual(look(after), second);
    const missing = look(after, (file) => file.includes('aging_elder_') ? undefined : fromDisk(file));
    assert.equal(missing.mode, 'procedural');
    assert.match(missing.issues.join(' '), /Missing PNG.*aging_elder/);
  }
});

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
      const before = avatarTransitionFixture(age, gender, { hair });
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
    const before = avatarTransitionFixture(age, 'woman', { hair }, wearHat);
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
  const before = avatarTransitionFixture(2, 'woman', { hair: 'Bob' });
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

function infantFixturePortrait(life: Life, source = fromDisk, manifest = avatarManifest): AvatarResolution<string> {
  const { appearance, age, gender } = life.character;
  return resolvePlayableAvatar(appearance, age, gender, source, manifest, infantTransitionTemplates);
}

test('Infant ages 0, 1 and 2 keep their exact anatomy and Bald transitions to Child for both genders', () => {
  for (const [gender, suffix] of [['man', 'male'], ['woman', 'female']] as const) {
    const infant = `infant-${suffix}` as const;
    const child = `child-${suffix}` as const;
    let life = avatarTransitionFixture(0, gender, { outfit: 0, hair: 'Bald' });
    const first = infantFixturePortrait(life);
    assert.equal(first.mode, 'png');
    assert.equal(first.templateId, infant);
    for (const age of [0, 1, 2]) {
      const snapshot = exportPortableLife(life);
      assert.equal(life.character.age, age);
      assert.deepEqual(infantFixturePortrait(life), first);
      assert.equal(exportPortableLife(life), snapshot);
      life = ageFixtureAndReload(life);
    }
    const next = infantFixturePortrait(life);
    assert.equal(next.mode, 'png');
    assert.equal(next.templateId, child);
    assert.equal(next.scene.template, avatarManifest.templates[child]);
    assert.ok(next.scene.layers.every(({ id }) => avatarManifest.layers[id]?.templates.includes(child)));
    assert.equal(next.scene.compatibility?.find(({ component }) => component === 'hair')?.status, 'exact');
    assert.ok(next.scene.layers.every(({ slot }) => slot !== 'frontHair' && slot !== 'backHair'));
    assert.equal(life.character.appearance.hair, 'Bald');
  }
});

test('Age 2 → 3 resolves Infant Crop and Sweep independently from the approved Child Male visual substitutes', () => {
  for (const [hair, childVisual] of [['Crop', 'French Crop'], ['Sweep', 'Side Part']] as const) {
    const before = avatarTransitionFixture(2, 'man', { hair, outfit: 0 });
    const original = exportPortableLife(before);
    const after = ageFixtureAndReload(before);
    for (const [life, id, resolved] of [[before, 'infant-male', hair], [after, 'child-male', childVisual]] as const) {
      const snapshot = exportPortableLife(life);
      const result = infantFixturePortrait(life);
      assert.equal(result.mode, 'png');
      assert.equal(result.templateId, id);
      const decision = result.scene.compatibility?.find(({ component }) => component === 'hair');
      assert.equal(decision?.requested, hair);
      assert.equal(decision?.resolved, resolved);
      assert.equal(decision?.status, id === 'infant-male' ? 'exact' : 'substituted');
      assert.equal(result.scene.layers.find(({ slot }) => slot === 'frontHair')?.id, avatarManifest.catalog[id]?.hair?.[resolved]?.frontHair);
      assert.equal(life.character.appearance.hair, hair);
      assert.equal(exportPortableLife(life), snapshot);
    }
    assert.equal(exportPortableLife(before), original);
  }
});

test('Age 2 → 3 can lose a hairstyle mapping or gain Sharp Eyes', () => {
  const cases = [
    { gender: 'woman', changes: { outfit: 0, hair: 'Tousled' }, blocked: 'hair', afterSupported: false },
    ...(['man', 'woman'] as const).flatMap((gender) => [
      { gender, changes: { outfit: 0, hair: 'Bald', eyes: 'Sharp' }, blocked: 'eyes', afterSupported: true },
    ] as const),
  ] as const;
  for (const { gender, changes, blocked, afterSupported } of cases) {
    const suffix = gender === 'man' ? 'male' : 'female';
    const before = avatarTransitionFixture(2, gender, changes);
    const after = ageFixtureAndReload(before);
    for (const [life, stage, supported] of [[before, 'infant', !afterSupported], [after, 'child', afterSupported]] as const) {
      const id = `${stage}-${suffix}` as const;
      const snapshot = exportPortableLife(life);
      const result = infantFixturePortrait(life);
      assert.equal(result.templateId, id);
      assert.equal(result.mode, supported ? 'png' : 'procedural');
      const { appearance, age } = life.character;
      assert.equal(appearance.hair, changes.hair);
      assert.equal(appearance.outfit, changes.outfit);
      if ('eyes' in changes) assert.equal(appearance.eyes, changes.eyes);
      if (result.mode === 'procedural') {
        assert.equal(result.preview?.compatibility?.find(({ component }) => component === blocked)?.status, 'unresolved');
        assert.equal(playableAvatar(appearance, age, gender, fromDisk, avatarManifest, infantTransitionTemplates), undefined);
        assert.match(portraitSrc(appearance, age, gender), /^data:image\/png;base64,/);
      } else {
        assert.equal(result.scene.compatibility?.find(({ component }) => component === blocked)?.status, 'exact');
        assert.ok(result.scene.layers.every(({ id: asset }) => avatarManifest.layers[asset]?.templates.includes(id)));
      }
      assert.equal(exportPortableLife(life), snapshot);
    }
  }
});

test('all five birthdays resolve a persistent look independently for both anatomy families', () => {
  const fromStages = ['infant', 'child', 'teen', 'adult', 'mature'];
  const toStages = ['child', 'teen', 'adult', 'mature', 'elder'];
  for (const gender of ['man', 'woman'] as const) for (const [index, age] of [2, 11, 17, 44, 64].entries()) {
    const hair = gender === 'man' ? index === 0 ? 'French Crop' : 'Sweep' : index === 0 ? 'Bald' : 'Bob';
    const before = avatarTransitionFixture(age, gender, { hair, outfit: 4, dyed: undefined, aging: 0 });
    const after = ageFixtureAndReload(before);
    for (const [life, expectedStage] of [[before, fromStages[index]], [after, toStages[index]]] as const) {
      const { character } = life;
      const saved = exportPortableLife(life);
      const look = inspectAvatarAppearance(character.appearance, character.age, gender, fromDisk);
      assert.equal(look.resolution.mode, 'png', look.fallbackReasons.join(' '));
      assert.equal(look.resolution.stage, expectedStage);
      assert.equal(look.resolution.templateId, `${expectedStage}-${gender === 'man' ? 'male' : 'female'}`);
      assert.equal(character.appearance.hair, hair);
      assert.equal(character.appearance.outfit, 4);
      const garment = look.decisions.find(({ component }) => component === 'outfit');
      assert.deepEqual([garment?.requested, garment?.resolved, garment?.status], expectedStage === 'infant' ?
        ['4', '0', 'represented'] : ['4', '4', 'exact']);
      if (expectedStage === 'infant' && gender === 'man') {
        const style = look.decisions.find(({ component }) => component === 'hair');
        assert.deepEqual([style?.requested, style?.resolved, style?.status], ['French Crop', 'Crop', 'represented']);
      }
      assert.equal(exportPortableLife(life), saved);
    }
  }
});

test('equipped Square Frames persist when their exact youth fit becomes available at age three', () => {
  for (const gender of ['man', 'woman'] as const) {
    const before = avatarTransitionFixture(2, gender, { hair: 'Bald', outfit: 4, accessories: { hat: 'None', glasses: 'Square Frames' } });
    const after = ageFixtureAndReload(before);
    const read = (life: Life) => inspectAvatarAppearance(life.character.appearance, life.character.age, gender, fromDisk);
    assert.equal(read(before).status, 'procedural');
    assert.equal(read(before).decisions.find(({ component }) => component === 'glasses')?.status, 'unresolved');
    assert.equal(read(after).status, 'exact');
    assert.equal(read(after).decisions.find(({ component }) => component === 'glasses')?.resolved, 'Square Frames');
    assert.equal(after.character.appearance.accessories?.glasses, 'Square Frames');
  }
});

test('Infant fixture rejects unsupported cosmetics and accessories with a whole procedural portrait', () => {
  for (const gender of ['man', 'woman'] as const) for (const [changes, component, portable] of [
    [{ accessories: { hat: 'Knit Beanie', glasses: 'None' } }, 'hat', true],
    [{ accessories: { hat: 'None', glasses: 'Aviators' } }, 'glasses', true],
    [{ freckles: 'Freckles' }, 'freckles', true],
    [{ wear: { ear: 'pearl-stud-earrings' } }, 'ear', false],
    [{ makeup: true }, 'makeup', false],
  ] as const) {
    const life = avatarTransitionFixture(2, gender, { outfit: 0, hair: 'Bald', ...(portable && changes) });
    // Wardrobe ownership and salon services have minimum ages in the portable codec.
    // Test those selections directly in memory without treating them as valid Infant saves.
    if (!portable) life.character.appearance = { ...life.character.appearance, ...changes };
    const snapshot = structuredClone(life);
    const result = infantFixturePortrait(life);
    assert.equal(result.mode, 'procedural');
    assert.equal(result.preview?.compatibility?.find((decision) => decision.component === component)?.status, 'unresolved');
    assert.equal(playableAvatar(life.character.appearance, 2, gender, fromDisk, avatarManifest, infantTransitionTemplates), undefined);
    assert.deepEqual(life, snapshot);
  }
});

test('missing Infant or destination Child passes, invalid frames, and foreign anatomy fail whole under test-only eligibility', () => {
  const life = avatarTransitionFixture(2, 'woman', { outfit: 0, hair: 'Tousled' });
  const child = ageFixtureAndReload(avatarTransitionFixture(2, 'woman', { outfit: 0, hair: 'Bald' }));
  const id = 'infant-female';
  const eyes = avatarManifest.catalog[id]!.eyes!;
  const round = eyes.Round!.eyes!;
  const malformed = (patch: Partial<(typeof avatarManifest.layers)[string]>): AvatarManifest => ({
    ...avatarManifest, layers: { ...avatarManifest.layers, [round]: { ...avatarManifest.layers[round]!, ...patch } },
  });
  const incompatible: AvatarManifest = { ...avatarManifest, catalog: { ...avatarManifest.catalog, [id]: {
    ...avatarManifest.catalog[id], eyes: { ...eyes, Round: avatarManifest.catalog['infant-male']!.eyes!.Round! },
  } } };
  for (const [saved, component, match, missingPath, manifest] of [
    [life, 'hair', /Missing PNG/, '/hair_infant_female_tousled_front', avatarManifest],
    [life, 'hair', /Missing PNG/, '/hair_infant_female_tousled_back', avatarManifest],
    [life, 'outfit', /Missing PNG/, '/collar_infant_female_basic_0', avatarManifest],
    [child, 'outfit', /Missing PNG/, '/collar_child_female_basic_0', avatarManifest],
    [life, 'eyes', /Invalid PNG frame/, undefined, malformed({ size: [0, 1254] })],
    [life, 'eyes', /Invalid PNG frame/, undefined, malformed({ pivot: [Number.NaN, 0] })],
    [life, 'eyes', /incompatible.*eyes/, undefined, incompatible],
  ] as const) {
    const snapshot = exportPortableLife(saved);
    const source = (path: string) => missingPath && path.includes(missingPath) ? undefined : fromDisk(path);
    const result = infantFixturePortrait(saved, source, manifest);
    assert.equal(result.mode, 'procedural');
    assert.match(result.issues.join(' '), match);
    assert.equal(result.preview?.compatibility?.find((decision) => decision.component === component)?.status, 'invalid-asset');
    const { appearance, age, gender } = saved.character;
    assert.equal(playableAvatar(appearance, age, gender, source, manifest, infantTransitionTemplates), undefined);
    assert.equal(exportPortableLife(saved), snapshot);
  }
});
