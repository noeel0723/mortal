import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { decodeLife } from '../src/database/codec.ts';
import { mostSevereIllness } from '../src/engine/healthTypes.ts';
import { eventById } from '../src/data/events.ts';
import { vacancies, workHours } from '../src/engine/career.ts';
import { jobById } from '../src/data/jobs.ts';
import { createLife } from '../src/engine/create.ts';
import { postTransaction } from '../src/engine/journal.ts';
import { conditioning } from '../src/engine/lifestyleState.ts';
import { advance, maxAge } from '../src/engine/simulation.ts';
import type { Action, Life } from '../src/engine/types.ts';

const seeds = Number(process.argv[2] ?? 200);
assert.ok(Number.isSafeInteger(seeds) && seeds > 0);
const strategies = ['sedentary', 'moderate', 'consistent-exercise', 'intensive', 'balanced-nutrition', 'irregular-sleep',
  'high-stress-career', 'family-oriented', 'financially-constrained', 'healthy-aging'] as const;
type Strategy = typeof strategies[number];
const started = performance.now();

function act(life: Life, action: Action) { return advance(life, action).life ?? life; }

function resolve(life: Life) {
  if (life.pending) {
    const event = eventById.get(life.pending);
    const choice = event?.choices?.at(-1);
    assert.ok(event && choice, `No choice for ${life.pending}`);
    life = act(life, { type: 'choose', event: event.id, choice: choice.id });
    assert.equal(life.pending, null);
  }
  return life.notices.length ? { ...life, notices: [] } : life;
}

function routine(life: Life, strategy: Strategy) {
  const { age } = life.character;
  if (age === 18) {
    if (strategy === 'healthy-aging' || strategy === 'balanced-nutrition' || strategy === 'family-oriented') {
      life = act(life, { type: 'lifestyle-routine', habit: 'nutrition', choice: strategy === 'family-oriented' ? 'home-cooked' : 'balanced' });
    }
    if (strategy === 'healthy-aging' || strategy === 'irregular-sleep' || strategy === 'high-stress-career') {
      life = act(life, { type: 'lifestyle-routine', habit: 'sleep', choice: strategy === 'irregular-sleep' ? 'irregular' : 'consistent' });
    }
    if (strategy === 'moderate' || strategy === 'consistent-exercise' || strategy === 'intensive' || strategy === 'healthy-aging') {
      life = act(life, { type: 'lifestyle-routine', habit: 'physical', choice: strategy === 'intensive' ? 'intensive' : strategy === 'moderate' ? 'gentle' : 'regular' });
    }
    if (strategy === 'healthy-aging' || strategy === 'family-oriented') life = act(life, { type: 'lifestyle-routine', habit: 'coping', choice: 'mindfulness' });
    if (strategy === 'financially-constrained') {
      life = act(life, { type: 'lifestyle-routine', habit: 'nutrition', choice: 'convenience' });
      postTransaction(life, 'Benchmark financial shock', -life.character.bank, 'other');
    }
  }
  if (age < 18) return life;
  if (strategy === 'high-stress-career' || strategy === 'intensive') {
    if (!life.career.current && age < 62) {
      const job = vacancies(life).find(({ job: item }) => item.id === 'cashier');
      if (job) {
        life = act(life, { type: 'apply-job', vacancy: job.id });
        life = act(life, { type: 'accept-job', vacancy: job.id });
      }
    }
    if (strategy === 'high-stress-career' && life.career.current) {
      const longest = workHours(jobById.get(life.career.current.jobId)!).at(-1)!;
      life = act(life, { type: 'work-hours', hours: longest });
      life = act(life, { type: 'work-harder' });
    }
  }
  if (strategy === 'intensive' && age < 64 && life.character.bank >= 1400 && life.lifestyle?.gym?.status !== 'active') {
    life = act(life, { type: 'gym', change: 'join', provider: 'community' });
    if (life.lifestyle?.gym && !life.lifestyle.gym.auto) life = act(life, { type: 'gym', change: 'toggle' });
  }
  if (strategy === 'moderate' || strategy === 'healthy-aging') life = act(life, { type: 'activity', activity: 'walk' });
  const training = strategy === 'intensive' ? 5 : strategy === 'consistent-exercise' || strategy === 'healthy-aging' ? 2 : 0;
  for (let i = 0; i < training; i++) life = act(life, { type: 'fitness-session', session: age >= 68 ? 'yoga' : i % 2 ? 'cardio' : strategy === 'intensive' ? 'strength' : 'home' });
  if (strategy === 'balanced-nutrition' || strategy === 'healthy-aging') for (let i = 0; i < 2; i++) life = act(life, { type: 'lifestyle', activity: 'balanced-meal' });
  if (strategy === 'family-oriented') {
    const parent = life.family.find((person) => person.alive && person.city === life.character.city);
    if (parent) life = act(life, { type: 'lifestyle-together', activity: age % 2 ? 'walk' : 'meal', person: parent.id });
  }
  return life;
}

function distribution(samples: number[]) {
  if (!samples.length) return null;
  samples.sort((a, b) => a - b);
  return { p10: samples[Math.floor((samples.length - 1) * .1)], median: samples[Math.floor((samples.length - 1) * .5)],
    p90: samples[Math.floor((samples.length - 1) * .9)], mean: Number((samples.reduce((sum, value) => sum + value, 0) / samples.length).toFixed(2)) };
}

const results = Object.fromEntries(strategies.map((strategy) => {
  const deaths: number[] = [], expenses: number[] = [], timings: number[] = [], bytes: number[] = [], overhead: number[] = [];
  const byAge = Object.fromEntries([25, 45, 65, 75, 90].map((age) => [age, { health: [], conditioning: [], stress: [], happiness: [],
    sleep: [], nutrition: [], consistency: [], illness: 0 }])) as Record<number, { health: number[]; conditioning: number[]; stress: number[];
    happiness: number[]; sleep: number[]; nutrition: number[]; consistency: number[]; illness: number }>;
  let illnessYears = 0, severeYears = 0;
  for (let seed = 1; seed <= seeds; seed++) {
    let life = createLife(seed);
    for (let year = 0; !life.character.causeOfDeath && year <= maxAge; year++) {
      life = routine(resolve(life), strategy);
      const state = life.lifestyle;
      const sample = byAge[life.character.age];
      const condition = mostSevereIllness(life.illnesses);
      illnessYears += Number(!!condition);
      severeYears += Number(condition?.level === 'severe');
      if (sample && state) {
        const { health, stress, happiness } = life.character.attributes;
        sample.health.push(health);
        sample.stress.push(stress);
        sample.happiness.push(happiness);
        sample.conditioning.push(conditioning(state));
        sample.sleep.push(state.sleep);
        sample.nutrition.push(state.nutrition);
        const habits = Object.values(state.habits);
        sample.consistency.push(habits.length ? Math.round(habits.reduce((sum, habit) => sum + habit.consistency, 0) / habits.length) : 0);
        sample.illness += Number(!!condition);
      }
      const start = performance.now();
      const result = advance(life, { type: 'age' });
      assert.ok(result.life, result.error);
      if (result.life.character.age >= 50) timings.push(performance.now() - start);
      life = result.life;
    }
    assert.ok(life.character.causeOfDeath);
    assert.equal(life.character.bank, life.transactions.reduce((sum, transaction) => sum + transaction.amount, 0));
    const json = JSON.stringify(life);
    if (seed % 17 === 1) assert.deepEqual(decodeLife(json), life);
    deaths.push(life.character.age);
    bytes.push(Buffer.byteLength(json));
    overhead.push(Buffer.byteLength(JSON.stringify(life.lifestyle)));
    expenses.push(-life.transactions.filter(({ category }) => category === 'leisure').reduce((sum, { amount }) => sum + amount, 0));
  }
  return [strategy, { mortality: distribution(deaths), ageUpMs50Plus: distribution(timings), saveBytes: distribution(bytes), lifestyleBytes: distribution(overhead),
    optionalExpensesCents: distribution(expenses), illnessYears, severeYears, byAge: Object.fromEntries(Object.entries(byAge).map(([age, sample]) => [age, {
      survivors: sample.health.length, health: distribution(sample.health), conditioning: distribution(sample.conditioning), stress: distribution(sample.stress),
      happiness: distribution(sample.happiness), sleep: distribution(sample.sleep), nutrition: distribution(sample.nutrition), consistency: distribution(sample.consistency),
      illness: sample.illness }])) }];
}));
console.log(JSON.stringify({ lives: seeds * strategies.length, seedsPerStrategy: seeds, elapsedSeconds: (performance.now() - started) / 1000, results }, null, 2));
