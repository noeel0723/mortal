import { isSkillId, skills } from '../data/skills.ts';
import { venueFor } from '../data/localVenues.ts';
import { datingProfileIssue, defaultDatingPreferences, validDatingProfile } from './dating.ts';
import { playerGender } from './identity.ts';
import type { DatingProfile } from './dating.ts';
import { datingCandidate, datingPool, datingPoolSizeFor, matchesSearch } from './datingPool.ts';
import type { DatingCandidate } from './datingPool.ts';
import { recordNotice } from './eventNotices.ts';
import { skillsForInterest } from './hobbies.ts';
import { record } from './journal.ts';
import { recordFirstMeeting } from './introductions.ts';
import { changeRomance, loveIssue } from './love.ts';
import { annualLoveSearches, consumeLoveSearch, loveSearchCount } from './loveSearch.ts';
import { npcRandom, remember } from './npcs.ts';
import { validAppearance } from './appearance.ts';
import { founderGenetics, validFounderSnapshot } from './geneticInheritance.ts';
import { generateNpcAppearanceV2 } from './npcAppearance.ts';
import { relationshipMemory } from './relationships.ts';
import { pickStory } from './stories.ts';
import { datingSources } from './socialTypes.ts';
import type { DatingSource, SocialAction } from './socialTypes.ts';
import type { Life } from './types.ts';

export const discoveryEvent = 'social-dating-discovery';
const introductions: Record<DatingSource, string> = {
  spotlight: 'I found their profile while browsing local public figures.',
  date: 'We crossed paths at a local singles event.',
  app: 'I came across this profile on the dating app.',
  lgbtq: 'I came across this profile on the LGBTQ+ dating app.',
  casual: 'I found their profile while looking for a casual date.',
  matchmaking: 'A local matchmaker suggested this profile.',
};
const matchSources: Record<DatingSource, string> = {
  spotlight: 'Through a local profile',
  date: 'Through a local dating encounter',
  app: 'On the dating app',
  lgbtq: 'On the LGBTQ+ dating app',
  casual: 'Through a casual dating search',
  matchmaking: 'Through a local matchmaker',
};

export function updateDatingProfile(life: Life, profile: DatingProfile) {
  const issue = datingProfileIssue(life);
  if (issue) return issue;
  if (!validDatingProfile(profile) || profile.gender === 'nonbinary') return 'Choose valid dating preferences.';
  life.social.datingProfile = { ...profile };
  return null;
}

export function pendingDatingProfile(life: Life) {
  const cycle = life.social.datingCycle;
  const pending = cycle?.pending;
  if (!pending) return undefined;
  const candidate = datingCandidate(life, pending.candidate, cycle.background ?? 1);
  if (pending.appearance) candidate.person.appearance = pending.appearance;
  if (pending.genetics) candidate.person.genetics = pending.genetics;
  const cafe = venueFor(life.character.city, 'cafe');
  const community = venueFor(life.character.city, 'community');
  const inPerson = pending.source === 'date' && cycle.background !== undefined ?
    npcRandom(life, `introduction:${candidate.person.id}`).pick([
      `We started talking while waiting for coffee at ${cafe.name}.`,
      'We stopped to talk on the same walking path in the park.',
      `We were introduced at a neighborhood event at ${community.name}.`,
      `We ended up at the same table at a hobby meetup at ${community.name}.`,
      'Someone we both knew introduced us and we struck up a conversation.',
    ]) : undefined;
  const venue = inPerson?.includes(cafe.name) ? cafe : inPerson?.includes(community.name) ? community : undefined;
  return { ...candidate, intro: inPerson ?? introductions[pending.source], venue };
}

export function validDatingState(life: Life) {
  const { datingProfile, datingCycle, pendingPerson } = life.social;
  const discovering = life.pending === discoveryEvent;
  if (datingProfile !== undefined && (!validDatingProfile(datingProfile) || life.character.age < 18)) return false;
  if (datingCycle === undefined) return !discovering;
  if (!datingCycle || datingCycle.year !== life.year || life.character.age < 18 ||
    (datingCycle.background !== undefined && ![2, 3, 4, 5].includes(datingCycle.background)) ||
    !Array.isArray(datingCycle.viewed) || datingCycle.viewed.length > datingSources.length * annualLoveSearches ||
    new Set(datingCycle.viewed).size !== datingCycle.viewed.length ||
    !datingCycle.viewed.every((index) => Number.isInteger(index) && index >= 0 && index < datingPoolSizeFor(life))) return false;
  const pending = datingCycle.pending;
  if (!discovering) return pending === undefined;
  return !!pending && Number.isInteger(pending.candidate) && !life.character.causeOfDeath && pendingPerson === null && datingSources.includes(pending.source) &&
    (pending.appearance === undefined || validAppearance(pending.appearance)) && validFounderSnapshot(pending.genetics, pending.appearance) &&
    loveSearchCount(life, pending.source) > 0 && datingCycle.viewed.at(-1) === pending.candidate &&
    !life.social.people.some(({ id }) => id === `npc-pool-${life.year}-${pending.candidate}`);
}

export function searchDatingPool(life: Life, action: Extract<SocialAction, { type: 'dating-match' }>) {
  const issue = loveIssue(life, action);
  if (issue) return issue;
  const { source } = action;
  const preferences = action.preferences ?? defaultDatingPreferences;
  const attempt = consumeLoveSearch(life, source);
  const viewed = life.social.datingCycle?.viewed ?? [];
  const eligible = datingPool(life).filter((candidate) => !viewed.includes(candidate.index) &&
    matchesSearch(life, candidate, source, preferences));
  if (preferences.age === 'any') eligible.sort((a, b) => Math.abs(a.person.age - life.character.age) - Math.abs(b.person.age - life.character.age));
  const random = npcRandom(life, `dating-discovery:${source}:${attempt}`, life.year);
  const candidate = eligible.length ? eligible[random.integer(0, Math.min(eligible.length, 12) - 1)] : undefined;
  if (!candidate) {
    recordNotice(life, 'community', 'No Suitable Profiles', 'I didn’t find anyone new who matched my preferences this time.');
    return null;
  }
  const appearance = generateNpcAppearanceV2(life.seed, candidate.person.id, candidate.person);
  life.social.datingCycle = { background: 5, year: life.year,
    viewed: [...viewed, candidate.index], pending: { candidate: candidate.index, source, appearance, genetics: founderGenetics(appearance) } };
  life.pending = discoveryEvent;
  if (!life.seen.includes(discoveryEvent)) life.seen.push(discoveryEvent);
  record(life, 'community', `I discovered ${candidate.person.name}.`);
  return null;
}

function interestResponse(life: Life, candidate: DatingCandidate) {
  const { person, profile, available } = candidate;
  if (!available || !profile.preferences.includes(playerGender(life.character)) || life.character.age < 18) return 'unavailable';
  if (profile.datingGoal === 'not-looking') return 'not-looking';
  const shares = new Set(profile.interests.flatMap(skillsForInterest));
  const shared = life.skills.hobbies.filter((id) => shares.has(id) && skills[id].age <= person.age).length;
  const affinity = 26 + life.character.attributes.looks * .19 + life.character.attributes.charisma * .11 +
    person.bond.compatibility * .14 + shared * 7 + profile.traits.sociability * .09 -
    Math.max(0, Math.abs(person.age - life.character.age) - 6) * 1.1 - (person.city === life.character.city ? 0 : 7);
  return npcRandom(life, `like-response:${person.id}`).next() * 100 < Math.min(82, Math.max(8, affinity)) ? 'matched' : 'declined';
}

export function answerDatingDiscovery(life: Life, liked: boolean) {
  const cycle = life.social.datingCycle;
  const pending = pendingDatingProfile(life);
  if (!cycle?.pending || !pending) return;
  const source = cycle.pending.source;
  life.social.datingCycle = { year: cycle.year, viewed: cycle.viewed, ...(cycle.background ? { background: cycle.background } : {}) };
  const { person, profile } = pending;
  if (!liked) {
    record(life, 'decision', pickStory(life, `dating-pass:${person.id}:${source}`, [
      `I passed on ${person.name}’s profile and kept looking.`,
      `I decided ${person.name} wasn’t quite what I was looking for and moved on.`,
      `I thanked my instincts and passed on connecting with ${person.name}.`,
    ], {}));
    return;
  }
  const result = interestResponse(life, pending);
  if (result !== 'matched') {
    const story = result === 'not-looking' ? pickStory(life, `dating-not-looking:${person.id}`, [
      `${person.name} wasn’t looking to date right now.`,
      `${person.name} let me know they weren’t open to dating at the moment.`,
    ], {}) : result === 'unavailable' ? pickStory(life, `dating-unavailable:${person.id}`, [
      `${person.name} was unavailable to connect.`,
      `${person.name} wasn’t available to start seeing anyone right now.`,
    ], {}) : pickStory(life, `dating-declined:${person.id}:${source}`, [
      `${person.name} didn’t return my interest, so I moved on.`,
      `${person.name} didn’t feel the same spark and passed on my message.`,
      `I reached out to ${person.name}, though they didn’t return my like.`,
    ], {});
    recordNotice(life, 'community', 'No Mutual Match', story);
    return;
  }
  life.social.people.push(person);
  recordFirstMeeting(life, person, matchSources[source], profile, pending.venue ?
    { kind: 'dating', city: pending.venue.city, venueId: pending.venue.id } : undefined);
  const shared = profile.interests
    .map((interest) => isSkillId(interest) ? skills[interest].name : interest)
    .find((label, index) => {
      const raw = profile.interests[index]!;
      return skillsForInterest(raw).some((skill) => life.skills.hobbies.includes(skill)) ||
        life.skills.hobbies.some((skill) => skills[skill].name === label);
    });
  const connectionLine = shared
    ? pickStory(life, `dating-match-shared:${person.id}:${source}`, [
        `${person.name} felt the same way. We bonded over ${shared.toLowerCase()} and agreed to get to know each other.`,
        `${person.name} liked me back, and we hit it off talking about ${shared.toLowerCase()}.`,
      ], {})
    : source === 'date'
      ? pickStory(life, `dating-match-date:${person.id}`, [
          `${person.name} seemed glad we met. We exchanged numbers and agreed to get to know each other.`,
          `Conversation came easily with ${person.name}, and we agreed to stay in touch and see where things go.`,
        ], {})
      : pickStory(life, `dating-match-app:${person.id}:${source}`, [
          `${person.name} liked me back. We started messaging and agreed to get to know each other.`,
          `It was a mutual match with ${person.name}. We traded a few messages and decided to keep talking.`,
          `${person.name} returned my like, and we quickly fell into an easy back-and-forth.`,
        ], {});
  const story = `${connectionLine} ${pending.intro}`;
  changeRomance(life, person.id, 'getting-to-know', story);
  relationshipMemory(life, person.id, 'meeting', 3);
  remember(life, person, story);
  recordNotice(life, 'community', 'Mutual Match', story);
}
