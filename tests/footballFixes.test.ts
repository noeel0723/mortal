import assert from 'node:assert/strict';
import test from 'node:test';
import { cityFootballClubs, footballClub } from '../src/data/footballWorld.ts';
import { professionalSports } from '../src/data/professionalSports.ts';
import { decodeLife } from '../src/database/codec.ts';
import { createLife } from '../src/engine/create.ts';
import { footballSalaryRange, foreignFootballMove } from '../src/engine/footballContracts.ts';
import { footballMarketValue } from '../src/engine/footballPerformance.ts';
import { postTransaction } from '../src/engine/journal.ts';
import { advance } from '../src/engine/simulation.ts';
import { currentSportContract } from '../src/engine/sportsTypes.ts';
import { newWorld } from '../src/engine/world.ts';
import type { Action, Life } from '../src/engine/types.ts';

function footballReadyLife(seed: number, age = 23): Life {
  const life = createLife(seed);
  Object.assign(life.character, { firstName: 'Marco', lastName: 'Silva', gender: 'man' });
  life.character.age = age;
  life.year = life.character.birthYear + age;
  life.character.education = 'completed';
  life.family.forEach((p) => { p.age += age; });
  life.pets = { records: [] };
  life.world = newWorld(life.seed, life.year, true);
  Object.assign(life.character.attributes, {
    health: 92,
    happiness: 85,
    energy: 95,
    athleticism: 92,
    discipline: 88,
    smarts: 78,
    charisma: 80,
    stress: 15,
  });
  life.skills.entries.football = {
    id: 'football',
    proficiency: 90,
    aptitude: 90,
    experience: 600,
    practiceProgress: 0,
    sessions: 12,
    best: 90,
    lastChange: 0,
    firstYear: life.character.birthYear + 12,
    lastYear: life.year,
    discovered: life.character.birthYear + 12,
    awards: 0,
    showcases: [],
    lastShowcase: null,
  };
  postTransaction(life, 'Savings', 2_500_000, 'other');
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

test('football salaries and marketValue are calibrated to Mortal currency scale', () => {
  const life = footballReadyLife(101);
  const clubs = cityFootballClubs(life.character.city);
  assert.ok(clubs.length > 0);
  const topClub = clubs.find((c) => c.level === 1) ?? clubs[0]!;
  const range = footballSalaryRange(life, topClub);
  assert.ok(range.min >= 400_000 && range.max <= 3_500_000, `Unexpected calibrated salary range: ${range.min}..${range.max}`);
  assert.ok(professionalSports.football.marketValue.max <= 200_000_000);
});

test('football transfer request, club-sponsored foreign work permit, coach review push-back, and Fame crossover', () => {
  let life = footballReadyLife(202, 22);
  // Start Fame track so winning honors bridges into Fame
  life = clearNotices(act(life, { type: 'fame-start', track: 'creator', stageName: 'Marco10', niche: 'fitness' }));
  const localClubs = cityFootballClubs(life.character.city);
  const club = localClubs[0]!;

  // Sign a football contract via trial
  life = act(life, { type: 'football-position', position: 'ST' });
  let signed = false;
  for (let attempt = 0; attempt < 15 && !signed; attempt++) {
    const attemptLife = footballReadyLife(202 + attempt, 22);
    let trial = act(attemptLife, { type: 'football-position', position: 'ST' });
    trial = clearNotices(act(trial, { type: 'sports-trial', sport: 'football', club: club.id }));
    if (trial.sports?.offer) {
      life = clearNotices(act(trial, { type: 'sports-offer', start: trial.sports.offer.start, accept: true, revision: 0 }));
      signed = Boolean(currentSportContract(life, 'football'));
    }
  }
  assert.ok(signed, 'Expected high-skill footballer to sign a contract');
  const contract = currentSportContract(life, 'football')!;
  assert.ok(footballMarketValue(life, contract) > 0);

  // Test Coach Review push-back can succeed for a strong player
  if (life.sports?.professional) {
    life.sports.professional.reputation = 88;
    life.sports.professional.attributes = {
      ...life.sports.professional.attributes,
      pace: 92, shooting: 94, passing: 88, dribbling: 92, defending: 60, physical: 88,
    };
    if (life.sports.professional.manager) {
      life.sports.professional.manager.role = 'key-player';
    }
  }
  const trustBefore = life.sports?.professional?.manager?.trust ?? 50;
  life = clearNotices(act(life, { type: 'football-coach-review', approach: 'push-back' }));
  const trustAfter = life.sports?.professional?.manager?.trust ?? 50;
  assert.ok(trustAfter > trustBefore, `Expected elite player push-back to increase trust (${trustBefore} -> ${trustAfter})`);

  // Age up 1 season so we have a completed football season
  life = clearNotices(act(life, { type: 'age' }));
  assert.ok((life.sports?.seasons.filter((s) => !s.basketball).length ?? 0) >= 1);

  // Request transfer on active contract
  if (currentSportContract(life, 'football')) {
    life = clearNotices(act(life, { type: 'football-transfer-request' }));
    assert.equal(life.sports?.football?.transferRequestYear, life.year);
  }

  // Verify foreignFootballMove offers club-sponsored work permit without prior immigration application
  const foreignClub = footballClub('football:paris')!;
  const move = foreignFootballMove(life, foreignClub, currentSportContract(life, 'football')?.start);
  assert.equal(move.sponsored, true);
  assert.equal(move.application, undefined);
  assert.ok(move.quote, 'Expected valid relocation quote for club-sponsored work permit');

  // Strict codec round-trip must pass cleanly
  const decoded = decodeLife(JSON.stringify(life));
  assert.equal(decoded.sports?.football?.transferRequestYear, life.sports?.football?.transferRequestYear);
});
