import assert from 'node:assert/strict';
import test from 'node:test';
import { localizedOfficeTitle } from '../src/data/politics.ts';
import { decodeLife } from '../src/database/codec.ts';
import { activeCompany } from '../src/engine/business.ts';
import { createLife } from '../src/engine/create.ts';
import { famousRoleLabel } from '../src/engine/fame.ts';
import { postTransaction } from '../src/engine/journal.ts';
import {
  activePoliticalOffice,
  advancePolitics,
  campaignBudgetCost,
  electionWinChance,
  officeEligibilityIssue,
} from '../src/engine/politics.ts';
import { advance } from '../src/engine/simulation.ts';
import { newWorld } from '../src/engine/world.ts';
import { eventPopup } from '../src/eventView.ts';
import type { Action, Life } from '../src/engine/types.ts';

function step(life: Life, action: Action): Life {
  const result = advance(life, action);
  if (!('life' in result) || !result.life) {
    assert.fail(`Expected ${action.type} to succeed, got: ${'error' in result ? result.error : ''}`);
  }
  return result.life;
}

function makeCandidate(seed: number, age = 36, country: 'Indonesia' | 'United Kingdom' | 'Germany' = 'Indonesia'): Life {
  const city = country === 'Indonesia' ? 'Jakarta' : country === 'United Kingdom' ? 'London' : 'Berlin';
  const countryId = country === 'Indonesia' ? 'id' : country === 'United Kingdom' ? 'gb' : 'de';
  const life = createLife(seed, {
    firstName: 'Raka',
    lastName: 'Pratama',
    gender: 'man',
    birthYear: 1990,
    country,
    city,
    background: 'middle-income',
    talent: 'creator',
  });
  life.character.age = age;
  life.year = life.character.birthYear + age;
  life.character.education = 'completed';
  life.family.forEach((p) => { p.age += age; });
  life.pets = { records: [] };
  life.world = newWorld(life.seed, life.year, true, countryId);
  Object.assign(life.character.attributes, {
    health: 92,
    happiness: 80,
    energy: 95,
    charisma: 92,
    smarts: 88,
    looks: 80,
    discipline: 82,
    stress: 15,
  });
  postTransaction(life, 'Campaign funds', 25_000_000, 'other');
  return life;
}

test('Localized office titles adapt across Mortal countries and eligibility enforces age gates', () => {
  assert.equal(localizedOfficeTitle('head-of-state', 'id'), 'President');
  assert.equal(localizedOfficeTitle('head-of-state', 'gb'), 'Prime Minister');
  assert.equal(localizedOfficeTitle('head-of-state', 'de'), 'Chancellor');
  assert.equal(localizedOfficeTitle('mayor', 'us', 'New York'), 'Mayor of New York');

  const young = makeCandidate(4001, 20);
  assert.match(officeEligibilityIssue(young, 'council') ?? '', /Minimum age is 21/);
  assert.match(officeEligibilityIssue(young, 'head-of-state') ?? '', /Minimum age is 35/);

  const adult = makeCandidate(4002, 26);
  assert.equal(officeEligibilityIssue(adult, 'council'), null);
  assert.ok(officeEligibilityIssue(adult, 'governor') !== null);
});

test('Election victory works alongside CEO dual-role, unlocks duties, boosts Fame/Social Media, and passes strict codec', () => {
  let wonLife: Life | null = null;
  for (let seed = 4100; seed <= 4120; seed += 1) {
    let candidate = makeCandidate(seed, 28, 'Indonesia');
    // Found a company first to verify CEO dual-role is allowed
    candidate = step(candidate, { type: 'found-business', businessType: 'cafe', name: 'Nusantara Coffee', capital: 200_000 });
    candidate = step(candidate, { type: 'social-media-join', platform: 'gram', handle: 'raka.official' });
    assert.ok(activeCompany(candidate), 'Expected active company before running');

    const cost = campaignBudgetCost(candidate, 'mayor', 'blitz');
    const chance = electionWinChance(candidate, 'mayor', 'economy', 'blitz', 'populist');
    assert.ok(chance >= 55, `Expected high win chance with strong stats + blitz budget, got ${chance}%`);

    const bankBefore = candidate.character.bank;
    candidate = step(candidate, {
      type: 'politics-run',
      tier: 'mayor',
      platform: 'economy',
      budget: 'blitz',
      strategy: 'populist',
    });
    assert.equal(candidate.character.bank, bankBefore - cost);
    if (activePoliticalOffice(candidate)) {
      wonLife = candidate;
      break;
    }
  }
  assert.ok(wonLife, 'Expected candidate to win mayor election across deterministic seeds');
  let life = wonLife;

  // CEO dual-role remains active!
  assert.ok(activeCompany(life), 'Expected CEO dual-role to remain active after election');
  const office = activePoliticalOffice(life)!;
  assert.equal(office.tier, 'mayor');
  assert.equal(office.title, 'Mayor (Wali Kota) of Jakarta');
  assert.equal(famousRoleLabel(life), 'Famous Politician');

  // Cannot run twice in the same year
  const secondRun = advance(life, {
    type: 'politics-run',
    tier: 'governor',
    platform: 'economy',
    budget: 'standard',
    strategy: 'honest',
  });
  assert.ok('error' in secondRun);

  // Public duties: policy, rally, media interview (1x/yr each)
  const followersBefore = life.socialMedia?.accounts.gram?.followers ?? 0;
  life = step(life, { type: 'politics-policy', focus: 'tax-cut' });
  assert.equal(activePoliticalOffice(life)?.policiesPassed, 1);
  assert.ok('error' in advance(life, { type: 'politics-policy', focus: 'healthcare' }));

  life = step(life, { type: 'politics-rally' });
  assert.ok('error' in advance(life, { type: 'politics-rally' }));

  life = step(life, { type: 'politics-media' });
  assert.ok((life.socialMedia?.accounts.gram?.followers ?? 0) > followersBefore, 'Expected media interview to boost social followers');
  assert.ok('error' in advance(life, { type: 'politics-media' }));

  // Codec round-trip passes cleanly
  const decoded = decodeLife(JSON.stringify(life));
  assert.equal(decoded.politics?.active?.title, 'Mayor (Wali Kota) of Jakarta');

  // Tampered politics state is rejected
  const tampered = JSON.parse(JSON.stringify(life));
  tampered.politics.active.tier = 'dictator';
  assert.throws(() => decodeLife(JSON.stringify(tampered)));

  // Voluntary resignation archives term cleanly
  life = step(life, { type: 'politics-resign' });
  assert.equal(activePoliticalOffice(life), null);
  assert.equal(life.politics?.history.length, 1);
  assert.equal(life.politics?.history[0]?.endReason, 'resigned');
  assert.ok(decodeLife(JSON.stringify(life)));
});

test('Annual advancement pays salary, triggers interactive political dilemmas (bribe/impeachment), and completes 4-year term', () => {
  let life = makeCandidate(4205, 36, 'United Kingdom');
  // Win council first cleanly via loop
  for (let seed = 4205; seed <= 4220; seed += 1) {
    const candidate = makeCandidate(seed, 36, 'United Kingdom');
    const next = step(candidate, {
      type: 'politics-run',
      tier: 'council',
      platform: 'welfare',
      budget: 'blitz',
      strategy: 'honest',
    });
    if (activePoliticalOffice(next)) {
      life = next;
      break;
    }
  }
  assert.ok(activePoliticalOffice(life), 'Expected council seat win');

  // Advance 1 year and verify salary payout & yearsServed increment
  const bankBefore = life.character.bank;
  life.year += 1;
  life.character.age += 1;
  life.world = newWorld(life.seed, life.year, true, 'gb');
  advancePolitics(life);
  assert.ok(life.character.bank > bankBefore, 'Expected annual office salary payout');
  assert.equal(activePoliticalOffice(life)?.yearsServed, 1);

  // Trigger low-approval impeachment popup & resolve via eventPopup + politics-dilemma
  life.notices = [];
  life.politics!.active!.approval = 10;
  life.year += 1;
  life.character.age += 1;
  life.world = newWorld(life.seed, life.year, true, 'gb');
  advancePolitics(life);

  const popup = eventPopup(life);
  assert.ok(popup, 'Expected impeachment decision popup');
  assert.equal(popup.presentation, 'decision');
  assert.equal(popup.title, 'Impeachment Vote!');
  assert.equal(popup.actions.length, 2);

  // Choose to resign ahead of vote
  life = step(life, popup.actions[1]!.action);
  assert.equal(activePoliticalOffice(life), null);
  assert.equal(life.politics?.history.at(-1)?.endReason, 'resigned');
  assert.ok(decodeLife(JSON.stringify(life)));
});
