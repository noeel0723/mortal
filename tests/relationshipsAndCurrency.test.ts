import assert from 'node:assert/strict';
import test from 'node:test';
import { assetById } from '../src/data/shops.ts';
import { decodeLife } from '../src/database/codec.ts';
import { activeFwbList } from '../src/engine/adultLife.ts';
import { createLife } from '../src/engine/create.ts';
import { recordFirstMeeting } from '../src/engine/introductions.ts';
import { postTransaction } from '../src/engine/journal.ts';
import { ensureNpc, makeNpc } from '../src/engine/npcs.ts';
import { campaignBudgetCost, officeAnnualSalary } from '../src/engine/politics.ts';
import { indexedCents, localExpense } from '../src/engine/pricing.ts';
import { assetSaleQuote, currentAssetValue, propertyQuote } from '../src/engine/property.ts';
import { houseAmenityQuote } from '../src/engine/propertyExperiences.ts';
import { advance } from '../src/engine/simulation.ts';
import { newWorld } from '../src/engine/world.ts';
import { money } from '../src/i18n/en.ts';
import { relationshipSections, socialRole } from '../src/socialView.ts';
import type { Action, Life } from '../src/engine/types.ts';

function step(life: Life, action: Action): Life {
  const result = advance(life, action);
  if (!('life' in result) || !result.life) {
    assert.fail(`Expected ${action.type} to succeed, got: ${'error' in result ? result.error : ''}`);
  }
  return result.life;
}

function makeAdult(seed = 5001): Life {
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
  const age = 26;
  life.character.age = age;
  life.year = life.character.birthYear + age;
  life.character.education = 'completed';
  life.family.forEach((p) => { p.age += age; });
  life.pets = { records: [] };
  life.world = newWorld(life.seed, life.year, true, 'id');
  Object.assign(life.character.attributes, { health: 95, happiness: 85, energy: 95, charisma: 85, looks: 85 });
  postTransaction(life, 'Starting funds', 20_000_000, 'other');
  return life;
}

test('Relationships tab puts Family (children/spouse) at the top and places FWB right below Family sections', () => {
  let life = makeAdult(5002);

  // Add a child to verify Family is section #1
  const child = makeNpc(life, 'child-5002-1', 3, 'Child', undefined, { gender: 'woman' });
  life.social.people.push(child);
  ensureNpc(life, child);
  life.social.parents[child.id] = ['self'];
  life.social.children[child.id] = { wellbeing: 80, learning: 75, confidence: 75, supportEnded: false, adopted: false };
  recordFirstMeeting(life, child, 'family');

  // Add an active FWB partner
  life = step(life, { type: 'fwb-search', rule: 'no-strings' });
  const fwbEntry = activeFwbList(life)[0];
  assert.ok(fwbEntry, 'Expected active FWB partner');

  const sections = relationshipSections(life, '', 'All', 'closeness', true);
  const titles = sections.map((s) => s.title);

  // Family (children/spouse) must be at index 0
  assert.equal(titles[0], 'Family', `Expected Family first, got: ${titles.join(' -> ')}`);

  // Friends With Benefits must appear right below the Family groups (and above Love Life / Friends)
  const fwbIndex = titles.indexOf('Friends With Benefits');
  const parentsIndex = titles.indexOf('Parents');
  const loveIndex = titles.indexOf('Love Life');
  assert.ok(fwbIndex > 0, `Expected Friends With Benefits section in: ${titles.join(' -> ')}`);
  assert.ok(fwbIndex > parentsIndex, 'Expected FWB below Parents/Family');
  assert.ok(fwbIndex < loveIndex, 'Expected FWB above Love Life & Friends');

  const fwbPerson = sections[fwbIndex]!.people.find((p) => p.id === fwbEntry.person);
  assert.ok(fwbPerson, 'Expected active FWB person inside Friends With Benefits section');
  assert.equal(socialRole(life, fwbPerson), 'FWB');

  // FWB person should not be duplicated in Friends or Acquaintances
  const friendsSection = sections.find((s) => s.title === 'Friends');
  assert.ok(!friendsSection?.people.some((p) => p.id === fwbEntry.person));
});

test('Currency formatting drops fractional decimals and all prices align to whole dollars while keeping legacy saves loadable', () => {
  assert.equal(money(0), '$0');
  assert.equal(money(500_000), '$5,000');
  assert.equal(money(1_000_000), '$10,000');
  assert.equal(money(1_000_029), '$10,000');
  assert.equal(money(1_000_089), '$10,001');
  assert.equal(money(-433_631), '-$4,336');

  let life = makeAdult(5003);
  const houseListing = assetById.get('blue-porch-starter')!;
  const quote = propertyQuote(life, houseListing);
  assert.equal(quote.price % 100, 0, 'Expected house price to be whole dollars');

  const expense = localExpense(life.world, life.character.city, 12_345);
  assert.equal(expense % 100, 0, 'Expected localExpense to be whole dollars');

  life = step(life, { type: 'buy-asset', id: 'blue-porch-starter' });
  const house = life.property.owned.find((a) => a.id === 'blue-porch-starter')!;
  assert.equal(currentAssetValue(life, house) % 100, 0, 'Expected asset value to be whole dollars');
  assert.equal(assetSaleQuote(life, house).fee % 100, 0, 'Expected sale fee to be whole dollars');
  assert.equal(houseAmenityQuote(life, house, 'pool') % 100, 0, 'Expected amenity quote to be whole dollars');
  assert.equal(campaignBudgetCost(life, 'council', 'standard') % 100, 0, 'Expected campaign cost to be whole dollars');
  assert.equal(officeAnnualSalary(life, 'council') % 100, 0, 'Expected office salary to be whole dollars');

  // New whole-dollar acquisition passes codec
  assert.ok(decodeLife(JSON.stringify(life)));

  // Legacy save with cent-level acquisition.price still decodes cleanly!
  const legacySave = JSON.parse(JSON.stringify(life));
  const legacyAsset = legacySave.property.owned.find((a: { id: string }) => a.id === 'blue-porch-starter');
  legacyAsset.acquisition.price = indexedCents(
    houseListing.price,
    legacyAsset.acquisition.priceIndex,
    legacyAsset.acquisition.marketIndex,
  );
  assert.ok(decodeLife(JSON.stringify(legacySave)), 'Expected legacy cent-level acquisition price to remain loadable');
});
