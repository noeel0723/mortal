import { libraryHobbies } from '../data/libraryEvents.ts';
import { venueFor } from '../data/localVenues.ts';
import { skills } from '../data/skills.ts';
import { recordNotice } from './eventNotices.ts';
import { friendshipExperience } from './friendships.ts';
import { hobbyGroupContact, personalizedLibraryHobbies, sharedHobbies } from './hobbies.ts';
import { clamp, record } from './journal.ts';
import { neighborhoodSite, recordFirstMeeting } from './introductions.ts';
import { communicationCapacity, ensureNpc, makeNpc, npcRandom, remember } from './npcs.ts';
import { communicationEnded, inPersonIssue, recordSocialExperience, relationshipMemory, trackConnection } from './relationships.ts';
import { findContact } from './school.ts';
import { availability, contextualOutcome } from './socialContext.ts';
import { meetingSources } from './socialTypes.ts';
import type { MeetingSource } from './socialTypes.ts';
import { pickStory } from './stories.ts';
import type { Life } from './types.ts';
import { validAppearance } from './appearance.ts';
import { founderGenetics, validFounderSnapshot } from './geneticInheritance.ts';
import { generateNpcAppearanceV2 } from './npcAppearance.ts';

const sources = {
  neighborhood: { age: 8, title: 'A New Neighbor' },
  hobbies: { age: 8, title: 'At the Hobby Group' },
  library: { age: 5, title: 'A Shared Hobby' },
};
const meetingKey = (source: MeetingSource) => `meeting:${source}`;

function knownGuest(life: Life, source: MeetingSource) {
  const person = source === 'hobbies' ? hobbyGroupContact(life) : undefined;
  return person && !inPersonIssue(life, person, 'local') ? person : findContact(life, `npc-meet-${source}-${life.year}`);
}

export function meetingIssue(life: Life, source: MeetingSource) {
  if (life.character.causeOfDeath || life.pending) return 'Resolve the current life event first.';
  if (life.character.age < sources[source].age) return `Available from age ${sources[source].age}.`;
  if (!knownGuest(life, source) && !communicationCapacity(life)) {
    return 'Your social circle is full.';
  }
  return null;
}

function meetingDetails(life: Life, source: MeetingSource) {
  const random = npcRandom(life, meetingKey(source), life.year);
  const known = knownGuest(life, source);
  const age = Math.min(114, Math.max(sources[source].age, life.character.age + random.integer(-3, 3)));
  const newcomer = known ? undefined : makeNpc(life, `npc-meet-${source}-${life.year}`, age, 'Acquaintance', undefined, { legacyAppearance: true });
  if (newcomer && life.social.pendingMeetingAppearance) newcomer.appearance = life.social.pendingMeetingAppearance;
  if (newcomer && life.social.pendingMeetingGenetics) newcomer.genetics = life.social.pendingMeetingGenetics;
  const person = known ?? newcomer!;
  const hobby = source === 'hobbies' ? (known ? sharedHobbies(life, known)[0] : life.skills.hobbies.find((id) => skills[id].age <= person.age)) : undefined;
  const interests = source === 'library' ? personalizedLibraryHobbies(life) : [];
  const libraryInterest = source === 'library' ? interests[random.integer(0, Math.max(0, interests.length - 1))] ?? random.pick(libraryHobbies) : undefined;
  const name = person.name;
  const introductions = {
    neighborhood: [
      `I met ${name} while picking up a parcel in my neighborhood. They offered to show me a shortcut home.`,
      `I held the gate open for ${name} in my neighborhood. They recognized me from walks around the block.`,
      `At the neighborhood market, ${name} asked if I knew which stall had the fresh bread.`,
      `I noticed ${name} watering the plants outside in my neighborhood. They waved me over.`,
      `I met ${name} when the wind blew their shopping list under my feet in my neighborhood.`,
      `${name} and I reached for the same bench in my neighborhood. There was room for both of us.`,
    ],
    hobbies: [
      `I ${known ? 'ran into' : 'met'} ${name} at a hobby group. We ended up sharing a table.`,
      `I ${known ? 'ran into' : 'met'} ${name} at a hobby group when we both volunteered for the same demonstration.`,
      `I ${known ? 'ran into' : 'met'} ${name} at a hobby group. They offered to trade supplies so we could both get started.`,
      `I ${known ? 'ran into' : 'met'} ${name} at a hobby group just as everyone was pairing up.`,
      `I ${known ? 'ran into' : 'met'} ${name} at a hobby group after their project made me laugh.`,
    ],
    library: [
      `I met ${name} at the library when we both reached for the same book.`,
      `I met ${name} at the library after they left a bookmark on the table beside mine.`,
      `At the library, ${name} asked if the chair across from me was free.`,
      `I met ${name} while we compared handwritten book recommendations on the library noticeboard.`,
      `I met ${name} in the library line. They were returning a book I had been waiting for.`,
      `At the library, ${name} spotted me looking through a stack they had just finished browsing.`,
    ],
  } satisfies Record<MeetingSource, [string, ...string[]]>;
  const suffix = hobby ? ` We both enjoy ${skills[hobby].name}.` : libraryInterest ? ` We both enjoy ${libraryInterest}.` : '';
  const story = known && source !== 'hobbies' ? `I ran into ${name} ${source === 'library' ? 'at the library' : 'in my neighborhood'} again.` :
    random.pick(introductions[source]);
  const location = source === 'library' ? venueFor(life.character.city, 'library') : source === 'hobbies' ? venueFor(life.character.city, 'community') : undefined;
  const intro = story + suffix + (location ? ` We met at ${location.name}.` : '');
  return { person, newcomer, interest: hobby ?? libraryInterest, intro, title: sources[source].title };
}

export function pendingMeeting(life: Life) {
  const source = life.social.pendingMeeting;
  return source ? meetingDetails(life, source) : undefined;
}

export function validPendingMeeting(life: Life) {
  const { pendingMeeting: source } = life.social;
  const appearance = life.social.pendingMeetingAppearance;
  const genetics = life.social.pendingMeetingGenetics;
  if (life.pending !== 'social-meeting') return source === undefined && appearance === undefined && genetics === undefined;
  return source !== undefined && meetingSources.includes(source) && life.social.pendingPerson === null &&
    (appearance === undefined || validAppearance(appearance)) && validFounderSnapshot(genetics, appearance) &&
    life.character.age >= sources[source].age && life.usedActions.includes(meetingKey(source));
}

export function startMeeting(life: Life, source: MeetingSource) {
  const issue = meetingIssue(life, source);
  if (issue) return issue;
  if (!life.usedActions.includes(meetingKey(source))) life.usedActions.push(meetingKey(source));
  life.social.pendingMeeting = source;
  life.pending = 'social-meeting';
  if (!life.seen.includes(life.pending)) life.seen.push(life.pending);
  const { newcomer, intro } = meetingDetails(life, source);
  if (newcomer) {
    const appearance = generateNpcAppearanceV2(life.seed, newcomer.id, newcomer);
    life.social.pendingMeetingAppearance = appearance;
    life.social.pendingMeetingGenetics = founderGenetics(appearance);
  }
  record(life, 'community', intro);
  return null;
}

export function answerMeeting(life: Life, accepted: boolean) {
  const source = life.social.pendingMeeting;
  const meeting = pendingMeeting(life);
  delete life.social.pendingMeeting;
  delete life.social.pendingMeetingAppearance;
  delete life.social.pendingMeetingGenetics;
  if (!source || !meeting) return;
  const { person, newcomer, interest } = meeting;
  const name = person.name;
  if (!accepted) {
    record(life, 'decision', pickStory(life, `meeting-pass:${source}`, [
      `I smiled at ${name} and carried on with my plans.`,
      `I waved goodbye to ${name} and left before the conversation got very far.`,
      `I decided to keep to myself and said goodbye to ${name}.`,
    ]));
    return;
  }
  if (communicationEnded(life, person.id)) {
    recordNotice(life, 'community', 'Maybe Another Time', `${name} wanted to keep their distance.`);
    return;
  }
  const occasion = { key: `meeting:${source}`, location: 'local' } as const;
  const unavailable = availability(life, person, occasion);
  if (unavailable) {
    if (!newcomer) trackConnection(life, person.id, occasion.key);
    recordNotice(life, 'community', 'Maybe Another Time', `I reached out to ${name}. ${unavailable.reason}`);
    return;
  }
  if (newcomer) {
    life.social.people.push(newcomer);
    const city = life.character.city;
    recordFirstMeeting(life, newcomer, { neighborhood: 'In my neighborhood', hobbies: 'At a hobby group', library: 'At the library' }[source],
      undefined, source === 'neighborhood' ? { kind: 'neighborhood', city, site: neighborhoodSite(life) } :
        source === 'library' ? { kind: 'library', city, venueId: venueFor(city, 'library').id } :
          { kind: 'community', city, venueId: venueFor(city, 'community').id });
  }
  const profile = ensureNpc(life, person);
  if (newcomer && interest) profile.interests = [interest, ...profile.interests.filter((item) => item !== interest).slice(0, 1)];
  const outcome = contextualOutcome(life, person, occasion);
  trackConnection(life, person.id, occasion.key);
  person.bond.affection = clamp(person.bond.affection + Math.round(outcome.weight * 3));
  person.bond.familiarity = clamp(person.bond.familiarity + Math.round(4 * Math.max(0, outcome.weight)));
  const conversations = {
    neighborhood: [`I traded local recommendations with ${name}. We agreed to say hello next time.`,
      `${name} told me a funny story about the block. We stayed to chat longer than planned.`,
      `I walked down the street with ${name} and we found a spot to meet again.`,
      `I shared my favorite place in the neighborhood with ${name}, and they offered to show me theirs.`],
    hobbies: [`${name} and I compared what we were working on and swapped a few tips.`,
      `I teamed up with ${name} for the next exercise. We agreed to work together again.`,
      `I helped ${name} finish a small project and they invited me back for the next session.`,
      `I shared a trick with ${name}. Their version worked even better than mine.`],
    library: [`I compared reading lists with ${name}. We picked a book to discuss next time.`,
      `${name} and I walked through the shelves together and wrote down each other’s recommendations.`,
      `I asked ${name} about the book they were carrying. One question turned into a long conversation.`,
      `I helped ${name} track down a title and agreed to catch up on our next visit.`],
  };
  const intro = outcome.weight < 0 ? `I spoke with ${name} at ${{ neighborhood: 'a spot in the neighborhood', hobbies: 'the hobby group', library: 'the library' }[source]}.` :
    pickStory(life, `meeting-chat:${source}`, conversations[source], true);
  const story = `${intro} ${outcome.note}`;
  if (newcomer) relationshipMemory(life, person.id, 'meeting', 2, true, { text: story, source: 'experienced' });
  recordSocialExperience(life, person, occasion.key, outcome.weight, story);
  remember(life, person, story);
  friendshipExperience(life, person, outcome.weight);
  recordNotice(life, 'community', newcomer ? 'A New Acquaintance' : 'A Good Catch-Up', story, { happiness: Math.round(outcome.weight * 2) });
}
