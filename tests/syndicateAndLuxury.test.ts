import assert from 'node:assert/strict';
import test from 'node:test';
import { syndicateFamilyForCountry } from '../src/data/syndicate.ts';
import { decodeLife } from '../src/database/codec.ts';
import { activeFwbFor, activeFwbList, advanceAdultLife } from '../src/engine/adultLife.ts';
import { assetPrestigeBonusForNpc, playerAssetPrestige } from '../src/engine/assetPrestige.ts';
import { createLife } from '../src/engine/create.ts';
import { postTransaction } from '../src/engine/journal.ts';
import { officeEligibilityIssue } from '../src/engine/politics.ts';
import { advance } from '../src/engine/simulation.ts';
import {
  activeSyndicate,
  advanceSyndicate,
  syndicateOperationSuccessChance,
} from '../src/engine/syndicate.ts';
import { newWorld } from '../src/engine/world.ts';
import { eventPopup } from '../src/eventView.ts';
import type { Action, Life, Talent } from '../src/engine/types.ts';

function step(life: Life, action: Action): Life {
  const result = advance(life, action);
  if (!('life' in result) || !result.life) {
    assert.fail(`Expected ${action.type} to succeed, got: ${'error' in result ? result.error : ''}`);
  }
  return result.life;
}

function makeAdult(seed: number, talent: Talent | null = 'combat', country: 'Indonesia' | 'United States' | 'Japan' = 'Indonesia'): Life {
  const city = country === 'Indonesia' ? 'Jakarta' : country === 'United States' ? 'New York' : 'Tokyo';
  const countryId = country === 'Indonesia' ? 'id' : country === 'United States' ? 'us' : 'jp';
  const life = createLife(seed, {
    firstName: 'Dante',
    lastName: 'Santoso',
    gender: 'man',
    birthYear: 1995,
    country,
    city,
    background: 'middle-income',
    talent,
  });
  const age = 26;
  life.character.age = age;
  life.year = life.character.birthYear + age;
  life.character.education = 'completed';
  life.family.forEach((p) => { p.age += age; });
  life.pets = { records: [] };
  life.world = newWorld(life.seed, life.year, true, countryId);
  Object.assign(life.character.attributes, {
    health: 95,
    happiness: 80,
    energy: 95,
    athleticism: 85,
    smarts: 82,
    charisma: 84,
    looks: 82,
    discipline: 80,
    stress: 15,
  });
  postTransaction(life, 'Starting funds', 50_000_000_000, 'other');
  return life;
}

test('Luxury house & vehicle prestige boosts Dating/FWB attraction and unlocks bespoke FWB Living Together scenes', () => {
  let life = makeAdult(7001, 'sports', 'Indonesia');
  assert.equal(playerAssetPrestige(life).bonusPoints, 0);

  // Buy ultra-luxury mansion + luxury car + install pool & private spa
  life = step(life, { type: 'buy-asset', id: 'wayne-mansion' });
  const mansion = life.property.owned.find((a) => a.id === 'wayne-mansion')!;
  life = step(life, { type: 'move-into-home', id: mansion.ownershipId });
  life = step(life, { type: 'house-add-amenity', id: mansion.ownershipId, amenity: 'pool' });
  life = step(life, { type: 'house-add-amenity', id: mansion.ownershipId, amenity: 'private-spa' });
  life = step(life, { type: 'buy-asset', id: 'bentley-continental-gt' });

  const prestige = playerAssetPrestige(life);
  assert.equal(prestige.houseTier, 'ultra-luxury');
  assert.equal(prestige.vehicleTier, 'luxury');
  assert.equal(prestige.isLuxuryHome, true);
  assert.equal(prestige.isLuxuryVehicle, true);
  assert.ok(prestige.bonusPoints >= 20, `Expected high prestige bonus, got ${prestige.bonusPoints}`);

  // Invite FWB to live together in the luxury mansion -> dazzled narrative!
  life = step(life, { type: 'fwb-search', rule: 'no-strings' });
  const fwb = activeFwbList(life)[0]!;
  const partner = life.social.people.find((p) => p.id === fwb.person)!;
  assert.ok(assetPrestigeBonusForNpc(life, partner) >= 12);

  fwb.chemistry = 88;
  life = step(life, { type: 'fwb-cohabit-start', person: fwb.person });
  assert.ok(activeFwbFor(life, fwb.person)?.livingTogether?.host === 'player');
  const moveInEntry = life.journal.at(-1)?.text ?? '';
  assert.match(moveInEntry, /Wayne Mansion/, 'Expected luxury mansion name in FWB living-together move-in narrative');

  // Verify luxury/amenity-specific annual 21+ scene fires across deterministic years
  let sawLuxuryScene = false;
  for (let i = 0; i < 8; i += 1) {
    life.notices = [];
    life.year += 1;
    life.character.age += 1;
    life.world = newWorld(life.seed, life.year, true, 'id');
    advanceAdultLife(life);
    const night = life.notices.find((n) => n.details?.kind === 'adult-drama' && n.details.drama === 'fwb-cohabit-night');
    if (night && night.details?.kind === 'adult-drama' && (night.details.scene ?? 0) >= 6) {
      sawLuxuryScene = true;
      break;
    }
  }
  assert.ok(sawLuxuryScene, 'Expected luxury mansion / pool / spa exclusive annual 21+ scene');
});

test('Organized Crime / Mafia Syndicate lifecycle, Combat Talent edge, promotion, dilemmas, and strict codec', () => {
  assert.equal(syndicateFamilyForCountry('id'), 'Nusantara Syndicate');
  assert.equal(syndicateFamilyForCountry('us'), 'Cosa Nostra');
  assert.equal(syndicateFamilyForCountry('jp'), 'Kurokawa Yakuza');

  let fighter = makeAdult(7101, 'combat', 'United States');
  const nonFighter = makeAdult(7101, 'singing', 'United States');
  assert.ok(
    syndicateOperationSuccessChance(fighter, 'intimidation') > syndicateOperationSuccessChance(nonFighter, 'intimidation'),
    'Expected Combat Talent to raise intimidation success chance',
  );

  // Join syndicate
  fighter = step(fighter, { type: 'syndicate-join' });
  const active = activeSyndicate(fighter)!;
  assert.equal(active.familyName, 'Cosa Nostra');
  assert.equal(active.rank, 'associate');

  // Active syndicate blocks running for Politics
  assert.match(officeEligibilityIssue(fighter, 'council') ?? '', /syndicate/i);

  // Work harder + run up to 2 operations per year (3rd blocked)
  fighter = step(fighter, { type: 'syndicate-work' });
  assert.ok('error' in advance(fighter, { type: 'syndicate-work' }));

  fighter = step(fighter, { type: 'syndicate-operation', operation: 'extortion' });
  fighter = step(fighter, { type: 'syndicate-operation', operation: 'intimidation' });
  assert.ok('error' in advance(fighter, { type: 'syndicate-operation', operation: 'smuggling' }));

  // Promote to Soldier once requirements are met
  fighter.syndicate!.membership!.standing = 65;
  fighter.syndicate!.membership!.missionsDone = 3;
  fighter = step(fighter, { type: 'syndicate-promote' });
  assert.equal(activeSyndicate(fighter)?.rank, 'soldier');

  // Promote to Capo and verify annual tribute payout
  fighter.syndicate!.membership!.standing = 70;
  fighter.syndicate!.membership!.missionsDone = 7;
  fighter = step(fighter, { type: 'syndicate-promote' });
  assert.equal(activeSyndicate(fighter)?.rank, 'capo');

  const bankBeforeTribute = fighter.character.bank;
  fighter.year += 1;
  fighter.character.age += 1;
  fighter.world = newWorld(fighter.seed, fighter.year, true, 'us');
  fighter.notices = [];
  advanceSyndicate(fighter);
  assert.ok(fighter.character.bank > bankBeforeTribute, 'Expected Capo annual crew tribute payout');

  // Interactive turf-war dilemma resolves cleanly through eventPopup
  fighter.notices = [{
    entry: fighter.journal.length - 1,
    title: 'Rival Turf Ambush!',
    details: { kind: 'syndicate-dilemma', dilemma: 'turf-war' },
  }];
  const popup = eventPopup(fighter);
  assert.equal(popup?.presentation, 'decision');
  assert.equal(popup?.actions.length, 3);
  fighter = step(fighter, popup!.actions[0]!.action);

  // Codec round-trip passes & tampered rank is rejected
  assert.ok(decodeLife(JSON.stringify(fighter)));
  const tampered = JSON.parse(JSON.stringify(fighter));
  tampered.syndicate.membership.rank = 'emperor';
  assert.throws(() => decodeLife(JSON.stringify(tampered)));

  // Leaving syndicate works cleanly
  fighter = step(fighter, { type: 'syndicate-leave' });
  assert.equal(activeSyndicate(fighter), null);
  assert.ok(decodeLife(JSON.stringify(fighter)));
});
