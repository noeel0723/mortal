import { recordNotice } from './eventNotices.ts';
import { changeBond, relationshipResult, relationshipSnapshot, socialMood, tenseInteraction } from './activityEffects.ts';
import { contactIssue } from './interactions.ts';
import { friendshipExperience } from './friendships.ts';
import { remember } from './npcs.ts';
import { familyRelation } from './kinship.ts';
import { relationshipGroups } from './relationshipDirectory.ts';
import { timeTogetherStory } from './relationshipStories.ts';
import { canMeetRecreationally, lastSuccessfulContact, recordSocialExperience, relationshipState, sharedMeetingPlace, sharesRelationshipHome,
  takingSpace, trackConnection } from './relationships.ts';
import { availability, contextualOutcome } from './socialContext.ts';
import type { Life, RelationshipResult } from './types.ts';

const annualKey = 'spend-time-all:annual-benefit';

function availableContacts(life: Life) {
  const { parents, family, relatives, extended, partners, friends } = relationshipGroups(life);
  const closeExtended = extended.filter((person) => !familyRelation(life, person.id)?.startsWith('former-') &&
    (sharesRelationshipHome(life, person) || person.bond.trust >= 45 && life.year - lastSuccessfulContact(life, person) <= 6));
  const people = [...parents, ...family, ...relatives, ...closeExtended, ...(life.character.age >= 18 ? partners : []), ...friends];
  return [...new Map(people.map((person) => [person.id, person])).values()]
    .filter((person) => !contactIssue(life, person) && !takingSpace(life, person.id) && !relationshipState(life, person.id)?.archived);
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
  const first = !life.usedActions.includes(annualKey);
  let nearby = 0;
  let distant = 0;
  let enjoyed = 0;
  for (const person of contacts) {
    const before = relationshipSnapshot(life, person);
    const local = canMeetRecreationally(life, person);
    const campusOrWork = local ? undefined : sharedMeetingPlace(life, person);
    const remote = !local && !campusOrWork;
    const atHome = !remote && sharesRelationshipHome(life, person);
    const occasion = { key: 'spend-time-all', location: remote ? 'remote' : campusOrWork ? 'shared' : 'local',
      demanding: !remote && !atHome && !campusOrWork } as const;
    const unavailable = availability(life, person, occasion);
    if (unavailable) {
      trackConnection(life, person.id, occasion.key);
      continue;
    }
    const outcome = contextualOutcome(life, person, occasion);
    trackConnection(life, person.id, occasion.key);
    if (remote) distant += 1;
    else nearby += 1;
    const reception = !first && outcome.weight > 0 ? 0 : outcome.weight;
    if (reception > 0) changeBond(person, { affection: 4, familiarity: 3 }, reception);
    else tenseInteraction(person, reception);
    enjoyed += Math.max(0, reception);
    const intro = campusOrWork ? `I caught up with ${person.name} while we were both ${campusOrWork.kind === 'Campus' ? 'on campus' : 'at work'}.` :
      reception < 0 ? `I ${remote ? 'called' : 'spent some time with'} ${person.name}.` : timeTogetherStory(life, person, remote, stories);
    const entry = `${intro} ${outcome.note}`;
    recordSocialExperience(life, person, occasion.key, reception, entry);
    remember(life, person, entry, reception <= -.60);
    friendshipExperience(life, person, reception);
    results.push(relationshipResult(life, person, before));
  }
  if (first && results.length) life.usedActions.push(annualKey);
  const total = nearby + distant;
  const missed = contacts.length - total;
  const summary = total ? `I made time for ${total} ${total === 1 ? 'person' : 'people'} close to me. ` +
    `${nearby ? 'I spent time with the people who could meet nearby.' : ''}${nearby && distant ? ' ' : ''}${distant ? 'I caught up with others by phone.' : ''}` :
    'I reached out to the people closest to me, but nobody could make time.';
  const notice = recordNotice(life, 'community', 'Time With Everyone', summary + (total && missed ?
    ` ${missed === 1 ? 'One person was' : `${missed} people were`} unavailable.` : ''),
  socialMood(life, Math.min(enjoyed, 8), -Math.min(enjoyed, 5)));
  if (results.length) notice.relationships = results;
  return null;
}
