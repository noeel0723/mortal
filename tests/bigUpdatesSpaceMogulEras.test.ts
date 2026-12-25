import assert from 'node:assert/strict';
import test from 'node:test';
import { decodeLife } from '../src/database/codec.ts';
import { completedChallengeIdsForLife, evaluateAllChallenges } from '../src/engine/challenges.ts';
import { createLife } from '../src/engine/create.ts';
import { postTransaction } from '../src/engine/journal.ts';
import { activeMogulStudio, mogulEquityValue } from '../src/engine/mogul.ts';
import { evaluateLifeRibbon } from '../src/engine/ribbons.ts';
import { advance } from '../src/engine/simulation.ts';
import { activeAstronaut } from '../src/engine/space.ts';
import { estate } from '../src/engine/wealth.ts';
import { newWorld } from '../src/engine/world.ts';
import { advanceWorldEra, currentWorldEra } from '../src/engine/worldEras.ts';
import type { Action, Life } from '../src/engine/types.ts';

function step(life: Life, action: Action): Life {
  const res = advance(life, action);
  if (!('life' in res) || !res.life) {
    assert.fail(`Expected ${action.type} to succeed, got: ${'error' in res ? res.error : ''}`);
  }
  return res.life;
}

function makeCandidate(seed = 9800): Life {
  const life = createLife(seed, {
    firstName: 'Neil',
    lastName: 'Sterling',
    gender: 'man',
    birthYear: 1995,
    country: 'United States',
    city: 'New York',
    background: 'middle-income',
    talent: 'sports',
  });
  const age = 28;
  life.character.age = age;
  life.year = life.character.birthYear + age;
  life.character.education = 'completed';
  life.family.forEach((p) => { p.age += age; });
  life.pets = { records: [] };
  life.world = newWorld(life.seed, life.year, true, 'us');
  Object.assign(life.character.attributes, {
    health: 96,
    happiness: 88,
    energy: 95,
    smarts: 96,
    discipline: 94,
    creativity: 90,
    charisma: 88,
    looks: 85,
  });
  life.academic.qualifications.push({
    level: 'undergraduate',
    title: 'Bachelor of Engineering',
    institutionId: 'northwick-university',
    programId: 'engineering',
    year: life.year - 4,
    performance: 92,
    careerEligibility: ['engineering'],
  });
  postTransaction(life, 'Starting capital', 5_000_000_000, 'other'); // $50M
  return life;
}

test('Big Update #5: Space Agency Astronaut Career, Mars Pioneer Ribbon, and Billionaire Space Tourism pass strict codec', () => {
  let life = makeCandidate(9801);

  // Enlist in NASA across seeds until accepted (deterministic high score)
  let joined = false;
  for (let s = 9801; s < 9815; s += 1) {
    const attempt = makeCandidate(s);
    const next = step(attempt, { type: 'space-apply' });
    if (activeAstronaut(next)) {
      life = next;
      joined = true;
      break;
    }
  }
  assert.ok(joined, 'Qualified STEM candidate should join NASA');
  assert.equal(activeAstronaut(life)?.agencyName, 'NASA');

  // Train & launch orbital mission
  life = step(life, { type: 'space-train', kind: 'zero-g' });
  life = step(life, { type: 'space-mission', mission: 'orbital-repair' });
  assert.ok(decodeLife(JSON.stringify(life)), 'Active astronaut state should pass strict codec');

  // Grant Mars landing & verify Space Pioneer Ribbon + Mars Pioneer Challenge!
  const astro = activeAstronaut(life)!;
  astro.rank = 'lead-astronaut';
  astro.marsLandings = 1;
  assert.equal(evaluateLifeRibbon(life).id, 'astronaut');
  assert.ok(completedChallengeIdsForLife(life).includes('mars-pioneer'));

  // Billionaire Space Tourism
  const bankBefore = life.character.bank;
  life = step(life, { type: 'space-tourism', pkg: 'sub-orbital' });
  assert.ok(life.character.bank < bankBefore);
  assert.equal(life.space?.tourismFlights, 1);
  assert.ok(decodeLife(JSON.stringify(life)), 'Space tourism state should pass strict codec');
});

test('Big Update #8: Media Mogul studio founding, talent signing, greenlighting, net worth equity, and buyout sale', () => {
  let life = makeCandidate(9802);

  life = step(life, { type: 'mogul-found', kind: 'film-studio', name: 'Sterling Pictures' });
  assert.equal(activeMogulStudio(life)?.name, 'Sterling Pictures');
  assert.ok(mogulEquityValue(life) > 0);
  const estateWithStudio = estate(life).total;
  assert.ok(estateWithStudio > life.character.bank, 'Media Studio valuation must count toward Net Worth');

  life = step(life, { type: 'mogul-sign-talent' });
  const lead = activeMogulStudio(life)!.roster[0]!;
  assert.ok(lead, 'Should sign a lead actor to studio roster');

  life = step(life, { type: 'mogul-greenlight', tier: 'indie', title: 'Neon Horizon', talentId: lead.id });
  assert.equal(activeMogulStudio(life)!.productions.length, 1);
  assert.ok(decodeLife(JSON.stringify(life)), 'Active Media Mogul state must pass strict codec');

  // Sell studio for buyout payout
  const bankBeforeSale = life.character.bank;
  life = step(life, { type: 'mogul-sell' });
  assert.equal(activeMogulStudio(life), null);
  assert.ok(life.character.bank > bankBeforeSale);
  assert.ok(decodeLife(JSON.stringify(life)), 'Sold Media Mogul history must pass strict codec');
});

test('Big Update #10: Dynamic World Eras rotate cleanly and Life Challenges evaluate live progress', () => {
  let life = makeCandidate(9803);

  // Initialize World Era and force transition after endYear
  advanceWorldEra(life);
  assert.equal(currentWorldEra(life).id, 'golden-stability');
  life.worldEra!.endYear = life.year;
  life.notices = [];
  advanceWorldEra(life);
  assert.notEqual(currentWorldEra(life).id, 'golden-stability');
  assert.ok(life.notices.some((n) => n.title.startsWith('World Era:')));
  assert.ok(decodeLife(JSON.stringify(life)), 'Dynamic World Era must pass strict codec');

  // Verify Global Jet-Setter challenge completes upon buying both Yacht & Jet
  assert.equal(completedChallengeIdsForLife(life).includes('global-jetsetter'), false);
  life = step(life, { type: 'luxury-buy', catalogId: 'yacht-speed-cruiser' });
  life = step(life, { type: 'luxury-buy', catalogId: 'jet-light-business' });
  const challenges = evaluateAllChallenges(life);
  assert.equal(challenges.length, 12);
  assert.ok(completedChallengeIdsForLife(life).includes('global-jetsetter'));
});
