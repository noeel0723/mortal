import assert from 'node:assert/strict';
import test from 'node:test';
import { activeFwbList, advanceAdultLife, fwbCohabitCost } from '../src/engine/adultLife.ts';
import { createLife } from '../src/engine/create.ts';
import { recordNotice } from '../src/engine/eventNotices.ts';
import { recordFirstMeeting } from '../src/engine/introductions.ts';
import { postTransaction } from '../src/engine/journal.ts';
import { changeRomance } from '../src/engine/love.ts';
import { ensureNpc, makeNpc } from '../src/engine/npcs.ts';
import { officeEligibilityIssue } from '../src/engine/politics.ts';
import { vehicleRideCompanions } from '../src/engine/propertyExperiences.ts';
import { createBirthRoyalty, royalGalaIssue } from '../src/engine/royalty.ts';
import { agencyApplyIssue, militaryEnlistIssue } from '../src/engine/service.ts';
import { advance } from '../src/engine/simulation.ts';
import { syndicateActionIssue } from '../src/engine/syndicate.ts';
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

function makeAdult(seed = 8100): Life {
  const life = createLife(seed, {
    firstName: 'Axel',
    lastName: 'Gabriel',
    gender: 'man',
    birthYear: 1996,
    country: 'Indonesia',
    city: 'Jakarta',
    background: 'middle-income',
    talent: 'sports',
  });
  const age = 28;
  life.character.age = age;
  life.year = life.character.birthYear + age;
  life.character.education = 'completed';
  life.family.forEach((p) => { p.age += age; });
  life.pets = { records: [] };
  life.world = newWorld(life.seed, life.year, true, 'id');
  Object.assign(life.character.attributes, { health: 95, happiness: 85, energy: 95, charisma: 85, looks: 85, smarts: 85 });
  postTransaction(life, 'Starting funds', 100_000_000, 'other');
  return life;
}

test('FWB already living together never receives duplicate Move In Together invite — even if cohabitation just ended', () => {
  let life = makeAdult(8101);
  life = step(life, { type: 'fwb-search', rule: 'no-strings' });
  const fwb = activeFwbList(life)[0]!;
  fwb.chemistry = 95;
  fwb.encounters = 4;
  fwb.livingTogether = { sinceYear: life.year, host: 'player' };

  // 1. Even if bank dips below cohabit cost and livingTogether ends on age-up,
  // advanceAdultLife must NOT immediately re-queue Move In Together? in the same year!
  for (let offset = 0; offset < 20; offset += 1) {
    const testLife: Life = JSON.parse(JSON.stringify(life));
    testLife.year += offset;
    testLife.character.bank = 0;
    testLife.notices = [];
    const entry = activeFwbList(testLife)[0]!;
    entry.livingTogether = { sinceYear: testLife.year - 1, host: 'player' };
    advanceAdultLife(testLife);
    const hasInvite = testLife.notices.some(
      (n) => n.details?.kind === 'adult-drama' && n.details.drama === 'fwb-cohabit-invite',
    );
    assert.equal(hasInvite, false, `Should not fire Move In Together? in the same year livingTogether ended (offset=${offset})`);
  }

  // 2. While living together with sufficient cash, Move In Together? never fires
  life.character.bank = fwbCohabitCost(life) * 20;
  for (let offset = 1; offset <= 15; offset += 1) {
    life.year += 1;
    life.notices = [];
    advanceAdultLife(life);
    const hasInvite = life.notices.some(
      (n) => n.details?.kind === 'adult-drama' && n.details.drama === 'fwb-cohabit-invite',
    );
    assert.equal(hasInvite, false, `Already cohabiting FWB must never get Move In Together? invite (year +${offset})`);
  }

  // 3. Even if a stale fwb-cohabit-invite notice is present while already living together, eventView treats it as outcome-only
  life.notices = [];
  recordNotice(life, 'community', 'Move In Together?', 'Stale invite.').details = {
    kind: 'adult-drama',
    drama: 'fwb-cohabit-invite',
    person: fwb.person,
  };
  const view = eventPopup(life);
  assert.equal(view?.presentation, 'outcome');
  assert.equal(view?.actions.length, 1);
  assert.equal(view?.actions[0]?.label, 'Continue');
});

test('Royal Gala enforces single status and strict once-per-year limit even before gaining Royalty', () => {
  const life = makeAdult(8102);

  // Single wealthy player can attend once
  assert.equal(royalGalaIssue(life), null);
  const afterGala = step(life, { type: 'royalty-gala' });
  // Whether matched or not, cannot attend a second Royal Gala in the same year
  assert.ok(royalGalaIssue(afterGala), 'Must not allow spamming Royal Gala twice in the same year');

  // Already-dating / married player cannot attend Royal Gala to marry into royalty
  const datingLife = makeAdult(8103);
  const partner = makeNpc(datingLife, 'npc-partner-8103', 27, 'Acquaintance', undefined, { gender: 'woman' });
  datingLife.social.people.push(partner);
  ensureNpc(datingLife, partner);
  recordFirstMeeting(datingLife, partner, 'At a café');
  changeRomance(datingLife, partner.id, 'dating', 'Started dating.');
  assert.match(royalGalaIssue(datingLife) ?? '', /single/i);
});

test('Cross-career mutual exclusion blocks combining Royalty, Military/Agency, Syndicate, and Politics', () => {
  const royalLife = makeAdult(8104);
  royalLife.royalty = createBirthRoyalty(royalLife, 'monarch');

  assert.match(militaryEnlistIssue(royalLife, 'army', 'enlisted') ?? '', /royal/i);
  assert.match(agencyApplyIssue(royalLife) ?? '', /royal/i);
  assert.match(syndicateActionIssue(royalLife, { type: 'syndicate-join' }) ?? '', /royal/i);
  assert.match(officeEligibilityIssue(royalLife, 'council') ?? '', /royal/i);

  const serviceLife = makeAdult(8105);
  serviceLife.service = {
    active: {
      kind: 'military',
      branch: 'army',
      track: 'enlisted',
      rank: 'private',
      country: 'id',
      city: 'Jakarta',
      startYear: serviceLife.year,
      yearsServed: 1,
      performance: 60,
      deployments: 0,
      medals: 0,
      salary: 3_000_000,
    },
    history: [],
    pensionAnnual: 0,
  };
  assert.match(syndicateActionIssue(serviceLife, { type: 'syndicate-join' }) ?? '', /military|intelligence/i);
  assert.match(officeEligibilityIssue(serviceLife, 'council') ?? '', /military|intelligence/i);
});

test('Luxury VIP Party ignores dead FWBs and Vehicle joyride excludes ended ex-partners', () => {
  let life = makeAdult(8106);

  // Dead FWB should not be picked for Luxury VIP Party
  life = step(life, { type: 'fwb-search', rule: 'no-strings' });
  const deadFwb = activeFwbList(life)[0]!;
  const fwbNpc = life.social.people.find((p) => p.id === deadFwb.person)!;
  fwbNpc.alive = false;
  const beforeEncounters = deadFwb.encounters;
  life = step(life, { type: 'luxury-party', theme: 'celebrity-afterparty', audience: 'fwb-vip' });
  assert.equal(activeFwbList(life)[0]!.encounters, beforeEncounters, 'Dead FWB must not gain encounters at VIP party');

  // Ended romance (ex-partner) must not appear as Partner in vehicleRideCompanions
  const ex = makeNpc(life, 'npc-ex-8106', 28, 'Acquaintance', undefined, { gender: 'woman' });
  life.social.people.push(ex);
  ensureNpc(life, ex);
  recordFirstMeeting(life, ex, 'At a party');
  changeRomance(life, ex.id, 'dating', 'Dated.');
  changeRomance(life, ex.id, 'broken-up', 'Broke up.');
  const companions = vehicleRideCompanions(life);
  assert.equal(companions.some((c) => c.person.id === ex.id && c.relationTag === 'Partner'), false);
});
