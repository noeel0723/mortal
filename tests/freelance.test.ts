import assert from 'node:assert/strict';
import { test } from 'node:test';
import { freelanceGigFor } from '../src/data/freelanceGigs.ts';
import { countryOf } from '../src/data/geography.ts';
import { decodeLife } from '../src/database/codec.ts';
import { createLife } from '../src/engine/create.ts';
import { periodIncome } from '../src/engine/finance.ts';
import { freelanceHours, freelanceRates } from '../src/engine/freelance.ts';
import { advance } from '../src/engine/simulation.ts';
import { newWorld } from '../src/engine/world.ts';

const dogWalker = freelanceGigFor('dog-walker')!;

function fixture(age: number) {
  const life = createLife(12);
  life.character.age = age;
  life.year += age;
  for (const person of [...life.family, ...life.social.people]) person.age += age;
  life.notices = [];
  life.world = newWorld(life.seed, life.year, true, countryOf(life.character.city));
  return life;
}

test('a booked gig pays the posted local hourly rate, persists its receipt, and contributes to annual taxable earnings', () => {
  const life = fixture(13);
  const rate = freelanceRates(life, dogWalker)[0]!;
  const action = { type: 'post-freelance-ad', gig: 'dog-walker', rate } as const;
  assert.match(advance(life, { ...action, rate: rate + 1 }).error ?? '', /hourly rates/);
  const result = advance(life, action);
  assert.ok(result.life, result.error);
  const saved = decodeLife(JSON.stringify(result.life));
  const amount = dogWalker.hours * rate;
  assert.equal(saved.character.bank, life.character.bank + amount);
  assert.deepEqual(saved.transactions.at(-1)?.detail, { kind: 'freelance', gig: dogWalker.id, hours: dogWalker.hours, hourlyRate: rate });
  assert.equal(saved.journal.at(-1)?.changes.bank, amount);
  assert.equal(freelanceHours(saved), dogWalker.hours);
  assert.equal(periodIncome(saved.transactions).earnings, amount);
  assert.match(advance(saved, action).error ?? '', /already advertised/);

  const aged = advance(saved, { type: 'age' });
  assert.ok(aged.life, aged.error);
  assert.equal(aged.life.finance.lastSettledYear, aged.life.year);
  assert.equal(aged.life.wealth.pension.credits.length, 0);
  assert.equal(aged.life.transactions.filter(({ category }) => category === 'freelance-income').length, 1);
  assert.doesNotThrow(() => decodeLife(JSON.stringify(aged.life)));
});

test('gig ads enforce minimum age and a shared annual limit', () => {
  const tooYoung = fixture(12);
  const rate = freelanceRates(tooYoung, dogWalker)[0]!;
  assert.match(advance(tooYoung, { type: 'post-freelance-ad', gig: dogWalker.id, rate }).error ?? '', /age 13/);
  let life = fixture(25);
  for (const id of ['dog-walker', 'pet-sitter', 'lawn-mowing'] as const) {
    const gig = freelanceGigFor(id)!;
    const result = advance(life, { type: 'post-freelance-ad', gig: id, rate: freelanceRates(life, gig)[0]! });
    assert.ok(result.life, result.error);
    life = result.life;
  }
  const tutor = freelanceGigFor('tutor')!;
  assert.match(advance(life, { type: 'post-freelance-ad', gig: tutor.id, rate: freelanceRates(life, tutor)[0]! }).error ?? '', /three ads/);
  assert.equal(life.career.current, null);
});
