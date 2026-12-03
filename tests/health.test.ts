import { newWorld } from '../src/engine/world.ts';
import assert from 'node:assert/strict';
import test from 'node:test';
import { withoutInitialAncestorLinks } from '../scripts/fixtures/legacy-family.ts';
import { decodeLife } from '../src/database/codec.ts';
import { accessoryIssue, hasVisionPrescription } from '../src/engine/appearance.ts';
import { createLife } from '../src/engine/create.ts';
import { advanceIllnesses, activeIllness, healthcareQuote, startIllness } from '../src/engine/health.ts';
import { caseId, playerPatient } from '../src/engine/healthTypes.ts';
import { advanceReproductiveHealth, pregnancyFactor, reproductiveSummary } from '../src/engine/reproductiveHealth.ts';
import { postTransaction } from '../src/engine/journal.ts';
import { ensureNpc, npcProfile } from '../src/engine/npcs.ts';
import { localExpense } from '../src/engine/pricing.ts';
import { stateFor } from '../src/engine/relationships.ts';
import { createSchoolClass } from '../src/engine/school.ts';
import { advance } from '../src/engine/simulation.ts';
import type { Action, Life } from '../src/engine/types.ts';
import { eventPopup } from '../src/eventView.ts';
import { carePatients, careSelection, profileHealthRows } from '../src/healthView.ts';

const communityVisit = (patient = playerPatient) => ({ service: 'doctor', patient, provider: 'community' } as const);

function apply(life: Life, action: Action) {
  const result = advance(life, action);
  assert.ok(result.life, result.error);
  return result.life;
}

function atAge(age: number) {
  const life = createLife(4);
  life.character.age = age;
  life.year += age;
  life.world = newWorld(life.seed, life.year, true);
  return life;
}

test('Doctors screen before treating, cure chlamydia, and keep managed chronic hepatitis B in the save', () => {
  const life = atAge(28);
  postTransaction(life, 'Savings', 14000, 'other');
  life.reproductive = { self: { cases: { chlamydia: { year: life.year - 1 }, hepatitisB: { year: life.year - 2, chronic: true } } } };
  const treatment = { service: 'sti-treatment' } as const;
  assert.deepEqual(reproductiveSummary(life), []);
  assert.match(healthcareQuote(life, treatment).issue ?? '', /diagnosed/);
  assert.match(healthcareQuote(atAge(17), { service: 'sti-screening' }).issue ?? '', /age 18/);
  const screened = apply(decodeLife(JSON.stringify(life)), { type: 'healthcare', visit: { service: 'sti-screening' } });
  assert.match(screened.journal.at(-1)?.text ?? '', /Chlamydia and Hepatitis B/);
  assert.equal(life.reproductive.self?.cases.chlamydia?.diagnosed, undefined);
  const treated = apply(screened, { type: 'healthcare', visit: treatment });
  assert.equal(treated.reproductive?.self?.cases.chlamydia, undefined);
  assert.ok(treated.reproductive?.self?.cases.hepatitisB?.managed);
  assert.equal(screened.reproductive?.self?.cases.hepatitisB?.managed, undefined);
  assert.equal(treated.transactions.at(-1)?.amount, -healthcareQuote(screened, treatment).fee);
  assert.equal(treated.transactions.at(-1)?.category, 'medical');
  assert.deepEqual(reproductiveSummary(treated), [{ label: 'Hepatitis B', value: 'Chronic · in care' }]);
  assert.deepEqual(treated.medical?.reproductiveVisits?.map(({ cases }) => cases), [
    [`self:chlamydia:${life.year - 1}`, `self:hepatitisB:${life.year - 2}`],
    [`self:chlamydia:${life.year - 1}`, `self:hepatitisB:${life.year - 2}`],
  ]);
  assert.deepEqual(decodeLife(JSON.stringify(treated)), treated);
  assert.throws(() => decodeLife(JSON.stringify({ ...treated, reproductive: { self: { cases: { hepatitisB: { year: treated.year, managed: true } } } } })),
    /invalid health or event data/);
});

test('vaccination and birth control are distinct and recent hepatitis B resolves or becomes chronic after aging', () => {
  const life = atAge(29);
  life.character.gender = 'woman';
  postTransaction(life, 'Savings', 18000, 'other');
  const vaccine = { service: 'sti-prevention' } as const;
  const birthControl = { service: 'birth-control' } as const;
  const vaccinated = apply(life, { type: 'healthcare', visit: vaccine });
  assert.equal(pregnancyFactor(vaccinated, 'self', false), 1);
  assert.match(healthcareQuote(vaccinated, vaccine).issue ?? '', /already on record/);
  const plan = apply(vaccinated, { type: 'healthcare', visit: birthControl });
  assert.ok(plan.reproductive?.self?.vaccinated);
  assert.equal(pregnancyFactor(plan, 'self', false), .08);
  assert.match(healthcareQuote(plan, birthControl).issue ?? '', /active/);
  const aged = apply(plan, { type: 'age' });
  assert.equal(pregnancyFactor(aged, 'self', false), 1);
  assert.ok(aged.reproductive?.self?.vaccinated);

  const courses = new Set<string>();
  for (let seed = 1; seed <= 120 && courses.size < 2; seed++) {
    const course = atAge(30);
    course.seed = seed;
    course.reproductive = { self: { cases: { hepatitisB: { year: course.year - 1, diagnosed: true } } } };
    advanceReproductiveHealth(course);
    if (course.reproductive.self?.cases.hepatitisB?.chronic) courses.add('chronic');
    if (course.reproductive.self?.hepatitisBImmunity) courses.add('cleared');
    assert.deepEqual(decodeLife(JSON.stringify(course)), course);
  }
  assert.deepEqual(courses, new Set(['chronic', 'cleared']));
});

test('simultaneous cases stay private until assessed and only the selected case is charged and treated', () => {
  const life = atAge(30);
  life.character.city = 'Northwick';
  postTransaction(life, 'Gift', 9000, 'other');
  startIllness(life, 'cold');
  startIllness(life, 'cold');
  startIllness(life, 'migraine');
  startIllness(life, 'eye-strain');
  startIllness(life, 'bronchitis');
  assert.equal(life.illnesses.length, 3);
  assert.equal(activeIllness(life)?.illness, 'migraine');
  assert.equal(carePatients(life, 'doctor').length, 2);
  assert.match(profileHealthRows(life)[0]!.value, /runny nose/i);
  assert.doesNotMatch(life.journal.at(-1)!.text, /eye strain/i);
  assert.match(healthcareQuote(life, communityVisit()).issue ?? '', /choose an available medical case/i);
  const [cold, migraine, eye] = life.illnesses;
  const visit = { ...communityVisit(), caseId: caseId(migraine!) };
  const selection = careSelection(life, { service: 'doctor', caseId: caseId(migraine!) })!;
  assert.equal(selection.patient?.caseId, visit.caseId);
  assert.deepEqual(selection.options[0]?.visit, visit);
  const fee = healthcareQuote(life, visit).fee;
  assert.equal(fee, localExpense(life.world, 'Northwick', 750));
  const treated = apply(life, { type: 'healthcare', visit });
  assert.equal(treated.character.bank, life.character.bank - fee);
  assert.equal(treated.transactions.at(-1)?.amount, -fee);
  assert.equal(treated.transactions.at(-1)?.category, 'medical');
  assert.equal(treated.random, life.random);
  assert.deepEqual(treated.illnesses.find((item) => caseId(item) === caseId(cold!)), cold);
  assert.deepEqual(treated.illnesses.find((item) => caseId(item) === caseId(eye!)), eye);
  const assessed = treated.illnesses.find((item) => caseId(item) === visit.caseId) ??
    treated.medical?.resolved?.find(({ id }) => id === visit.caseId)?.case;
  assert.equal(assessed?.diagnosis, 'diagnosed');
  assert.equal(assessed?.history?.at(-1)?.paid, fee);
  assert.equal(migraine?.diagnosis, undefined);
  assert.deepEqual(decodeLife(JSON.stringify(treated)), treated);
});

test('patient permission, proximity and actual cash determine accompaniment while private cases stay hidden', () => {
  const life = atAge(27);
  const parent = life.family[0]!;
  life.schoolContacts = createSchoolClass(life, 'high');
  const [friend, privateContact] = life.schoolContacts.filter(({ role }) => role === 'Classmate');
  assert.ok(friend && privateContact);
  friend.friend = true;
  friend.bond.trust = 60;
  privateContact.friend = true;
  privateContact.bond.trust = 30;
  startIllness(life, 'cold', parent);
  startIllness(life, 'cold', friend);
  startIllness(life, 'pneumonia', privateContact);
  assert.deepEqual(carePatients(life, 'doctor').map(({ id }) => id), [parent.id, friend.id]);
  assert.deepEqual(profileHealthRows(life, privateContact.id), []);
  assert.ok(life.notices.every(({ title }) => !title.includes(privateContact.name)));
  assert.ok(healthcareQuote(life, communityVisit(privateContact.id)).issue);
  assert.match(healthcareQuote(life, communityVisit(parent.id)).issue ?? '', /balance/);
  postTransaction(life, 'Gift', 2000, 'other');
  friend.bond.resentment = 80;
  assert.match(healthcareQuote(life, communityVisit(friend.id)).issue ?? '', /own care/);
  parent.city = parent.city === 'Northwick' ? 'Bellmere' : 'Northwick';
  assert.match(healthcareQuote(life, communityVisit(parent.id)).issue ?? '', /same city/);
  parent.city = life.character.city;
  assert.equal(healthcareQuote(life, communityVisit(parent.id)).issue, null);
  assert.ok(apply(life, { type: 'healthcare', visit: communityVisit(parent.id) }).character.bank < life.character.bank);
  const minor = atAge(16);
  startIllness(minor, 'cold');
  startIllness(minor, 'cold', minor.family[0]);
  assert.equal(healthcareQuote(minor, communityVisit()).fee, 0);
  assert.match(healthcareQuote(minor, communityVisit(minor.family[0]!.id)).issue ?? '', /age 18/);
});

test('most acute cases resolve within the year and observation does not add a second diagnosis', () => {
  let recovered = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const life = atAge(29);
    life.seed = seed;
    startIllness(life, 'cold');
    const original = life.illnesses[0]!;
    const monitored = apply(life, { type: 'healthcare', visit: { service: 'monitor', patient: playerPatient, caseId: caseId(original) } });
    assert.equal(monitored.year, life.year);
    assert.equal(monitored.character.bank, life.character.bank);
    const archived = monitored.medical?.resolved?.at(-1)?.case;
    if (archived) {
      recovered++;
      assert.equal(archived.diagnosis, undefined);
      assert.match(monitored.journal.at(-1)!.text, /later that year/);
    } else {
      assert.match(healthcareQuote(monitored, { service: 'monitor', patient: playerPatient }).issue ?? '', /already monitored/);
      assert.ok(carePatients(monitored, 'doctor').length);
    }
    const aged = apply(monitored, { type: 'age' });
    assert.ok(!aged.illnesses.some((item) => caseId(item) === caseId(original)) || !archived);
    const before = JSON.stringify(aged);
    advanceIllnesses(aged);
    assert.equal(JSON.stringify(aged), before);
  }
  assert.ok(recovered >= 32 && recovered < 40, `Same-year recoveries: ${recovered}`);
});

test('NPC healthcare uses patient savings independently and applies public support only to the urgent shortfall', () => {
  const life = atAge(32);
  const parent = life.family[0]!;
  parent.health = 48;
  ensureNpc(life, parent).savings = 1800;
  startIllness(life, 'pneumonia', parent);
  const condition = activeIllness(life, parent.id)!;
  assert.ok(condition.urgent);
  const price = localExpense(life.world, parent.city, 3600);
  life.year++;
  life.character.age++;
  advanceIllnesses(life, false);
  assert.equal(condition.status, 'stabilized');
  assert.deepEqual(condition.history?.at(-1), {
    year: life.year, kind: 'emergency', outcome: 'stabilized', paid: 1800, covered: price - 1800, payer: 'patient',
  });
  assert.equal(npcProfile(life, parent).savings, 0);
  assert.equal(life.character.bank, 0);
  assert.deepEqual(life.transactions, []);
});

test('doctor fit and seeded variation can favor a lower-cost visit and follow-ups cannot restore unlimited health', () => {
  let cheaperWins = false;
  const outcomes = new Set<string>();
  for (let seed = 1; seed <= 60; seed++) {
    const life = atAge(30);
    life.seed = seed;
    postTransaction(life, 'Savings', 10000, 'other');
    startIllness(life, 'pneumonia');
    const regular = communityVisit();
    const expensive = { ...regular, provider: 'specialist' } as const;
    assert.ok(healthcareQuote(life, expensive).fee > healthcareQuote(life, regular).fee);
    const low = apply(life, { type: 'healthcare', visit: regular });
    const high = apply(decodeLife(JSON.stringify(life)), { type: 'healthcare', visit: expensive });
    const lowOutcome = activeIllness(low)?.history?.at(-1)?.outcome;
    const highOutcome = activeIllness(high)?.history?.at(-1)?.outcome;
    assert.ok(lowOutcome && highOutcome);
    outcomes.add(lowOutcome);
    if (lowOutcome === 'partial' && highOutcome !== 'partial') cheaperWins = true;
    assert.equal(low.character.attributes.health, life.character.attributes.health);
    if (lowOutcome === 'follow-up' || lowOutcome === 'unchanged') assert.match(healthcareQuote(low, regular).issue ?? '', /after Age Up/);
    if (lowOutcome === 'assessment') assert.equal(healthcareQuote(low, regular).issue, null);
  }
  assert.ok(cheaperWins);
  assert.ok(outcomes.has('assessment') && outcomes.has('partial') && outcomes.has('follow-up'));
});

test('emergency stabilization uses cash plus public coverage once and offers follow-up', () => {
  const life = atAge(27);
  const emergency = { service: 'emergency', patient: playerPatient } as const;
  startIllness(life, 'pneumonia');
  assert.ok(healthcareQuote(life, emergency).issue);
  life.illnesses = [];
  life.character.attributes.health = 48;
  startIllness(life, 'pneumonia');
  postTransaction(life, 'Savings', 1200, 'other');
  const quote = healthcareQuote(life, emergency);
  assert.equal(quote.fee, 1200);
  assert.equal(quote.covered, localExpense(life.world, life.character.city, 3600) - 1200);
  const stabilized = apply(life, { type: 'healthcare', visit: emergency });
  assert.equal(activeIllness(stabilized)?.status, 'stabilized');
  assert.equal(stabilized.transactions.at(-1)?.amount, -quote.fee);
  assert.equal(stabilized.character.attributes.health, life.character.attributes.health);
  assert.equal(stabilized.character.bank, 0);
  assert.ok(healthcareQuote(stabilized, emergency).issue);
  assert.equal(carePatients(stabilized, 'doctor').length, 1);
  assert.deepEqual(decodeLife(JSON.stringify(stabilized)), stabilized);
});

test('eye care separates temporary symptoms from a persistent prescription and cosmetic accessories', () => {
  const life = atAge(27);
  postTransaction(life, 'Gift', 4000, 'other');
  startIllness(life, 'eye-strain');
  startIllness(life, 'vision-limitation');
  const [strain, vision] = life.illnesses;
  const optometrist = { service: 'optometrist', patient: playerPatient, caseId: caseId(vision!) } as const;
  const prescription = { hat: 'None', glasses: 'Prescription Frames' } as const;
  assert.match(accessoryIssue(life, prescription) ?? '', /prescription/);
  const cosmetic = apply(life, { type: 'change-accessories', choices: { hat: 'None', glasses: 'Aviators' } });
  assert.equal(hasVisionPrescription(cosmetic), false);
  const diagnosed = apply(cosmetic, { type: 'healthcare', visit: optometrist });
  assert.equal(diagnosed.illnesses[1]?.diagnosis, 'diagnosed');
  assert.equal(hasVisionPrescription(diagnosed), false);
  const corrected = apply(diagnosed, { type: 'healthcare', visit: optometrist });
  assert.equal(hasVisionPrescription(corrected), true);
  assert.match(healthcareQuote(corrected, optometrist).issue ?? '', /up to date/);
  const glasses = apply(corrected, { type: 'change-accessories', choices: prescription });
  const rested = apply(glasses, { type: 'healthcare', visit: { ...optometrist, caseId: caseId(strain!) } });
  assert.deepEqual(rested.illnesses.map(({ illness }) => illness), ['vision-limitation']);
  assert.equal(rested.character.appearance.accessories?.glasses, 'Prescription Frames');
  assert.deepEqual(decodeLife(JSON.stringify(rested)), rested);
});

test('psychiatry supports grief at low stress and follows up without resetting unrelated grief or health', () => {
  const life = atAge(27);
  Object.assign(life.character.attributes, { stress: 4, happiness: 67, health: 75 });
  postTransaction(life, 'Savings', 2000, 'other');
  const [first, second] = life.family;
  const bereaved = stateFor(life, first!.id);
  bereaved.grief = { since: life.year, intensity: 34 };
  stateFor(life, second!.id).grief = { since: life.year, intensity: 19 };
  const visit = { service: 'psychiatrist' } as const;
  const session = apply(life, { type: 'healthcare', visit });
  assert.equal(session.social.relationships[first!.id]?.grief?.intensity, 27);
  assert.equal(session.social.relationships[second!.id]?.grief?.intensity, 19);
  assert.equal(session.character.attributes.health, life.character.attributes.health);
  assert.match(healthcareQuote(session, visit).issue ?? '', /next year/);
  session.year++;
  session.character.age++;
  session.world = newWorld(session.seed, session.year, true);
  session.social.relationships = {};
  assert.equal(healthcareQuote(decodeLife(JSON.stringify(session)), visit).issue, null);
});

test('a donation is recorded and saturates across both services while relevant active illness defers eligibility', () => {
  const life = atAge(27);
  Object.assign(life.character.attributes, { happiness: 55, health: 85 });
  startIllness(life, 'cold');
  assert.match(healthcareQuote(life, { service: 'donate-blood' }).issue ?? '', /health concern/);
  life.illnesses = [];
  startIllness(life, 'vision-limitation');
  const visit = { service: 'donate-plasma' } as const;
  const donated = apply(life, { type: 'healthcare', visit });
  const reward = localExpense(life.world, life.character.city, 400);
  assert.equal(donated.character.bank, reward);
  assert.equal(donated.transactions.at(-1)?.amount, reward);
  assert.equal(donated.transactions.at(-1)?.category, 'medical');
  assert.equal(donated.character.attributes.happiness - life.character.attributes.happiness, 1);
  assert.deepEqual(donated.medical?.donations, [{ year: life.year, service: 'donate-plasma', reward }]);
  const restored = decodeLife(JSON.stringify(donated));
  for (const service of ['donate-plasma', 'donate-blood'] as const) {
    assert.match(advance(restored, { type: 'healthcare', visit: { service } }).error ?? '', /next year/);
  }
});

test('legacy active cases keep stable fallback IDs without invented diagnoses and duplicate cases are rejected', () => {
  const life = atAge(27);
  life.illnesses = [{ patient: playerPatient, illness: 'flu', started: life.year, level: 'moderate' }];
  const restored = decodeLife(JSON.stringify(life));
  assert.equal(caseId(restored.illnesses[0]!), caseId(life.illnesses[0]!));
  assert.equal(restored.medical, undefined);
  assert.equal(restored.illnesses[0]?.diagnosis, undefined);
  assert.match(profileHealthRows(restored)[0]!.value, /fever/i);
  startIllness(restored, 'cold');
  assert.deepEqual(decodeLife(JSON.stringify(restored)), restored);
  restored.illnesses.push({ ...restored.illnesses[0]! });
  assert.throws(() => decodeLife(JSON.stringify(restored)), /invalid health or event/);
});

test('medical mortality attributes only the condition that depleted health and archives the other cases', () => {
  const life = atAge(37);
  life.character.attributes.health = 20;
  startIllness(life, 'pneumonia');
  startIllness(life, 'cold');
  life.character.attributes.health = 5;
  const aged = apply(life, { type: 'age' });
  assert.equal(aged.character.causeOfDeath, 'Pneumonia');
  assert.equal(aged.illnesses.filter(({ patient }) => patient === playerPatient).length, 0);
  assert.equal(aged.medical?.resolved?.find(({ case: item }) => item.illness === 'pneumonia')?.case.history?.at(-1)?.outcome, 'death');
  assert.ok(aged.medical?.resolved?.some(({ case: item }) => item.illness === 'cold'));
  assert.equal(aged.notices.at(-1)?.title, 'End of Life');
  assert.deepEqual(decodeLife(JSON.stringify(aged)), aged);
});



test('choice popups precede queued notices after reload and dismissing a notice preserves its journal entry', () => {
  const life = atAge(5);
  startIllness(life, 'cold');
  const next = apply(life, { type: 'age' });
  const restored = decodeLife(JSON.stringify(next));
  const popup = eventPopup(restored)!;
  assert.equal(popup.title, 'First Classroom');
  assert.equal(popup.dismiss, undefined);
  assert.match(advance(restored, { type: 'acknowledge-event', entry: life.notices[0]!.entry }).error ?? '', /no longer available/);
  const chosen = apply(restored, popup.actions[0]!.action);
  const notice = eventPopup(chosen)!;
  assert.equal(notice.title, 'I Fell Ill');
  assert.equal(notice.actions.length, 1);
  const acknowledged = apply(chosen, notice.actions[0]!.action);
  assert.deepEqual(acknowledged.journal, chosen.journal);
  assert.equal(acknowledged.notices.length, chosen.notices.length - 1);
  assert.match(advance(acknowledged, notice.actions[0]!.action).error ?? '', /no longer available/);
});

test('legacy V4 games preserve existing decisions and journal, and the current codec rejects invalid references', () => {
  const life = withoutInitialAncestorLinks(apply(atAge(5), { type: 'age' }));
  const restored = decodeLife(JSON.stringify({ ...life, version: 4, illnesses: undefined, notices: undefined }));
  assert.deepEqual({ ...restored, social: undefined, world: undefined, wealth: undefined },
    { ...life, notices: [], illnesses: [], social: undefined, world: undefined, wealth: undefined });
  assert.equal(eventPopup(restored)?.title, 'First Classroom');
  assert.throws(() => decodeLife(JSON.stringify({ ...restored, notices: [{ entry: -1, title: 'Invalid' }] })), /invalid health or event/);
  assert.throws(() => decodeLife(JSON.stringify({ ...restored, illnesses: [{ patient: 'unknown', illness: 'cold', level: 'mild', started: life.year }] })), /invalid health or event/);
  const ending = apply(atAge(114), { type: 'age' });
  const finalNotice = eventPopup(ending);
  assert.equal(finalNotice?.title, 'End of Life');
  assert.deepEqual(finalNotice.portrait?.appearance, ending.character.appearance);
  assert.deepEqual(finalNotice.actions.map(({ destination }) => destination), ['summary', 'journal']);
  assert.deepEqual(apply(ending, finalNotice.actions[0]!.action).notices, []);
});

test('death notices keep the character portrait and funeral choice after reload', () => {
  const life = atAge(35);
  const parent = life.family[0]!;
  Object.assign(parent, { age: 74, health: 0, city: life.character.city });
  const aged = apply(life, { type: 'age' });
  const restored = decodeLife(JSON.stringify({ ...aged, pending: null, social: { ...aged.social, pendingPerson: null } }));
  const popup = eventPopup(restored)!;
  assert.equal(popup.special, 'death');
  assert.equal(popup.cause, 'Declining health');
  assert.deepEqual(popup.portrait, { appearance: parent.appearance, gender: parent.gender, age: 75, name: parent.name, role: parent.role });
  assert.deepEqual(popup.actions.map(({ label }) => label), ['Attend Funeral', 'Skip Funeral', 'Surprise Me']);
  assert.match(advance(restored, { type: 'acknowledge-event', entry: restored.notices[0]!.entry }).error ?? '', /remember/);
  const attended = apply(restored, popup.actions[0]!.action);
  assert.match(attended.journal.at(-1)!.text, /attended/);
  assert.equal(attended.notices.length, restored.notices.length - 1);
  assert.match(advance(attended, popup.actions[0]!.action).error ?? '', /no longer available/);
  const skipped = apply(restored, popup.actions[1]!.action);
  assert.match(skipped.journal.at(-1)!.text, /didn’t go/);
  assert.deepEqual(apply(restored, popup.actions[2]!.action), apply(decodeLife(JSON.stringify(restored)), popup.actions[2]!.action));
  const remote = decodeLife(JSON.stringify(restored));
  remote.character.city = remote.character.city === 'Bellmere' ? 'Northwick' : 'Bellmere';
  const send = eventPopup(remote)!.actions[0]!;
  assert.equal(send.label, 'Send Condolences');
  assert.match(apply(remote, send.action).journal.at(-1)!.text, /sent condolences/);
});
