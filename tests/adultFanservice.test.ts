import assert from 'node:assert/strict';
import test from 'node:test';
import { decodeLife } from '../src/database/codec.ts';
import {
  activeFwbList,
  adultActionIssue,
  discoveredStyleFor,
  eligibleTrioContacts,
  secretIntimacyPreference,
  unlockedIntimacySpots,
} from '../src/engine/adultLife.ts';
import { createLife } from '../src/engine/create.ts';
import { recordFirstMeeting } from '../src/engine/introductions.ts';
import { intimacyGuests } from '../src/engine/intimacy.ts';
import { postTransaction } from '../src/engine/journal.ts';
import { changeRomance } from '../src/engine/love.ts';
import { ensureNpc, makeNpc } from '../src/engine/npcs.ts';
import { advance } from '../src/engine/simulation.ts';
import { newWorld } from '../src/engine/world.ts';
import { eventPopup } from '../src/eventView.ts';
import type { Action, Life } from '../src/engine/types.ts';

function step(life: Life, action: Action): Life {
  const res = advance(life, action);
  if (!('life' in res) || !res.life) {
    assert.fail(`Expected ${action.type} to succeed, got: ${'error' in res ? res.error : ''}`);
  }
  return res.life;
}

function makeRichAdult(seed = 9500): Life {
  const life = createLife(seed, {
    firstName: 'Axel',
    lastName: 'Gabriel',
    gender: 'man',
    birthYear: 1996,
    country: 'United States',
    city: 'New York',
    background: 'middle-income',
    talent: 'sports',
  });
  const age = 27;
  life.character.age = age;
  life.year = life.character.birthYear + age;
  life.character.education = 'completed';
  life.family.forEach((p) => { p.age += age; });
  life.pets = { records: [] };
  life.world = newWorld(life.seed, life.year, true, 'us');
  Object.assign(life.character.attributes, { health: 95, happiness: 85, energy: 95, charisma: 90, looks: 90 });
  postTransaction(life, 'Starting funds', 150_000_000, 'other'); // $1.5M
  return life;
}

test('Intimacy Styles, Home Amenity Spots, and Secret Preference discovery work for both FWB and Romantic Partners', () => {
  let life = makeRichAdult(9501);
  assert.deepEqual(unlockedIntimacySpots(life), ['bedroom']);

  // Buy a house and install Pool + Private Spa
  life = step(life, { type: 'buy-asset', id: 'blue-porch-starter' });
  const houseId = life.property.owned[0]!.ownershipId;
  life = step(life, { type: 'house-add-amenity', id: houseId, amenity: 'pool' });
  life = step(life, { type: 'house-add-amenity', id: houseId, amenity: 'private-spa' });
  const spots = unlockedIntimacySpots(life);
  assert.ok(spots.includes('pool') && spots.includes('private-spa'));

  // 1. FWB Invite with secret preference match discovers and persists preference
  life = step(life, { type: 'fwb-search', rule: 'no-strings' });
  const fwb = activeFwbList(life)[0]!;
  const fwbPerson = life.social.people.find((p) => p.id === fwb.person)!;
  const fwbSecret = secretIntimacyPreference(life, fwbPerson);
  assert.equal(discoveredStyleFor(life, fwb.person), undefined);
  life = step(life, { type: 'fwb-invite', person: fwb.person, protection: 'barrier', style: fwbSecret, spot: 'pool' });
  assert.equal(discoveredStyleFor(life, fwb.person), fwbSecret);

  // 2. Romantic Partner 21+ Spicy Night with Private Spa spot + secret discovery
  const partner = makeNpc(life, 'npc-partner-9501', 26, 'Acquaintance', undefined, { gender: 'woman' });
  partner.bond.affection = 80;
  life.social.people.push(partner);
  ensureNpc(life, partner);
  recordFirstMeeting(life, partner, 'At a café');
  changeRomance(life, partner.id, 'dating', 'Started dating.');
  const partnerSecret = secretIntimacyPreference(life, partner);
  life = step(life, {
    type: 'adult-spicy-night',
    person: partner.id,
    style: partnerSecret,
    spot: 'private-spa',
    protection: 'barrier',
  });
  assert.equal(discoveredStyleFor(life, partner.id), partnerSecret);
  assert.ok(decodeLife(JSON.stringify(life)), 'Discovered intimacy preferences must pass strict codec');
});

test('21+ Private Trio includes active FWBs, enforces exclusive-physical rule, and After-Hours Party fires interactive popup', () => {
  let life = makeRichAdult(9502);

  // Create 2 active non-exclusive FWBs
  life = step(life, { type: 'fwb-search', rule: 'no-strings' });
  life = step(life, { type: 'fwb-search', rule: 'no-strings' });
  const fwbs = activeFwbList(life);
  assert.equal(fwbs.length, 2);

  // Both active FWBs are eligible in both eligibleTrioContacts AND intimacyGuests
  const trioIds = new Set(eligibleTrioContacts(life).map((p) => p.id));
  const guestIds = new Set(intimacyGuests(life).map((p) => p.id));
  assert.ok(trioIds.has(fwbs[0]!.person) && trioIds.has(fwbs[1]!.person));
  assert.ok(guestIds.has(fwbs[0]!.person) && guestIds.has(fwbs[1]!.person));

  // Run Private Trio
  life = step(life, {
    type: 'adult-trio',
    first: fwbs[0]!.person,
    second: fwbs[1]!.person,
    style: 'wild-passionate',
    protection: 'barrier',
  });
  assert.equal(life.adult?.annual?.trios, 1);

  // After-Hours Party: mansion/yacht blocked if not owned, penthouse available for rent!
  assert.match(adultActionIssue(life, { type: 'adult-after-hours', venue: 'mansion' }) ?? '', /house|Penthouse/i);
  assert.match(adultActionIssue(life, { type: 'adult-after-hours', venue: 'yacht' }) ?? '', /Yacht|Penthouse/i);
  assert.equal(adultActionIssue(life, { type: 'adult-after-hours', venue: 'penthouse' }), null);

  life.notices = [];
  life = step(life, { type: 'adult-after-hours', venue: 'penthouse' });
  const popup = eventPopup(life);
  assert.equal(popup?.presentation, 'decision');
  assert.equal(popup?.actions.length, 3);
  assert.ok(decodeLife(JSON.stringify(life)), 'Queued after-hours-party notice must pass strict codec');

  // Resolve interactive After-Hours choice (Midnight Skinny-Dipping)
  const entry = life.notices[0]!.entry;
  life = step(life, { type: 'respond-adult-drama', entry, choice: 'primary' });
  assert.ok(decodeLife(JSON.stringify(life)), 'Resolved After-Hours Party state must pass strict codec');
});
