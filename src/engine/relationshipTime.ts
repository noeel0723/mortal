import { recordNotice } from './eventNotices.ts';
import { changeBond, relationshipResult, relationshipSnapshot, tenseInteraction } from './activityEffects.ts';
import { contactIssue } from './interactions.ts';
import { friendshipExperience } from './friendships.ts';
import { record } from './journal.ts';
import { isFamily, remember } from './npcs.ts';
import { relationshipGroups } from './relationshipDirectory.ts';
import { timeTogetherStory } from './relationshipStories.ts';
import { inPersonIssue, recordSocialExperience, takingSpace, trackConnection } from './relationships.ts';
import { availability, contextualOutcome } from './socialContext.ts';
import type { Life, RelationshipResult } from './types.ts';

function availableContacts(life: Life) {
  const { parents, family, relatives, extended, partners, friends, former } = relationshipGroups(life);
  const people = [...parents, ...family, ...relatives, ...extended, ...(life.character.age >= 18 ? partners : []), ...friends, ...former];
  return [...new Map(people.map((person) => [person.id, person])).values()]
    .filter((person) => !contactIssue(life, person) && !takingSpace(life, person.id));
}

export function spendTimeAllIssue(life: Life) {
  if (life.character.causeOfDeath || life.pending) return 'Resolve the current life event first.';
  if (life.character.age < 3) return 'Available from age 3.';
  if (!availableContacts(life).length) return 'Nobody is available to spend time with.';
  return null;
}

export function spendTimeWithAll(life: Life) {
  const issue = spendTimeAllIssue(life);
  if (issue) return issue;
  const contacts = availableContacts(life);
  const stories = new Set<string>();
  const results: RelationshipResult[] = [];
  let enjoyed = 0;
  for (const person of contacts) {
    const before = relationshipSnapshot(life, person);
    const remote = !!inPersonIssue(life, person);
    const story = timeTogetherStory(life, person, remote, stories);
    const occasion = { key: 'spend-time-all', location: remote ? 'remote' : 'local', demanding: !remote } as const;
    const unavailable = availability(life, person, occasion);
    const outcome = contextualOutcome(life, person, occasion);
    trackConnection(life, person.id, occasion.key);
    if (unavailable) {
      record(life, 'community', `I reached out to ${person.name}. ${unavailable.reason}`);
      results.push(relationshipResult(life, person, before));
      continue;
    }
    const reception = outcome.weight;
    if (reception > 0) changeBond(person, { affection: 4, familiarity: 3 }, reception);
    else tenseInteraction(person, reception);
    enjoyed += Math.max(0, reception);
    const intro = reception < 0 ? `I ${remote ? 'called' : 'spent some time with'} ${person.name}.` : story;
    const entry = `${intro} ${outcome.note}`;
    if (reception > 0) recordSocialExperience(life, person, occasion.key, reception, entry);
    remember(life, person, entry, reception <= -.60);
    friendshipExperience(life, person, reception);
    record(life, isFamily(life, person.id) ? 'family' : 'community', entry);
    results.push(relationshipResult(life, person, before));
  }
  recordNotice(life, 'community', 'Time With Everyone',
    `I made time for ${contacts.length} ${contacts.length === 1 ? 'person' : 'people'} in my life.`,
    { happiness: Math.min(Math.round(enjoyed), 8), stress: -Math.min(Math.round(enjoyed), 5) }).relationships = results;
  return null;
}
