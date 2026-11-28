import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { eventById } from '../src/data/events.ts';
import { clinicalDefinition } from '../src/data/medicalCatalog.ts';
import { decodeLife } from '../src/database/codec.ts';
import { advancedOffer, performMedical } from '../src/engine/advancedMedical.ts';
import type { MedicalVisit } from '../src/engine/advancedMedicalTypes.ts';
import { vacancies, workHours } from '../src/engine/career.ts';
import { jobById } from '../src/data/jobs.ts';
import { createLife } from '../src/engine/create.ts';
import { caseId, playerPatient } from '../src/engine/healthTypes.ts';
import { healthcareQuote, visitHealthcare } from '../src/engine/health.ts';
import { postTransaction } from '../src/engine/journal.ts';
import { allContacts } from '../src/engine/npcs.ts';
import { advance, maxAge } from '../src/engine/simulation.ts';
import type { Action, Life } from '../src/engine/types.ts';

const count = Number(process.argv[2] ?? 200);
assert.ok(Number.isSafeInteger(count) && count > 0);
const strategies = ['preventive', 'minimal', 'hardship', 'managed', 'intensive-training', 'healthy-aging', 'high-occupational-stress',
  'irregular-recovery', 'insured', 'caregiving'] as const;
type Strategy = typeof strategies[number];

function attempt(life: Life, action: Action) { return advance(life, action).life ?? life; }

function visit(life: Life, action: MedicalVisit) {
  const quote = advancedOffer(life, action);
  if (quote.issue) return;
  const bank = life.character.bank;
  assert.equal(performMedical(life, action), null);
  assert.equal(bank - life.character.bank, quote.fee);
}

function dailyChoices(life: Life, how: Strategy) {
  const { age } = life.character;
  if (age === 18) {
    if (how !== 'hardship') postTransaction(life, 'Benchmark healthcare savings', 22000, 'other');
    else postTransaction(life, 'Benchmark financial hardship', -life.character.bank, 'other');
    if (how === 'healthy-aging' || how === 'irregular-recovery') {
      life = attempt(life, { type: 'lifestyle-routine', habit: 'sleep', choice: how === 'healthy-aging' ? 'consistent' : 'irregular' });
    }
    if (how === 'healthy-aging') life = attempt(life, { type: 'lifestyle-routine', habit: 'nutrition', choice: 'balanced' });
  }
  if (age >= 18 && age % 3 === 0 && how !== 'hardship') postTransaction(life, 'Benchmark recurring household contribution', 6400, 'other');
  if (how === 'high-occupational-stress' && age >= 18 && age < 64) {
    if (!life.career.current) {
      const job = vacancies(life).find(({ job: item }) => item.id === 'cashier');
      if (job) {
        life = attempt(life, { type: 'apply-job', vacancy: job.id });
        life = attempt(life, { type: 'accept-job', vacancy: job.id });
      }
    }
    const current = life.career.current;
    if (current) {
      life = attempt(life, { type: 'work-hours', hours: workHours(jobById.get(current.jobId)!).at(-1)! });
      life = attempt(life, { type: 'work-harder' });
    }
  }
  if (age >= 12 && age < 70 && (how === 'intensive-training' || how === 'healthy-aging' || how === 'irregular-recovery')) {
    const sessions = how === 'intensive-training' ? 5 : how === 'irregular-recovery' ? 3 : 2;
    for (let i = 0; i < sessions; i++) life = attempt(life, { type: 'fitness-session', session: how === 'healthy-aging' ? 'home' : i % 2 ? 'cardio' : 'strength' });
  }
  if (how === 'healthy-aging' && age >= 18) {
    life = attempt(life, { type: 'lifestyle', activity: 'balanced-meal' });
    life = attempt(life, { type: 'activity', activity: 'rest' });
  }
  if (how === 'insured' && age >= 18 && life.medical?.advanced?.coverage?.status !== 'active') {
    visit(life, { service: 'coverage', change: 'join', id: 'standard' });
  }
  if ((how === 'preventive' || how === 'insured') && age >= 6 && age % 3 === 0) {
    visit(life, { service: 'checkup' });
    if (age % 6 === 0) visit(life, { service: 'respiratory-vaccine' });
    if (age % 9 === 0) {
      visit(life, { service: 'eye-exam' });
      visit(life, { service: 'dental-exam' });
      visit(life, { service: 'cardiometabolic' });
    }
  }
  for (const item of [...life.illnesses]) {
    const definition = clinicalDefinition(item.illness);
    const id = caseId(item);
    const self = item.patient === playerPatient;
    if (how === 'caregiving' && !self && item.disclosed) visit(life, { service: 'caregiving', caseId: id });
    if (!self) continue;
    const manages = how === 'managed' || how === 'insured' || how === 'preventive' || how === 'caregiving';
    if (definition?.hospital && (item.urgent || manages && item.level === 'severe')) {
      if (!item.clinical?.hospital) visit(life, { service: 'hospital', caseId: id, step: 'admit' });
      if (item.clinical?.hospital?.stage === 'admitted') visit(life, { service: 'hospital', caseId: id, step: 'treat' });
      if (item.clinical?.hospital?.stage === 'treated') visit(life, { service: 'hospital', caseId: id, step: 'monitor' });
      if (item.clinical?.hospital?.stage === 'monitoring') visit(life, { service: 'hospital', caseId: id, step: 'discharge' });
    } else if (item.urgent && how !== 'minimal') {
      const care = { service: 'emergency', patient: item.patient, caseId: id } as const;
      if (!healthcareQuote(life, care).issue) assert.equal(visitHealthcare(life, care), null);
    }
    if (!manages || !definition || !life.illnesses.includes(item) || item.clinical?.plan?.status === 'active') continue;
    if (definition.kind === 'mental') visit(life, { service: 'therapy', caseId: id });
    else if (definition.referral && item.clinical?.referred === undefined && item.diagnosis !== 'diagnosed') {
      const gp = { service: 'doctor', provider: 'community', caseId: id, patient: item.patient } as const;
      if (!healthcareQuote(life, gp).issue) assert.equal(visitHealthcare(life, gp), null);
    } else visit(life, { service: 'specialist', caseId: id });
  }
  return life;
}

function distribution(data: number[]) {
  if (!data.length) return null;
  data.sort((a, b) => a - b);
  const sample = (q: number) => +data[Math.floor((data.length - 1) * q)]!.toFixed(3);
  return { median: sample(.5), p90: sample(.90), max: sample(1) };
}

const started = performance.now();
const results = Object.fromEntries(strategies.map((how) => {
  const deaths: number[] = [], milliseconds: number[] = [], saveSizes: number[] = [], medicalSizes: number[] = [], paid: number[] = [];
  const diagnoses: Record<string, number> = {}, incidence: Record<string, number> = {};
  const causes: Record<string, number> = {}, milestones: Record<string, number> = {}, incidenceByAge: Record<string, number> = {};
  const patientYearsByAge: Record<string, number> = {};
  const patients = { player: 0, npc: 0 };
  let simultaneous = 0, peakPeople = 0, managed = 0, injuries = 0, privatePaid = 0, publicPaid = 0, ageUps = 0;
  const ages = [25, 45, 65, 85];
  const survivors = Object.fromEntries(ages.map((age) => [age, 0]));
  const ageSaves = Object.fromEntries(ages.map((age) => [age, { overall: [] as number[], medical: [] as number[] }]));
  const ageBand = (age: number) => age < 18 ? '0–17' : age < 40 ? '18–39' : age < 65 ? '40–64' : '65+';
  for (let seed = 1; seed <= count; seed++) {
    let life = createLife(seed);
    let seenEvents = 0;
    const seenCases = new Set<string>();
    function collect() {
      const state = life.medical?.advanced;
      const entries = [...(state?.recent ?? []), ...(state?.milestones ?? [])].filter(({ id }) => id > seenEvents).sort((a, b) => a.id - b.id);
      for (const event of entries) {
        milestones[event.event] = (milestones[event.event] ?? 0) + 1;
        if (event.event === 'diagnosis' && event.condition) diagnoses[event.condition] = (diagnoses[event.condition] ?? 0) + 1;
        seenEvents = event.id;
      }
      for (const item of life.illnesses) {
        const id = caseId(item);
        if (seenCases.has(id)) continue;
        seenCases.add(id);
        incidence[item.illness] = (incidence[item.illness] ?? 0) + 1;
        const isPlayer = item.patient === playerPatient;
        patients[isPlayer ? 'player' : 'npc']++;
        injuries += Number(clinicalDefinition(item.illness)?.kind === 'injury');
        if (isPlayer) {
          const band = ageBand(life.character.age);
          incidenceByAge[band] = (incidenceByAge[band] ?? 0) + 1;
        }
      }
    }
    for (let year = 0; year <= maxAge && !life.character.causeOfDeath; year++) {
      if (life.pending) {
        const event = eventById.get(life.pending);
        assert.ok(event?.choices?.length, `No choice for ${life.pending}`);
        life = attempt(life, { type: 'choose', event: event.id, choice: event.choices.at(-1)!.id });
        assert.equal(life.pending, null);
      }
      life.notices = [];
      life = dailyChoices(life, how);
      collect();
      const active = life.illnesses.filter((item) => item.patient === playerPatient);
      simultaneous = Math.max(simultaneous, active.length);
      managed += active.filter((item) => item.clinical?.plan?.status === 'active').length;
      const age = life.character.age;
      const band = ageBand(age);
      patientYearsByAge[band] = (patientYearsByAge[band] ?? 0) + 1;
      if (ages.includes(age)) {
        survivors[age] = (survivors[age] ?? 0) + 1;
        ageSaves[age]!.overall.push(Buffer.byteLength(JSON.stringify(life)));
        ageSaves[age]!.medical.push(Buffer.byteLength(JSON.stringify(life.medical ?? {})));
      }
      if (age >= 45 && age % 5 === 0) peakPeople = Math.max(peakPeople, allContacts(life).length);
      const tick = performance.now();
      const grown = advance(life, { type: 'age' });
      const duration = performance.now() - tick;
      if (age >= 49) milliseconds.push(duration);
      assert.ok(grown.life, grown.error);
      life = grown.life;
      ageUps++;
      collect();
    }
    const { character, medical } = life;
    assert.ok(character.causeOfDeath);
    assert.equal(character.bank, life.transactions.reduce((sum, item) => sum + item.amount, 0));
    const json = JSON.stringify(life);
    if (seed % 25 === 1) assert.deepEqual(decodeLife(json), life);
    const expense = medical?.advanced?.expenses;
    if (expense) assert.equal(expense.gross, expense.patient + expense.public + expense.insurer);
    publicPaid += expense?.public ?? 0;
    privatePaid += expense?.insurer ?? 0;
    paid.push(expense?.patient ?? 0);
    deaths.push(character.age);
    causes[character.causeOfDeath] = (causes[character.causeOfDeath] ?? 0) + 1;
    saveSizes.push(Buffer.byteLength(json));
    medicalSizes.push(Buffer.byteLength(JSON.stringify(medical ?? {})));
  }
  return [how, { lives: count, ageUps, deaths: distribution(deaths), survivors, causes, cases: patients, incidence, incidenceByAge,
    patientYearsByAge, simultaneous,
    injuries, milestones, diagnoses, managedPatientYears: managed, costsCents: distribution(paid), publicPaid, privatePaid, medicalDebt: 0,
    ageUpMs50Plus: distribution(milliseconds), saveBytes: distribution(saveSizes), medicalBytes: distribution(medicalSizes), peakPeople,
    saveBytesByAge: Object.fromEntries(ages.map((age) => [age, { overall: distribution(ageSaves[age]!.overall),
      medical: distribution(ageSaves[age]!.medical) }])) }];
}));
console.log(JSON.stringify({ lives: count * strategies.length, seconds: +( (performance.now() - started) / 1000).toFixed(2), results }, null, 2));
