import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decodeLife } from '../src/database/codec.ts';
import { advanceAcademics } from '../src/engine/academics.ts';
import { applyConnection } from '../src/engine/connectionActions.ts';
import { createLife } from '../src/engine/create.ts';
import { recordContactDeath } from '../src/engine/death.ts';
import { advanceFamilyNetwork, meetInLaws } from '../src/engine/familyNetwork.ts';
import { normalizeGrandparentSurnames, setSurname } from '../src/engine/familyNames.ts';
import { annualChildcare } from '../src/engine/familyLife.ts';
import { coveredChildCommitments, householdIssue, reconcileCustody, settleChildSupport } from '../src/engine/household.ts';
import { postTransaction } from '../src/engine/journal.ts';
import { familyRelation } from '../src/engine/kinship.ts';
import { changeRomance, endRomance } from '../src/engine/love.ts';
import { allContacts, ensureNpc, familyArchiveIds, hasPeopleRoom, makeNpc, newPeopleLimit, npcRandom } from '../src/engine/npcs.ts';
import { activeNpcUnion, finishNpcUnion, startNpcUnion, unionId } from '../src/engine/npcUnions.ts';
import { seededRandom } from '../src/engine/random.ts';
import { relocate } from '../src/engine/relocation.ts';
import { relationshipEpisode, visitFee } from '../src/engine/relationships.ts';
import { advance } from '../src/engine/simulation.ts';
import type { SocialPerson } from '../src/engine/socialTypes.ts';
import type { Life } from '../src/engine/types.ts';
import { newWorld } from '../src/engine/world.ts';
import { contactHistory, contactRole } from '../src/contactView.ts';

function years(life: Life, count = 1) {
  life.year += count;
  life.character.age += count;
  for (const person of allContacts(life)) if (person.alive) person.age += count;
  life.world = newWorld(life.seed, life.year, true);
}

function add(life: Life, suffix: string, age: number, role: SocialPerson['role'] = 'Relative') {
  const person = makeNpc(life, `npc-${suffix}`, age, role);
  life.social.people.push(person);
  ensureNpc(life, person);
  return person;
}

function addChild(life: Life, other: string, age: number) {
  const child = add(life, 'test-child', age, 'Child');
  life.social.parents[child.id] = ['self', other];
  life.social.children[child.id] = { year: life.year - age, adopted: false, learning: 45, wellbeing: 70, confidence: 46, supportEnded: false };
  return child;
}

function load(life: Life) {
  return decodeLife(JSON.stringify(life));
}

test('NPC separation can lead to divorce, reconciliation, remarriage and widowhood without breaking ancestry', () => {
  const life = createLife(4);
  years(life, 30);
  const relative = add(life, 'test-sibling', 33, 'Sibling');
  life.social.parents[relative.id] = [...life.social.parents.self!];
  const partner = add(life, 'test-sibling-partner', 30);
  ensureNpc(life, relative).preferences = [partner.gender];
  ensureNpc(life, partner).preferences = [relative.gender];
  const union = startNpcUnion(life, relative, partner, true)!;
  const child = add(life, 'test-descendant', 3);
  life.social.parents[child.id] = [relative.id, partner.id];
  assert.equal(familyRelation(life, child.id), 'niece-nephew');
  years(life, 2);
  while (npcRandom(life, union.id!, life.year).next() >= .01) life.seed++;
  advanceFamilyNetwork(life);
  assert.equal(union.separation?.year, life.year);
  assert.equal(activeNpcUnion(life, relative.id), union);
  years(life);
  while (npcRandom(life, union.id!, life.year).next() >= .1) life.seed++;
  advanceFamilyNetwork(life);
  assert.equal(union.separation?.resumed, life.year);
  years(life);
  while (npcRandom(life, union.id!, life.year).next() >= .01) life.seed++;
  advanceFamilyNetwork(life);
  partner.city = 'Bellmere';
  relative.city = 'Alder Bay';
  years(life, 3);
  advanceFamilyNetwork(life);
  assert.equal(union.ended?.reason, 'divorce');
  assert.equal(life.social.profiles[relative.id]?.localPartner, null);
  assert.equal(life.social.profiles[partner.id]?.localPartner, null);
  assert.deepEqual(load(life), life);
  years(life, 2);
  partner.city = relative.city;
  const remarriage = startNpcUnion(life, relative, partner, true)!;
  assert.notEqual(remarriage.id, union.id);
  assert.ok(life.social.relationships[relative.id]?.episodes?.some(({ kind }) => kind === 'reconciliation'));
  recordContactDeath(life, partner, 'Natural causes', 'family');
  assert.equal(remarriage.ended?.reason, 'widowed');
  assert.equal(life.social.profiles[relative.id]?.localPartner, null);
  assert.deepEqual(load(life).social.parents[child.id], [relative.id, partner.id]);
});

test('legacy NPC unions recover reciprocal partners and migration is stable on subsequent loads', () => {
  const life = createLife(4);
  years(life, 25);
  const parent = life.family[0]!;
  const partner = add(life, 'legacy-partner', 45);
  const before = add(life, 'legacy-mismatch', 47);
  life.social.profiles[before.id]!.localPartner = parent.id;
  life.social.profiles[parent.id]!.localPartner = before.id;
  life.social.unions = [{ people: [parent.id, partner.id], since: life.year, married: life.year }];
  const restored = load(life);
  assert.equal(restored.social.profiles[before.id]?.localPartner, null);
  assert.equal(restored.social.profiles[parent.id]?.localPartner, partner.id);
  assert.equal(restored.social.profiles[partner.id]?.localPartner, parent.id);
  assert.equal(restored.social.unions?.[0]?.id, unionId([parent.id, partner.id], life.year));
  assert.deepEqual(load(restored), restored);
  partner.alive = false;
  const widowhood = load(life);
  assert.equal(widowhood.social.unions?.[0]?.ended?.reason, 'widowed');
  assert.deepEqual(load(widowhood), widowhood);
});

test('multiple generations have plausible age gaps, durable identities and reusable active capacity', () => {
  const samples = Array.from({ length: 90 }, (_, i) => createLife(i + 10));
  assert.ok(samples.some((life) => life.family.length === 1));
  assert.ok(samples.some((life) => life.social.people.filter(({ role }) => role === 'Sibling').length > 1));
  for (const life of samples) {
    const grandparentIds = life.social.people.filter(({ role }) => role === 'Grandparent').map(({ id }) => id);
    assert.equal(new Set(grandparentIds).size, grandparentIds.length);
    assert.ok(grandparentIds.length <= 4);
    for (const id of grandparentIds) assert.equal(life.social.profiles[id]?.met, life.character.birthYear);
    for (let age = 1; age <= 6; age++) {
      years(life);
      advanceFamilyNetwork(life);
      assert.deepEqual(life.social.people.filter(({ role }) => role === 'Grandparent').map(({ id }) => id), grandparentIds);
    }
  }
  const life = samples.find((sample) => sample.social.people.filter(({ role }) => role === 'Grandparent').length === 4)!;
  assert.ok(life);
  assert.deepEqual(load(life), life);
  years(life, 22);
  const spouse = add(life, 'test-inlaw-spouse', 30, 'Acquaintance');
  for (let tries = 0; tries < 12 && (life.social.parents[spouse.id]?.length ?? 0) < 2; tries++) {
    meetInLaws(life, spouse);
    if ((life.social.parents[spouse.id]?.length ?? 0) < 2) years(life);
  }
  assert.equal(life.social.parents[spouse.id]?.length, 2);
  const sibling = add(life, 'test-multiple-descendants', 27, 'Sibling');
  life.social.parents[sibling.id] = [life.family[0]!.id];
  ensureNpc(life, sibling).preferences = [spouse.gender];
  ensureNpc(life, spouse).preferences = [sibling.gender];
  assert.ok(startNpcUnion(life, sibling, spouse, true));
  while (npcRandom(life, `family-child:${sibling.id}`, life.year).next() >= .15) life.seed++;
  advanceFamilyNetwork(life);
  years(life, 2);
  while (npcRandom(life, `family-child:${sibling.id}`, life.year).next() >= .15 ||
    npcRandom(life, activeNpcUnion(life, sibling.id)!.id!, life.year).next() < .1) life.seed++;
  advanceFamilyNetwork(life);
  const children = Object.entries(life.social.parents).filter(([, ids]) => ids.includes(sibling.id));
  assert.equal(children.length, 2);
  assert.notEqual(children[0]?.[0], children[1]?.[0]);
  for (const [id, ids] of children) for (const parent of ids) {
    assert.ok(life.social.profiles[id]!.born - life.social.profiles[parent]!.born >= 18);
  }
  for (let index = life.social.people.length; index < newPeopleLimit; index++) add(life, `test-capacity-${index}`, 50);
  assert.equal(hasPeopleRoom(life), false);
  const elder = life.social.people.find(({ role }) => role === 'Grandparent')!;
  recordContactDeath(life, elder, 'Natural causes', 'family');
  assert.ok(familyArchiveIds(life).has(elder.id));
  assert.equal(hasPeopleRoom(life), true);
  add(life, 'test-released-capacity', 42);
  assert.equal(load(life).social.people.length, newPeopleLimit + 1);
});

test('grandparent labels and family surnames follow the linked parent through save and reload', () => {
  const profile = { ...createLife(1).character, lastName: 'de la Cruz' };
  const life = Array.from({ length: 90 }, (_, index) => createLife(index + 10, profile))
    .find(({ family, social }) => family.length === 2 && family.every(({ id }) => social.parents[id]?.length === 2))!;
  assert.ok(life);
  const [mother, father] = life.family;
  assert.ok(mother && father);
  for (const { id } of life.family) {
    const [first, second] = life.social.parents[id]!;
    assert.deepEqual(activeNpcUnion(life, first!)?.people, [first, second]);
    assert.equal(activeNpcUnion(life, first!)?.married, life.year);
  }
  setSurname(mother, 'Rivera');
  delete father.lastName;
  life.character.lastName = 'Alvarez';
  const elders = life.social.people.filter(({ role }) => role === 'Grandparent');
  assert.ok(elders.every(({ lastName }) => lastName === 'de la Cruz'));
  elders.forEach((elder, index) => setSurname(elder, `Old${index}`));
  const restored = load(life);
  normalizeGrandparentSurnames(restored);
  for (const elder of restored.social.people.filter(({ role }) => role === 'Grandparent')) {
    const maternal = life.social.parents[mother.id]!.includes(elder.id);
    const original = elders.find(({ id }) => id === elder.id)!;
    const title = elder.gender === 'woman' ? 'Grandmother' : 'Grandfather';
    const familyName: string = maternal ? 'Rivera' : 'de la Cruz';
    assert.equal(contactRole(elder, restored), `${title} (${maternal ? 'Mom’s' : 'Dad’s'})`);
    assert.equal(elder.name, `${original.name.slice(0, original.name.lastIndexOf(' '))} ${familyName}`);
    assert.deepEqual(elder, { ...original, name: elder.name, lastName: familyName });
  }
  assert.deepEqual(restored.social.parents, life.social.parents);
  assert.deepEqual(restored.social.unions, life.social.unions);
  const saved = load(restored);
  normalizeGrandparentSurnames(saved);
  assert.deepEqual(saved, restored);
});

test('a former family partner cannot reenter a full active roster through an independent union', () => {
  const life = createLife(4);
  years(life, 35);
  const former = add(life, 'family-partner-test', 40, 'Acquaintance');
  const original = add(life, 'original-partner', 42);
  const prospective = add(life, 'prospective-partner', 42);
  const union = startNpcUnion(life, original, former, true)!;
  finishNpcUnion(life, union, 'divorce');
  years(life, 2);
  for (let index = life.social.people.length; index <= newPeopleLimit; index++) add(life, `test-occupied-${index}`, 45);
  assert.ok(familyArchiveIds(life).has(former.id));
  assert.equal(startNpcUnion(life, prospective, former), undefined);
  recordContactDeath(life, original, 'Natural causes', 'family');
  assert.ok(startNpcUnion(life, prospective, former));
  assert.ok(hasPeopleRoom(life, 0));
  assert.deepEqual(load(life), life);
});

test('same-year divorce and remarriage retain distinct episodes and compact older support', () => {
  const life = createLife(4);
  years(life, 30);
  const spouse = add(life, 'test-repeat-spouse', 34, 'Acquaintance');
  for (let count = 0; count < 3; count++) {
    changeRomance(life, spouse.id, 'dating', `Date ${count}`);
    changeRomance(life, spouse.id, 'engaged', `Engagement ${count}`);
    changeRomance(life, spouse.id, 'married', `Wedding ${count}`);
    endRomance(life, spouse, `Divorce ${count}`);
  }
  for (let i = 0; i < 37; i++) relationshipEpisode(life, spouse.id, 'support', 12, `Support ${i}`, `support-${i}`);
  const restored = load(life);
  const state = restored.social.relationships[spouse.id]!;
  assert.equal(state.milestones.marriage?.text, 'Wedding 0');
  for (const kind of ['divorce', 'marriage'] as const) {
    assert.equal((state.episodeArchive?.[kind]?.count ?? 0) + state.episodes!.filter((entry) => entry.kind === kind).length, 3);
  }
  assert.equal((state.episodeArchive?.support?.count ?? 0) + state.episodes!.filter(({ kind }) => kind === 'support').length, 37);
  assert.match(contactHistory(restored, spouse).map(({ text }) => text).join('\n'), /earlier episodes?/);
});

test('shared custody resolves after either parent moves and distant visits leave accounting and ancestry intact', () => {
  for (const whoMoves of ['player', 'other'] as const) {
    const life = createLife(4);
    years(life, 30);
    life.character.city = 'Alder Bay';
    postTransaction(life, 'Test savings', 250000, 'other');
    const other = add(life, 'co-parent', 32, 'Acquaintance');
    const child = addChild(life, other.id, 7);
    const profile = ensureNpc(life, other);
    profile.income = 40000;
    profile.savings = 100000;
    profile.commitments = 2000;
    Object.assign(other.bond, { affection: 100, trust: 100, respect: 100, familiarity: 100 });
    life.social.custody = { [child.id]: { other: other.id, residence: 'shared', since: life.year } };
    if (whoMoves === 'player') assert.equal(relocate(life, 'Bellmere'), null);
    else {
      other.city = 'Bellmere';
      reconcileCustody(life);
    }
    assert.equal(child.city, 'Alder Bay');
    assert.equal(life.social.custody[child.id]?.residence, whoMoves === 'player' ? 'other' : 'player');
    const shared = { type: 'household', action: 'custody', person: other.id, child: child.id, residence: 'shared' } as const;
    assert.match(householdIssue(life, other, shared) ?? '', /same city/);
    const before = life.character.bank;
    settleChildSupport(life);
    assert.equal(life.character.bank - before, whoMoves === 'player' ? 0 : 3600);
    assert.equal(annualChildcare(life) > 0, whoMoves === 'other');
    assert.equal(coveredChildCommitments(life, other.id), whoMoves === 'other' ? 2000 : 0);
    const restored = load(life);
    assert.deepEqual(restored.social.parents[child.id], ['self', other.id]);
    const action = { type: 'household', action: 'custody-visit', person: other.id, child: child.id } as const;
    while (npcRandom(restored, `household:${other.id}:${action.action}`, restored.year).next() >= .1) restored.seed++;
    const result = advance(restored, action).life!;
    const cost = visitFee(restored, child);
    assert.equal(result.character.bank, restored.character.bank - (whoMoves === 'player' ? cost : 0));
    assert.equal(result.social.profiles[other.id]!.savings, restored.social.profiles[other.id]!.savings - (whoMoves === 'other' ? cost : 0));
    assert.equal(result.social.relationships[child.id]?.visit?.city, whoMoves === 'player' ? child.city : undefined);
    assert.equal(result.social.custody?.[child.id]?.residence, whoMoves === 'player' ? 'other' : 'player');
  }
});

test('an encouraging discussion can improve a dependent’s confidence without imposing where they live', () => {
  let success = false;
  for (let seed = 1; seed <= 45 && !success; seed++) {
    const life = createLife(seed);
    years(life, 37);
    const parent = add(life, 'test-guidance-coparent', 37);
    const child = addChild(life, parent.id, 16);
    Object.assign(child.bond, { affection: 95, familiarity: 95, trust: 95, respect: 95, compatibility: 95 });
    assert.equal(applyConnection(life, { type: 'connection', person: child.id, action: 'independence' }), null);
    success = life.social.children[child.id]!.confidence > 50;
    assert.equal(life.social.children[child.id]!.atHome, undefined);
    assert.equal(child.city, life.character.city);
  }
  assert.ok(success);
});

test('school advice applies different attendance and stress effects for supportive and demanding parents', () => {
  for (const firm of [false, true]) {
    const life = createLife(4);
    years(life, 15);
    advanceAcademics(life, seededRandom(life.seed));
    const parent = life.family[0]!;
    Object.assign(parent.bond, { affection: 99, familiarity: 99, trust: 99, respect: 99, compatibility: 99 });
    Object.assign(ensureNpc(life, parent).traits, { empathy: firm ? 60 : 95, ambition: firm ? 90 : 45, temperament: 75 });
    const enrollment = life.academic.enrollment!;
    enrollment.attendance = 70;
    enrollment.stress = 25;
    const result = advance(life, { type: 'connection', person: parent.id, action: 'school' }).life!;
    assert.equal(life.academic.enrollment?.attendance, 70);
    assert.equal(result.academic.enrollment?.attendance, firm ? 72 : 71);
    assert.equal(result.academic.enrollment?.stress, firm ? 26 : 23);
    assert.equal(result.academic.path, life.academic.path);
  }
});
