import { recordNotice } from './eventNotices.ts';
import { policyForCity } from '../data/nationalPolicies.ts';
import { familySurname, giveFamilyBirthSurname, initialLineageSurnames, lastNameOf, parentSurname } from './familyNames.ts';
import { initializedLineage } from './geneticInheritance.ts';
import { conditionInitialFamily } from './initialFamilyGenetics.ts';
import { hasMetPlayer, introductionsList, recordFirstMeeting } from './introductions.ts';
import { record } from './journal.ts';
import { closeKin, familyRelation } from './kinship.ts';
import { activeNpcCustody } from './legalStatus.ts';
import { allContacts, ensureNpc, familyArchiveIds, hasPeopleRoom, initialNpcProfile, makeNpc, npcRandom, recordedBiologicalParents, remember } from './npcs.ts';
import { activeNpcUnion, finishNpcUnion, npcUnionLimit, startNpcUnion, unionId, unionOther } from './npcUnions.ts';
import { relationshipEpisode } from './relationships.ts';
import { findContact } from './school.ts';
import type { SocialPerson } from './socialTypes.ts';
import type { Contact, Life } from './types.ts';
import type { NpcUnion } from './npcUnions.ts';
import { activeGenders } from '../data/veyra.ts';

const relativeLimit = 22;
function room(life: Life, count = 1) {
  const archived = familyArchiveIds(life);
  return hasPeopleRoom(life, count + 1) && life.social.people.filter((person) => !archived.has(person.id) &&
    (person.role !== 'Acquaintance' || person.id.startsWith('npc-family-partner-'))).length + count <= relativeLimit;
}

function addRelative(life: Life, id: string, age: number, role: SocialPerson['role'], parents: string[] = [], city = life.character.city,
  biological: readonly string[] = [], naming?: { gender?: Contact['gender']; surname?: string }, source = 'At birth') {
  const person = makeNpc(life, id, age, role, undefined, {
    gender: naming?.gender, biologicalParents: biological.length ? recordedBiologicalParents(life, biological) : undefined, city,
  });
  const name = naming?.surname ?? parentSurname(life, parents);
  if (name !== undefined) giveFamilyBirthSurname(life, person, name);
  life.social.people.push(person);
  recordFirstMeeting(life, person, source);
  if (parents.length) life.social.parents[id] = parents;
  return person;
}

export function olderSiblingAtBirth(life: Life) {
  const parents = life.family;
  const oldest = Math.min(13, ...parents.map(({ age }) => age - 18));
  const random = npcRandom(life, 'older-sibling');
  if (!parents.length || oldest < 1 || random.next() >= .24) return;
  const count = Math.min(oldest, random.next() < .30 ? 2 + Number(random.next() < .26) : 1);
  const ages = Array.from({ length: oldest }, (_, i) => i + 1);
  for (let index = 0; index < count; index++) {
    const sibling = addRelative(life, `npc-sibling-older-${index + 1}`, ages.splice(random.integer(0, ages.length - 1), 1)[0]!,
      'Sibling', parents.map(({ id }) => id), life.character.city, life.character.genetics?.biologicalParents);
    remember(life, sibling, 'An older sibling welcomed me home.');
  }
}

export function grandparentsAtBirth(life: Life) {
  if (life.character.age !== 0) return;
  const lineages = initialLineageSurnames(life, life.character.birthSurname ?? life.character.lastName, life.family.length === 2);
  for (const [index, parent] of life.family.entries()) {
    if (life.social.parents[parent.id]?.length) continue;
    const random = npcRandom(life, `grandparents-at-birth:${parent.id}`);
    const elders: SocialPerson[] = [];
    const first = random.pick(activeGenders);
    const candidates = [first, first === 'woman' ? 'man' : 'woman'] as const;
    for (const [slot, gender] of candidates.entries()) {
      if (random.next() >= (slot === 0 ? .82 : .62) || !room(life)) continue;
      const id = `npc-grandparent-${index + 1}${slot === 0 ? '' : '-second'}`;
      const branchName = parent.birthSurname ?? lastNameOf(parent);
      const surname = gender === 'man' || !branchName ? branchName :
        parent.role === 'Mother' ? lineages.maternalGrandmother : lineages.paternalGrandmother;
      const elder = addRelative(life, id, parent.age + random.integer(19, 34), 'Grandparent', [], parent.city, [], { gender, surname });
      elders.push(elder);
    }
    if (elders.length) {
      const ancestors = elders.map(({ id }) => id);
      life.social.parents[parent.id] = ancestors;
      if (parent.genetics) {
        conditionInitialFamily(life.seed, parent.id, parent.genetics, elders);
        parent.genetics = initializedLineage(parent.genetics, ancestors);
      }
    }
    const [firstElder, secondElder] = elders;
    if (firstElder && secondElder) startNpcUnion(life, firstElder, secondElder, true);
  }
}

export function meetInLaws(life: Life, spouse: Contact) {
  const random = npcRandom(life, `in-laws:${spouse.id}`, life.year);
  const parents = [...(life.social.parents[spouse.id] ?? [])];
  const origin = spouse.birthSurname ?? parentSurname(life, parents) ?? lastNameOf(spouse);
  const source = `Through ${spouse.name} at our wedding`;
  const introduced: Contact[] = [];
  for (const [id, usualGender] of [[`npc-in-law-${spouse.id}`, 'man'], [`npc-in-law-two-${spouse.id}`, 'woman']] as const) {
    if (parents.length >= 2 || !room(life) || findContact(life, id)) continue;
    const age = spouse.age + random.integer(19, 33);
    if (age >= 93 || random.next() >= .76) continue;
    const otherGender = findContact(life, parents[0])?.gender;
    const gender = otherGender === 'man' ? 'woman' : otherGender === 'woman' ? 'man' : usualGender;
    const surname = gender === 'man' ? origin : familySurname(life, `in-law:${spouse.id}`,
      [origin, ...parents.map((parent) => lastNameOf(findContact(life, parent)!))]);
    const inLaw = addRelative(life, id, age, 'Relative', [], spouse.city, [], { gender, surname }, source);
    parents.push(inLaw.id);
    life.social.parents[spouse.id] = parents;
    remember(life, inLaw, `I got to know ${spouse.name}’s family around our wedding.`);
    introduced.push(inLaw);
  }
  if (parents.length && room(life) && random.next() < .35 && !findContact(life, `npc-in-law-sibling-${spouse.id}`)) {
    const parentAges = parents.map((id) => findContact(life, id)!.age);
    const age = Math.min(Math.max(18, spouse.age - 2), ...parentAges.map((age) => age - 18));
    introduced.push(addRelative(life, `npc-in-law-sibling-${spouse.id}`, age, 'Relative', parents, spouse.city,
      spouse.genetics?.biologicalParents?.filter((id) => parents.includes(id)), { surname: origin }, source));
  }
  if (introduced.length) record(life, 'family', `I met ${introductionsList(introduced)} from ${spouse.name}’s family around our wedding.`);
}

function advanceKin(life: Life, age: number) {
  const random = npcRandom(life, 'extended-family', life.year);
  if ((age === 7 || age === 10) && room(life, 2) && random.next() < .44) {
    const parent = life.family.find(({ id, age: parentAge }) => parentAge >= 27 && life.social.parents[id]?.length &&
      !findContact(life, `npc-aunt-uncle-${id}`));
    if (parent) {
      const elderAges = life.social.parents[parent.id]!.map((id) => findContact(life, id)!.age);
      const aunt = addRelative(life, `npc-aunt-uncle-${parent.id}`, Math.min(parent.age - 2, ...elderAges.map((age) => age - 18)),
        'Relative', [...life.social.parents[parent.id]!], parent.city,
        parent.genetics?.biologicalParents?.filter((id) => life.social.parents[parent.id]!.includes(id)), { surname: parent.birthSurname },
        `Through my ${parent.role.toLowerCase()}`);
      const cousin = addRelative(life, `npc-cousin-${parent.id}`, Math.min(8, aunt.age - 18), 'Relative', [aunt.id], parent.city, [aunt.id],
        undefined, `Through my ${parent.role.toLowerCase()}`);
      record(life, 'family', `My ${parent.role.toLowerCase()} introduced me to ${aunt.name} and my cousin ${cousin.name} during a family visit.`);
    }
  }
  const living = life.family.filter(({ alive }) => alive);
  if (age < 5 || age > 17 || living.length !== 1 || !room(life, 2) || random.next() >= .045 ||
    (life.social.unions?.length ?? 0) >= npcUnionLimit) return;
  const parent = living[0]!;
  if (activeNpcUnion(life, parent.id) || ensureNpc(life, parent).localPartner) return;
  const source = `Through my ${parent.role.toLowerCase()}`;
  const partner = addRelative(life, `npc-step-parent-${parent.id}-${life.year}`, Math.min(85, Math.max(23, parent.age + random.integer(-5, 6))),
    'Relative', [], parent.city, [], undefined, source);
  const union = startNpcUnion(life, parent, partner, true)!;
  const sibling = random.next() < .68 ? addRelative(life, `npc-step-sibling-${parent.id}-${life.year}`, Math.min(age, partner.age - 18),
    'Relative', [partner.id], parent.city, [], undefined, source) : undefined;
  const story = `${parent.name} married ${partner.name}. I met ${partner.name}${sibling ? ` and my new step-sibling, ${sibling.name},` : ''} around the wedding.`;
  relationshipEpisode(life, parent.id, 'marriage', 10, story, union.id);
  recordNotice(life, 'family', 'A Blended Family', story);
}

function introduceFamilyPartner(life: Life, union: NpcUnion, relative: Contact, partner: Contact) {
  if (hasMetPlayer(life, partner.id) || union.ended || life.year <= union.since ||
    (union.separation && union.separation.resumed === undefined) ||
    relative.city !== life.character.city || partner.city !== life.character.city) return;
  const married = union.married !== undefined;
  if (!married && npcRandom(life, `family-introduction:${relative.id}:${partner.id}`, life.year).next() >= .55) return;
  const parent = relative.role === 'Father' || relative.role === 'Mother' ? `my ${relative.role.toLowerCase()}` : undefined;
  if (recordFirstMeeting(life, partner, `Through ${parent ?? relative.name}`)) {
    const who = parent ? `My ${relative.role.toLowerCase()}` : relative.name;
    record(life, 'family', `${who} introduced me to ${partner.name} during a family visit. ${married ?
      `${relative.name} and ${partner.name} had gotten married.` : `${relative.name} had been seeing ${partner.name}.`}`);
  }
}

function unionUpdate(life: Life, union: NpcUnion, a: Contact, b: Contact) {
  const { year } = life;
  if (year <= union.since) return;
  const id = union.id ?? unionId(union.people, union.since);
  const random = npcRandom(life, id, year);
  const first = ensureNpc(life, a);
  const second = ensureNpc(life, b);
  const loyalty = (first.traits.loyalty + second.traits.loyalty) / 2;
  const aligned = first.preferences.includes(b.gender) && second.preferences.includes(a.gender);
  const together = a.city === b.city && !activeNpcCustody(life, a.id) && !activeNpcCustody(life, b.id);
  const civil = policyForCity(a.city).family;
  const pending = union.separation && union.separation.resumed === undefined ? union.separation : undefined;
  if (pending) {
    if (year <= pending.year) return;
    if (together && aligned && random.next() < .13 + loyalty / 360) {
      union.separation = { ...pending, resumed: year };
      return { kind: 'reconciliation', title: 'A Family Reconciliation', story: `${a.name} and ${b.name} reconciled after living apart.` } as const;
    }
    if (year - pending.year >= 3 || random.next() < .24) {
      finishNpcUnion(life, union, 'divorce');
      return { kind: 'divorce', title: 'A Family Divorce', story: `${a.name} and ${b.name} divorced. Their family ties remain in our history.` } as const;
    }
    return;
  }
  const matched = random.next();
  if (union.married !== undefined) {
    if (year - union.married >= 2 && matched < .013 + (100 - loyalty) / 3500 + (together ? 0 : .045)) {
      union.separation = { year };
      return { kind: 'separation', title: 'A Family Separation', story: `${a.name} and ${b.name} decided to live separately.` } as const;
    }
  } else if (!aligned || matched < .055 + (together ? 0 : .08)) {
    finishNpcUnion(life, union, 'breakup');
    return { kind: 'breakup', title: 'A Family Breakup', story: `${a.name} and ${b.name} stopped seeing each other.` } as const;
  } else if (year - union.since >= 2 && together && Math.min(a.age, b.age) >= civil.marriageAge &&
    first.savings >= Math.ceil(civil.marriageFee / 2) && second.savings >= Math.floor(civil.marriageFee / 2) &&
    matched < .17 + loyalty / 460) {
    first.savings -= Math.ceil(civil.marriageFee / 2);
    second.savings -= Math.floor(civil.marriageFee / 2);
    union.married = year;
    return { kind: 'marriage', title: 'A Family Wedding', story: `${a.name} and ${b.name} got married.` } as const;
  }
}

export function advanceFamilyNetwork(life: Life) {
  advanceKin(life, life.character.age);
  const contacts = allContacts(life);
  const people = new Map(contacts.map((person) => [person.id, person]));
  const playerPartners = new Set(life.social.romances.filter(({ ended }) => ended === null).map(({ person }) => person));
  const direct = contacts.filter((person) => person.alive && person.age >= 18 &&
    (person.role === 'Child' || person.role === 'Sibling' || life.social.parents.self?.includes(person.id) || person.id.startsWith('npc-step-sibling-')));
  const directIds = new Set(direct.map(({ id }) => id));
  let notices = 0;
  for (const union of life.social.unions ?? []) {
    if (union.ended) continue;
    const [a, b] = union.people.map((id) => people.get(id));
    if (!a?.alive || !b?.alive) {
      finishNpcUnion(life, union, union.married === undefined ? 'death' : 'widowed');
      continue;
    }
    const family = directIds.has(a.id) || directIds.has(b.id);
    const update = unionUpdate(life, union, a, b);
    const relative = directIds.has(a.id) ? a : b;
    if (family) introduceFamilyPartner(life, union, relative, relative === a ? b : a);
    if (update) {
      remember(life, a, update.story);
      remember(life, b, update.story);
      if (family && hasMetPlayer(life, a.id) && hasMetPlayer(life, b.id)) {
        for (const person of [a, b]) if (directIds.has(person.id)) relationshipEpisode(life, person.id, update.kind,
          update.kind === 'marriage' || update.kind === 'reconciliation' ? 12 : -10, update.story, union.id ?? unionId(union.people, union.since));
        const story = update.kind === 'marriage' ? `I learned that ${a.name} and ${b.name} got married.` : `I heard that ${update.story}`;
        if (update.kind === 'marriage' || notices++ < 2) recordNotice(life, 'family', update.title, story);
        else record(life, 'family', story);
      }
    }
    const descendant = relative.role === 'Child' || relative.role === 'Sibling' || relative.id.startsWith('npc-step-sibling-');
    if (!family || !descendant || union.ended || union.married === undefined || (union.separation && union.separation.resumed === undefined) ||
      a.city !== b.city || activeNpcCustody(life, a.id) || activeNpcCustody(life, b.id) ||
      Math.min(a.age, b.age) > 44 || Math.max(a.age, b.age) > 58) continue;
    const children = Object.entries(life.social.parents).filter(([id, ids]) => ids.includes(relative.id) && people.get(id)?.alive);
    const youngest = children.reduce((age, [id]) => Math.min(age, people.get(id)?.age ?? Infinity), Infinity);
    if (children.length >= 3 || youngest < 2 || ensureNpc(life, relative).progression?.detailed !== life.year ||
      !room(life) || npcRandom(life, `family-child:${relative.id}`, life.year).next() >= .19) continue;
    const newborn = addRelative(life, `npc-family-baby-${relative.id}-${life.year}`, 0, 'Relative', [...union.people], a.city, union.people, undefined, 'Through family');
    const story = `I welcomed ${newborn.name} into the family after ${relative.name} became a parent.`;
    relationshipEpisode(life, relative.id, 'birth', 16, story, newborn.id);
    if (familyRelation(life, newborn.id)) {
      if (notices++ < 2) recordNotice(life, 'family', 'Our Family Grew', story);
      else record(life, 'family', story);
    }
  }
  for (const relative of direct) {
    if ((life.social.unions?.length ?? 0) >= npcUnionLimit || activeNpcUnion(life, relative.id) || playerPartners.has(relative.id)) continue;
    if (life.social.parents.self!.includes(relative.id) && life.family.some((other) => other.id !== relative.id && other.alive)) continue;
    const profile = ensureNpc(life, relative);
    const previous = life.social.unions?.filter(({ people, ended }) => !!ended && people.includes(relative.id)).at(-1);
    if (previous?.ended && life.year - previous.ended.year < 2) continue;
    const random = npcRandom(life, `family-life:${relative.id}`, life.year);
    if (profile.progression?.detailed !== life.year || activeNpcCustody(life, relative.id) ||
      profile.localPartner || random.next() >= .055 + profile.traits.sociability / 850) continue;
    const oldPartner = previous && people.get(unionOther(previous, relative.id));
    if (oldPartner?.alive && oldPartner.city === relative.city && room(life) && !activeNpcUnion(life, oldPartner.id) && !playerPartners.has(oldPartner.id) &&
      !ensureNpc(life, oldPartner).localPartner && !closeKin(life, relative.id, oldPartner.id) && previous?.ended?.reason !== 'widowed' && random.next() < .31) {
      if (startNpcUnion(life, relative, oldPartner)) remember(life, relative, `Started seeing ${oldPartner.name} again.`);
      continue;
    }
    if (!room(life)) continue;
    const id = `npc-family-partner-${relative.id}-${life.year}`;
    const partner = makeNpc(life, id, Math.max(18, Math.min(98, relative.age + random.integer(-8, 8))), 'Acquaintance', undefined, { city: relative.city });
    if (!profile.preferences.includes(partner.gender) || !initialNpcProfile(life, partner).preferences.includes(relative.gender)) continue;
    life.social.profiles[partner.id] = { ...initialNpcProfile(life, partner), unmet: true };
    if (startNpcUnion(life, relative, partner)) {
      life.social.people.push(partner);
      remember(life, relative, `Started seeing ${partner.name}.`);
    } else delete life.social.profiles[partner.id];
  }
}
