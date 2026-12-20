import assert from 'node:assert/strict';
import test from 'node:test';
import { decodeLife } from '../src/database/codec.ts';
import { createLife } from '../src/engine/create.ts';
import { postTransaction } from '../src/engine/journal.ts';
import { evaluateLifeRibbon, earnedRibbonIdsFromLives } from '../src/engine/ribbons.ts';
import {
  activeAgency,
  activeMilitary,
  advanceService,
  militaryEnlistIssue,
} from '../src/engine/service.ts';
import { advance } from '../src/engine/simulation.ts';
import { newWorld } from '../src/engine/world.ts';
import { eventPopup } from '../src/eventView.ts';
import type { Action, Life } from '../src/engine/types.ts';

function readyAdult(seed: number, age = 24, talent: Life['character']['talent'] = 'combat'): Life {
  const life = createLife(seed);
  life.character.age = age;
  life.year = life.character.birthYear + age;
  life.character.education = 'completed';
  life.character.talent = talent;
  life.family.forEach((p) => { p.age += age; });
  life.pets = { records: [] };
  life.world = newWorld(life.seed, life.year, true);
  Object.assign(life.character.attributes, {
    health: 95,
    happiness: 80,
    smarts: 90,
    looks: 75,
    athleticism: 85,
    discipline: 90,
    stress: 15,
  });
  life.academic.qualifications.push({
    level: 'undergraduate',
    title: 'Bachelor of Computer Science',
    institutionId: 'alder-university',
    programId: 'computer-science',
    year: life.year - 1,
    performance: 85,
    careerEligibility: ['software', 'data'],
  });
  postTransaction(life, 'Starting funds', 250_000, 'other');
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

test('Life Ribbons evaluate accurately across priority archetypes and collect unique IDs', () => {
  const ordinary = readyAdult(101, 65, null);
  ordinary.academic.qualifications = [];
  ordinary.character.attributes.smarts = 60;
  ordinary.character.causeOfDeath = 'Natural causes';
  assert.equal(evaluateLifeRibbon(ordinary).id, 'mediocre');

  const young = readyAdult(102, 22, null);
  young.academic.qualifications = [];
  young.character.attributes.smarts = 60;
  young.character.causeOfDeath = 'Accident';
  assert.equal(evaluateLifeRibbon(young).id, 'unlucky');

  const elder = readyAdult(103, 94, null);
  elder.academic.qualifications = [];
  elder.character.attributes.smarts = 60;
  elder.character.causeOfDeath = 'Old age';
  assert.equal(evaluateLifeRibbon(elder).id, 'geriatric');

  const loaded = readyAdult(104, 70, null);
  postTransaction(loaded, 'Windfall', 150_000_000, 'other');
  loaded.character.causeOfDeath = 'Natural causes';
  assert.equal(evaluateLifeRibbon(loaded).id, 'loaded');

  const tycoon = readyAdult(105, 70, null);
  postTransaction(tycoon, 'Empire exit', 1_200_000_000, 'other');
  tycoon.character.causeOfDeath = 'Natural causes';
  assert.equal(evaluateLifeRibbon(tycoon).id, 'tycoon');

  const hero = readyAdult(106, 68, 'combat');
  hero.service = {
    active: null,
    pensionAnnual: 5_000_000,
    history: [{
      kind: 'military',
      branch: 'army',
      track: 'officer',
      rank: 'general',
      country: hero.character.nationality ?? 'us',
      city: hero.character.city,
      startYear: hero.year - 20,
      endYear: hero.year - 2,
      endReason: 'retired',
      yearsServed: 18,
      performance: 92,
      deployments: 4,
      medals: 3,
      salary: 18_000_000,
    }],
  };
  hero.character.causeOfDeath = 'Natural causes';
  assert.equal(evaluateLifeRibbon(hero).id, 'hero');

  const ghost = readyAdult(107, 62, 'combat');
  ghost.service = {
    active: null,
    pensionAnnual: 12_000_000,
    history: [{
      kind: 'agency',
      agencyName: 'CIA',
      codename: 'Kestrel',
      rank: 'director',
      country: ghost.character.nationality ?? 'us',
      city: ghost.character.city,
      startYear: ghost.year - 16,
      endYear: hero.year - 1,
      endReason: 'retired',
      yearsServed: 15,
      cover: 88,
      standing: 94,
      missionsDone: 10,
      medals: 4,
      salary: 30_000_000,
    }],
  };
  ghost.character.causeOfDeath = 'Natural causes';
  assert.equal(evaluateLifeRibbon(ghost).id, 'shadow');

  const earned = earnedRibbonIdsFromLives([ordinary, young, elder, loaded, tycoon, hero, ghost]);
  assert.equal(earned.size, 7);
  assert.ok(earned.has('shadow') && earned.has('hero') && earned.has('tycoon'));
});

test('Military Service lifecycle: enlist, drill, deploy, promote, retire with pension, and strict codec', () => {
  // Too young check
  const teen = readyAdult(201, 17, null);
  assert.match(militaryEnlistIssue(teen, 'army', 'enlisted') ?? '', /18/);

  // Enlist as Officer with Combat Talent
  let life: Life | null = null;
  for (let seed = 210; seed < 230; seed += 1) {
    const candidate = clearNotices(act(readyAdult(seed, 24, 'combat'), {
      type: 'military-enlist',
      branch: 'air-force',
      track: 'officer',
    }));
    if (activeMilitary(candidate)) {
      life = candidate;
      break;
    }
  }
  assert.ok(life, 'Expected officer enlistment to succeed');
  assert.equal(activeMilitary(life)!.rank, 'second-lieutenant');
  assert.ok(decodeLife(JSON.stringify(life)));

  // Drills & Training
  const perfBefore = activeMilitary(life)!.performance;
  life = clearNotices(act(life, { type: 'military-drill' }));
  assert.ok(activeMilitary(life)!.performance > perfBefore);

  // Deployment (either returns with hazard pay or triggers clean KIA)
  const bankBeforeDeploy = life.character.bank;
  life = act(life, { type: 'military-deploy' });
  if (!life.character.causeOfDeath) {
    life = clearNotices(life);
    assert.equal(activeMilitary(life)!.deployments, 1);
    assert.ok(life.character.bank > bankBeforeDeploy, 'Expected military hazard pay');

    // Simulate service years & promote
    const mil = activeMilitary(life)!;
    mil.yearsServed = 16;
    mil.performance = 92;
    life = clearNotices(act(life, { type: 'military-promote' }));
    assert.equal(activeMilitary(life)!.rank, 'first-lieutenant');

    // Retire with lifetime pension
    life = clearNotices(act(life, { type: 'military-retire' }));
    assert.equal(activeMilitary(life), null);
    assert.ok((life.service?.pensionAnnual ?? 0) > 0, 'Expected lifetime military pension after 15+ yrs');

    // Next year pays pension automatically
    const bankBeforePension = life.character.bank;
    life.year += 1;
    life.character.age += 1;
    life.world = newWorld(life.seed, life.year, true);
    advanceService(life);
    assert.equal(life.character.bank, bankBeforePension + life.service!.pensionAnnual);
  }
  assert.ok(decodeLife(JSON.stringify(life)));
});

test('Secret Agency lifecycle: apply, missions, cover, dilemma popup, and tampered codec rejection', () => {
  let life: Life | null = null;
  for (let seed = 310; seed < 340; seed += 1) {
    const candidate = clearNotices(act(readyAdult(seed, 26, 'combat'), { type: 'agency-apply' }));
    if (activeAgency(candidate)) {
      life = candidate;
      break;
    }
  }
  assert.ok(life, 'Expected Secret Agency recruitment to succeed');
  assert.ok(activeAgency(life)!.codename.length > 0);
  assert.ok(decodeLife(JSON.stringify(life)));

  // Maintain Cover & Tradecraft Drill
  life = clearNotices(act(life, { type: 'agency-drill' }));
  life = clearNotices(act(life, { type: 'agency-cover' }));
  assert.ok(activeAgency(life)!.cover >= 90);

  // Run an Intel mission
  life = act(life, { type: 'agency-mission', mission: 'intel' });
  if (!life.character.causeOfDeath && activeAgency(life)) {
    life = clearNotices(life);

    // Trigger & resolve interactive Secret Agency dilemma popup
    life.notices.unshift({
      entry: life.journal.length - 1,
      title: 'Double Agent Offer',
      details: { kind: 'service-dilemma', dilemma: 'double-agent' },
    });
    const popup = eventPopup(life);
    assert.equal(popup?.presentation, 'decision');
    assert.equal(popup?.actions.length, 3);
    assert.ok(decodeLife(JSON.stringify(life)));

    // Choose safe HQ report (tertiary)
    const standingBefore = activeAgency(life)!.standing;
    life = clearNotices(act(life, popup!.actions[2]!.action));
    assert.ok(activeAgency(life)!.standing >= standingBefore);
  }
  assert.ok(decodeLife(JSON.stringify(life)));

  // Tampered service data must be rejected by strict codec
  const tampered = JSON.parse(JSON.stringify(life)) as Life;
  tampered.service!.pensionAnnual = -500;
  assert.throws(() => decodeLife(JSON.stringify(tampered)), /invalid military or agency service data/i);
});
