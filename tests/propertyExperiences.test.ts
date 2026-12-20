import assert from 'node:assert/strict';
import test from 'node:test';
import { decodeLife } from '../src/database/codec.ts';
import { activeFwbList } from '../src/engine/adultLife.ts';
import { createLife } from '../src/engine/create.ts';
import { postTransaction } from '../src/engine/journal.ts';
import { currentAssetValue } from '../src/engine/property.ts';
import {
  houseAmenityQuote,
  vehiclePrestigeTier,
  vehicleRideCompanions,
} from '../src/engine/propertyExperiences.ts';
import { advance } from '../src/engine/simulation.ts';
import type { Action, Life } from '../src/engine/types.ts';
import { newWorld } from '../src/engine/world.ts';
import { houseRowSummary, ownedListings } from '../src/propertyView.ts';

function step(life: Life, action: Action): Life {
  const result = advance(life, action);
  if (!('life' in result) || !result.life) {
    assert.fail(`Expected action ${action.type} to succeed, got: ${'error' in result ? result.error : ''}`);
  }
  return result.life;
}

function makeRichAdult(seed = 202607): Life {
  const life = createLife(seed, {
    firstName: 'Axel',
    lastName: 'Gabriel',
    gender: 'man',
    birthYear: 1998,
    country: 'Indonesia',
    city: 'Jakarta',
    background: 'middle-income',
    talent: 'sports',
  });
  const age = 24;
  life.character.age = age;
  life.year = life.character.birthYear + age;
  life.character.education = 'completed';
  life.family.forEach((p) => { p.age += age; });
  life.pets = { records: [] };
  life.world = newWorld(life.seed, life.year, true, 'id');
  Object.assign(life.character.attributes, {
    health: 95,
    happiness: 75,
    energy: 95,
    looks: 85,
    charisma: 85,
    smarts: 80,
    discipline: 75,
    stress: 20,
  });
  postTransaction(life, 'Starting funds', 50_000_000, 'other');
  return life;
}

test('Assets page data path computes house & vehicle valuations cleanly via ownedListings', () => {
  let life = makeRichAdult(202608);
  life = step(life, { type: 'buy-asset', id: 'blue-porch-starter' });
  life = step(life, { type: 'buy-asset', id: 'bentley-continental-gt' });

  const owned = ownedListings(life);
  const houses = owned.filter(({ listing }) => listing?.kind === 'houses');
  const vehicles = owned.filter(({ listing }) => listing?.kind === 'cars' || listing?.kind === 'motorcycles');

  assert.equal(houses.length, 1);
  assert.equal(vehicles.length, 1);

  const totalHouseVal = houses.reduce((sum, item) => sum + currentAssetValue(life, item), 0);
  const totalVehicleVal = vehicles.reduce((sum, item) => sum + currentAssetValue(life, item), 0);

  assert.ok(totalHouseVal > 0, 'Expected positive house total value');
  assert.ok(totalVehicleVal > 0, 'Expected positive vehicle total value');
});

test('House amenities raise property valuation, unlock in-home activities, and persist through codec', () => {
  let life = makeRichAdult(202609);
  life = step(life, { type: 'buy-asset', id: 'blue-porch-starter' });
  const house = life.property.owned.find((a) => a.id === 'blue-porch-starter')!;
  const baseValue = currentAssetValue(life, house);
  const poolCost = houseAmenityQuote(life, house, 'pool');
  const gymCost = houseAmenityQuote(life, house, 'gym');
  assert.ok(poolCost >= 12_000, 'Expected calibrated pool renovation cost');
  assert.ok(gymCost >= 9_000, 'Expected calibrated gym renovation cost');

  const bankBefore = life.character.bank;
  life = step(life, { type: 'house-add-amenity', id: house.ownershipId, amenity: 'pool' });
  assert.equal(life.character.bank, bankBefore - poolCost);

  const afterPool = life.property.owned.find((a) => a.ownershipId === house.ownershipId)!;
  assert.deepEqual(afterPool.amenities, ['pool']);
  const valueAfterPool = currentAssetValue(life, afterPool);
  assert.ok(valueAfterPool > baseValue, `Expected house value (${valueAfterPool}) > base (${baseValue})`);

  // Duplicate install is blocked
  const dup = advance(life, { type: 'house-add-amenity', id: house.ownershipId, amenity: 'pool' });
  assert.ok('error' in dup);

  // Install gym, gaming room, music studio, and basketball court too
  life = step(life, { type: 'house-add-amenity', id: house.ownershipId, amenity: 'gym' });
  life = step(life, { type: 'house-add-amenity', id: house.ownershipId, amenity: 'gaming-room' });
  life = step(life, { type: 'house-add-amenity', id: house.ownershipId, amenity: 'music-studio' });
  life = step(life, { type: 'house-add-amenity', id: house.ownershipId, amenity: 'basketball-court' });
  const afterFive = life.property.owned.find((a) => a.ownershipId === house.ownershipId)!;
  assert.deepEqual(afterFive.amenities, ['pool', 'gym', 'gaming-room', 'music-studio', 'basketball-court']);
  assert.ok(currentAssetValue(life, afterFive) > valueAfterPool);

  // Compact house row summary is short and single-line
  const ownedEntry = ownedListings(life).find((a) => a.ownershipId === house.ownershipId)!;
  assert.equal(houseRowSummary(life, ownedEntry), 'Jakarta');

  // Use installed pool & music studio activities (1x/year each)
  life = step(life, { type: 'house-use-amenity', id: house.ownershipId, amenity: 'pool' });
  assert.equal(life.notices.at(-1)?.title, 'Swim in Pool');
  life = step(life, { type: 'house-use-amenity', id: house.ownershipId, amenity: 'music-studio' });
  assert.equal(life.notices.at(-1)?.title, 'Record in Music Studio');

  const secondUse = advance(life, { type: 'house-use-amenity', id: house.ownershipId, amenity: 'pool' });
  assert.ok('error' in secondUse, 'Expected 1x/year limit on room activity');

  // Codec round-trip passes
  const decoded = decodeLife(JSON.stringify(life));
  assert.deepEqual(decoded.property.owned.find((a) => a.ownershipId === house.ownershipId)?.amenities, ['pool', 'gym', 'gaming-room', 'music-studio', 'basketball-court']);

  // Tampered invalid amenity is rejected by codec
  const raw = JSON.parse(JSON.stringify(life));
  raw.property.owned.find((a: { ownershipId: string }) => a.ownershipId === house.ownershipId).amenities = ['pool', 'fake-room'];
  assert.throws(() => decodeLife(JSON.stringify(raw)));
});

test('Vehicle joyride works with friends/family and luxury cars dazzle FWB with in-car hookup chance', () => {
  let life = makeRichAdult(202610);
  life = step(life, { type: 'buy-asset', id: 'bentley-continental-gt' });
  const bentley = life.property.owned.find((a) => a.id === 'bentley-continental-gt')!;
  assert.equal(vehiclePrestigeTier(bentley), 'luxury');

  // Find a family member for a regular joyride
  const initialCompanions = vehicleRideCompanions(life);
  assert.ok(initialCompanions.length > 0, 'Expected at least one local companion');
  const firstCompanion = initialCompanions[0]!;
  const beforeAffection = firstCompanion.person.bond.affection;

  life = step(life, { type: 'vehicle-ride-together', id: bentley.ownershipId, person: firstCompanion.person.id });
  const updatedCompanion = vehicleRideCompanions(life).find((c) => c.person.id === firstCompanion.person.id)!;
  assert.ok(updatedCompanion.person.bond.affection >= beforeAffection);

  // Search for a new FWB partner and verify FWB appears first in ride companions
  life = step(life, { type: 'fwb-search', rule: 'no-strings' });
  const fwb = activeFwbList(life)[0];
  assert.ok(fwb, 'Expected active FWB after fwb-search');

  const companionsWithFwb = vehicleRideCompanions(life);
  assert.equal(companionsWithFwb[0]?.relationTag, 'FWB');
  assert.equal(companionsWithFwb[0]?.person.id, fwb.person);

  const chemBefore = fwb.chemistry;
  life = step(life, { type: 'vehicle-ride-together', id: bentley.ownershipId, person: fwb.person });
  const fwbAfter = activeFwbList(life).find((entry) => entry.person === fwb.person)!;
  assert.ok(fwbAfter.chemistry > chemBefore, 'Expected FWB chemistry to increase after luxury car drive');

  // 3rd ride in the same year is blocked (max 2/yr)
  const thirdRide = advance(life, { type: 'vehicle-ride-together', id: bentley.ownershipId, person: fwb.person });
  assert.ok('error' in thirdRide, 'Expected max 2 joyrides/year limit');

  // Verify luxury car hookup triggers across deterministic seeds
  let triggeredHookup = false;
  for (let seed = 3001; seed <= 3015; seed += 1) {
    let candidate = makeRichAdult(seed);
    candidate = step(candidate, { type: 'buy-asset', id: 'bentley-continental-gt' });
    candidate = step(candidate, { type: 'fwb-search', rule: 'no-strings' });
    const car = candidate.property.owned.find((a) => a.id === 'bentley-continental-gt')!;
    const fwbEntry = activeFwbList(candidate)[0];
    if (!fwbEntry) continue;
    const encBefore = fwbEntry.encounters;
    candidate = step(candidate, { type: 'vehicle-ride-together', id: car.ownershipId, person: fwbEntry.person });
    const fwbNow = activeFwbList(candidate).find((e) => e.person === fwbEntry.person)!;
    if (fwbNow.encounters > encBefore) {
      triggeredHookup = true;
      assert.match(candidate.notices.at(-1)?.title ?? '', /Hookup/);
      // Codec round-trip after hookup
      const decoded = decodeLife(JSON.stringify(candidate));
      assert.equal(activeFwbList(decoded).find((e) => e.person === fwbEntry.person)?.encounters, fwbNow.encounters);
      break;
    }
  }
  assert.ok(triggeredHookup, 'Expected luxury car drive with FWB to trigger an in-car hookup');
});
