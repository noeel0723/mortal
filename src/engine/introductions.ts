import { ensureNpc } from './npcs.ts';
import { cityIdFor } from '../data/geography.ts';
import type { MeetingPlace, NpcProfile } from './socialTypes.ts';
import type { Contact, Life } from './types.ts';

export function hasMetPlayer(life: Life, id: string) {
  return !life.social.profiles[id]?.unmet;
}

export function metThroughNightlife(life: Life, id: string) {
  const source = life.social.profiles[id]?.firstMeeting?.source;
  return source === 'At an afterparty' || !!source?.startsWith('At a nightlife outing in ');
}

export function neighborhoodSite(life: Life) {
  const city = cityIdFor(life.character.city);
  let hash = 2166136261;
  for (const character of life.property.residence) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
  return `${city}-${(hash >>> 0).toString(36)}`;
}

export function recordFirstMeeting(life: Life, person: Contact, source: string, initialProfile?: NpcProfile, place?: MeetingPlace) {
  const existing = life.social.profiles[person.id];
  if (existing && !existing.unmet) return false;
  if (!existing && initialProfile) life.social.profiles[person.id] = initialProfile;
  const profile = ensureNpc(life, person);
  delete profile.unmet;
  profile.firstMeeting = { year: life.year, source, ...(place && { place }) };
  profile.lastInteraction = life.year;
  return true;
}

export function introductionsList(people: readonly Contact[]) {
  return new Intl.ListFormat('en', { type: 'conjunction' }).format(people.map(({ name }) => name));
}
