import { recordNotice } from './eventNotices.ts';
import { record } from './journal.ts';
import { settleHousehold } from './household.ts';
import { hasMetPlayer } from './introductions.ts';
import { yearsKnown } from './narrativeContext.ts';
import { archivePatientCases } from './medicalRecords.ts';
import { relationshipMemory, relationshipSatisfaction, relationshipState, stateFor } from './relationships.ts';
import { ensureNpc, isFamily, npcProfile } from './npcs.ts';
import { familyRole } from './kinship.ts';
import { settleNpcWidowhood } from './npcUnions.ts';
import { seededRandom } from './random.ts';
import { findContact } from './school.ts';
import { socialEvents } from './socialTypes.ts';
import { closeNpcEmployment } from './workplace.ts';
import type { Category, Contact, DeathResponse, Effect, Life } from './types.ts';

function roleAtDeath(life: Life, person: Contact) {
  const status = life.social.romances.find((entry) => entry.person === person.id)?.status;
  if (status === 'married') return { woman: 'Wife', man: 'Husband', nonbinary: 'Spouse' }[person.gender];
  if (status === 'engaged') return 'Fiancé(e)';
  if (status === 'dating' || status === 'committed') return 'Partner';
  if (status === 'broken-up') return 'Former Partner';
  if (status === 'divorced') return 'Former Spouse';
  return familyRole(life, person) ?? ('friend' in person && person.friend ? 'Friend' : person.role);
}

const romanceDeathText = 'The relationship ended after their death.';

export function closeNpcRomanceOnDeath(life: Life, person: Contact, year = life.year) {
  const romance = life.social.romances.find(({ person: id, ended }) => id === person.id && ended === null);
  if (!romance || person.alive) return false;
  const married = romance.status === 'married';
  if (married) settleHousehold(life, person, true);
  romance.status = married ? 'widowed' : 'broken-up';
  romance.ended = Math.max(romance.wedding ?? romance.engagement ?? romance.started, Math.min(life.year, year));
  romance.history = [...romance.history.slice(-29), { year: romance.ended, text: romanceDeathText }];
  const relationship = stateFor(life, person.id);
  relationship.endedBecause = 'death';
  delete relationship.apartUntil;
  delete relationship.move;
  delete relationship.visit;
  delete relationship.promise;
  return true;
}

export function restoreLegacyRomanticDeath(life: Life) {
  for (const romance of life.social.romances) {
    if (romance.status !== 'widowed' || romance.wedding !== null || findContact(life, romance.person)?.alive !== false) continue;
    const state = life.social.relationships[romance.person];
    if (state?.endedBecause !== 'death' && !romance.history.some(({ year, text }) => year === romance.ended && text === romanceDeathText)) continue;
    romance.status = 'broken-up';
    stateFor(life, romance.person).endedBecause = 'death';
  }
}

export function recordContactDeath(life: Life, person: Contact, cause: string, category: Category, effects?: Effect) {
  if (!person.alive) return;
  const role = roleAtDeath(life, person);
  const state = relationshipState(life, person.id);
  const memories = npcProfile(life, person).memories.length;
  const attachment = state?.perspective?.player ?? (isFamily(life, person.id) ? 65 : person.bond.affection * .6);
  const loss = Math.min(95, Math.round(relationshipSatisfaction(life, person) * .34 + attachment * .48 + Math.min(12, memories * 2) +
    (/accident|sudden/i.test(cause) ? 10 : 0)));
  closeNpcEmployment(life, person, 'died');
  person.alive = false;
  archivePatientCases(life, person.id);
  settleNpcWidowhood(life, person);
  const romance = closeNpcRomanceOnDeath(life, person);
  if (life.social.pendingPerson === person.id || life.social.pendingGuest === person.id) {
    life.social.pendingPerson = null;
    delete life.social.pendingGuest;
    if (socialEvents.some((event) => event === life.pending)) life.pending = null;
  }
  const recreation = life.socialRecreation;
  const invitation = recreation?.invitation;
  if (recreation && invitation?.status === 'pending' &&
    (invitation.initiator.id === person.id || invitation.plan.guests.includes(person.id))) {
    recreation.invitation = { ...invitation, status: 'expired' };
    life.notices = life.notices.filter(({ entry }) => entry !== invitation.entry);
  }
  for (const edge of life.social.graph ?? []) if (edge.people.includes(person.id) && edge.state !== 'historical') {
    edge.state = 'historical';
    edge.changed = life.year;
  }
  const profile = ensureNpc(life, person);
  delete profile.familyStudies;
  delete profile.educationOffer;
  if (life.livingLaw) life.livingLaw.npcCases = life.livingLaw.npcCases.map((entry) => {
    if (entry.person !== person.id) return entry;
    if (entry.custody && !entry.custody.exit) return { ...entry, custody: { ...entry.custody,
      exit: { year: Math.min(life.year, entry.custody.admitted + entry.custody.duration), reason: 'death' } } };
    if (entry.stage !== 'resolved') return { ...entry, stage: 'resolved', verdict: 'terminated', resolved: life.year };
    return entry;
  });
  if (!hasMetPlayer(life, person.id)) return;
  if (!romance && !isFamily(life, person.id) && (!('friend' in person) || !person.friend) &&
    life.year - profile.lastInteraction > 3) return;
  const known = yearsKnown(life, person);
  const longevity = known !== null && known >= 10 ? ` We had known each other for ${known} years.` : '';
  const text = romance ? `I lost ${person.name} this year. They died at age ${person.age} from ${cause.toLowerCase()}.${longevity}` :
    `I learned that ${person.name} passed away at age ${person.age} from ${cause.toLowerCase()}.${longevity}`;
  if (loss >= 26) stateFor(life, person.id).grief = { since: life.year, intensity: loss };
  if (loss >= 26) relationshipMemory(life, person.id, 'bereavement', -loss, true, { text, source: 'reported' });
  const notice = recordNotice(life, category, 'Death', text, loss >= 26 && !life.character.causeOfDeath ?
    { ...effects, happiness: Math.min(effects?.happiness ?? 0, -Math.round(loss * .12)), stress: Math.max(effects?.stress ?? 0, Math.round(loss * .09)) } : effects);
  notice.details = { kind: 'death', person: person.id, age: person.age, role, cause };
}

export function recordPlayerDeath(life: Life, cause: string) {
  const { age } = life.character;
  const notice = recordNotice(life, 'life', 'End of Life', `My life ended at age ${age}. The cause was ${cause.toLowerCase()}.`);
  notice.details = { kind: 'death', person: 'self', age, role: 'Your Character', cause };
}

export function respondToDeath(life: Life, entry: number, response: DeathResponse) {
  const notice = life.notices[0];
  if (life.pending || life.character.causeOfDeath || !notice || notice.entry !== entry || notice.details?.kind !== 'death' ||
    (response !== 'honor' && response !== 'skip' && response !== 'surprise')) return 'This choice is no longer available.';
  const person = findContact(life, notice.details.person);
  if (!person || person.alive) return 'This choice is no longer available.';
  const honor = response === 'honor' || (response === 'surprise' &&
    seededRandom(life.seed ^ Math.imul(entry + 1, 0x9e3779b9)).next() < .5);
  life.notices = life.notices.slice(1);
  const state = relationshipState(life, person.id);
  if (honor && state?.grief) state.grief = { ...state.grief, intensity: Math.max(0, state.grief.intensity - 8), lastMemorial: life.year };
  const text = !honor ? `I chose to remember ${person.name} in my own way and didn’t go to the funeral.` :
    person.city === life.character.city ? `I attended ${person.name}’s funeral and shared a memory with the people there.` :
      `I sent condolences to ${person.name}’s loved ones and shared a memory from afar.`;
  record(life, 'decision', text, honor ? { stress: -2 } : undefined);
  return null;
}
