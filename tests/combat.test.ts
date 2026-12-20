import assert from 'node:assert/strict';
import test from 'node:test';
import { decodeLife } from '../src/database/codec.ts';
import {
  activeCombatCareer,
  activeCombatInjury,
  availableCombatBouts,
  combatActionIssue,
  combatDebutIssues,
  combatInjuryBlock,
  combatOverall,
  combatRecordText,
  combatWeeklyHours,
} from '../src/engine/combat.ts';
import { createLife } from '../src/engine/create.ts';
import { startIllness } from '../src/engine/health.ts';
import { caseId } from '../src/engine/healthTypes.ts';
import { advance } from '../src/engine/simulation.ts';
import type { Life } from '../src/engine/types.ts';
import { newWorld } from '../src/engine/world.ts';

function fighterFixture(seed: number, martialSkill = 55, age = 22): Life {
  const life = createLife(seed);
  life.year = life.character.birthYear + age;
  life.character.age = age;
  life.character.education = 'completed';
  life.character.attributes.health = 88;
  life.character.attributes.energy = 90;
  life.character.attributes.athleticism = 78;
  life.character.attributes.discipline = 72;
  life.character.attributes.smarts = 68;
  life.character.attributes.charisma = 70;
  life.character.attributes.stress = 12;
  life.pets = { records: [] };
  life.world = newWorld(life.seed, life.year, true);
  life.skills.entries['martial-arts'] = {
    proficiency: martialSkill,
    aptitude: 75,
    experience: martialSkill * 10,
    practiceProgress: 0,
    sessions: 10,
    best: martialSkill,
    lastChange: 0,
    firstYear: life.year - 2,
    lastYear: life.year,
    discovered: life.year - 2,
    awards: 0,
    showcases: [],
    lastShowcase: null,
  };
  return life;
}

test('Combat Sports debut gates, Fight Camp, and calibrated bouts work end-to-end', () => {
  const young = fighterFixture(401, 50, 16);
  assert.ok(combatDebutIssues(young).some((m) => m.includes('18')));

  const untrained = fighterFixture(402, 20, 22);
  assert.ok(combatDebutIssues(untrained).some((m) => m.includes('35%')));

  const life = fighterFixture(403, 55, 22);
  assert.equal(combatDebutIssues(life).length, 0);

  const debut = advance(life, {
    type: 'combat-debut',
    discipline: 'mma',
    weightClass: 'welterweight',
    nickname: 'The Viper',
  });
  assert.ok(debut.life, debut.error);
  assert.ok(activeCombatCareer(debut.life));
  assert.equal(debut.life.combat?.nickname, 'The Viper');
  assert.equal(debut.life.combat?.promotion, 'regional');
  assert.equal(combatWeeklyHours(debut.life), 32);

  // Fight Camp 2x per year limit
  const beforeStriking = debut.life.combat!.attributes.striking;
  const camp1 = advance(debut.life, { type: 'combat-camp', focus: 'striking' });
  assert.ok(camp1.life, camp1.error);
  assert.ok(camp1.life.combat!.attributes.striking > beforeStriking);
  const camp2 = advance(camp1.life, { type: 'combat-camp', focus: 'cardio' });
  assert.ok(camp2.life, camp2.error);
  assert.ok(combatActionIssue(camp2.life, { type: 'combat-camp', focus: 'iq' })?.includes('2 Fight Camps'));

  // Available bouts & fighting (max 2 per year)
  const bouts = availableCombatBouts(camp2.life);
  assert.equal(bouts.length, 2);
  const bankBefore = camp2.life.character.bank;
  const fight1 = advance(camp2.life, {
    type: 'combat-fight',
    slot: 'tune-up',
    stance: 'trash-talk',
    gameplan: 'ko',
  });
  assert.ok(fight1.life, fight1.error);
  assert.equal(fight1.life.combat!.history.length, 1);
  assert.ok(fight1.life.combat!.careerEarnings > 0);
  // Purse should fit compressed Mortal economy (Regional under $2.2k gross)
  assert.ok(fight1.life.combat!.history[0]!.purse <= 220_000);
  assert.ok(fight1.life.character.bank > bankBefore);

  // Clear any fight injury to test 2nd bout & yearly cap
  if (fight1.life.combat!.injury) {
    fight1.life.illnesses = [];
    delete fight1.life.combat!.injury;
  }
  fight1.life.character.attributes.health = 85;
  fight1.life.character.attributes.energy = 85;
  const fight2 = advance(fight1.life, {
    type: 'combat-fight',
    slot: 'contender',
    stance: 'respectful',
    gameplan: 'points',
  });
  assert.ok(fight2.life, fight2.error);
  assert.equal(fight2.life.combat!.history.length, 2);
  assert.ok(combatActionIssue(fight2.life, {
    type: 'combat-fight',
    slot: 'tune-up',
    stance: 'respectful',
    gameplan: 'points',
  })?.includes('Already fought 2 times'));
});

test('Combat Sports injuries link to medical illnesses and block fighting until recovered', () => {
  const life = fighterFixture(404, 65, 24);
  const debut = advance(life, {
    type: 'combat-debut',
    discipline: 'boxing',
    weightClass: 'lightweight',
  });
  assert.ok(debut.life, debut.error);

  const condition = startIllness(debut.life, 'fracture', undefined, undefined, false);
  assert.ok(condition);
  condition.clinical = { ...(condition.clinical ?? {}), progress: 15 };
  debut.life.combat!.injury = { kind: 'hand-fracture', caseId: caseId(condition), year: debut.life.year };

  assert.ok(activeCombatInjury(debut.life));
  assert.ok(combatInjuryBlock(debut.life)?.includes('hand fracture'));
  assert.ok(combatActionIssue(debut.life, {
    type: 'combat-fight',
    slot: 'tune-up',
    stance: 'respectful',
    gameplan: 'points',
  })?.includes('hand fracture'));

  // Once Doctor recovery reaches >= 70% (or remission), fighter is cleared
  condition.clinical = { ...condition.clinical, progress: 80 };
  assert.equal(combatInjuryBlock(debut.life), null);
  assert.equal(combatActionIssue(debut.life, {
    type: 'combat-fight',
    slot: 'tune-up',
    stance: 'respectful',
    gameplan: 'points',
  }), null);
});

test('Promotion upgrades, title fight, weight class switch, Hall of Fame & strict codec', () => {
  const life = fighterFixture(405, 88, 25);
  const debut = advance(life, {
    type: 'combat-debut',
    discipline: 'mma',
    weightClass: 'welterweight',
    nickname: 'Nightmare',
  });
  assert.ok(debut.life, debut.error);
  const state = debut.life;
  const combat = state.combat!;
  combat.attributes = { striking: 92, secondary: 90, cardio: 90, iq: 90 };
  combat.sharpness = 95;
  combat.hype = 75;
  combat.wins = 7;

  // Sign with Global Championship directly (meets minWins=6 & minOvr=72)
  assert.ok(combatOverall(state) >= 85);
  const promoted = advance(state, { type: 'combat-promote', tier: 'global' });
  assert.ok(promoted.life, promoted.error);
  assert.equal(promoted.life.combat!.promotion, 'global');
  assert.equal(combatWeeklyHours(promoted.life), 38);

  // Set #1 contender ranking to unlock Title Shot
  promoted.life.combat!.ranking = 1;
  const bouts = availableCombatBouts(promoted.life);
  assert.ok(bouts.some((b) => b.slot === 'title' && b.titleBout));

  // Fight for the title
  const titleBout = advance(promoted.life, {
    type: 'combat-fight',
    slot: 'title',
    stance: 'respectful',
    gameplan: 'points',
  });
  assert.ok(titleBout.life, titleBout.error);
  assert.ok(titleBout.life.combat!.history[0]!.titleBout);

  // Move weight class (e.g. chase Double Champ)
  const moved = advance(titleBout.life, { type: 'combat-weight-class', weightClass: 'middleweight' });
  assert.ok(moved.life, moved.error);
  assert.equal(moved.life.combat!.weightClass, 'middleweight');
  assert.equal(moved.life.combat!.beltHeld, null);

  // Ensure Hall of Fame eligibility and retire
  moved.life.combat!.wins = 12;
  moved.life.combat!.championships.welterweight = 2;
  const retired = advance(moved.life, { type: 'combat-retire' });
  assert.ok(retired.life, retired.error);
  assert.equal(retired.life.combat!.retiredYear, retired.life.year);
  assert.equal(retired.life.combat!.hallOfFame, true);
  assert.equal(activeCombatCareer(retired.life), undefined);
  assert.ok(combatRecordText(retired.life.combat!).startsWith('12-'));

  // Strict codec round-trip
  const decoded = decodeLife(JSON.stringify(retired.life));
  assert.equal(decoded.combat?.nickname, 'Nightmare');
  assert.equal(decoded.combat?.hallOfFame, true);

  // Tampered codec rejection
  const tampered = JSON.parse(JSON.stringify(retired.life)) as Record<string, unknown>;
  (tampered.combat as Record<string, unknown>).promotion = 'galactic-fake-tier';
  assert.throws(() => decodeLife(JSON.stringify(tampered)));
});
