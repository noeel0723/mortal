import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { decodeLife } from '../src/database/codec.ts';
import { eventById } from '../src/data/events.ts';
import { createLife } from '../src/engine/create.ts';
import { postTransaction } from '../src/engine/journal.ts';
import { styleQuote } from '../src/engine/personalStyle.ts';
import type { StyleAction } from '../src/engine/personalStyle.ts';
import { advance, maxAge } from '../src/engine/simulation.ts';
import type { Action, Life } from '../src/engine/types.ts';

const seeds = Number(process.argv[2] ?? 30);
assert.ok(Number.isSafeInteger(seeds) && seeds > 0);
const strategies = ['basic', 'consistent care', 'limited funds', 'paid style'] as const;
const habits = ['hygiene', 'grooming', 'skin', 'hair', 'oral'] as const;

function act(life: Life, action: Action) {
  const result = advance(life, action);
  assert.ok(result.life, result.error);
  return result.life;
}

function resolve(life: Life) {
  if (life.pending) {
    const event = eventById.get(life.pending);
    const choice = event?.choices?.at(-1);
    assert.ok(event && choice, `No choice for ${life.pending}`);
    life = act(life, { type: 'choose', event: event.id, choice: choice.id });
  }
  return { ...life, notices: [] };
}

function statistic(samples: number[]) {
  samples.sort((a, b) => a - b);
  const percentile = (q: number) => Number((samples[Math.floor((samples.length - 1) * q)] ?? 0).toFixed(2));
  return { median: percentile(.5), p95: percentile(.95), max: percentile(1) };
}

const results = strategies.map((strategy) => {
  const timings: number[] = [], savedBytes: number[] = [], styleBytes: number[] = [], expenses: number[] = [];
  let successfulPurchases = 0, rejectedDuplicates = 0, rejectedUnaffordable = 0;
  for (let seed = 1; seed <= seeds; seed++) {
    let life = createLife(seed);
    let paid = 0;
    function purchase(action: StyleAction) {
      const quote = styleQuote(life, action);
      if (quote.issue) return false;
      const bank = life.character.bank;
      const looks = life.character.attributes.looks;
      life = act(life, action);
      assert.equal(life.character.bank, bank - quote.fee);
      assert.equal(life.character.attributes.looks, looks);
      assert.ok(advance(life, action).error);
      successfulPurchases++;
      rejectedDuplicates++;
      paid += quote.fee;
      return true;
    }

    while (!life.character.causeOfDeath && life.character.age < maxAge) {
      life = resolve(life);
      const { age } = life.character;
      if (age === 8 && strategy !== 'basic') {
        for (const habit of habits) life = act(life, { type: 'personal-style', change: 'routine', habit, option: 1 });
      }
      if (age === 18 && strategy === 'limited funds') {
        postTransaction(life, 'Benchmark financial shock', -life.character.bank, 'other');
        assert.match(advance(life, { type: 'personal-style', change: 'buy', item: 'harbor-suit' }).error ?? '', /balance/);
        rejectedUnaffordable++;
      }
      if (age === 18 && strategy === 'paid style') {
        postTransaction(life, 'Benchmark funds', 24000, 'other');
        if (purchase({ type: 'personal-style', change: 'buy', item: 'harbor-suit' })) {
          life = act(life, { type: 'personal-style', change: 'wear', slot: 'outfit', item: 'harbor-suit' });
        }
        purchase({ type: 'personal-style', change: 'tattoo', design: 'sprig' });
      }
      if (strategy === 'paid style' && age >= 20 && age % 4 === 0) {
        purchase({ type: 'personal-style', change: 'salon', service: 'haircut', provider: age % 8 === 0 ? 'studio' : 'corner',
          option: age % 8 === 0 ? 'Side Part' : 'Wavy Hair' });
        purchase({ type: 'personal-style', change: 'salon', service: 'treatment', provider: 'studio' });
      }
      const start = performance.now();
      life = act(life, { type: 'age' });
      timings.push(performance.now() - start);
    }
    assert.ok(life.character.causeOfDeath, `Seed ${seed} reached the age limit alive`);
    assert.equal(life.character.bank, life.transactions.reduce((sum, { amount }) => sum + amount, 0));
    const json = JSON.stringify(life);
    assert.deepEqual(decodeLife(json), life);
    savedBytes.push(Buffer.byteLength(json));
    styleBytes.push(Buffer.byteLength(JSON.stringify(life.personalCare?.style ?? {})));
    expenses.push(paid);
  }
  return {
    strategy, years: timings.length, ageUpMs: statistic(timings), saveBytes: statistic(savedBytes),
    styleBytes: statistic(styleBytes), cosmeticCents: statistic(expenses), successfulPurchases, rejectedDuplicates, rejectedUnaffordable,
  };
});

console.log(JSON.stringify({ lives: seeds * strategies.length, results }, null, 2));
