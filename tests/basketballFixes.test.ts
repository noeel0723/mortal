import assert from 'node:assert/strict';
import test from 'node:test';
import { basketballTeam, cityBasketballTeams } from '../src/data/basketballWorld.ts';
import { decodeLife } from '../src/database/codec.ts';
import { basketballSalaryRange } from '../src/engine/basketballCareer.ts';
import { foreignBasketballMove } from '../src/engine/basketballContracts.ts';
import { createLife } from '../src/engine/create.ts';
import { postTransaction } from '../src/engine/journal.ts';
import { advance } from '../src/engine/simulation.ts';
import { currentSportContract } from '../src/engine/sportsTypes.ts';
import { newWorld } from '../src/engine/world.ts';
import type { Action, Life } from '../src/engine/types.ts';

function basketballReadyLife(seed: number, age = 22): Life {
  const life = createLife(seed);
  Object.assign(life.character, { firstName: 'Jalen', lastName: 'Brooks', gender: 'man' });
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
    smarts: 80,
    charisma: 80,
    stress: 15,
  });
  life.skills.entries.basketball = {
    id: 'basketball',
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

test('basketball salaries are calibrated to Mortal currency scale', () => {
  const life = basketballReadyLife(301);
  const teams = cityBasketballTeams(life.character.city);
  assert.ok(teams.length > 0);
  const topTeam = teams.find((t) => t.level === 1) ?? teams[0]!;
  const range = basketballSalaryRange(life, topTeam);
  assert.ok(range.min >= 400_000 && range.max <= 3_500_000, `Unexpected calibrated basketball salary range: ${range.min}..${range.max}`);
});

test('basketball signing generates codec-safe NPC IDs, balanced push-back coach feedback, and club-sponsored foreign work permit', () => {
  let life = basketballReadyLife(401, 22);
  const localTeams = cityBasketballTeams(life.character.city);
  const team = localTeams[0]!;

  let signed = false;
  for (let attempt = 0; attempt < 15 && !signed; attempt++) {
    const attemptLife = basketballReadyLife(401 + attempt, 22);
    let trial = act(attemptLife, { type: 'basketball-position', position: 'PG' });
    trial = clearNotices(act(trial, { type: 'sports-trial', sport: 'basketball', club: team.id }));
    if (trial.sports?.offer) {
      life = clearNotices(act(trial, { type: 'sports-offer', start: trial.sports.offer.start, accept: true, revision: 0 }));
      signed = Boolean(currentSportContract(life, 'basketball'));
    }
  }
  assert.ok(signed, 'Expected elite basketball player to sign a contract');

  // Verify every squad NPC ID has no colons and passes strict decodeLife round-trip!
  const teamMembers = Object.values(life.sports?.basketball?.team?.members ?? {});
  assert.ok(teamMembers.length > 0);
  for (const id of teamMembers) {
    assert.match(id, /^npc-[a-z0-9-]+$/);
  }
  const decodedAfterSign = decodeLife(JSON.stringify(life));
  assert.ok(currentSportContract(decodedAfterSign, 'basketball'));

  // Test balanced coach push-back succeeds for elite star
  if (life.sports?.basketball?.professional) {
    life.sports.basketball.professional.reputation = 90;
    life.sports.basketball.professional.attributes = {
      finishing: 92, shooting: 94, playmaking: 94, ballHandling: 93,
      perimeterDefense: 88, interiorDefense: 75, rebounding: 78, athleticism: 92,
    };
    if (life.sports.basketball.professional.coach) {
      life.sports.basketball.professional.coach.role = 'key-player';
    }
  }
  const trustBefore = life.sports?.basketball?.professional?.coach?.trust ?? 50;
  life = clearNotices(act(life, { type: 'basketball-coach-feedback', approach: 'push-back' }));
  const trustAfter = life.sports?.basketball?.professional?.coach?.trust ?? 50;
  assert.ok(trustAfter > trustBefore, `Expected elite player push-back to succeed (${trustBefore} -> ${trustAfter})`);

  // Test Club-Sponsored Work Permit for foreign basketball move
  const foreignTeam = basketballTeam('basketball:tokyo')!;
  const move = foreignBasketballMove(life, foreignTeam, currentSportContract(life, 'basketball')?.start);
  assert.equal(move.sponsored, true);
  assert.equal(move.application, undefined);
  assert.ok(move.quote, 'Expected relocation quote for club-sponsored basketball work permit');

  // Age up 1 season and verify codec round-trip
  life = act(life, { type: 'age' });
  const decoded = decodeLife(JSON.stringify(life));
  assert.ok((decoded.sports?.seasons.filter((s) => s.basketball).length ?? 0) >= 1);
});
