import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cinemaOptions, mindAndBodyActivities } from '../src/activityView.ts';
import { decodeLife } from '../src/database/codec.ts';
import { advanceAcademics } from '../src/engine/academics.ts';
import { vacancies } from '../src/engine/career.ts';
import { createLife } from '../src/engine/create.ts';
import { postTransaction } from '../src/engine/journal.ts';
import { localExpense } from '../src/engine/pricing.ts';
import { seededRandom } from '../src/engine/random.ts';
import { openConcern, stateFor } from '../src/engine/relationships.ts';
import { advance, maxAge } from '../src/engine/simulation.ts';
import { trainingUsed } from '../src/engine/skills.ts';
import type { Action, Life } from '../src/engine/types.ts';
import { cinemaFilms, cinemaQuote, recoverAnnualStress } from '../src/engine/wellbeing.ts';
import { newWorld } from '../src/engine/world.ts';
import { money } from '../src/i18n/en.ts';

const walk = { type: 'activity', activity: 'walk' } as const;
const rest = { type: 'activity', activity: 'rest' } as const;
const exercise = { type: 'lifestyle', activity: 'exercise' } as const;
const meal = { type: 'lifestyle', activity: 'balanced-meal' } as const;
const meditate = { type: 'lifestyle', activity: 'meditate' } as const;
const park = { type: 'lifestyle', activity: 'park' } as const;
const film = { type: 'lifestyle', activity: 'movie', film: 'documentary' } as const;

function atAge(age: number, seed = 4) {
  const life = createLife(seed);
  life.character.age = age;
  life.year += age;
  life.world = newWorld(life.seed, life.year, true);
  for (const person of [...life.family, ...life.social.people]) person.age = Math.min(person.age + age, maxAge);
  Object.assign(life.character.attributes, { health: 70, athleticism: 64, happiness: 55, stress: 55 });
  return life;
}

function apply(life: Life, action: Action) {
  const result = advance(life, action);
  assert.ok(result.life, result.error);
  return result.life;
}

test('configured walks validate pace and duration and share the existing annual walk count', () => {
  const life = atAge(35);
  const easy: Action = { type: 'walk-session', plan: { pace: 'Easy', minutes: 15 } };
  const brisk: Action = { type: 'walk-session', plan: { pace: 'Brisk', minutes: 45 } };
  const short = apply(life, easy);
  const long = apply(life, brisk);
  assert.ok(long.character.attributes.stress < short.character.attributes.stress);
  assert.match(long.journal.at(-1)?.text ?? '', /45-minute walk at a brisk pace/);
  const repeated = apply(decodeLife(JSON.stringify(long)), walk);
  assert.equal(repeated.usedActions.filter((action) => action === 'repeat:walk').length, 2);
  assert.match(advance(atAge(11), brisk).error ?? '', /30 minutes or less/);
  assert.match(advance(life, { ...easy, plan: { ...easy.plan, minutes: 0 as 15 } }).error ?? '', /valid pace and duration/);
});

test('children unlock wellbeing activities at their established ages and exercise gently', () => {
  assert.match(advance(atAge(3), walk).error ?? '', /age 4/);
  assert.match(advance(atAge(4), park).error ?? '', /age 5/);
  assert.match(advance(atAge(5), meal).error ?? '', /age 6/);
  assert.match(advance(atAge(7), exercise).error ?? '', /age 8/);
  assert.match(advance(atAge(7), film).error ?? '', /age 8/);
  const young = atAge(8);
  const exercised = apply(young, exercise);
  assert.match(exercised.journal.at(-1)?.text ?? '', /gentle/);
  assert.equal(exercised.character.attributes.health, young.character.attributes.health);
  const elder = atAge(80);
  assert.match(mindAndBodyActivities(elder).find(({ label }) => label === 'Exercise')?.detail ?? '', /gentle/);
});

test('severe illness restricts exertion, moderate illness permits gentle exercise and rest never treats symptoms', () => {
  const life = atAge(35);
  life.illnesses = [{ patient: 'self', illness: 'flu', level: 'severe', started: life.year }];
  assert.match(advance(life, exercise).error ?? '', /severe illness/);
  assert.match(advance(life, walk).error ?? '', /until your illness improves/);
  const rested = apply(life, rest);
  assert.match(rested.journal.at(-1)?.text ?? '', /symptoms/);
  assert.deepEqual(rested.illnesses, life.illnesses);
  assert.equal(rested.character.attributes.health, life.character.attributes.health);
  life.illnesses[0]!.level = 'moderate';
  const gentle = apply(life, exercise);
  assert.match(gentle.journal.at(-1)?.text ?? '', /gentle/);
  assert.deepEqual(gentle.illnesses, life.illnesses);
  assert.equal(gentle.character.attributes.athleticism, life.character.attributes.athleticism);
});

test('stress relief acknowledges its context while preserving job, course, grief and conflict records', () => {
  const school = atAge(15);
  advanceAcademics(school, seededRandom(school.seed));
  school.academic.enrollment!.stress = 70;
  const schoolRest = apply(school, rest);
  assert.match(schoolRest.journal.at(-1)?.text ?? '', /coursework/);
  assert.equal(schoolRest.academic.enrollment?.stress, 70);

  const adult = atAge(30);
  Object.assign(adult.character.attributes, { discipline: 95, charisma: 95 });
  const vacancy = vacancies(adult).find(({ job }) => job.id === 'cashier')!;
  const applied = apply(adult, { type: 'apply-job', vacancy: vacancy.id });
  const employed = apply(applied, { type: 'accept-job', vacancy: vacancy.id });
  employed.career.current!.stress = 76;
  const workRest = apply(employed, rest);
  assert.match(workRest.journal.at(-1)?.text ?? '', /work messages/);
  assert.equal(workRest.career.current?.stress, 76);
  const id = adult.family[0]!.id;
  openConcern(employed, id, 'argument', 55);
  stateFor(employed, id).grief = { since: employed.year, intensity: 80 };
  const calmer = apply(employed, meditate);
  assert.ok(calmer.character.attributes.stress < employed.character.attributes.stress);
  assert.deepEqual(calmer.social.relationships, employed.social.relationships);
  assert.equal(calmer.career.current?.stress, 76);
  const stress = calmer.character.attributes.stress;
  recoverAnnualStress(calmer);
  assert.equal(calmer.character.attributes.stress, stress - 1, 'only the strongest contextual pressure carries over');
});

test('after meaningful rest tapers to zero, feedback and dispatch leave the save untouched', () => {
  const life = atAge(35);
  life.character.attributes.stress = 6;
  const first = apply(life, rest);
  const second = apply(first, rest);
  assert.ok(Math.abs(first.journal.at(-1)?.changes.stress ?? 0) > Math.abs(second.journal.at(-1)?.changes.stress ?? 0));
  const settled = apply(second, rest);
  assert.equal(settled.character.attributes.stress, 0);
  const control = mindAndBodyActivities(settled).find(({ label }) => label === 'Rest');
  assert.match(control?.issue ?? '', /already rested/);
  const saved = JSON.stringify(settled);
  assert.match(advance(settled, rest).error ?? '', /already rested/);
  assert.equal(JSON.stringify(settled), saved);
});

test('cinema quotes use local prices and a confirmed film is charged once, including when disappointing', () => {
  const fixture = atAge(28);
  const price = localExpense(fixture.world, fixture.character.city, cinemaFilms.documentary.base);
  assert.equal(cinemaQuote(fixture, film.film), price);
  fixture.character.bank = 0;
  fixture.transactions = [];
  const ticket = cinemaOptions(fixture)[0]!;
  assert.match(ticket.issue ?? '', /need \$/);
  assert.ok(ticket.action.type === 'lifestyle' && ticket.action.activity === 'movie' && ticket.action.film &&
    ticket.detail?.includes(money(cinemaQuote(fixture, ticket.action.film))));
  assert.match(advance(fixture, film).error ?? '', /need \$/);
  assert.equal(fixture.transactions.length, 0);
  postTransaction(fixture, 'Ticket savings', price, 'other');
  const outcomes = new Set<number>();
  for (let seed = 1; seed <= 80; seed++) {
    const life = { ...fixture, seed };
    const seen = apply(life, film);
    assert.equal(seen.character.bank, 0);
    assert.equal(seen.transactions.filter(({ category }) => category === 'leisure').length, 1);
    assert.equal(seen.transactions.at(-1)?.amount, -price);
    outcomes.add(Math.sign(seen.notices.at(-1)!.meter!.change));
  }
  assert.deepEqual([...outcomes].sort(), [-1, 0, 1]);
});

test('exercise uses training history without adding skill gains and park visits do not create contacts', () => {
  let life = atAge(26);
  life.character.attributes.stress = 30;
  life = apply(life, { type: 'train-skill', skill: 'running', method: 'practice' });
  const training = life.skills.entries;
  const moved = apply(life, exercise);
  assert.deepEqual(moved.skills.entries, training);
  assert.equal(trainingUsed(moved), 1);
  assert.equal(moved.character.attributes.athleticism, life.character.attributes.athleticism);
  const outside = apply(moved, park);
  assert.deepEqual(outside.social, moved.social);
  assert.equal(outside.character.attributes.health, moved.character.attributes.health);
});

test('walking and exercise share one health point, meals are free, and a new nutrition routine mildly buffers a future loss', () => {
  const adult = atAge(35);
  let routine = adult;
  for (let repeat = 0; repeat < 8; repeat++) for (const action of [walk, exercise, meal]) routine = advance(routine, action).life ?? routine;
  assert.ok(routine.character.attributes.health <= adult.character.attributes.health + 1);
  assert.deepEqual(routine.transactions, adult.transactions);
  const older = atAge(65);
  for (let state = 1; ; state++) if (seededRandom(state).integer(-4, -1) <= -2) { older.random = state; break; }
  const nourished = apply(apply(older, meal), meal);
  assert.equal(nourished.character.attributes.health, older.character.attributes.health);
  assert.equal(nourished.notices.at(-1)?.meter?.value, 100);
  assert.deepEqual(nourished, decodeLife(JSON.stringify(nourished)));
  const legacy = { ...older, skills: { ...older.skills, annual: { ...older.skills.annual, lifestyle: { 'balanced-meal': 2 } } } };
  assert.deepEqual(decodeLife(JSON.stringify(legacy)), legacy);
  const aged = apply(older, { type: 'age' });
  assert.equal(apply(nourished, { type: 'age' }).character.attributes.health, aged.character.attributes.health + 1);
  assert.equal(apply(legacy, { type: 'age' }).character.attributes.health, aged.character.attributes.health);
});
