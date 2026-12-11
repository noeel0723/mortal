import { closeKin } from './kinship.ts';
import { policyForCity } from '../data/nationalPolicies.ts';
import { familyArchiveIds, newPeopleLimit } from './npcs.ts';
import { activeNpcCustody } from './legalStatus.ts';
import type { Contact, Life } from './types.ts';

export const npcUnionLimit = 128;
export const unionEndReasons = ['breakup', 'death', 'divorce', 'widowed'] as const;
export type NpcUnion = { people: [string, string]; since: number; married?: number; id?: string;
  separation?: { year: number; resumed?: number }; ended?: { year: number; reason: typeof unionEndReasons[number] } };

export function activeNpcUnion(life: Life, id: string) {
  return life.social.unions?.find((entry) => !entry.ended && entry.people.includes(id));
}

export const unionOther = (union: NpcUnion, id: string) => union.people[0] === id ? union.people[1] : union.people[0];
export const unionId = (people: readonly string[], since: number) => `union:${[...people].sort().join(':')}:${since}`;

export function startNpcUnion(life: Life, a: Contact, b: Contact, married = false) {
  const first = life.social.profiles[a.id];
  const second = life.social.profiles[b.id];
  if (!first || !second || a.id === b.id || !a.alive || !b.alive || Math.min(a.age, b.age) < 18 || closeKin(life, a.id, b.id) ||
    activeNpcCustody(life, a.id) || activeNpcCustody(life, b.id) ||
    life.social.romances.some(({ person, ended }) => ended === null && (person === a.id || person === b.id)) ||
    activeNpcUnion(life, a.id) || activeNpcUnion(life, b.id) || (first.localPartner && first.localPartner !== b.id) ||
    (second.localPartner && second.localPartner !== a.id) || (life.social.unions?.length ?? 0) >= npcUnionLimit) return undefined;
  if (married && Math.min(a.age, b.age) < policyForCity(a.city).family.marriageAge) return undefined;
  const occupied = life.social.people.length + (life.social.pregnancies?.length ?? 0);
  if (occupied > newPeopleLimit) {
    const archived = familyArchiveIds(life);
    const reactivated = Number(archived.has(a.id)) + Number(archived.has(b.id));
    if (occupied - archived.size + reactivated > newPeopleLimit) return undefined;
  }
  const people: [string, string] = [a.id, b.id];
  const id = unionId(people, life.year);
  if (life.social.unions?.some((union) => unionId(union.people, union.since) === id)) return undefined;
  const union: NpcUnion = { people, id, since: life.year, ...(married ? { married: life.year } : {}) };
  (life.social.unions ??= []).push(union);
  first.localPartner = b.id;
  second.localPartner = a.id;
  return union;
}

export function finishNpcUnion(life: Life, union: NpcUnion, reason: typeof unionEndReasons[number], year = life.year) {
  if (union.ended) return;
  union.id ??= unionId(union.people, union.since);
  union.ended = { year, reason };
  for (const id of union.people) {
    const profile = life.social.profiles[id];
    if (profile?.localPartner === unionOther(union, id)) profile.localPartner = null;
  }
}

export function settleNpcWidowhood(life: Life, person: Contact) {
  const union = activeNpcUnion(life, person.id);
  if (union) finishNpcUnion(life, union, union.married === undefined ? 'death' : 'widowed');
  const profile = life.social.profiles[person.id];
  if (!profile?.localPartner) return;
  const other = life.social.profiles[profile.localPartner];
  if (other?.localPartner === person.id) other.localPartner = null;
  profile.localPartner = null;
}

export function restoreLegacyNpcUnions(life: Life, contacts: readonly Contact[]) {
  const byId = new Map(contacts.map((person) => [person.id, person]));
  for (const union of life.social.unions ?? []) {
    if (union.id) continue;
    if (union.people.some((id) => !byId.get(id)?.alive)) {
      const deaths = union.people.map((id) => byId.get(id)!).filter((person) => !person.alive)
        .map((person) => life.social.profiles[person.id]!.born + person.age);
      const year = Math.min(life.year, Math.max(union.married ?? union.since, Math.min(...deaths)));
      finishNpcUnion(life, union, union.married === undefined ? 'death' : 'widowed', year);
      continue;
    }
    for (const id of union.people) {
      const profile = life.social.profiles[id]!;
      const partner = unionOther(union, id);
      const old = life.social.profiles[profile.localPartner ?? ''];
      if (profile.localPartner !== partner && old?.localPartner === id) old.localPartner = null;
      profile.localPartner = partner;
    }
    union.id = unionId(union.people, union.since);
  }
  for (const person of contacts) {
    const profile = life.social.profiles[person.id]!;
    if (profile.localPartner && (!person.alive || !byId.get(profile.localPartner)?.alive ||
      life.social.profiles[profile.localPartner]?.localPartner !== person.id)) profile.localPartner = null;
  }
}
