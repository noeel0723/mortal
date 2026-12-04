import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decodeLife } from '../src/database/codec.ts';
import { eventById } from '../src/data/events.ts';
import { adoptionApplicationFee, adoptionCandidates } from '../src/engine/adoption.ts';
import { accessoryOptions, appearancePreview, chooseGlasses, chooseLenses, noAccessories, visionCorrected } from '../src/engine/appearance.ts';
import { createLife } from '../src/engine/create.ts';
import { recordContactDeath } from '../src/engine/death.ts';
import { adoptionCost } from '../src/engine/familyLife.ts';
import { postTransaction } from '../src/engine/journal.ts';
import { cosmeticPreview, cosmeticQuote, findProcedure, followUpIssue, procedureTarget, surgeons, surgeryIssue } from '../src/engine/plasticSurgery.ts';
import { healthcareQuote, startIllness } from '../src/engine/health.ts';
import { medicalFocusPenalty } from '../src/engine/medicalFunction.ts';
import { makeNpc } from '../src/engine/npcs.ts';
import { styleQuote } from '../src/engine/personalStyle.ts';
import { advance } from '../src/engine/simulation.ts';
import type { Action, Life } from '../src/engine/types.ts';
import { newWorld } from '../src/engine/world.ts';
import { eventPopup } from '../src/eventView.ts';
import { portraitSrc } from '../src/portraits/portrait.ts';
import { adoptionProfile } from '../src/personalCareView.ts';

function adult(seed = 4, age = 18) {
  const life = createLife(seed);
  life.year += age;
  life.character.age = age;
  life.family.forEach((person) => { person.age = Math.min(114, person.age + age); });
  life.world = newWorld(life.seed, life.year, true);
  postTransaction(life, 'Savings', 50000, 'other');
  return life;
}

function act(life: Life, action: Action) {
  const next = advance(life, action);
  assert.ok(next.life, next.error);
  return next.life;
}

test('spa bookings use the selected price and effects and persist through the existing salon records', () => {
  const life = adult();
  Object.assign(life.character.attributes, { looks: 55, stress: 45 });
  const massage = { type: 'personal-style', change: 'salon', provider: 'studio', service: 'massage', option: 'Deep Tissue' } as const;
  const tan = { ...massage, service: 'tanning', option: 'Bronze' } as const;
  const wax = { ...massage, service: 'waxing', option: 'Legs' } as const;
  assert.match(styleQuote(adult(4, 15), tan).issue ?? '', /age 16/);
  assert.match(advance(life, { ...massage, option: 'Unknown' }).error ?? '', /supported style/);
  assert.ok(styleQuote(life, massage).fee > styleQuote(life, { ...massage, option: 'Relaxation' }).fee);
  const booked = act(life, massage);
  assert.equal(booked.character.attributes.stress, 41);
  assert.equal(booked.character.bank, life.character.bank - styleQuote(life, massage).fee);
  assert.equal(booked.transactions.at(-1)?.category, 'personal');
  const rested = decodeLife(JSON.stringify(booked));
  assert.match(advance(rested, massage).error ?? '', /recorded for the year/);
  const final = act(act(rested, tan), wax);
  assert.equal(final.character.attributes.looks, 57);
  assert.deepEqual(final.character.appearance, life.character.appearance);
  const services = decodeLife(JSON.stringify(final)).personalCare?.style?.services;
  for (const service of ['massage', 'tanning', 'waxing'] as const) {
    assert.equal(services?.[service], life.year);
  }
});

test('all hats and glasses render distinctly, equip together, and survive a save', () => {
  const life = adult();
  const { appearance, age } = life.character;
  const portraits = [
    ...accessoryOptions.hat.map((hat) => portraitSrc({ ...appearance, accessories: { ...noAccessories, hat } }, age)),
    ...accessoryOptions.glasses.slice(1).map((glasses) => portraitSrc({ ...appearance, accessories: { ...noAccessories, glasses } }, age)),
  ];
  assert.equal(new Set(portraits).size, portraits.length);
  const choices = { hat: 'Ferrari Edition Cap', glasses: 'Tony Stark Glasses' } as const;
  const equipped = act(life, { type: 'change-accessories', choices });
  assert.equal(life.character.appearance.accessories, undefined);
  const restored = decodeLife(JSON.stringify(equipped));
  assert.deepEqual(restored.character.appearance.accessories, choices);
  assert.notEqual(portraitSrc(restored.character.appearance, age), portraitSrc(appearance, age));
  const removed = act(restored, { type: 'change-accessories', choices: noAccessories });
  assert.equal(portraitSrc(removed.character.appearance, age), portraitSrc(appearance, age));
});

test('a single adult can adopt the exact shortlisted child after reload', () => {
  const life = adult();
  const candidates = adoptionCandidates(life);
  assert.equal(candidates.length, 5);
  assert.deepEqual(new Set(candidates.map(({ person }) => person.age)), new Set([1, 2, 3]));
  assert.deepEqual(adoptionCandidates(decodeLife(JSON.stringify(life))), candidates);
  const selected = candidates[2]!;
  const action = { type: 'adopt-child', person: selected.person.id } as const;
  assert.match(advance(createLife(4), action).error ?? '', /age 18/);
  const application = act(life, action);
  assert.equal(application.character.bank, life.character.bank - adoptionApplicationFee);
  assert.equal(application.social.children[selected.person.id], undefined);
  assert.match(advance(application, action).error ?? '', /reviewed/);
  const adopted = act(decodeLife(JSON.stringify(application)), { type: 'age' });
  const child = adopted.social.people.find(({ id }) => id === selected.person.id);
  assert.deepEqual(child, { ...selected.person, age: selected.person.age + 1 });
  assert.equal(adopted.transactions.filter(({ label }) => /applied to adopt|adopted/.test(label)).reduce((sum, { amount }) => sum + amount, 0), -adoptionCost);
  assert.deepEqual(adopted.social.parents[selected.person.id], ['self']);
  assert.equal(adopted.social.children[selected.person.id]?.learning, selected.smarts);
  assert.equal(adopted.social.children[selected.person.id]?.adopted, true);
  assert.equal(adoptionCandidates(adopted).some(({ person }) => person.id === selected.person.id), false);
  assert.equal(adopted.social.adoption, undefined);
  assert.deepEqual(decodeLife(JSON.stringify(adopted)), adopted);
});

test('elective consultation previews shape without charging or rerolling, then applies the requested change after follow-up', () => {
  const life = adult();
  const procedure = findProcedure('nose')!;
  const surgeon = surgeons[1];
  assert.ok(cosmeticQuote(life, procedure, surgeon).satisfactory > cosmeticQuote(life, procedure, surgeons[2]).satisfactory);
  const target = procedureTarget(life, procedure)[0]!;
  const oldFace = life.character.appearance;
  const oldPortrait = portraitSrc(oldFace, life.character.age);
  const oldLooks = life.character.attributes.looks;
  const action = { type: 'plastic-surgery', procedure: 'nose', surgeon: surgeon.id } as const;
  assert.match(advance(life, action).error ?? '', /consultation/);
  const preview = cosmeticPreview(oldFace, procedure, target);
  assert.notEqual(portraitSrc(preview, life.character.age), oldPortrait);
  assert.equal(life.character.appearance, oldFace);
  const assessed = act(life, { type: 'consult-cosmetic', procedure: 'nose', surgeon: surgeon.id, target });
  assert.equal(assessed.character.bank, life.character.bank);
  assert.equal(assessed.random, life.random);
  const cleared = act(assessed, { type: 'cancel-cosmetic-consultation' });
  assert.equal(cleared.personalCare?.assessed, undefined);
  assert.deepEqual(cleared.character.appearance, oldFace);
  const restored = decodeLife(JSON.stringify(assessed));
  assert.deepEqual(restored.personalCare?.assessed, assessed.personalCare?.assessed);
  const booked = act(restored, action);
  const expected = cosmeticQuote(life, procedure, surgeon).fee;
  assert.equal(booked.character.bank, life.character.bank - expected);
  assert.equal(booked.transactions.at(-1)?.amount, -expected);
  assert.equal(booked.transactions.at(-1)?.category, 'personal');
  assert.equal(booked.medical?.advanced?.expenses, undefined);
  assert.equal(booked.random, life.random);
  assert.equal(booked.character.attributes.looks, oldLooks);
  assert.equal(portraitSrc(booked.character.appearance, life.character.age), oldPortrait);
  const repeat = act(act(cleared, { type: 'consult-cosmetic', procedure: 'nose', surgeon: surgeon.id, target }), action);
  assert.deepEqual(repeat.personalCare?.records, booked.personalCare?.records);
  assert.equal(eventPopup(booked)?.title, 'Cosmetic Recovery');
  assert.match(advance(booked, { type: 'cosmetic-follow-up' }).error ?? '', /after recovery/);
  assert.match(advance(booked, { type: 'fitness-session', session: 'home' }).error ?? '', /cosmetic procedure/);
  assert.match(advance(booked, action).error ?? '', /recovery and follow-up/);
  const aged = act(booked, { type: 'age' });
  if (aged.pending) {
    const decision = eventById.get(aged.pending)!;
    const answer = act(aged, { type: 'choose', event: decision.id, choice: decision.choices![0]!.id });
    Object.assign(aged, answer);
  }
  const finished = act(aged, { type: 'cosmetic-follow-up' });
  assert.equal(finished.character.appearance.nose, target);
  assert.deepEqual(finished.character.genetics, life.character.genetics);
  assert.equal(finished.character.appearance.eyes, oldFace.eyes);
  assert.equal(finished.character.bank, aged.character.bank);
  assert.equal(finished.personalCare?.records?.[0]?.stage, 'complete');
  assert.ok(finished.character.attributes.looks - aged.character.attributes.looks <= 2);
  assert.match(advance(finished, { type: 'consult-cosmetic', procedure: 'nose', surgeon: surgeon.id, target: oldFace.nose }).error ?? '', /needs more time/);
  assert.deepEqual(decodeLife(JSON.stringify(finished)), finished);
});

test('eligibility is procedure-specific and excludes pregnancy, unsafe status and stale quotes', () => {
  const life = adult();
  for (const gender of ['woman', 'man', 'nonbinary'] as const) {
    life.character.gender = gender;
    for (const id of ['chest-augmentation', 'chest-contouring']) {
      assert.equal(surgeryIssue(life, findProcedure(id)), null);
    }
  }
  life.character.attributes.health = 62;
  assert.equal(surgeryIssue(life, findProcedure('botox')), null);
  assert.match(surgeryIssue(life, findProcedure('face-lift')) ?? '', /health is more stable/);
  life.character.attributes.health = 85;
  startIllness(life, 'major-trauma');
  assert.match(surgeryIssue(life, findProcedure('botox')) ?? '', /medical concern/);
  life.illnesses = [];
  const prospectiveParent = makeNpc(life, 'npc-cosmetic-test-parent', 21, 'Acquaintance');
  life.social.pregnancies = [{ mother: 'self', father: prospectiveParent.id, dueYear: life.year + 1 }];
  assert.match(surgeryIssue(life, findProcedure('botox')) ?? '', /during pregnancy/);
  delete life.social.pregnancies;
  const consult = act(life, { type: 'consult-cosmetic', procedure: 'botox', surgeon: 'local' });
  const moved = { ...consult, character: { ...consult.character, city: consult.character.city === 'Northwick' ? 'Bellmere' as const : 'Northwick' as const } };
  assert.match(advance(moved, { type: 'plastic-surgery', procedure: 'botox', surgeon: 'local' }).error ?? '', /current consultation/);
});

test('all four outcome classes are seeded and the procedures without a visible component keep the portrait intact', () => {
  const found = new Set<string>();
  let temporarilyImproved = false;
  for (let seed = 1; seed <= 240 && (found.size < 4 || !temporarilyImproved); seed++) {
    const life = adult(seed, 30);
    life.character.attributes.health = 85;
    const action = { procedure: 'botox', surgeon: 'local' } as const;
    const consulted = act(life, { type: 'consult-cosmetic', ...action });
    const started = act(consulted, { type: 'plastic-surgery', ...action });
    const result = started.personalCare!.records![0]!;
    found.add(result.outcome);
    if (result.outcome === 'complication') continue;
    const reviewed = act(started, { type: 'cosmetic-follow-up' });
    assert.deepEqual(reviewed.character.appearance, life.character.appearance);
    assert.match(surgeryIssue(reviewed, findProcedure('botox')) ?? '', /after Age Up/);
    if (reviewed.personalCare?.temporary) {
      assert.equal(reviewed.character.attributes.looks, life.character.attributes.looks + 1);
      const aged = act(decodeLife(JSON.stringify(reviewed)), { type: 'age' });
      assert.equal(aged.personalCare?.temporary, undefined);
      assert.ok(aged.journal.some(({ text, changes }) => /temporary cosmetic effect faded/.test(text) && changes.looks === -1));
      temporarilyImproved = true;
    }
  }
  assert.deepEqual(found, new Set(['satisfactory', 'neutral', 'disappointing', 'complication']));
  assert.ok(temporarilyImproved);
});

test('a serious cosmetic complication is linked to the existing emergency pathway and post-op follow-up waits for recovery', () => {
  let booked: Life | undefined;
  for (let seed = 1; seed <= 200 && !booked; seed++) {
    const life = adult(seed, 31);
    const options = { procedure: 'nose', surgeon: 'local' } as const;
    const target = procedureTarget(life, findProcedure(options.procedure)!)[0]!;
    const assessed = act(life, { type: 'consult-cosmetic', ...options, target });
    postTransaction(assessed, 'Balance reserved for surgery', assessed.personalCare!.assessed!.fee - assessed.character.bank, 'other');
    const next = act(assessed, { type: 'plastic-surgery', ...options });
    if (next.illnesses.some((item) => item.illness === 'cosmetic-complication' && item.urgent)) booked = next;
  }
  assert.ok(booked);
  assert.equal(eventPopup(booked)?.title, 'Surgery Complication');
  assert.equal(booked.character.bank, 0);
  const linked = booked.personalCare!.records![0]!.medicalCase!;
  assert.equal(booked.illnesses.find(({ id }) => id === linked)?.illness, 'cosmetic-complication');
  assert.match(followUpIssue(booked) ?? '', /Doctors/);
  const emergency = { service: 'emergency', caseId: linked, patient: 'self' } as const;
  assert.equal(healthcareQuote(booked, emergency).fee, 0);
  assert.ok(healthcareQuote(booked, emergency).covered! > 0);
  const treated = act(decodeLife(JSON.stringify(booked)), { type: 'healthcare', visit: emergency });
  assert.equal(treated.illnesses.find(({ id }) => id === linked)?.status, 'stabilized');
  assert.equal(treated.transactions.filter(({ category }) => category === 'personal').length, 1);
  assert.match(followUpIssue(treated) ?? '', /Doctors/);
  assert.deepEqual(decodeLife(JSON.stringify(treated)), treated);
});

test('appearance previews preserve identity, leave saved appearance untouched and respect aging and adult anatomy', () => {
  const life = adult(4, 70);
  const original = life.character.appearance;
  const stored = JSON.stringify(life);
  const color = original.hairColor === 'Copper' ? 'Ink' : 'Copper';
  const preview = appearancePreview(original, { ...original, hairColor: color, nose: 'Upturned' }, life.character.age);
  assert.equal(preview.nose, original.nose);
  assert.equal(preview.dyed, true);
  assert.equal(JSON.stringify(life), stored);
  const next = act(life, { type: 'change-hair', choices: { hair: original.hair, hairColor: color } });
  assert.deepEqual(next.character.appearance, preview);
  assert.equal(next.character.attributes.looks, life.character.attributes.looks);
  assert.equal(next.random, life.random);
  assert.equal(next.character.bank, life.character.bank);
  assert.notEqual(portraitSrc(preview, 70), portraitSrc({ ...preview, dyed: undefined }, 70));
  assert.match(advance(life, { type: 'change-appearance', choices: { ...original, nose: 'Upturned' } }).error ?? '', /first Age Up/);
  assert.deepEqual(decodeLife(JSON.stringify(next)), next);
});

test('prescribed lenses can stay fitted when changing frames, and cosmetic frames cannot correct vision by themselves', () => {
  const life = adult();
  const prescription = { hat: 'None', glasses: 'Prescription Frames' } as const;
  assert.match(advance(life, { type: 'change-accessories', choices: prescription }).error ?? '', /prescription/);
  startIllness(life, 'vision-limitation');
  const visit = { type: 'healthcare', visit: { service: 'optometrist', patient: 'self' } } as const;
  const prescribed = act(act(life, visit), visit);
  const withLenses = act(prescribed, { type: 'change-accessories', choices: prescription });
  const correct = chooseGlasses(withLenses, prescription, 'Round Frames');
  assert.equal(correct.prescription, true);
  const fitted = act(withLenses, { type: 'change-accessories', choices: correct });
  assert.equal(visionCorrected(decodeLife(JSON.stringify(fitted))), true);
  assert.equal(medicalFocusPenalty(fitted), 0);
  assert.equal(portraitSrc(fitted.character.appearance, fitted.character.age),
    portraitSrc({ ...fitted.character.appearance, accessories: { hat: 'None', glasses: 'Round Frames' } }, fitted.character.age));
  const cosmetic = act(fitted, { type: 'change-accessories', choices: chooseLenses(fitted, correct) });
  assert.equal(visionCorrected(cosmetic), false);
  assert.equal(medicalFocusPenalty(cosmetic), 1);
  assert.equal(cosmetic.illnesses[0]!.status, 'managed');
  assert.equal(cosmetic.character.attributes.looks, life.character.attributes.looks);
});

test('legacy Looks and adoption identities are untouched at load, and death ends cosmetic recovery without rewriting portraits', () => {
  const life = adult(4, 114);
  life.character.attributes.looks = 77;
  assert.equal(decodeLife(JSON.stringify(life)).character.attributes.looks, 77);
  assert.equal(decodeLife(JSON.stringify(life)).personalCare, undefined);
  const available = adoptionCandidates(life);
  const profile = adoptionProfile(life, available[0]!);
  assert.ok(profile.some(({ label }) => label === 'Support needs'));
  assert.ok(!profile.some(({ label }) => ['Looks', 'Behavior', 'Smarts'].includes(label)));
  assert.deepEqual(adoptionCandidates(life), available);
  const target = procedureTarget(life, findProcedure('nose')!)[0]!;
  const action = { procedure: 'nose', surgeon: 'experienced' } as const;
  const started = act(act(life, { type: 'consult-cosmetic', ...action, target }), { type: 'plastic-surgery', ...action });
  const end = act(started, { type: 'age' });
  assert.ok(end.character.causeOfDeath);
  assert.deepEqual(end.character.appearance, life.character.appearance);
  assert.equal(end.personalCare?.records?.[0]?.stage, 'interrupted');
  assert.deepEqual(decodeLife(JSON.stringify(end)), end);
});

test('deceased NPC portraits keep their saved identity and last age stage', () => {
  const life = adult(4, 30);
  const contact = life.family[0]!;
  const original = portraitSrc(contact.appearance, contact.age);
  recordContactDeath(life, contact, 'Natural causes', 'family');
  const later = act(life, { type: 'age' });
  const remembered = decodeLife(JSON.stringify(later)).family.find(({ id }) => id === contact.id)!;
  assert.equal(remembered.alive, false);
  assert.equal(remembered.age, contact.age);
  assert.deepEqual(remembered.appearance, contact.appearance);
  assert.equal(portraitSrc(remembered.appearance, remembered.age), original);
});
