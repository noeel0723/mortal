import { personalInterestCatalog } from '../data/interests.ts';
import { childStaysWithPlayer } from './household.ts';
import { activeNpcCustody, legalCaregivers } from './legalStatus.ts';
import { clamp } from './journal.ts';
import { npcProfile, npcRandom } from './npcs.ts';
import { interestAffinity } from './interests.ts';
import { knownPreferenceLimit } from './socialRecreationTypes.ts';
import type { SocialRecreationState } from './socialRecreationTypes.ts';
import type { Contact, Life } from './types.ts';

export const recreationSocialState = (life: Life): SocialRecreationState => life.socialRecreation ??= { known: {}, presentations: [] };
export const recreationGuest = ({ id, name, age }: Contact) => ({ id, name, age });

export function familyRecreationIssue(life: Life, person: Contact) {
  if (person.age < 18 && life.social.children[person.id] && !childStaysWithPlayer(life, person.id)) {
    return 'They are staying with another caregiver.';
  }
  if (life.character.age < 18 && person.age >= 18 && life.social.parents.self?.includes(person.id) &&
    !legalCaregivers(life).includes(person.id)) return 'They aren’t your current caregiver.';
  return null;
}

const interestRoots: Readonly<Record<string, string>> = {
  Movies: 'film', Television: 'film', Music: 'music', 'Video Games': 'games', Reading: 'reading',
  Sports: 'hiking', 'Arts & Culture': 'sketching', 'Learning & Nature': 'hiking',
};

export function npcRecreationAffinity(life: Life, person: Contact, id: string) {
  const topic = personalInterestCatalog[id];
  if (!topic || person.age < topic.age) return undefined;
  const { traits, interests } = npcProfile(life, person);
  const related = interests.some((interest) => interest === interestRoots[topic.group] ||
    interest === 'reading about animals' && id === 'subject:nature' ||
    interest === 'photography' && id === 'subject:photography' ||
    topic.suggestions.some((skill) => skill === interest));
  const base = npcRandom(life, `recreation-taste:${person.id}:${id}`).integer(24, 76);
  const temperament = topic.group === 'Sports' ? (traits.sociability - 50) / 9 :
    topic.group === 'Reading' ? (traits.discipline - 50) / 10 : 0;
  return clamp(Math.round(base + (related ? 13 : 0) + temperament + (life.socialRecreation?.known[person.id]?.[id]?.change ?? 0)));
}

export function sharedInterestFit(life: Life, person: Contact, ids: readonly string[]) {
  if (!ids.length) return 0;
  const scores = ids.map((id) => {
    const theirs = npcRecreationAffinity(life, person, id) ?? 50;
    const skill = personalInterestCatalog[id]?.suggestions.some((it) => life.skills.hobbies.includes(it));
    const yours = interestAffinity(life, id) ?? (skill ? 60 : 50);
    const familiarity = Math.min(1, person.bond.familiarity / 55);
    return (theirs - 50) / 9 + Math.min(Math.max(0, yours - 50), Math.max(0, theirs - 50)) * familiarity / 14;
  });
  return scores.reduce((sum, value) => sum + value, 0) / scores.length;
}

export function learnNpcPreference(life: Life, person: Contact, topics: readonly string[], experience?: number) {
  const eligible = topics.filter((id) => npcRecreationAffinity(life, person, id) !== undefined);
  const previous = life.socialRecreation?.known[person.id];
  const topic = eligible.find((id) => !previous?.[id]) ?? eligible[0];
  if (!topic || !person.alive || activeNpcCustody(life, person.id)) return;
  const current = previous?.[topic];
  if (!current && Object.keys(previous ?? {}).length >= knownPreferenceLimit || current?.updated === life.year) return;
  const change = Math.max(-10, Math.min(10, (current?.change ?? 0) + (experience === undefined ? 0 : experience >= .55 ? 2 : experience < 0 ? -2 : 0)));
  recreationSocialState(life).known[person.id] = {
    ...previous, [topic]: { discovered: current?.discovered ?? life.year, updated: life.year, change },
  };
}

const conversationTopics = ['music:jazz', 'music:rock', 'movie:mystery', 'movie:animation', 'games:strategy',
  'reading:fiction', 'subject:photography', 'subject:nature', 'subject:art', 'sports:football', 'hobby:chess'];

export function discloseRecreationPreference(life: Life, person: Contact) {
  if (person.bond.familiarity < 48 || npcRandom(life, `recreation-disclosure:${person.id}`, life.year).next() >= .35) return;
  const key = `recreation-disclosure:${person.id}`;
  if (life.usedActions.includes(key)) return;
  life.usedActions.push(key);
  const unseen = conversationTopics.filter((id) => !life.socialRecreation?.known[person.id]?.[id]);
  const interest = unseen.sort((a, b) => (npcRecreationAffinity(life, person, b) ?? 0) - (npcRecreationAffinity(life, person, a) ?? 0))[0];
  if (interest) learnNpcPreference(life, person, [interest]);
}

export function knownRecreationPreferences(life: Life, person: Contact) {
  return Object.keys(life.socialRecreation?.known[person.id] ?? {}).map((id) => {
    const preference = npcRecreationAffinity(life, person, id);
    const topic = personalInterestCatalog[id]?.title;
    return { id, topic, label: (preference ?? 50) >= 77 ? 'Favorite' : (preference ?? 50) >= 60 ? 'Enjoys' :
      (preference ?? 50) < 34 ? 'Little interest' : 'Interested in' };
  });
}
