import assert from 'node:assert/strict';
import { decodeLife } from '../src/database/codec.ts';
import { doctors } from '../src/data/doctors.ts';
import { createLife } from '../src/engine/create.ts';
import { healthcareQuote, startIllness } from '../src/engine/health.ts';
import { caseId, playerPatient } from '../src/engine/healthTypes.ts';
import type { HealthVisit, IllnessId } from '../src/engine/healthTypes.ts';
import { postTransaction } from '../src/engine/journal.ts';
import { advance } from '../src/engine/simulation.ts';
import { newWorld } from '../src/engine/world.ts';
import type { Life } from '../src/engine/types.ts';

const seeds = Number(process.argv[2] ?? 300);
assert.ok(Number.isSafeInteger(seeds) && seeds > 0);

function patient(seed: number, illness: IllnessId, health = 80, cash = 10000) {
  const life = createLife(seed);
  life.character.age = 30;
  life.year += 30;
  life.world = newWorld(seed, life.year, true);
  life.character.attributes.health = health;
  postTransaction(life, 'Scenario savings', cash - life.character.bank, 'other');
  startIllness(life, illness);
  return life;
}

function book(life: Life, visit: HealthVisit) {
  const quote = healthcareQuote(life, visit);
  const next = advance(life, { type: 'healthcare', visit });
  assert.ok(next.life, next.error);
  assert.equal(life.character.bank - next.life.character.bank, quote.fee);
  const id = caseId(life.illnesses[0]!);
  const record = next.life.illnesses.find((item) => caseId(item) === id) ??
    next.life.medical?.resolved?.find((item) => item.id === id)?.case;
  const outcome = record?.history?.at(-1);
  assert.ok(outcome);
  assert.equal(outcome.paid, quote.fee);
  assert.equal(outcome.covered, quote.covered ?? 0);
  if (life.seed % 17 === 1) assert.deepEqual(decodeLife(JSON.stringify(next.life)), next.life);
  return outcome;
}

const outcomes: Record<string, Record<string, number>> = {};
function count(group: string, result: string) {
  const counts = outcomes[group] ??= {};
  counts[result] = (counts[result] ?? 0) + 1;
}

let publicCoverage = 0;
let cashPaid = 0;
for (let seed = 1; seed <= seeds; seed++) {
  const mild = patient(seed, 'cold');
  count('monitor:cold', book(mild, { service: 'monitor', patient: playerPatient }).outcome);
  for (const { id: provider } of doctors) {
    for (const illness of ['cold', 'pneumonia'] as const) {
      const result = book(patient(seed, illness), { service: 'doctor', patient: playerPatient, provider });
      count(`${provider}:${illness}`, result.outcome);
    }
  }
  const urgent = patient(seed, 'pneumonia', 54, 500 + seed % 400);
  const result = book(urgent, { service: 'emergency', patient: playerPatient });
  assert.equal(result.outcome, 'stabilized');
  assert.ok(result.covered > 0);
  count('public-emergency', result.outcome);
  publicCoverage += result.covered;
  cashPaid += result.paid;
}

console.log(JSON.stringify({ seeds, appointments: seeds * 8, outcomes, emergency: { publicCoverage, cashPaid } }, null, 2));
