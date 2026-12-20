import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { decodeLife } from '../src/database/codec.ts';
import { createRepository, migrate } from '../src/database/repository.ts';
import type { Database } from '../src/database/repository.ts';
import { changeBond } from '../src/engine/activityEffects.ts';
import { activeAllureBonus, activeFwbFor, activeFwbList, activeSugarList, adultActionIssue, adultStigmaHiringPenalty, advanceAdultLife, fwbCohabitCost } from '../src/engine/adultLife.ts';
import { offerCasualFollowup } from '../src/engine/casualConnections.ts';
import { eventPopup } from '../src/eventView.ts';
import { createLife } from '../src/engine/create.ts';
import { postTransaction } from '../src/engine/journal.ts';
import { isActiveRomance, romanceFor } from '../src/engine/love.ts';
import { ensureNpc, makeNpc } from '../src/engine/npcs.ts';
import { recordFirstMeeting } from '../src/engine/introductions.ts';
import { advance } from '../src/engine/simulation.ts';
import { countryCities, countryOf } from '../src/data/geography.ts';
import { vacationRoute } from '../src/data/travelRoutes.ts';
import { travelEvent, vacationStopId } from '../src/engine/travelTypes.ts';
import { vacationBookingId, vacationCompanions, vacationQuote } from '../src/engine/vacations.ts';
import { newWorld } from '../src/engine/world.ts';
import { createGameStore } from '../src/stores/gameState.ts';
import type { Action, Life } from '../src/engine/types.ts';

function adultLife(seed: number, age = 24): Life {
  const life = createLife(seed);
  Object.assign(life.character, { firstName: 'Elena', lastName: 'Vance', gender: 'woman' });
  life.character.age = age;
  life.year = life.character.birthYear + age;
  life.character.education = 'completed';
  life.family.forEach((p) => { p.age += age; });
  life.pets = { records: [] };
  life.world = newWorld(life.seed, life.year, true);
  Object.assign(life.character.attributes, {
    health: 92,
    happiness: 80,
    energy: 95,
    looks: 90,
    charisma: 88,
    smarts: 82,
    discipline: 76,
    stress: 20,
  });
  postTransaction(life, 'Starting funds', 500_000, 'other');
  return life;
}

function act(life: Life, action: Action): Life {
  const res = advance(life, action);
  assert.ok(res.life, res.error ?? `Action ${action.type} failed`);
  return res.life;
}

function clearNotices(life: Life): Life {
  let cur = life;
  while (cur.notices.length) {
    cur = act(cur, { type: 'acknowledge-event', entry: cur.notices[0]!.entry });
  }
  return cur;
}

function addEligibleFriend(life: Life, id: string) {
  const npc = makeNpc(life, id, 25, 'Acquaintance', undefined, { gender: 'man' });
  npc.friend = true;
  Object.assign(npc.bond, { affection: 82, familiarity: 75, trust: 78, compatibility: 85, respect: 76, resentment: 0 });
  life.social.people.push(npc);
  const profile = ensureNpc(life, npc);
  profile.preferences = ['woman'];
  profile.localPartner = null;
  profile.traits.riskTolerance = 85;
  recordFirstMeeting(life, npc, 'At a rooftop mixer');
  return npc;
}

test('21+ features enforce minimum age 21 gate', () => {
  const young = adultLife(10, 20);
  assert.match(adultActionIssue(young, { type: 'fwb-search', rule: 'no-strings' }) ?? '', /21/);
  assert.match(adultActionIssue(young, { type: 'adult-vip-nightlife', venue: 'vip-lounge' }) ?? '', /21/);
  assert.match(adultActionIssue(young, { type: 'adult-creator-start', handle: 'elena', tier: 'premium' }) ?? '', /21/);
  assert.match(adultActionIssue(young, { type: 'adult-sugar-start', role: 'sugar-baby' }) ?? '', /21/);
});

test('FWB lifecycle (propose, search, invite, getaway, rules, DTR, end) + codec round-trip', () => {
  let life = adultLife(20, 25);
  addEligibleFriend(life, 'npc-friend-fwb');

  // Propose FWB to existing contact (try until accepted or use fwb-search)
  life = clearNotices(act(life, { type: 'fwb-search', rule: 'secret' }));
  const matched = activeFwbList(life)[0];
  assert.ok(matched, 'Expected 21+ FWB search to create an active FWB arrangement');
  assert.equal(matched.rule, 'secret');

  // Late-night invite & private getaway
  life = clearNotices(act(life, { type: 'fwb-invite', person: matched.person, protection: 'barrier' }));
  assert.equal(activeFwbFor(life, matched.person)?.encounters, 1);

  life = clearNotices(act(life, { type: 'fwb-getaway', person: matched.person, protection: 'barrier' }));
  assert.equal(activeFwbFor(life, matched.person)?.encounters, 2);

  // Update ground rules & cool-off DTR
  life = clearNotices(act(life, { type: 'fwb-rules', person: matched.person, rule: 'no-strings' }));
  const attachBeforeCool = activeFwbFor(life, matched.person)!.attachment;
  life = clearNotices(act(life, { type: 'fwb-dtr', person: matched.person, intent: 'cool-off' }));
  assert.ok(activeFwbFor(life, matched.person)!.attachment <= attachBeforeCool);

  // Boost attachment and test DTR upgrade or end cleanly
  activeFwbFor(life, matched.person)!.attachment = 90;
  life = clearNotices(act(life, { type: 'fwb-dtr', person: matched.person, intent: 'date' }));
  const upgraded = isActiveRomance(romanceFor(life, matched.person));
  if (!upgraded) {
    life = clearNotices(act(life, { type: 'fwb-end', person: matched.person }));
    assert.equal(activeFwbFor(life, matched.person), undefined);
  } else {
    assert.equal(activeFwbFor(life, matched.person), undefined);
  }

  // Strict codec round-trip
  const decoded = decodeLife(JSON.stringify(life));
  assert.equal(decoded.adult?.fwb.length, life.adult?.fwb.length);
});

test('VIP Nightlife, Private Subscription Creator, Sugar Dating, annual settlement, and tampered codec rejection', () => {
  let life = adultLife(30, 26);

  // VIP Nightlife
  const bankBeforeVip = life.character.bank;
  life = clearNotices(act(life, { type: 'adult-vip-nightlife', venue: 'yacht-party' }));
  assert.ok(life.character.bank < bankBeforeVip);

  // Private Subscription Creator
  life = clearNotices(act(life, { type: 'adult-creator-start', handle: 'elena.vip', tier: 'premium' }));
  assert.equal(life.adult?.creator?.handle, '@elena.vip');
  assert.equal(life.adult?.creator?.active, true);
  const subsStart = life.adult!.creator!.subscribers;

  life = clearNotices(act(life, { type: 'adult-creator-post', kind: 'cosplay-drop' }));
  assert.ok(life.adult!.creator!.subscribers > subsStart);
  life = clearNotices(act(life, { type: 'adult-creator-tier', tier: 'exclusive' }));
  assert.equal(life.adult?.creator?.tier, 'exclusive');

  // Sugar Dating (Sugar Baby)
  life = clearNotices(act(life, { type: 'adult-sugar-start', role: 'sugar-baby' }));
  const sugar = activeSugarList(life)[0];
  assert.ok(sugar, 'Expected active sugar arrangement');
  life = clearNotices(act(life, { type: 'adult-sugar-date', person: sugar.person, upscale: true }));
  assert.equal(activeSugarList(life)[0]?.dates, 1);

  // Age up settles creator payouts & sugar allowance cleanly
  const earnedBefore = life.adult!.creator!.lifetimeEarnings;
  life = clearNotices(act(life, { type: 'age' }));
  assert.ok(life.adult!.creator!.lifetimeEarnings > earnedBefore);

  // Close creator page & end sugar
  life = clearNotices(act(life, { type: 'adult-creator-close' }));
  assert.equal(life.adult?.creator?.active, false);
  if (activeSugarList(life)[0]) {
    life = clearNotices(act(life, { type: 'adult-sugar-end', person: activeSugarList(life)[0]!.person }));
  }

  // Strict codec round-trip passes
  const decoded = decodeLife(JSON.stringify(life));
  assert.equal(decoded.adult?.creator?.handle, '@elena.vip');

  // Tampered codec must fail
  const tampered = structuredClone(life);
  tampered.adult!.creator!.allure = 150;
  assert.throws(() => decodeLife(JSON.stringify(tampered)), /21\+ adult/);
});

test('SQLite repository and gameStore persist Mature Content (21+) toggle', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'mortal-mature-'));
  const sqlite = new DatabaseSync(join(dir, 'test.db'));
  try {
    const adapter: Database = {
      async execAsync(sql) { sqlite.exec(sql); },
      async runAsync(sql, ...params) { return { changes: Number(sqlite.prepare(sql).run(...params).changes) }; },
      async getFirstAsync<T>(sql: string, ...params: (string | number)[]) {
        return (sqlite.prepare(sql).get(...params) as T | undefined) ?? null;
      },
      async getAllAsync<T>(sql: string, ...params: (string | number)[]) {
        return sqlite.prepare(sql).all(...params) as T[];
      },
    };
    await migrate(adapter);
    const repo = createRepository(adapter);
    assert.equal(await repo.mature(), true);
    const store = createGameStore(async () => repo);
    await store.getState().initialize();
    assert.equal(store.getState().mature, true);
    await store.getState().toggleMature();
    assert.equal(store.getState().mature, false);
    assert.equal(await repo.mature(), false);
  } finally {
    sqlite.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('21+ Wave 2: Allure styling, Career Stigma hiring penalty, and interactive drama pop-ups pass strict codec', () => {
  let life = adultLife(45, 25);
  life = clearNotices(act(life, { type: 'adult-creator-start', handle: 'elena.luxe', tier: 'premium' }));
  life = clearNotices(act(life, { type: 'adult-allure-style', style: 'late-night-chic' }));
  assert.equal(activeAllureBonus(life), 15);

  // Career Stigma affects conservative industries once >= 50
  life.adult!.creator!.stigma = 68;
  assert.ok(adultStigmaHiringPenalty(life, 'Legal') > 0);
  assert.ok(adultStigmaHiringPenalty(life, 'Education') > 0);
  assert.equal(adultStigmaHiringPenalty(life, 'Creative & Media'), 0);

  // Interactive creator-stigma drama decision passes codec & updates stigma cleanly
  life.notices.unshift({
    entry: life.journal.length - 1,
    title: 'Recognized Online',
    details: { kind: 'adult-drama', drama: 'creator-stigma' },
  });
  assert.ok(decodeLife(JSON.stringify(life)));
  const stigmaBefore = life.adult!.creator!.stigma;
  life = clearNotices(act(life, { type: 'respond-adult-drama', entry: life.notices[0]!.entry, choice: 'secondary' }));
  assert.ok(life.adult!.creator!.stigma < stigmaBefore);

  // Interactive FWB catching feelings drama upgrades cleanly to dating
  life = clearNotices(act(life, { type: 'fwb-search', rule: 'no-strings' }));
  const partnerId = activeFwbList(life)[0]!.person;
  life.notices.unshift({
    entry: life.journal.length - 1,
    title: 'Catching Feelings',
    details: { kind: 'adult-drama', drama: 'fwb-feelings', person: partnerId },
  });
  assert.ok(decodeLife(JSON.stringify(life)));
  life = clearNotices(act(life, { type: 'respond-adult-drama', entry: life.notices[0]!.entry, choice: 'primary' }));
  assert.equal(activeFwbFor(life, partnerId), undefined);
  assert.equal(isActiveRomance(romanceFor(life, partnerId)), true);

  // Age up decays Allure bonus cleanly & survives decodeLife
  life = clearNotices(act(life, { type: 'age' }));
  assert.equal(activeAllureBonus(life), 11);
  assert.ok(decodeLife(JSON.stringify(life)));
});

test('FWB skips After the Encounter popup, supports Living Together (player or partner host), and fires annual 21+ home events', () => {
  let life = adultLife(202699, 25);
  life = clearNotices(act(life, { type: 'rent-home' }));
  life = clearNotices(act(life, { type: 'fwb-search', rule: 'no-strings' }));
  const fwb = activeFwbList(life)[0]!;
  const partner = life.social.people.find((p) => p.id === fwb.person)!;

  // 1. Hookup with active FWB does NOT trigger After the Encounter popup
  const encBefore = fwb.encounters;
  const noticesBefore = life.notices.length;
  offerCasualFollowup(life, partner, 82);
  assert.equal(life.notices.length, noticesBefore, 'Expected no After the Encounter popup for active FWB');
  assert.equal(activeFwbFor(life, partner.id)?.encounters, encBefore + 1);

  // 2. Player invites FWB to live together (player covers all living costs)
  let cohabitingLife: Life | null = null;
  for (let seed = 6001; seed <= 6015; seed += 1) {
    let candidate = adultLife(seed, 25);
    candidate = clearNotices(act(candidate, { type: 'rent-home' }));
    candidate = clearNotices(act(candidate, { type: 'fwb-search', rule: 'no-strings' }));
    const entry = activeFwbList(candidate)[0]!;
    entry.chemistry = 88;
    const cost = fwbCohabitCost(candidate);
    const bankBefore = candidate.character.bank;
    candidate = clearNotices(act(candidate, { type: 'fwb-cohabit-start', person: entry.person }));
    if (activeFwbFor(candidate, entry.person)?.livingTogether) {
      assert.equal(candidate.character.bank, bankBefore - cost);
      assert.equal(activeFwbFor(candidate, entry.person)?.livingTogether?.host, 'player');
      cohabitingLife = candidate;
      break;
    }
  }
  assert.ok(cohabitingLife, 'Expected FWB partner to accept living together');
  assert.ok(decodeLife(JSON.stringify(cohabitingLife)));

  // Annual advancement charges player host cost AND queues an annual 21+ living-together event!
  const fwbId = activeFwbList(cohabitingLife)[0]!.person;
  const hostBankBefore = cohabitingLife.character.bank;
  const annualCost = fwbCohabitCost(cohabitingLife);
  cohabitingLife.year += 1;
  cohabitingLife.character.age += 1;
  cohabitingLife.world = newWorld(cohabitingLife.seed, cohabitingLife.year, true);
  advanceAdultLife(cohabitingLife);
  assert.equal(cohabitingLife.character.bank, hostBankBefore - annualCost);

  const nightNotice = cohabitingLife.notices.find((n) => n.details?.kind === 'adult-drama' && n.details.drama === 'fwb-cohabit-night');
  assert.ok(nightNotice, 'Expected annual 21+ living-together event');
  cohabitingLife.notices = [nightNotice];
  const nightPopup = eventPopup(cohabitingLife);
  assert.equal(nightPopup?.presentation, 'decision');
  assert.equal(nightPopup?.actions.length, 3);
  assert.ok(decodeLife(JSON.stringify(cohabitingLife)));

  // Resolve primary passionate choice
  const encBeforeNight = activeFwbFor(cohabitingLife, fwbId)!.encounters;
  cohabitingLife = clearNotices(act(cohabitingLife, nightPopup!.actions[0]!.action));
  assert.equal(activeFwbFor(cohabitingLife, fwbId)!.encounters, encBeforeNight + 1);

  // Stop living together keeps FWB active
  cohabitingLife = clearNotices(act(cohabitingLife, { type: 'fwb-cohabit-end', person: fwbId }));
  assert.equal(activeFwbFor(cohabitingLife, fwbId)?.livingTogether, undefined);
  assert.ok(activeFwbFor(cohabitingLife, fwbId), 'Expected FWB to remain active after moving apart');

  // 3. Partner invites player to live together -> partner covers ALL living costs ($0 to player)!
  cohabitingLife.notices.unshift({
    entry: cohabitingLife.journal.length - 1,
    title: 'Move In Together?',
    details: { kind: 'adult-drama', drama: 'fwb-cohabit-invite', person: fwbId },
  });
  const invitePopup = eventPopup(cohabitingLife);
  assert.equal(invitePopup?.presentation, 'decision');
  assert.equal(invitePopup?.title, 'Move In Together?');
  const bankBeforePartnerHost = cohabitingLife.character.bank;
  cohabitingLife = clearNotices(act(cohabitingLife, invitePopup!.actions[0]!.action));
  assert.equal(activeFwbFor(cohabitingLife, fwbId)?.livingTogether?.host, 'partner');
  assert.equal(cohabitingLife.character.bank, bankBeforePartnerHost, 'Partner host should cost player $0');

  cohabitingLife.year += 1;
  cohabitingLife.character.age += 1;
  cohabitingLife.world = newWorld(cohabitingLife.seed, cohabitingLife.year, true);
  advanceAdultLife(cohabitingLife);
  assert.equal(cohabitingLife.character.bank, bankBeforePartnerHost, 'Partner covers all annual shared living costs');
  assert.ok(
    cohabitingLife.notices.some((n) => n.details?.kind === 'adult-drama' && n.details.drama === 'fwb-cohabit-night'),
    'Expected annual 21+ event while partner hosts living together',
  );
  assert.ok(decodeLife(JSON.stringify(cohabitingLife)));
});

test('active FWB partner can be invited on vacation with chemistry boost and codec round-trip', () => {
  let life = adultLife(20, 25);
  life = clearNotices(act(life, { type: 'fwb-search', rule: 'no-strings' }));
  const fwb = activeFwbList(life)[0]!;
  assert.ok(fwb, 'Expected an active FWB partner');
  fwb.chemistry = 90;
  const fwbPerson = life.social.people.find((p) => p.id === fwb.person)!;
  changeBond(fwbPerson, { trust: 35, affection: 35 }, 1);

  const eligible = vacationCompanions(life, 'fwb');
  assert.ok(eligible.some((p) => p.id === fwb.person), 'Expected active FWB to appear in vacationCompanions("fwb")');

  const home = life.character.city;
  const destination = countryCities(countryOf(home)).find((city) => city !== home && vacationRoute(home, city).options.length > 0)!;
  const transport = vacationRoute(home, destination).options[0]!;
  const plan = {
    destination,
    transport,
    ...(transport === 'flight' ? { flightClass: 'economy' as const } : {}),
    accommodation: 'luxury' as const,
    days: 3 as const,
    group: 'fwb' as const,
    companions: [fwb.person],
    payment: 'sponsor' as const,
  };
  const quote = vacationQuote(life, plan);
  assert.equal(quote.issue, null, `Expected valid FWB vacation quote, got: ${quote.issue}`);

  const chemBefore = fwb.chemistry;
  life = act(life, { type: 'book-vacation', booking: vacationBookingId(life), plan });
  assert.equal(life.travel?.active?.plan.group, 'fwb');
  assert.ok(decodeLife(JSON.stringify(life)), 'Active FWB vacation should pass decodeLife');

  // Complete all vacation stops
  while (life.travel?.active) {
    const stop = vacationStopId(life.travel.active);
    life = clearNotices(act(life, { type: 'choose', event: travelEvent, choice: 'engage', stop }));
  }

  assert.equal(life.travel?.history.length, 1);
  assert.equal(life.travel?.history[0]?.plan.group, 'fwb');
  assert.equal(life.travel?.history[0]?.companions[0]?.id, fwb.person);
  const fwbAfter = activeFwbFor(life, fwb.person)!;
  assert.equal(fwbAfter.lastMeetYear, life.year);
  assert.ok(fwbAfter.chemistry >= chemBefore - 3, 'Expected chemistry to be updated cleanly');
  assert.ok(decodeLife(JSON.stringify(life)), 'Completed FWB vacation should pass decodeLife');
});
