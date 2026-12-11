import { libraryHobbies } from '../data/libraryEvents.ts';
import { isSkillId, physicalSkill, skills } from '../data/skills.ts';
import type { SkillId } from '../data/skills.ts';
import { recordNotice } from './eventNotices.ts';
import { relationshipResult, relationshipSnapshot, socialMood } from './activityEffects.ts';
import { entertainmentCity, entertainmentLocationIssue, recordEntertainment } from './entertainment.ts';
import { discoverInterest } from './interests.ts';
import { leisureBudgetIssue, useLeisureAllowance } from './lifestyleProgress.ts';
import { medicalMobilityIssue } from './medicalFunction.ts';
import { familyRecreationIssue, learnNpcPreference, recreationGuest, sharedInterestFit } from './npcRecreation.ts';
import { hobbySessionLimit } from './personalHobbyTypes.ts';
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
  return friends || partner || isFamily(life, person.id);
}

const sharedHobbyLimit = (life: Life, person: Contact) =>
  activeFor(life, person.id) || isFamily(life, person.id) || person.bond.affection >= 65 ? 2 : 1;

export function sharedHobbyIssue(life: Life, person: Contact, id: SkillId) {
  const blocked = openingIssue(life) ?? contactIssue(life, person);
  if (blocked) return blocked;
  if (!isSkillId(id) || !canShareHobby(life, person) || !sharedHobbies(life, person).includes(id)) return 'Choose a hobby you share with a friend or partner.';
  const effort = physicalSkill(id) || id === 'dance' ? 11 : undefined;
  const meeting = inPersonIssue(life, person, 'local') ?? entertainmentLocationIssue(life, effort) ??
    familyRecreationIssue(life, person) ?? (effort === undefined ? null : medicalMobilityIssue(life, effort, person.id)) ?? leisureBudgetIssue(life);
  if (meeting) return meeting;
  if (person.city !== entertainmentCity(life) && !life.travel?.active?.companions.some(({ id }) => id === person.id)) {
    return 'You need to be in the same city.';
  }
  const attempts = life.usedActions.filter((entry) => entry === `shared-hobby-attempt:${person.id}`).length;
  if (attempts >= sharedHobbyLimit(life, person)) return 'You’ve already invited them to practice enough times this year.';
  if (hobbyParticipationCount(life, id) >= hobbySessionLimit) return 'You’ve finished this hobby’s sessions for the year.';
  if (Math.min(person.age, life.character.age) < skills[id].age) return `Available from age ${skills[id].age}.`;
  return null;
}

export function spendTimeOnHobby(life: Life, person: Contact, id: SkillId) {
  const issue = sharedHobbyIssue(life, person, id);
  if (issue) return issue;
  const name = skills[id].name;
  const topic = `hobby:${id}`;
  const attempts = life.usedActions.filter((entry) => entry === `shared-hobby-attempt:${person.id}`).length;
  const priorShared = life.entertainment?.filter(({ year, activity, party }) =>
    year === life.year && activity === 'shared-hobby' && party?.guests.some((guest) => guest.id === person.id)).length ?? 0;
  const occasion = { key: 'shared-recreation', location: 'local', demanding: physicalSkill(id) || id === 'dance',
    affinity: sharedInterestFit(life, person, [topic]), topic } as const;
  const unavailable = availability(life, person, occasion);
  const outcome = contextualOutcome(life, person, occasion);
  trackConnection(life, person.id, occasion.key);
  life.usedActions.push(`shared-hobby-attempt:${person.id}`);
  if (unavailable) {
    recordNotice(life, 'community', 'Maybe Another Time', `I invited ${person.name} to practice ${name}. ${unavailable.reason}`);
    return null;
  }
  const random = skillRandom(life.seed, `share:${person.id}:${id}:${life.year}:${attempts}`);
  const opening = random.pick([
    `I spent an afternoon practicing ${name} with ${person.name}.`,
    `${person.name} and I set ourselves a small ${name} challenge and compared how we did.`,
    `${person.name} and I traded ideas while working on ${name} together.`,
    `I met up with ${person.name} for an unhurried ${name} session.`,
  ]);
  const note = outcome.weight <= -.35 && random.next() < .5 ? random.pick([
    `Even though we both like ${name}, our pace didn’t really match today.`,
    `We share an interest in ${name}, but the session still felt a bit off.`,
  ]) : outcome.note;
  const story = `${opening} ${note}`;
  const bond = person.bond;
  const before = bond.affection;
  const snapshot = relationshipSnapshot(life, person);
  const bondScale = priorShared === 0 ? 1 : .5;
  const affectionDelta = outcome.weight > 0 ? Math.round(4 * outcome.weight * bondScale) : Math.round(4 * outcome.weight);
  bond.affection = clamp(before + affectionDelta);
  bond.familiarity = clamp(bond.familiarity + Math.round(3 * Math.max(0, outcome.weight) * bondScale));
  const { benefit, sequence } = useLeisureAllowance(life);
  if (benefit > 0 && outcome.weight >= .35 && hobbyParticipationCount(life, id) === 0) incidentalPractice(life, id, 1, 45);
  remember(life, person, story, outcome.weight <= -.60);
  const effective = outcome.weight > 0 ? outcome.weight * bondScale : outcome.weight;
  recordSocialExperience(life, person, occasion.key, effective, story);
  friendshipExperience(life, person, effective);
  const moodScale = outcome.weight > 0 ? benefit : benefit > 0 ? 1 : 0;
  const enjoyment = outcome.weight > .7 ? 'favorite' : outcome.weight >= .35 ? 'enjoyed' : outcome.weight <= -.35 ? 'disappointed' : 'quiet';
  recordEntertainment(life, 'community', 'A Shared Interest', story, {
    kind: 'entertainment', activity: 'shared-hobby', ref: id, city: entertainmentCity(life), sequence,
    party: { mode: isFamily(life, person.id) ? 'family' : 'social', guests: [recreationGuest(person)], unitPrice: 0, cost: 0 },
  }, enjoyment, 0, socialMood(life, 3 * outcome.weight * moodScale, -2 * outcome.weight * moodScale))
    .relationships = [relationshipResult(life, person, snapshot)];
  noteHobbyParticipation(life, id);
  discoverInterest(life, topic, enjoyment, 'shared-hobby');
  learnNpcPreference(life, person, [topic], outcome.weight);
  return null;
}
