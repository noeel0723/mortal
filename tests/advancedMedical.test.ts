import assert from 'node:assert/strict';
import test from 'node:test';
import { decodeLife } from '../src/database/codec.ts';
import { advancedOffer, inpatient } from '../src/engine/advancedMedical.ts';
import { recentMedicalLimit } from '../src/engine/advancedMedicalTypes.ts';
import type { MedicalExpense, MedicalVisit } from '../src/engine/advancedMedicalTypes.ts';
import { createLife } from '../src/engine/create.ts';
import { advanceIllnesses, startIllness } from '../src/engine/health.ts';
import { caseId } from '../src/engine/healthTypes.ts';
import { postTransaction } from '../src/engine/journal.ts';
import { medicalEntry } from '../src/engine/medicalFinance.ts';
import { ensureNpc, makeNpc } from '../src/engine/npcs.ts';
import { advance } from '../src/engine/simulation.ts';
import type { Action, Life } from '../src/engine/types.ts';
import { newWorld } from '../src/engine/world.ts';
import { clinicDetails } from '../src/medicalView.ts';

function lifeAt(age = 38, cash = 45000, seed = 4) {
  const life = createLife(seed);
  life.character.age = age;
  life.character.attributes.health = 83;
  life.year += age;
  life.world = newWorld(seed, life.year, true);
  postTransaction(life, 'Starting cash for test', cash - life.character.bank, 'other');
  return life;
}
const reload = (life: Life) => decodeLife(JSON.stringify(life));
function act(life: Life, action: Action) {
  const result = advance(life, action);
  assert.ok(result.life, result.error);
  return result.life;
}
function book(life: Life, visit: MedicalVisit) {
  const quote = advancedOffer(life, visit);
  assert.equal(quote.issue, null);
  const after = act(life, { type: 'medical', visit });
  assert.equal(life.character.bank - after.character.bank, quote.fee);
  return after;
}
function nextMedicalYear(life: Life) {
  life.year++;
  life.character.age++;
  life.world = newWorld(life.seed, life.year, true);
  advanceIllnesses(life);
}
const selfCase = (life: Life) => life.illnesses.find(({ patient }) => patient === 'self')!;

test('referral, ongoing chronic management and yearly follow-up stay linked to the same case', () => {
  const life = lifeAt();
  startIllness(life, 'kidney-disease');
  startIllness(life, 'cold');
  const condition = selfCase(life);
  const id = caseId(condition);
  const specialist = { service: 'specialist', caseId: id } as const;
  assert.match(advancedOffer(life, specialist).issue ?? '', /referral/);
  const referred = act(life, { type: 'healthcare', visit: { service: 'doctor', patient: 'self', caseId: id, provider: 'community' } });
  assert.equal(condition.diagnosis, undefined);
  assert.equal(selfCase(referred).diagnosis, 'under-review');
  const managed = book(reload(referred), specialist);
  assert.equal(selfCase(managed).status, 'managed');
  assert.equal(selfCase(managed).clinical?.plan?.provider, 'renal');
  assert.equal(managed.illnesses.length, 2);
  assert.deepEqual(book(reload(referred), specialist), managed);
  const before = managed.transactions.length;
  nextMedicalYear(managed);
  const current = managed.illnesses.find((item) => caseId(item) === id);
  assert.ok(current);
  assert.equal(current.clinical?.plan?.last, managed.year);
  assert.equal(managed.transactions.slice(before).filter(({ category }) => category === 'medical').length, 1);
  advanceIllnesses(managed);
  assert.equal(managed.transactions.slice(before).filter(({ category }) => category === 'medical').length, 1);
  assert.deepEqual(reload(managed), managed);
  const paused = book(managed, { service: 'plan', caseId: id, change: 'pause' });
  const balance = paused.character.bank;
  nextMedicalYear(paused);
  assert.equal(paused.character.bank, balance);
  assert.equal(selfCase(paused).clinical?.plan?.status, 'paused');
});

test('injury limits physical activity, preserves skill knowledge, and responds to rehabilitation', () => {
  let life = lifeAt(27);
  life = act(life, { type: 'train-skill', skill: 'running', method: 'practice' });
  const knowledge = life.skills.entries.running;
  life.illnesses = [];
  startIllness(life, 'ligament-injury');
  const id = caseId(selfCase(life));
  assert.match(advance(life, { type: 'train-skill', skill: 'running', method: 'practice' }).error ?? '', /current injury/);
  assert.match(advancedOffer(life, { service: 'rehab', caseId: id }).issue ?? '', /assessed injury/);
  const corrected = book(life, { service: 'specialist', caseId: id });
  assert.equal(selfCase(corrected).status, 'recovering');
  assert.deepEqual(corrected.skills.entries.running, knowledge);
  assert.deepEqual(reload(corrected), corrected);
  const rest = act(corrected, { type: 'activity', activity: 'rest' });
  assert.equal(selfCase(rest).clinical?.rest, life.year);
  assert.deepEqual(rest.skills.entries.running, knowledge);
  nextMedicalYear(rest);
  if (rest.illnesses.some((item) => caseId(item) === id)) {
    assert.ok(selfCase(rest).clinical!.progress >= 44);
  }
});

test('short injuries can resolve at rest in the current year with no generic Health gain', () => {
  let count = 0;
  for (let seed = 1; seed <= 36; seed++) {
    const life = lifeAt(31, 10000, seed);
    life.character.attributes.stress = 0;
    startIllness(life, 'muscle-strain');
    const health = life.character.attributes.health;
    const recovered = act(life, { type: 'activity', activity: 'rest' });
    count += Number(recovered.illnesses.length === 0);
    assert.equal(recovered.character.attributes.health, health);
    assert.equal(recovered.year, life.year);
  }
  assert.ok(count > 21);
});

test('clinical assessment spans time and psychiatric treatment stays separate from ordinary stress support', () => {
  const life = lifeAt();
  life.character.attributes.stress = 90;
  const support = act(life, { type: 'healthcare', visit: { service: 'psychiatrist' } });
  assert.equal(support.illnesses.length, 0);
  startIllness(support, 'anxiety');
  const id = caseId(selfCase(support));
  const therapy = { service: 'therapy', caseId: id } as const;
  const medication = { service: 'medication', caseId: id } as const;
  assert.match(advancedOffer(support, medication).issue ?? '', /assessment/);
  const intake = book(support, therapy);
  assert.equal(selfCase(intake).diagnosis, 'under-review');
  assert.match(advancedOffer(intake, therapy).issue ?? '', /after Age Up/);
  nextMedicalYear(intake);
  const diagnosed = book(reload(intake), therapy);
  assert.equal(selfCase(diagnosed).diagnosis, 'diagnosed');
  assert.equal(selfCase(diagnosed).clinical?.plan?.kind, 'therapy');
  assert.match(advancedOffer(diagnosed, medication).issue ?? '', /already been recorded/);
  nextMedicalYear(diagnosed);
  const medicationPlan = book(diagnosed, medication);
  assert.equal(selfCase(medicationPlan).clinical?.plan?.provider, 'psychiatry');
  assert.equal(medicationPlan.character.attributes.health, life.character.attributes.health);
});

test('hospital admission uses public shortfall once, supports safe discharge and stays separate from cosmetics', () => {
  let life = lifeAt(32, 875);
  startIllness(life, 'major-trauma');
  const id = caseId(selfCase(life));
  const admission = { service: 'hospital', caseId: id, step: 'admit' } as const;
  const quote = advancedOffer(life, admission);
  assert.equal(quote.fee, 875);
  assert.ok(quote.payment!.public > 0);
  life = book(life, admission);
  assert.ok(inpatient(selfCase(life)));
  assert.equal(life.character.bank, 0);
  assert.match(advancedOffer(life, admission).issue ?? '', /already admitted/);
  assert.match(advance(life, { type: 'fitness-session', session: 'home' }).error ?? '', /hospital care/);
  assert.match(advancedOffer(life, { ...admission, step: 'discharge' }).issue ?? '', /previous/);
  for (const step of ['treat', 'monitor', 'discharge'] as const) life = book(reload(life), { ...admission, step });
  assert.equal(inpatient(selfCase(life)), false);
  assert.equal(selfCase(life).status, 'recovering');
  assert.equal(life.transactions.filter(({ category }) => category === 'medical').length, 1);
  assert.equal(life.medical?.advanced?.admissions, 1);
  assert.deepEqual(reload(life), life);
});

test('private insurance reconciles premium, deductible, funded care, and lapse without crediting cash', () => {
  const life = lifeAt(46, 20000);
  const joined = book(life, { service: 'coverage', change: 'join', id: 'standard' });
  startIllness(joined, 'heart-disease');
  const specialist = { service: 'specialist', caseId: caseId(selfCase(joined)) } as const;
  const payment = advancedOffer(joined, specialist).payment!;
  assert.equal(payment.deductible, 900);
  assert.ok(payment.insurer > 0);
  const treated = book(joined, specialist);
  const state = treated.medical!.advanced!;
  assert.equal(state.coverage!.deductible, payment.deductible);
  assert.equal(state.coverage!.insurer, payment.insurer);
  assert.equal(state.expenses!.gross, state.expenses!.patient + state.expenses!.public + state.expenses!.insurer);
  assert.equal(state.expenses!.patient, -treated.transactions.filter(({ category }) => category === 'medical').reduce((sum, t) => sum + t.amount, 0));
  postTransaction(treated, 'Financial shock', -treated.character.bank, 'other');
  nextMedicalYear(treated);
  assert.equal(state.coverage!.status, 'lapsed');
  assert.equal(selfCase(treated).clinical?.plan?.status, 'paused');
  assert.equal(treated.character.bank, 0);
  assert.deepEqual(reload(treated), treated);
});

test('Phase 4 public subsidies balance medical expenses and can be recovered from older saves', () => {
  function regionalLife(age: number, cash: number) {
    const life = createLife(4, { firstName: 'Avery', lastName: 'Reed', gender: 'woman', country: 'United States', city: 'New York',
      background: 'middle-income', birthYear: 2000, talent: null });
    life.character.age = age;
    life.year += age;
    life.world = newWorld(life.seed, life.year, true, 'us');
    postTransaction(life, 'Starting cash for test', cash - life.character.bank, 'other');
    return life;
  }
  const balances = ({ gross, patient, public: publicPaid, insurer, family = 0 }: MedicalExpense) =>
    assert.equal(gross, patient + publicPaid + insurer + family);

  let life = book(regionalLife(46, 20000), { service: 'coverage', change: 'join', id: 'standard' });
  startIllness(life, 'heart-disease');
  const specialist = { service: 'specialist', caseId: caseId(selfCase(life)) } as const;
  const specialistQuote = advancedOffer(life, specialist).payment!;
  const consultationSubsidy = Math.round(specialistQuote.gross * .15);
  assert.equal(specialistQuote.public, consultationSubsidy);
  assert.equal(specialistQuote.deductible, 900);
  assert.equal(specialistQuote.insurer, Math.round((specialistQuote.gross - consultationSubsidy - 900) * .60));
  life = book(life, specialist);
  postTransaction(life, 'Financial shock', 100 - life.character.bank, 'other');
  const trauma = startIllness(life, 'major-trauma')!;
  const admission = { service: 'hospital', caseId: caseId(trauma), step: 'admit' } as const;
  const emergency = advancedOffer(life, admission).payment!;
  const emergencySubsidy = Math.round(emergency.gross * .50);
  assert.equal(emergency.patient, 100);
  assert.ok(emergency.public > emergencySubsidy);
  balances(emergency);
  life = book(life, admission);
  const state = life.medical!.advanced!;
  balances(state.expenses!);
  assert.equal(state.expenses!.patient, -life.transactions.filter(({ category }) => category === 'medical')
    .reduce((total, { amount }) => total + amount, 0));
  assert.deepEqual(reload(life), life);

  const old = structuredClone(life);
  const oldState = old.medical!.advanced!;
  oldState.milestones!.find(({ caseId, expense }) => caseId === specialist.caseId && expense)!.expense!.public -= consultationSubsidy;
  oldState.milestones!.find(({ event }) => event === 'admission')!.expense!.public -= emergencySubsidy;
  oldState.expenses!.public -= consultationSubsidy + emergencySubsidy;
  assert.deepEqual(reload(old), life);
  oldState.milestones!.find(({ event }) => event === 'admission')!.expense!.public--;
  assert.throws(() => reload(old), /invalid health/);

  const child = regionalLife(13, 0);
  for (const parent of child.family) {
    const profile = ensureNpc(child, parent);
    Object.assign(profile, { savings: 30_000, income: 20_000, expenses: 18_000, commitments: 0 });
    Object.assign(profile.traits, { empathy: 95, loyalty: 95, materialism: 5 });
  }
  const exam = { service: 'eye-exam' } as const;
  const quote = advancedOffer(child, exam);
  assert.ok(quote.support && 'parent' in quote.support);
  const withSupport = act(child, { type: 'medical', visit: exam });
  const familyState = withSupport.medical!.advanced!;
  balances(familyState.expenses!);
  assert.equal(familyState.expenses!.public, Math.round(quote.payment!.gross * .12));
  assert.equal(familyState.expenses!.family, quote.fee);
  assert.equal(withSupport.social.profiles[quote.support.parent.id]!.savings, 30_000 - quote.fee);
  assert.deepEqual(withSupport.transactions, child.transactions);
  const archived = structuredClone(withSupport);
  archived.medical!.advanced!.expenses!.public = 0;
  for (let i = 0; i < recentMedicalLimit; i++) medicalEntry(archived, { patient: 'self', event: 'support', detail: 'Follow-up recorded.' });
  assert.deepEqual(reload(archived).medical!.advanced!.expenses, familyState.expenses);
});

test('preventive screening detects only its matching conditions and reproductive care leaves birth scheduled', () => {
  const life = lifeAt(47);
  startIllness(life, 'hypertension');
  startIllness(life, 'cavity');
  startIllness(life, 'cataract');
  const screened = book(life, { service: 'dental-exam' });
  assert.deepEqual(screened.illnesses.map(({ diagnosis }) => diagnosis), [undefined, 'diagnosed', undefined]);
  assert.equal(screened.character.attributes.health, life.character.attributes.health);
  assert.match(advancedOffer(screened, { service: 'dental-exam' }).issue ?? '', /completed/);
  const corrected = book(screened, { service: 'eye-exam' });
  assert.deepEqual(corrected.illnesses.map(({ diagnosis }) => diagnosis), [undefined, 'diagnosed', 'diagnosed']);
  assert.deepEqual(reload(corrected), corrected);
  const parent = lifeAt(27);
  parent.character.gender = 'woman';
  parent.social.pregnancies = [{ mother: 'self', father: parent.family[0]!.id, dueYear: parent.year + 1 }];
  const followUp = book(parent, { service: 'prenatal' });
  assert.deepEqual(followUp.social.pregnancies, parent.social.pregnancies);
  assert.match(advancedOffer(followUp, { service: 'prenatal' }).issue ?? '', /already/);
});

test('NPC care draws on their savings and undisclosed cases never appear in the player-facing clinic', () => {
  const life = lifeAt();
  const parent = life.family[0]!;
  const stranger = makeNpc(life, 'npc-unshared-case-test', 37, 'Acquaintance');
  life.social.people.push(stranger);
  ensureNpc(life, stranger);
  const profile = ensureNpc(life, parent);
  profile.savings = 12000;
  startIllness(life, 'major-trauma', parent);
  startIllness(life, 'depression', stranger);
  assert.equal(clinicDetails(life, 'conditions').cases.length, 1);
  assert.equal(clinicDetails(life, 'mental-clinic').cases.length, 0);
  assert.ok(!clinicDetails(life, 'history').rows.some(({ value }) => value.includes(stranger.name)));
  const cash = life.character.bank;
  nextMedicalYear(life);
  const trauma = life.illnesses.find(({ patient }) => patient === parent.id)!;
  assert.equal(trauma.clinical?.hospital?.stage, 'admitted');
  assert.ok(profile.savings < 12000);
  assert.equal(life.character.bank, cash);
  assert.ok(!life.notices.some(({ title }) => title.includes(stranger.name)));
  assert.deepEqual(reload(life), life);
});

test('death closes current care while prior save formats retain original cases without invented events', () => {
  const legacy = lifeAt();
  legacy.illnesses = [{ patient: 'self', illness: 'flu', level: 'moderate', started: legacy.year }];
  assert.deepEqual(reload(legacy), legacy);
  const life = lifeAt(114);
  startIllness(life, 'major-trauma');
  const id = caseId(selfCase(life));
  const admitted = book(life, { service: 'hospital', caseId: id, step: 'admit' });
  const aged = act(admitted, { type: 'age' });
  assert.ok(aged.character.causeOfDeath);
  assert.equal(aged.illnesses.filter(({ patient }) => patient === 'self').length, 0);
  const archived = aged.medical?.resolved?.find((item) => item.id === id);
  assert.equal(archived?.case.clinical?.hospital?.stage, 'closed');
  assert.deepEqual(reload(aged), aged);
  const invalid = reload(admitted);
  invalid.illnesses[0]!.clinical!.hospital!.admitted = invalid.year + 1;
  assert.throws(() => reload(invalid), /invalid health/);
});

test('recurrent conditions preserve case identity through remission and reappearance', () => {
  let recurrence = false;
  for (let seed = 1; seed <= 50 && !recurrence; seed++) {
    const life = lifeAt(46, 30000, seed);
    startIllness(life, 'chronic-migraine');
    const original = selfCase(life);
    original.diagnosis = 'diagnosed';
    original.clinical!.progress = 100;
    const id = caseId(original);
    nextMedicalYear(life);
    assert.equal(original.status, 'remission');
    assert.equal(caseId(original), id);
    const restored = reload(life);
    nextMedicalYear(restored);
    const retained = restored.illnesses.find((item) => caseId(item) === id);
    assert.ok(retained);
    if (retained.status === 'recurrent') {
      recurrence = true;
      assert.equal(retained.clinical?.episodes, 1);
      assert.ok(restored.medical?.advanced?.milestones?.some((event) => event.caseId === id && event.event === 'recurrence'));
    }
  }
  assert.ok(recurrence);
});

test('a documented clinical complication can determine mortality and medical fees are never duplicated', () => {
  let fatal: Life | undefined;
  for (let seed = 1; seed <= 70 && !fatal; seed++) {
    const life = lifeAt(38, 12000, seed);
    startIllness(life, 'heart-disease');
    const caseRecord = selfCase(life);
    caseRecord.level = 'severe';
    caseRecord.diagnosis = 'diagnosed';
    life.character.attributes.health = 2;
    const aged = act(life, { type: 'age' });
    if (aged.character.causeOfDeath === 'Heart disease') {
      fatal = aged;
      assert.ok(aged.medical?.advanced?.milestones?.some((event) => event.caseId === caseId(caseRecord) && event.event === 'death'));
      assert.ok(aged.medical?.resolved?.some((event) => event.id === caseId(caseRecord)));
      assert.equal(aged.transactions.filter(({ category }) => category === 'medical').length, 0);
    }
  }
  assert.ok(fatal);
  assert.deepEqual(reload(fatal), fatal);
});
