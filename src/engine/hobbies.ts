import { libraryHobbies } from '../data/libraryEvents.ts';
import { isSkillId, skills } from '../data/skills.ts';
import type { SkillId } from '../data/skills.ts';
import { recordNotice, resultMeter } from './eventNotices.ts';
import { discoverInterest } from './interests.ts';
import { useLeisureAllowance } from './lifestyleProgress.ts';
import { hobbyParticipationCount, noteHobbyParticipation } from './personalHobbies.ts';
import { friendshipExperience } from './friendships.ts';
import { contactIssue } from './interactions.ts';
import { activeFor, inPersonIssue, recordSocialExperience, trackConnection } from './relationships.ts';
import { clamp } from './journal.ts';
import { allContacts, isFamily, npcProfile, remember } from './npcs.ts';
import { incidentalPractice, openingIssue, skillRandom } from './skills.ts';
import { availability, contextualOutcome } from './socialContext.ts';
import type { Contact, Life } from './types.ts';

const links: Readonly<Record<string, readonly SkillId[]>> = {
  reading: ['writing', 'foreign-languages'], cooking: ['cooking'], hiking: ['running', 'fitness', 'photography'],
  music: ['guitar', 'piano', 'violin', 'drums', 'singing'], sketching: ['drawing', 'painting'],
  chess: ['chess'], gardening: ['cooking', 'photography'], photography: ['photography'],
  'reading mystery stories': ['writing'], 'drawing comics': ['drawing', 'writing'],
  'looking at star maps': ['mathematics', 'photography'], 'playing chess': ['chess'],
  'making paper crafts': ['drawing', 'painting'], 'reading about animals': ['writing'],
};

export function interestsMatch(interests: readonly string[], topics: readonly string[]) {
  const relevant = new Set<string>(topics.flatMap((topic) => [topic, ...skillsForInterest(topic)]));
  return interests.some((interest) => relevant.has(interest) || skillsForInterest(interest).some((skill) => relevant.has(skill)));
}

export function skillsForInterest(interest: string): readonly SkillId[] {
  const exact = Object.hasOwn(links, interest) ? links[interest] : undefined;
  return [...new Set([...(exact ?? []), ...(isSkillId(interest) ? [interest] : [])])];
}

export function personalizedLibraryHobbies(life: Life) {
  return libraryHobbies.filter((interest) => skillsForInterest(interest).some((id) => life.skills.hobbies.includes(id)));
}

export function sharedHobbies(life: Life, person: Contact) {
  if (!life.skills.hobbies.length) return [];
  const interests = npcProfile(life, person).interests;
  const contactSkills = [...interests, ...('hobby' in person ? [person.hobby] : [])].flatMap(skillsForInterest);
  return life.skills.hobbies.filter((id) => contactSkills.includes(id));
}

export function hobbyGroupContact(life: Life) {
  if (!life.skills.hobbies.length) return undefined;
  const matches = allContacts(life).filter((person) => !isFamily(life, person.id) && person.city === life.character.city &&
    Math.abs(person.age - life.character.age) <= 4 && !contactIssue(life, person) && sharedHobbies(life, person).length);
  if (!matches.length) return undefined;
  return matches[skillRandom(life.seed, `hobby-group:${life.year}`).integer(0, matches.length - 1)];
}

export function canShareHobby(life: Life, person: Contact) {
  const friends = 'friend' in person && person.friend && !npcProfile(life, person).formerFriend;
  const partner = activeFor(life, person.id);
  return friends || partner;
}

export function sharedHobbyIssue(life: Life, person: Contact, id: SkillId) {
  const blocked = openingIssue(life) ?? contactIssue(life, person);
  if (blocked) return blocked;
  if (!isSkillId(id) || !canShareHobby(life, person) || !sharedHobbies(life, person).includes(id)) return 'Choose a hobby you share with a friend or partner.';
  const meeting = inPersonIssue(life, person, 'local');
  if (meeting) return meeting;
  if (Math.min(person.age, life.character.age) < skills[id].age) return `Available from age ${skills[id].age}.`;
  return null;
}

export function spendTimeOnHobby(life: Life, person: Contact, id: SkillId) {
  const issue = sharedHobbyIssue(life, person, id);
  if (issue) return issue;
  const name = skills[id].name;
  const occasion = { key: `hobby:${id}`, location: 'local', demanding: true } as const;
  const unavailable = availability(life, person, occasion);
  const outcome = contextualOutcome(life, person, occasion);
  trackConnection(life, person.id, occasion.key);
  if (unavailable) {
    recordNotice(life, 'community', 'Maybe Another Time', `I invited ${person.name} to practice ${name}. ${unavailable.reason}`);
    return null;
  }
  const random = skillRandom(life.seed, `share:${person.id}:${id}:${life.year}`);
  const story = `${random.pick([`I spent an afternoon practicing ${name} with ${person.name}.`,
    `${person.name} and I set ourselves a small ${name} challenge and compared how we did.`])} ${outcome.note}`;
  const bond = person.bond;
  const before = bond.affection;
  bond.affection = clamp(before + Math.round(4 * outcome.weight));
  bond.compatibility = clamp(bond.compatibility + Math.round(2 * outcome.weight));
  bond.familiarity = clamp(bond.familiarity + Math.round(3 * Math.max(0, outcome.weight)));
  const { benefit } = useLeisureAllowance(life);
  if (benefit > 0 && outcome.weight >= .35 && hobbyParticipationCount(life, id) === 0) incidentalPractice(life, id, 1, 45);
  remember(life, person, story, outcome.weight <= -.60);
  recordSocialExperience(life, person, occasion.key, outcome.weight, story);
  friendshipExperience(life, person, outcome.weight);
  const moodScale = outcome.weight > 0 ? benefit : 1;
  recordNotice(life, 'community', 'A Shared Interest', story, { happiness: Math.round(3 * outcome.weight * moodScale),
    stress: Math.round(-2 * outcome.weight * moodScale) }).meter =
    resultMeter('Affection', before, bond.affection);
  noteHobbyParticipation(life, id);
  discoverInterest(life, `hobby:${id}`, outcome.weight > .7 ? 'favorite' : outcome.weight >= .35 ? 'enjoyed' :
    outcome.weight <= -.35 ? 'disappointed' : 'quiet', 'shared-hobby');
  return null;
}
