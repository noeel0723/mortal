import { sharedHobbies } from './hobbies.ts';
import { clinicalDefinition } from '../data/medicalCatalog.ts';
import { medicalMobilityIssue } from './medicalFunction.ts';
import { mostSevereIllness } from './healthTypes.ts';
import { inpatient } from './advancedMedical.ts';
import { activeNpcCustody, legalCaregivers } from './legalStatus.ts';
import { contextualNightlifeNote } from './nightlifeStories.ts';
import { isFamily, npcProfile, npcRandom } from './npcs.ts';
import { communicationEnded, inPersonIssue, recentConnections, relationshipState, socialReturn, takingSpace, visibleConcerns } from './relationships.ts';
import { conversationReactionsFor, socialNarratives } from './socialNarratives.ts';
import { pickStory } from './stories.ts';
import type { Contact, Life } from './types.ts';

export type SocialOccasion = { key: string; location?: 'local' | 'shared' | 'remote'; cost?: number; group?: readonly string[]; demanding?: boolean; topic?: string; affinity?: number };
export type SocialAvailability = { reason: string; alternative?: string };

export function availability(life: Life, person: Contact, occasion: SocialOccasion): SocialAvailability | null {
  const profile = npcProfile(life, person);
  if (!person.alive) return { reason: 'They are no longer available.' };
  if (activeNpcCustody(life, person.id)) return { reason: 'They weren’t available through this contact option.' };
  if (occasion.location !== 'remote' && life.illnesses.some((item) => item.patient === person.id && inpatient(item))) {
    return { reason: 'They weren’t available to meet while receiving care.' };
  }
  if (communicationEnded(life, person.id) || takingSpace(life, person.id)) return { reason: 'They asked for some space.' };
  if (occasion.location && occasion.location !== 'remote' && inPersonIssue(life, person, occasion.location)) return {
    reason: 'They couldn’t meet in person right now.', alternative: 'We could catch up from a distance.',
  };
  const illness = mostSevereIllness(life.illnesses.filter((item) => !clinicalDefinition(item.illness)), person.id);
  const elderly = person.age >= 65;
  if (person.health < 23 || (occasion.demanding && (person.health < (elderly ? 52 : 40) ||
    illness?.level === 'severe' || illness?.level === 'moderate' || medicalMobilityIssue(life, 9, person.id)))) return {
    reason: 'They were recovering and needed to rest.', alternative: 'We could keep it brief another time.',
  };
  if ((occasion.cost ?? 0) > Math.max(0, profile.savings - profile.commitments)) return {
    reason: 'They said the outing was outside their budget.', alternative: 'They suggested doing something free next time.',
  };
  const company = occasion.group ?? [];
  if (company.length >= 2 && occasion.demanding && life.illnesses.some((item) =>
    item.patient === person.id && item.illness === 'hearing-loss' && item.status !== 'managed')) return {
    reason: 'They preferred somewhere where it would be easier to follow the conversation.',
    alternative: 'They suggested meeting in a quieter place.',
  };
  if (life.social.graph?.some(({ people, type }) => type === 'rival' && people.includes(person.id) &&
    people.some((id) => id !== person.id && company.includes(id)))) return {
    reason: 'They decided to sit this one out because someone they’ve had a disagreement with was going.',
    alternative: 'They offered to meet one-on-one instead.',
  };
  if (company.length >= 2 && profile.traits.sociability < 32) return {
    reason: 'They wanted a quieter day instead of joining a group.', alternative: 'They suggested a smaller get-together.',
  };
  const repairing = ['discuss', 'reconcile', 'counseling', 'apologize', 'connection:reconnect'].includes(occasion.key);
  if (!repairing && (visibleConcerns(life, person.id).some(({ severity }) => severity >= 72) || person.bond.resentment >= 75)) return {
    reason: 'They still felt hurt about what happened before.', alternative: 'They asked for time to cool off.',
  };
  if (!occasion.demanding) return null;
  const random = npcRandom(life, `availability:${person.id}:${occasion.key}`, life.year).next();
  const youngChild = Object.entries(life.social.children).some(([id, record]) =>
    !record.supportEnded && life.year - record.year < 6 && life.social.parents[id]?.includes(person.id));
  if ((youngChild || profile.localHousehold === 'family') && random < .16) return {
    reason: 'They had family responsibilities that day.', alternative: 'They suggested a shorter visit next time.',
  };
  if (profile.status === 'employed' && random < .16 + profile.traits.discipline / 650) return {
    reason: 'Their work schedule was full.', alternative: 'They suggested catching up on a quieter day.',
  };
  if (profile.status === 'student' && random < .23) return {
    reason: 'They had schoolwork to finish.', alternative: 'They suggested a different day.',
  };
  return null;
}

export const socialOutcomes = [
  { title: 'Conflict', weight: -.60 },
  { title: 'Unpleasant Experience', weight: -.35 },
  { title: 'Awkward Experience', weight: -.15 },
  { title: 'Ordinary Interaction', weight: .35 },
  { title: 'Enjoyable Experience', weight: .75 },
  { title: 'Memorable Experience', weight: 1 },
] as const;
export type SocialOutcome = { title: string; note: string; weight: number; successful: boolean };

export function contextualOutcome(life: Life, person: Contact, occasion: SocialOccasion): SocialOutcome {
  const { affection, trust, respect, familiarity, compatibility, resentment } = person.bond;
  const profile = npcProfile(life, person);
  const { stress, health, charisma } = life.character.attributes;
  const concerns = visibleConcerns(life, person.id)[0]?.severity ?? 0;
  const past = (relationshipState(life, person.id)?.memories ?? []).slice(-5).reduce((total, { kind, impact }) =>
    total + (kind === 'experience' || kind === 'support' || kind === 'conflict' ? Math.max(-4, Math.min(3, impact * .25)) : 0), 0);
  const shared = Math.min(12, sharedHobbies(life, person).length * 5);
  const recent = recentConnections(life, person.id);
  const context = occasion.group?.length ? profile.traits.sociability * .06 : profile.traits.empathy * .06;
  const age = Math.min(life.character.age, person.age);
  const youngFamily = age < 13 && isFamily(life, person.id);
  const caregiver = life.character.age < 3 && legalCaregivers(life).includes(person.id) || person.age < 3 && life.social.parents[person.id]?.includes('self');
  const juvenile = youngFamily ? (caregiver ? 22 : 11) : age < 13 ? 4 : 0;
  const score = 15 + juvenile + affection * .10 + trust * .13 + respect * .09 + familiarity * .08 + compatibility * (youngFamily ? .05 : .12) +
    profile.traits.empathy * .09 + charisma * .04 + (health + person.health) * .065 + shared + context + past + (occasion.affinity ?? 0) -
    resentment * .30 - stress * (youngFamily ? .07 : .17) - concerns * (youngFamily ? .15 : .27) - Math.min(8, recent) * 2 -
    (occasion.demanding ? (100 - person.health) * .10 : 0) +
    npcRandom(life, `social-quality:${person.id}:${occasion.key}`, life.year).integer(-18, 18);
  const level = score < 18 ? 0 : score < 31 ? 1 : score < 45 ? 2 : score < 62 ? 3 : score < 80 ? 4 : 5;
  const index = caregiver && level < 3 ? 3 : level;
  const outcome = socialOutcomes[index];
  const returns = socialReturn(life, person.id, occasion.key);
  const contextual = occasion.key === 'conversation' ? conversationReactionsFor(life, person, index, profile.traits.empathy, Math.max(resentment, concerns)) : [];
  const journal = life.journal.slice(-160).map((entry) => {
    const previous = contextualNightlifeNote(entry.text);
    return previous ? { ...entry, text: previous } : entry;
  });
  const pool = caregiver ? ['They stayed beside me and kept things calm.', 'We settled into an easy rhythm together.'] : socialNarratives[index]!;
  const note = pickStory({ ...life, journal }, `outcome:${person.id}:${occasion.key}:${outcome.title}:${occasion.topic ?? ''}`,
    [...pool, ...contextual], { preferred: contextual });
  return { ...outcome, note, successful: outcome.weight >= 0, weight: outcome.weight > 0 ? outcome.weight * returns : outcome.weight };
}
