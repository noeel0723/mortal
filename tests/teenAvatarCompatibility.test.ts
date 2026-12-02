import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { decodeLife } from '../src/database/codec.ts';
import { createLife } from '../src/engine/create.ts';
import { personalCareState } from '../src/engine/plasticSurgery.ts';
import { newWorld } from '../src/engine/world.ts';
import { avatarManifest, maleAvatarDefaults } from '../src/portraits/avatarManifest.ts';
import type { AvatarManifest } from '../src/portraits/avatarManifest.ts';
import { resolveVisualMapping } from '../src/portraits/avatarCompatibility.ts';
import { resolveAvatarPrototype, resolvePlayableAvatar, webAvatarTemplateSupport } from '../src/portraits/avatarScene.ts';

const fromDisk = (path: string) => existsSync(new URL(`../assets/avatars/${path}`, import.meta.url)) ? path : undefined;
const id = 'teen-male';
const catalog = avatarManifest.catalog[id]!;
const appearance = { ...maleAvatarDefaults, hair: 'Sweep', hairColor: 'Plum', outfit: 4 } as const;

test('an approved hairstyle substitute keeps the requested hair and color, and exact art takes precedence', () => {
  const before = JSON.stringify(appearance);
  const preview = resolveAvatarPrototype(id, appearance, fromDisk);
  const hair = preview.compatibility?.find(({ component }) => component === 'hair');
  assert.equal(hair?.status, 'substituted');
  assert.equal(hair?.requested, 'Sweep');
  assert.equal(hair?.resolved, 'Side Part');
  assert.ok(hair?.reason);
  assert.match(preview.layers.find(({ slot }) => slot === 'frontHair')!.source, /side_part_front\.hair-plum/);
  assert.deepEqual(preview.issues, []);
  assert.equal(JSON.stringify(appearance), before);
  const withExact: AvatarManifest = { ...avatarManifest, catalog: { ...avatarManifest.catalog,
    [id]: { ...catalog, hair: { ...catalog.hair, Sweep: { frontHair: 'hair_teen_male_low_fade_front' } } },
  } };
  const exact = resolveAvatarPrototype(id, appearance, fromDisk, withExact);
  assert.equal(exact.compatibility?.find(({ component }) => component === 'hair')?.status, 'exact');
  assert.match(exact.layers.find(({ slot }) => slot === 'frontHair')!.source, /low_fade_front\.hair-plum/);
  const missing = resolvePlayableAvatar(appearance, 15, 'man', (file) => file.includes('low_fade_front') ? undefined : fromDisk(file), withExact, [id]);
  assert.equal(missing.mode, 'procedural');
  assert.equal(missing.preview?.compatibility?.find(({ component }) => component === 'hair')?.status, 'invalid-asset');
  assert.match(missing.issues.join(), /Missing PNG:.*low_fade_front/);
});

test('invalid catalog groups and unapproved identity or equipment overrides stay strict', () => {
  for (const component of ['head', 'eyes', 'nose', 'mouth', 'eyebrows', 'outfit', 'hat', 'glasses'] as const) {
    const choice = resolveVisualMapping(id, component, 'Unknown', undefined, { omit: true, reason: 'fixture' });
    assert.equal(choice.decision.status, 'unresolved');
  }
  const unapproved = resolveVisualMapping(id, 'eyes', 'Unsupported', { Almond: { eyes: 'file' } }, { substitute: 'Almond', reason: 'fixture' });
  assert.equal(unapproved.decision.status, 'unresolved');
  const chain = resolveVisualMapping(id, 'hair', 'Sweep', { Crop: {} }, { substitute: 'Crop', reason: 'fixture' });
  assert.equal(chain.decision.status, 'unresolved');
  const bad = { ...avatarManifest, catalog: { ...avatarManifest.catalog, [id]: {
    ...catalog, hair: { ...catalog.hair, Sweep: { frontHair: 'hair_male_side_part_front' } },
  } } };
  const preview = resolveAvatarPrototype(id, appearance, fromDisk, bad);
  assert.equal(preview.compatibility?.find((row) => row.component === 'hair')?.status, 'invalid-asset');
  assert.match(preview.issues.join(), /incompatible/);
  const missingFace = resolvePlayableAvatar(appearance, 15, 'man', (file) => file.includes('eyes_teen') ? undefined : fromDisk(file),
    avatarManifest, [id]);
  assert.equal(missingFace.mode, 'procedural');
});

test('a saved wardrobe item and equipped cosmetics survive strict Teen fallback and reload', () => {
  const life = createLife(26);
  life.character.age = 15;
  life.year += life.character.age;
  life.family.forEach((person) => { person.age += life.character.age; });
  life.world = newWorld(life.seed, life.year, true);
  life.character.gender = 'man';
  life.character.appearance = { ...appearance, wear: { outfit: 'leather-jacket' },
    accessories: { hat: 'Knit Beanie', glasses: 'Prescription Frames' } };
  const owned = { 'leather-jacket': { year: life.year, paid: 1400 } };
  personalCareState(life).style = { owned };
  const saved = JSON.stringify(life);
  const loaded = decodeLife(saved);
  const before = JSON.stringify(loaded);
  const preview = resolveAvatarPrototype(id, loaded.character.appearance, fromDisk);
  assert.deepEqual(preview.compatibility?.filter(({ status }) => status === 'unresolved').map(({ component }) => component),
    ['outfit', 'hat']);
  assert.equal(preview.compatibility?.find(({ component }) => component === 'glasses')?.status, 'exact');
  assert.equal(preview.layers.some(({ slot }) => slot === 'outfit'), false);
  assert.equal(resolvePlayableAvatar(loaded.character.appearance, 15, 'man', fromDisk, avatarManifest, [id]).mode, 'procedural');
  assert.equal(resolvePlayableAvatar(loaded.character.appearance, 15, 'man', fromDisk,
    avatarManifest, webAvatarTemplateSupport).mode, 'procedural');
  assert.equal(resolvePlayableAvatar(appearance, 15, 'man', fromDisk, avatarManifest, webAvatarTemplateSupport).mode, 'png');
  assert.equal(JSON.stringify(loaded), before);
  assert.deepEqual(loaded.personalCare?.style?.owned, owned);
  assert.deepEqual(loaded.character.appearance, life.character.appearance);
});
