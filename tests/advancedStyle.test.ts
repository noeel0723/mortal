import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decodeLife } from '../src/database/codec.ts';
import { adultMalePackStyles, eyebrowOptions, facialHairOptions, freckleOptions, newHairstyles, piercings, styleItems, tattoos } from '../src/data/personalStyle.ts';
import { creationAppearance, generateAppearance, visionCorrected } from '../src/engine/appearance.ts';
import { createLife } from '../src/engine/create.ts';
import { startIllness } from '../src/engine/health.ts';
import { postTransaction } from '../src/engine/journal.ts';
import { medicalMobilityIssue } from '../src/engine/medicalFunction.ts';
import { ensureNpc, makeNpc, npcRandom } from '../src/engine/npcs.ts';
import { advancePersonalStyle, careRiskFactor, contextualStyle, progressNpcStyle, stylePreview, styleQuote } from '../src/engine/personalStyle.ts';
import type { StyleAction } from '../src/engine/personalStyle.ts';
import { surgeryIssue } from '../src/engine/plasticSurgery.ts';
import { advance } from '../src/engine/simulation.ts';
import type { Action, Life } from '../src/engine/types.ts';
import { newWorld } from '../src/engine/world.ts';
import { portraitSrc } from '../src/portraits/portrait.ts';

function adult(seed = 16, age = 26, balance = 50000) {
  const life = createLife(seed);
  life.year += age;
  life.character.age = age;
  life.family.forEach((person) => { person.age = Math.min(114, person.age + age); });
  life.world = newWorld(seed, life.year, true);
  life.character.attributes.health = 90;
  postTransaction(life, 'Test savings', balance, 'other');
  return life;
}

function act(life: Life, action: Action) {
  const result = advance(life, action);
  assert.ok(result.life, result.error);
  return result.life;
}
const reload = (life: Life) => decodeLife(JSON.stringify(life));
const style = <T extends StyleChanges>(action: T): T & { type: 'personal-style' } =>
  ({ ...action, type: 'personal-style' });
type ChangeOf<T> = T extends { type: 'personal-style' } ? Omit<T, 'type'> : never;
type StyleChanges = ChangeOf<StyleAction>;
const paint = (appearance = creationAppearance, age = 24) => portraitSrc(appearance, age);

test('an existing save keeps its appearance choices while the new portraits remain deterministic', () => {
  const saved = adult(85);
  delete saved.character.genetics;
  const expected = generateAppearance(saved.seed, 'player');
  saved.character.appearance = expected;
  const styled = act(saved, style({ change: 'beard', beard: 'Short Beard' } as const));
  const restored = reload(styled);
  assert.deepEqual(restored.character.appearance, { ...expected, beard: 'Short Beard' });
  const original = JSON.stringify(restored);
  for (const age of [0, 8, 15, 25, 54, 76]) {
    assert.equal(
      portraitSrc(restored.character.appearance, age, restored.character.gender),
      portraitSrc(styled.character.appearance, age, styled.character.gender),
    );
  }
  assert.equal(JSON.stringify(restored), original);
});

test('new hair, facial options, tattoos, piercings and items render uniquely with age-aware cache keys', () => {
  const sets = [
    newHairstyles.filter((hair) => !(adultMalePackStyles as readonly string[]).includes(hair))
      .map((hair) => paint({ ...creationAppearance, hair })),
    facialHairOptions.map((beard) => portraitSrc({ ...creationAppearance, beard }, 24, 'man')),
    eyebrowOptions.map((eyebrows) => paint({ ...creationAppearance, hair: 'Bald', eyebrows })),
    freckleOptions.map((freckles) => paint({ ...creationAppearance, freckles })),
    Object.keys(tattoos).map((tattoo) => paint({ ...creationAppearance, tattoo: tattoo as keyof typeof tattoos })),
    Object.keys(piercings).map((piercing) => paint({ ...creationAppearance, piercing: piercing as keyof typeof piercings })),
    Object.entries(styleItems).filter(([item]) => item !== 'ribbon-headband' && item !== 'ribbon-bow')
      .map(([item, { slot }]) => paint({ ...creationAppearance, wear: { [slot]: item } })),
    [paint(), paint({ ...creationAppearance, makeup: true })],
  ];
  for (const variants of sets) assert.equal(new Set(variants).size, variants.length);
  for (const hat of ['ribbon-headband', 'ribbon-bow'] as const) {
    const bun = { ...creationAppearance, hair: 'Bun' as const };
    assert.equal(paint({ ...bun, wear: { hat } }), paint(bun));
  }
  const beard = { ...creationAppearance, beard: 'Mustache' } as const;
  assert.equal(paint(beard, 15), paint(creationAppearance, 15));
  assert.notEqual(paint(beard, 16), paint(beard, 15));
  assert.notEqual(paint({ ...creationAppearance, aging: 0 }, 63), paint({ ...creationAppearance, aging: 11 }, 63));
});

test('care routines change and end, progress once per year, and leave existing cases and balances intact', () => {
  const life = adult();
  const choose = style({ change: 'routine', habit: 'oral', option: 0 } as const);
  assert.match(advance(createLife(17), choose).error ?? '', /age 4/);
  const practice = act(life, choose);
  assert.equal(life.personalCare, undefined);
  const modified = act(practice, style({ change: 'routine', habit: 'oral', option: 1 } as const));
  assert.equal(practice.personalCare?.style?.routines?.oral?.option, 0);
  assert.equal(modified.character.bank, life.character.bank);
  startIllness(modified, 'cavity', undefined, undefined, false);
  modified.year += 1;
  modified.character.age += 1;
  modified.world = newWorld(modified.seed, modified.year, true);
  const loaded = reload(modified);
  advancePersonalStyle(loaded);
  advancePersonalStyle(modified);
  const snapshot = reload(modified);
  advancePersonalStyle(modified);
  assert.deepEqual(modified, snapshot);
  assert.deepEqual(modified, loaded);
  assert.equal(modified.illnesses[0]?.illness, 'cavity');
  assert.ok(careRiskFactor(modified, 'cavity') < 1);
  assert.equal(careRiskFactor(modified, 'flu'), 1);
  const ended = act(modified, style({ change: 'routine', habit: 'oral' } as const));
  assert.equal(ended.personalCare?.style?.routines?.oral, undefined);
  assert.equal(careRiskFactor(ended, 'cavity'), 1);
});

test('salon previews stay read-only and the provider fee posts once without adding Looks', () => {
  const life = adult();
  const service = style({ change: 'salon', service: 'haircut', provider: 'corner', option: 'Braided Hair' } as const);
  const other = { ...service, provider: 'studio' as const };
  const quote = styleQuote(life, service);
  assert.equal(quote.issue, null);
  assert.ok(styleQuote(life, other).fee > quote.fee);
  const before = JSON.stringify(life);
  assert.notEqual(paint(stylePreview(life, service)), paint(life.character.appearance));
  assert.equal(JSON.stringify(life), before);
  const styled = act(life, service);
  assert.equal(styled.character.bank, life.character.bank - quote.fee);
  assert.equal(styled.transactions.at(-1)?.category, 'personal');
  assert.equal(styled.character.attributes.looks, life.character.attributes.looks);
  assert.match(advance(styled, other).error ?? '', /already recorded/);
  const lowFunds = adult();
  postTransaction(lowFunds, 'Test expense', -lowFunds.character.bank, 'other');
  assert.match(styleQuote(lowFunds, service).issue ?? '', /balance/);
  assert.deepEqual(reload(styled), styled);
});


test('salon treatment records provider quality and supports the active routine at the next Age Up', () => {
  const life = adult();
  const corner = style({ change: 'salon', service: 'treatment', provider: 'corner' } as const);
  const studio = { ...corner, provider: 'studio' as const };
  assert.match(styleQuote(life, corner).issue ?? '', /routine first/);
  const ready = act(life, style({ change: 'routine', habit: 'hair', option: 1 } as const));
  ready.personalCare!.style!.routines!.hair!.consistency = 60;
  const visits = [corner, studio].map((action) => reload(act(ready, action)));
  for (const visit of visits) {
    visit.year++;
    visit.character.age++;
    advancePersonalStyle(visit);
  }
  const consistency = (visit: Life) => visit.personalCare!.style!.routines!.hair!.consistency;
  assert.ok(consistency(visits[1]!) > consistency(visits[0]!));
  assert.ok(styleQuote(ready, studio).fee > styleQuote(ready, corner).fee);
});

test('clothing and accessory ownership validate slots and preserve existing prescriptions', () => {
  const life = adult();
  const purchase = style({ change: 'buy', item: 'harbor-suit' } as const);
  const bought = act(life, purchase);
  assert.match(advance(bought, purchase).error ?? '', /already own/);
  assert.equal(bought.character.appearance.wear, undefined);
  assert.equal(life.personalCare, undefined);
  assert.equal(bought.personalCare?.style?.owned?.['harbor-suit']?.paid, styleQuote(life, purchase).fee);
  const wear = style({ change: 'wear', item: 'harbor-suit', slot: 'outfit' } as const);
  assert.match(advance(bought, { ...wear, slot: 'hat' }).error ?? '', /owned item/);
  const dressed = act(bought, wear);
  assert.equal(dressed.character.bank, bought.character.bank);
  assert.equal(bought.character.appearance.wear, undefined);
  assert.equal(contextualStyle(dressed, 'interview'), 1);
  assert.equal(contextualStyle(act(dressed, style({ change: 'outfit', index: 0 } as const)), 'interview'), 0);
  startIllness(dressed, 'vision-limitation', undefined, undefined, false);
  const visit = { type: 'healthcare', visit: { service: 'optometrist', patient: 'self' } } as const;
  const examined = act(act(dressed, visit), visit);
  const prescribed = act(examined, { type: 'change-accessories', choices: { hat: 'None', glasses: 'Prescription Frames' } });
  const withFrames = act(act(prescribed, style({ change: 'buy', item: 'tide-frames' } as const)),
    style({ change: 'wear', item: 'tide-frames', slot: 'glasses' } as const));
  assert.equal(visionCorrected(withFrames), true);
  assert.notEqual(paint(withFrames.character.appearance), paint(prescribed.character.appearance));
  assert.deepEqual(reload(withFrames), withFrames);
  const forged = structuredClone(withFrames);
  delete forged.personalCare?.style?.owned?.['tide-frames'];
  assert.throws(() => reload(forged));
});

test('adult body art is exclusive with ear clips, shares the medical pipeline and blocks overlapping recovery', () => {
  let life = adult();
  const art = style({ change: 'piercing', design: 'stud' } as const);
  while (npcRandom(life, 'body-art:piercing', life.year).next() >= .035) life = adult(life.seed + 1);
  const buy = style({ change: 'buy', item: 'kite-earclips' } as const);
  const equip = style({ change: 'wear', slot: 'ear', item: 'kite-earclips' } as const);
  const ready = act(life, buy);
  const withClips = act(ready, equip);
  assert.match(advance(withClips, art).error ?? '', /ear clips/);
  assert.match(advance(adult(16, 17), art).error ?? '', /age 18/);
  const pierced = act(ready, art);
  assert.match(advance(pierced, equip).error ?? '', /Remove the piercing/);
  assert.match(advance(pierced, style({ change: 'piercing' } as const)).error ?? '', /recovery/);
  assert.match(surgeryIssue(pierced) ?? '', /body art/);
  assert.equal(medicalMobilityIssue(pierced, 3), null);
  assert.match(medicalMobilityIssue(pierced, 16) ?? '', /body art/);
  const caseId = pierced.personalCare?.style?.bodyArt?.caseId;
  assert.ok(caseId);
  assert.equal(pierced.illnesses.find(({ id }) => id === caseId)?.illness, 'cosmetic-complication');
  assert.deepEqual(reload(pierced), pierced);
});

test('seeded NPC portraits retain their facial features and personal care stops at death', () => {
  const life = adult(16, 114);
  const atEnd = act(act(life, style({ change: 'routine', habit: 'skin', option: 1 } as const)),
    style({ change: 'salon', service: 'makeup', provider: 'studio' } as const));
  const person = makeNpc(life, 'npc:style-test', 49, 'Acquaintance');
  const profile = ensureNpc(life, person);
  const initial = structuredClone(person);
  const other = structuredClone(person);
  progressNpcStyle(life, person, profile);
  progressNpcStyle(life, other, profile);
  assert.deepEqual(person, other);
  assert.equal(person.id, initial.id);
  assert.equal(person.appearance.eyes, initial.appearance.eyes);
  assert.equal(person.appearance.nose, initial.appearance.nose);
  assert.equal(person.appearance.mouth, initial.appearance.mouth);
  assert.equal(typeof person.appearance.aging, 'number');
  person.alive = false;
  const deceased = structuredClone(person);
  life.year += 1;
  progressNpcStyle(life, person, profile);
  assert.deepEqual(person, deceased);
  const ended = act(atEnd, { type: 'age' });
  assert.ok(ended.character.causeOfDeath);
  assert.equal(ended.character.appearance.makeup, undefined);
  assert.equal(atEnd.character.appearance.makeup, true);
  assert.deepEqual(ended.personalCare?.style?.routines, atEnd.personalCare?.style?.routines);
  assert.match(advance(ended, style({ change: 'buy', item: 'moon-chain' } as const)).error ?? '', /ended/);
  assert.deepEqual(reload(ended), ended);
});
