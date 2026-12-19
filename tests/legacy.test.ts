import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { starterHome } from '../src/data/shops.ts';
import { decodeLife } from '../src/database/codec.ts';
import { createRepository, migrate } from '../src/database/repository.ts';
import type { Database } from '../src/database/repository.ts';
import { createLife } from '../src/engine/create.ts';
import {
  calculateEstateTax,
  createDescendantLife,
  eligibleHeirs,
  estateDistribution,
  legacyInfo,
} from '../src/engine/legacy.ts';
import { generateNpcAppearanceV2 } from '../src/engine/npcAppearance.ts';
import { founderGenetics } from '../src/engine/geneticInheritance.ts';
import { syncNpcs } from '../src/engine/npcs.ts';
import { makeOwnership } from '../src/engine/property.ts';
import { advance } from '../src/engine/simulation.ts';
import { newWorld } from '../src/engine/world.ts';
import { createGameStore } from '../src/stores/gameState.ts';
import type { Life } from '../src/engine/types.ts';
import type { SocialPerson } from '../src/engine/socialTypes.ts';
import { isAudioMuted, setAudioMuted, sfxForAction } from '../web/audio.ts';

function adapt(database: DatabaseSync): Database {
  return {
    async execAsync(sql) { database.exec(sql); },
    async runAsync(sql, ...args) { return { changes: Number(database.prepare(sql).run(...args).changes) }; },
    async getFirstAsync<T>(sql: string, ...args: (string | number)[]) { return (database.prepare(sql).get(...args) as T | undefined) ?? null; },
    async getAllAsync<T>(sql: string, ...args: (string | number)[]) { return database.prepare(sql).all(...args) as T[]; },
  };
}

function addChildToLife(life: Life, id: string, firstName: string, age: number, city = life.character.city): SocialPerson {
  const surname = life.character.lastName || 'Vale';
  const appearance = generateNpcAppearanceV2(life.seed, id, { age, gender: 'woman' });
  const child: SocialPerson = {
    id,
    name: `${firstName} ${surname}`,
    lastName: surname,
    gender: 'woman',
    age,
    appearance,
    genetics: founderGenetics(appearance),
    role: 'Child',
    occupation: age < 18 ? 'Student' : 'Analyst',
    city,
    health: 88,
    alive: true,
    friend: true,
    bond: { affection: 85, trust: 82, respect: 78, compatibility: 75, resentment: 0, familiarity: 90 },
  };
  life.social.people.push(child);
  life.social.parents[id] = ['self'];
  life.social.children[id] = {
    year: life.year - age,
    adopted: true,
    wellbeing: 84,
    learning: 80,
    confidence: 78,
    supportEnded: age >= 18,
    ...(age >= 18 ? { atHome: false } : {}),
  };
  syncNpcs(life);
  const profile = life.social.profiles[id]!;
  profile.born = life.year - age;
  profile.met = life.year - age;
  profile.savings = age >= 18 ? 150_000 : 0;
  return child;
}

function buildParentWithHeirs(seed = 404): Life {
  const life = createLife(seed, {
    firstName: 'Elena',
    lastName: 'Marlow',
    gender: 'woman',
    country: 'United States',
    city: 'New York',
    background: 'affluent',
    birthYear: 2026,
    talent: 'academic',
  });
  life.character.age = 52;
  life.year = 2078;
  life.world = newWorld(seed, 2078, true, 'us');
  life.character.education = 'completed';
  life.character.bank = 25_000_000; // $250,000
  life.property.owned = [
    makeOwnership({
      id: starterHome.id,
      year: 2055,
      source: 'purchase',
      city: 'New York',
      acquisition: null,
    }, 0),
  ];
  life.property.residence = life.property.owned[0]!.ownershipId;
  addChildToLife(life, 'npc-child-1', 'Clara', 24, 'New York');
  addChildToLife(life, 'npc-child-2', 'Maya', 15, 'New York');
  return life;
}

test('calculateEstateTax applies progressive brackets cleanly', () => {
  assert.equal(calculateEstateTax(0), 0);
  assert.equal(calculateEstateTax(10_000_000), 0); // $100k exempt
  assert.equal(calculateEstateTax(20_000_000), 1_000_000); // 10% of $100k = $10k
  assert.equal(calculateEstateTax(60_000_000), 4_000_000 + 1_800_000); // 10% of $400k + 18% of $100k
});

test('set-will action validates age, updates distribution modes, and rejects invalid heirs', () => {
  const minor = createLife(11);
  const blocked = advance(minor, { type: 'set-will', mode: 'charity' });
  assert.ok(blocked.error);

  const parent = buildParentWithHeirs(501);
  const badHeir = advance(parent, { type: 'set-will', mode: 'sole-heir', heirId: 'non-existent' });
  assert.ok(badHeir.error);

  const sole = advance(parent, { type: 'set-will', mode: 'sole-heir', heirId: 'npc-child-1' });
  assert.ok(sole.life, sole.error);
  assert.equal(sole.life.legacy?.will?.mode, 'sole-heir');
  assert.equal(sole.life.legacy?.will?.heirId, 'npc-child-1');

  const claraDist = estateDistribution(sole.life, 'npc-child-1');
  const mayaDist = estateDistribution(sole.life, 'npc-child-2');
  assert.equal(claraDist.sharePercent, 100);
  assert.ok(claraDist.netCash > 0);
  assert.equal(claraDist.transferableAssets.length, 1);
  assert.equal(mayaDist.sharePercent, 0);
  assert.equal(mayaDist.netCash, 0);
  assert.equal(mayaDist.transferableAssets.length, 0);

  const charity = advance(sole.life, { type: 'set-will', mode: 'charity' });
  assert.ok(charity.life, charity.error);
  assert.equal(estateDistribution(charity.life, 'npc-child-1').netCash, 0);
  assert.equal(estateDistribution(charity.life, 'npc-child-1').transferableAssets.length, 0);
});

test('createDescendantLife transfers estate, family lineage, and passes strict codec + multi-generation aging', () => {
  const parent = buildParentWithHeirs(707);
  const updated = advance(parent, { type: 'set-will', mode: 'sole-heir', heirId: 'npc-child-1' });
  assert.ok(updated.life, updated.error);
  updated.life.character.causeOfDeath = 'Old age';

  const heirs = eligibleHeirs(updated.life);
  assert.equal(heirs.length, 2);
  assert.equal(heirs[0]!.id, 'npc-child-1');

  const gen2 = createDescendantLife(updated.life, 'npc-child-1', 808);
  assert.equal(gen2.legacy?.generation, 2);
  assert.equal(gen2.legacy?.ancestors.length, 1);
  assert.equal(gen2.legacy?.ancestors[0]?.name, 'Elena Marlow');
  assert.equal(gen2.character.firstName, 'Clara');
  assert.equal(gen2.character.lastName, 'Marlow');
  assert.equal(gen2.character.age, 24);
  assert.equal(gen2.year, 2078);
  assert.ok(gen2.character.bank > 150_000, 'Should receive inheritance cash plus personal savings');
  assert.equal(gen2.property.owned.length, 1);
  assert.equal(gen2.property.owned[0]?.source, 'inheritance');
  assert.equal(gen2.property.residence, gen2.property.owned[0]?.ownershipId);
  assert.equal(gen2.family.length, 1);
  assert.equal(gen2.family[0]?.alive, false);
  assert.ok(gen2.social.people.some((person) => person.role === 'Sibling' && person.name.startsWith('Maya')));

  // Must pass full save codec round-trip
  const decoded = decodeLife(JSON.stringify(gen2));
  assert.equal(decoded.legacy?.generation, 2);
  assert.equal(decoded.property.owned[0]?.source, 'inheritance');

  // Must age up cleanly into the future
  const aged = advance(decoded, { type: 'age' });
  assert.ok(aged.life, aged.error);
  assert.equal(aged.life.character.age, 25);

  // Generation 3 beyond year 2100 must also encode & decode cleanly
  const gen2Later = aged.life;
  gen2Later.character.age = 60;
  gen2Later.year = gen2Later.character.birthYear + 60; // 2114 (> 2100!)
  addChildToLife(gen2Later, 'npc-child-gen3', 'Leo', 12, 'New York');
  gen2Later.character.causeOfDeath = 'Heart failure';

  const gen3 = createDescendantLife(gen2Later, 'npc-child-gen3', 909);
  assert.equal(gen3.legacy?.generation, 3);
  assert.equal(gen3.legacy?.ancestors.length, 2);
  assert.equal(gen3.character.age, 12);
  assert.equal(gen3.year, 2114);
  assert.equal(gen3.character.birthYear, 2102);

  const decodedGen3 = decodeLife(JSON.stringify(gen3));
  assert.equal(decodedGen3.legacy?.generation, 3);
  assert.equal(legacyInfo(decodedGen3).ancestors.length, 2);

  // Tampered legacy data must be rejected by codec
  const tampered = JSON.parse(JSON.stringify(gen3)) as Life;
  tampered.legacy!.generation = 99;
  assert.throws(() => decodeLife(JSON.stringify(tampered)), /generational legacy/i);
});

test('SQLite repository and game store persist sound preference and continueAsHeir creates linked slot', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'mortal-legacy-'));
  const file = join(directory, 'lives.db');
  const database = new DatabaseSync(file);
  try {
    const adapter = adapt(database);
    await migrate(adapter);
    const openSaves = async () => createRepository(adapter);
    const store = createGameStore(openSaves);

    assert.equal(await store.getState().initialize(), true);
    assert.equal(store.getState().sound, true);

    assert.equal(await store.getState().toggleSound(), true);
    assert.equal(store.getState().sound, false);
    assert.equal(await (await openSaves()).sound(), false);

    assert.equal(await store.getState().toggleSound(), true);
    assert.equal(store.getState().sound, true);

    // Insert a deceased parent with an heir and continue via store
    const parent = buildParentWithHeirs(1234);
    parent.character.causeOfDeath = 'Old age';
    const repo = await openSaves();
    const parentSlot = await repo.insert('parent-slot', parent);
    assert.equal(await store.getState().open(parentSlot.id), true);

    const heirSlotId = await store.getState().continueAsHeir('npc-child-1');
    assert.ok(heirSlotId, store.getState().problem ?? 'Expected heir slot ID');
    assert.equal(store.getState().slot?.id, heirSlotId);
    assert.equal(store.getState().slot?.life.legacy?.generation, 2);

    // Parent slot should record continuedTo link
    const reloadedParent = await repo.load(parentSlot.id);
    assert.equal(reloadedParent.life.legacy?.continuedTo?.slotId, heirSlotId);
    assert.equal(reloadedParent.life.legacy?.continuedTo?.heirId, 'npc-child-1');
  } finally {
    database.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test('minimalist Web Audio helpers map cues and respect mute toggle', () => {
  setAudioMuted(false);
  assert.equal(isAudioMuted(), false);
  setAudioMuted(true);
  assert.equal(isAudioMuted(), true);
  setAudioMuted(false);

  const base = buildParentWithHeirs(321);
  const aged = { ...base, year: base.year + 1, character: { ...base.character, age: base.character.age + 1 } };
  assert.equal(sfxForAction({ type: 'age' }, base, aged), 'age');

  const deceased = { ...base, character: { ...base.character, causeOfDeath: 'Old age' } };
  assert.equal(sfxForAction({ type: 'age' }, base, deceased), 'death');

  const withWill = { ...base, legacy: { ...legacyInfo(base), will: { mode: 'charity' as const, updatedYear: base.year } } };
  assert.equal(sfxForAction({ type: 'set-will', mode: 'charity' }, base, withWill), 'positive');

  const spent = { ...base, character: { ...base.character, bank: base.character.bank - 5000 } };
  assert.equal(sfxForAction({ type: 'buy-asset', id: starterHome.id }, base, spent), 'money');

  assert.equal(sfxForAction({ type: 'age' }, base, base), null);
});
