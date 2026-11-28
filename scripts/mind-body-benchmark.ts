import assert from 'node:assert/strict';
import { eventById } from '../src/data/events.ts';
import { createLife } from '../src/engine/create.ts';
import { advance, maxAge } from '../src/engine/simulation.ts';
import type { Action, Life } from '../src/engine/types.ts';

const seeds = Number(process.argv[2] ?? 60);
assert.ok(Number.isSafeInteger(seeds) && seeds > 0);
const routines = { inactive: 0, regular: 2, repeated: 8, 'lower-health-repeated': 8 } as const;
const physicalActivities: Action[] = [{ type: 'activity', activity: 'walk' },
  { type: 'lifestyle', activity: 'exercise' }, { type: 'lifestyle', activity: 'balanced-meal' }];

function resolve(life: Life) {
  while (life.pending) {
    const event = eventById.get(life.pending);
    const choice = event?.choices?.at(-1);
    assert.ok(event && choice, `No benchmark choice for ${life.pending}`);
    const result = advance(life, { type: 'choose', event: event.id, choice: choice.id });
    assert.ok(result.life, result.error);
    life = result.life;
  }
  return life.notices.length ? { ...life, notices: [] } : life;
}

function mean(values: number[]) {
  return values.length ? Number((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(2)) : null;
}

const results = Object.entries(routines).map(([routine, attempts]) => {
  const deathAges: number[] = [];
  const observedHealth: Record<number, number[]> = { 40: [], 60: [], 75: [], 90: [] };
  const actionGains: number[] = [];
  let maxActionGain = 0;
  let olderYearsAtMaxHealth = 0;
  let olderYears = 0;
  for (let seed = 1; seed <= seeds; seed++) {
    let life = createLife(seed);
    for (let turn = 0; !life.character.causeOfDeath && turn <= maxAge; turn++) {
      life = resolve(life);
      const { age, attributes } = life.character;
      if (routine === 'lower-health-repeated' && age === 30) attributes.health = Math.min(attributes.health, 50);
      if (age >= 18) {
        const before = attributes.health;
        for (let i = 0; i < attempts; i++) for (const action of physicalActivities) life = advance(life, action).life ?? life;
        const gain = life.character.attributes.health - before;
        actionGains.push(gain);
        maxActionGain = Math.max(maxActionGain, gain);
      }
      const health = life.character.attributes.health;
      observedHealth[age]?.push(health);
      if (age >= 65) {
        olderYears++;
        olderYearsAtMaxHealth += Number(health === 100);
      }
      const result = advance(life, { type: 'age' });
      assert.ok(result.life, result.error);
      life = result.life;
    }
    assert.ok(life.character.causeOfDeath, `Seed ${seed} exceeded the benchmark turn limit.`);
    deathAges.push(life.character.age);
  }
  return [routine, { meanDeathAge: mean(deathAges), meanDirectHealthGainPerAdultYear: mean(actionGains), maxDirectHealthGainPerYear: maxActionGain,
    olderYearsAtMaxHealth, olderYears, healthAtAge: Object.fromEntries(Object.entries(observedHealth)
      .map(([age, health]) => [age, { mean: mean(health), survivors: health.length }])) }];
});
console.log(JSON.stringify({ seedsPerRoutine: seeds, results: Object.fromEntries(results) }, null, 2));
