import assert from 'node:assert/strict';
import test from 'node:test';
import { decodeLife } from '../src/database/codec.ts';
import { createLife } from '../src/engine/create.ts';
import { startIllness } from '../src/engine/health.ts';
import { caseId, illnesses } from '../src/engine/healthTypes.ts';
import type { IllnessId } from '../src/engine/healthTypes.ts';
import { postTransaction } from '../src/engine/journal.ts';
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
