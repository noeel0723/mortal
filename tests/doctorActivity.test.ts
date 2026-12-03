import assert from 'node:assert/strict';
import test from 'node:test';
import { decodeLife } from '../src/database/codec.ts';
import { advancedOffer } from '../src/engine/advancedMedical.ts';
import { createLife } from '../src/engine/create.ts';
import { healthcareQuote, startIllness } from '../src/engine/health.ts';
import { caseId, illnesses } from '../src/engine/healthTypes.ts';
import type { IllnessId } from '../src/engine/healthTypes.ts';
import { postTransaction } from '../src/engine/journal.ts';
import { ensureNpc } from '../src/engine/npcs.ts';
import { advance } from '../src/engine/simulation.ts';
import { newWorld } from '../src/engine/world.ts';
import { doctorAppointments, doctorCases, doctorRoute, doctorServiceIds, medicalResultRows, primaryCareService } from '../web/doctorCare.ts';

function fixture(age: number, balance = 0) {
  const life = createLife(17);
  life.character.age = age;
  life.year += age;
  life.world = newWorld(life.seed, life.year, true);
  life.notices = [];
  if (balance !== life.character.bank) postTransaction(life, 'Test balance', balance - life.character.bank, 'other');
  return life;
}

test('the four Doctor services give every existing illness an actionable initial care route', () => {
  assert.deepEqual(doctorServiceIds, ['doctor', 'emergency', 'optometrist', 'psychiatrist']);
  for (const illness of Object.keys(illnesses) as IllnessId[]) {
    const life = fixture(45, 50_000);
    const item = startIllness(life, illness, undefined, undefined, false)!;
    const before = JSON.stringify(life);
    const service = primaryCareService(item);
    const view = doctorAppointments(life, service, 'self', caseId(item));
    assert.equal(view.current, item);
    assert.ok(view.appointments.some(({ issue }) => !issue), `${illness}: ${JSON.stringify(view.appointments)}`);
    assert.equal(JSON.stringify(life), before);
  }
});

test('Doctor appointment scoping only exposes known contacts and their disclosed cases', () => {
  const life = fixture(28, 30_000);
  const parent = life.family[0]!;
  const selfCase = startIllness(life, 'vision-limitation', undefined, undefined, false)!;
  const theirCase = startIllness(life, 'cold', parent, undefined, false)!;
  assert.equal(doctorAppointments(life, 'doctor').current, undefined);
  assert.equal(doctorAppointments(life, 'optometrist').current, selfCase);
  const view = doctorAppointments(life, 'doctor', parent.id);
  assert.equal(view.current, theirCase);
  assert.ok(view.appointments.every(({ action }) => action.type === 'healthcare' && 'patient' in action.visit && action.visit.patient === parent.id));
  assert.deepEqual(doctorCases(life, 'unknown-contact'), []);
  delete theirCase.disclosed;
  assert.deepEqual(doctorCases(life, parent.id), []);
  assert.equal(doctorAppointments(life, 'doctor', parent.id).appointments.length, 0);
  assert.deepEqual(doctorRoute(`class-person~${parent.id}~faculty`), {
    returnPage: 'class-person', returnDetail: `${parent.id}~faculty`, patient: parent.id, initialService: undefined,
  });
});

test('healthy checkup and urgent childhood treatment keep public coverage and persistent state', () => {
  const healthy = fixture(8);
  const [checkup] = doctorAppointments(healthy, 'doctor').appointments;
  assert.ok(checkup && !checkup.issue && checkup.coverage?.includes('Public'));
  const examined = advance(healthy, checkup.action).life!;
  assert.ok(examined);
  assert.deepEqual(examined.illnesses, []);
  assert.ok(medicalResultRows(examined, examined.notices.at(-1)!.entry).some(({ label, value }) => label === 'Amount paid' && value === '$0.00'));
  assert.ok(doctorAppointments(examined, 'doctor').appointments[0]?.issue);

  const infant = fixture(0);
  infant.character.attributes.health = 56;
  const urgent = startIllness(infant, 'pneumonia', undefined, undefined, false)!;
  assert.equal(primaryCareService(urgent), 'emergency');
  const [appointment] = doctorAppointments(infant, 'emergency').appointments;
  assert.ok(appointment && !appointment.issue && appointment.coverage?.includes('Public'));
  const treated = advance(infant, appointment.action).life!;
  const entry = treated.notices.at(-1)!.entry;
  assert.deepEqual(medicalResultRows(treated, entry), [{ label: 'Diagnosis', value: 'Pneumonia' }, { label: 'Amount paid', value: '$0.00' }]);
  assert.equal(treated.character.bank, 0);
  assert.equal(treated.illnesses[0]?.status, 'stabilized');
  assert.deepEqual(doctorAppointments(treated, 'emergency').appointments, []);
  assert.deepEqual(medicalResultRows(decodeLife(JSON.stringify(treated)), entry), medicalResultRows(treated, entry));
});

function setParentBudget(life: ReturnType<typeof fixture>, savings: number, willing = true) {
  for (const parent of life.family) {
    const profile = ensureNpc(life, parent);
    Object.assign(profile, { savings, income: 20_000, expenses: 18_000, commitments: 0 });
    Object.assign(profile.traits, willing ? { empathy: 95, loyalty: 95, materialism: 5 } :
      { empathy: 5, loyalty: 5, materialism: 95 });
  }
}

test('a willing parent pays the full routine optometry fee once and the expense survives reload', () => {
  const life = fixture(13);
  setParentBudget(life, 30_000);
  const visit = { service: 'eye-exam' } as const;
  const action = { type: 'medical', visit } as const;
  const before = JSON.stringify(life);
  const quote = advancedOffer(life, visit);
  assert.ok(quote.support && 'parent' in quote.support);
  const parent = quote.support.parent.id;
  assert.ok(quote.fee > 0);
  assert.equal(JSON.stringify(life), before);
  const result = advance(life, action);
  assert.ok(result.life, result.error);
  const saved = decodeLife(JSON.stringify(result.life));
  assert.equal(saved.social.profiles[parent]!.savings, 30_000 - quote.fee);
  assert.equal(life.social.profiles[parent]!.savings, 30_000);
  assert.equal(saved.character.bank, 0);
  assert.deepEqual(saved.transactions, life.transactions);
  assert.deepEqual(saved.medical?.advanced?.expenses, { gross: quote.fee, patient: 0, public: 0, insurer: 0, family: quote.fee });
  assert.ok(medicalResultRows(saved, saved.notices.at(-1)!.entry).some(({ label }) => label === 'Paid by a parent'));
  assert.match(advance(saved, action).error ?? '', /already completed/i);
});

test('financial and personality refusals preserve the case, household funds and treatment eligibility', () => {
  const life = fixture(13);
  const visit = { service: 'dental-exam' } as const;
  const action = { type: 'medical', visit } as const;
  for (const [savings, willing, expected] of [[0, true, /cannot afford/], [30_000, false, /decided not to pay/]] as const) {
    setParentBudget(life, savings, willing);
    const before = JSON.stringify(life);
    assert.match(advance(life, action).error ?? '', expected);
    assert.match(advance(decodeLife(before), action).error ?? '', expected);
    assert.equal(JSON.stringify(life), before);
  }
  setParentBudget(life, 30_000);
  const ageRestricted = fixture(5);
  setParentBudget(ageRestricted, 30_000);
  assert.match(advancedOffer(ageRestricted, visit).issue ?? '', /age 6/);
  assert.equal(advancedOffer(fixture(18), visit).support, undefined);
  postTransaction(life, 'Saved allowance', 30_000, 'other');
  const selfPaid = advance(life, action).life!;
  assert.ok(selfPaid.character.bank < life.character.bank);
  assert.deepEqual(selfPaid.social.profiles, life.social.profiles);
});

test('parents cover eligible private medical appointments while community care stays public', () => {
  const life = fixture(12);
  setParentBudget(life, 25_000);
  const item = startIllness(life, 'cold', undefined, undefined, false)!;
  const visit = { service: 'doctor', patient: 'self', provider: 'experienced', caseId: caseId(item) } as const;
  const coverage = healthcareQuote(life, { ...visit, provider: 'community' });
  assert.equal(coverage.fee, 0);
  assert.ok(coverage.covered && !coverage.support);
  const quote = healthcareQuote(life, visit);
  assert.ok(quote.support && 'parent' in quote.support);
  const treated = advance(life, { type: 'healthcare', visit }).life!;
  assert.equal(treated.social.profiles[quote.support.parent.id]!.savings, 25_000 - quote.fee);
  assert.equal(treated.medical?.advanced?.expenses?.family, quote.fee);
  assert.deepEqual(treated.transactions, life.transactions);
});
