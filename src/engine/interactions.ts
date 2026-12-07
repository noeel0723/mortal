import { isTuitionDue } from './academics.ts';
import { applyAcademicResponse, courseworkResponse, recordStudyPractice, studyPracticeBenefit } from './academicFeedback.ts';
import { eventTitle, recordNotice, resultMeter } from './eventNotices.ts';
import { changeBond, relationshipResult, relationshipSnapshot, tenseInteraction } from './activityEffects.ts';
import { clamp } from './journal.ts';
import { hasMetPlayer } from './introductions.ts';
import { interactionStory } from './relationshipStories.ts';
import { communicationEnded, inPersonIssue, knownRelationship, openConcern, recordSocialExperience, successfulContact, takingSpace, trackConnection } from './relationships.ts';
import { friendshipExperience } from './friendships.ts';
import { availability, contextualOutcome } from './socialContext.ts';
import { ensureNpc, isParent, npcProfile, remember } from './npcs.ts';
import { findContact, isCurrentClassContact, isPeer } from './school.ts';
import { isCurrentCoworker, isWorkContact } from './workplace.ts';
import { performWorkplaceInteraction, workplaceInteractionIssue } from './workplaceInteractions.ts';
import type { WorkInteraction } from './careerTypes.ts';
import type { Contact, Effect, Life } from './types.ts';

type ContactGroup = 'parent' | 'peer' | 'educator' | 'worker';
type Rule = {
  groups: readonly ContactGroup[];
  age: number;
  bond: Partial<Contact['bond']>;
  effects?: Effect;
  academic?: { performance: number; attendance: number; stress: number };
  title: string;
};

const allowance = { 'working-class': 200, 'middle-income': 500, affluent: 1_000 };
const allowanceKey = (id: string) => `allowance:${id}`;

function allowanceAmount(life: Life, person: Contact, profile = npcProfile(life, person)) {
  const available = Math.max(0, profile.savings - profile.commitments);
  const { empathy, materialism } = profile.traits;
  const { affection, trust, resentment } = person.bond;
  const means = .75 + Math.min(.85, available / 150_000);
  const generosity = 1 + (empathy - materialism) / 200;
  const closeness = Math.max(.3, .55 + (affection + trust) / 200 - resentment / 250);
  const amount = Math.round(allowance[life.character.background] * means * generosity * closeness);
  return Math.min(amount, available, Number.MAX_SAFE_INTEGER - life.character.bank);
}

export const relationshipActivities = {
  'ask-allowance': { groups: ['parent'], age: 8, bond: { familiarity: 2 }, title: 'Pocket Money' },
  'thank-parent': { groups: ['parent'], age: 3, bond: { affection: 4, trust: 3 }, title: 'A Word of Thanks' },
  'family-time': { groups: ['parent'], age: 3, bond: { affection: 5, familiarity: 5 }, effects: { happiness: 5, stress: -4 }, title: 'Time Together' },
  'ask-advice': { groups: ['parent'], age: 8, bond: { trust: 4, respect: 3 }, effects: { stress: -4, discipline: 1 }, title: 'A Little Advice' },
  compliment: { groups: ['parent', 'peer', 'educator', 'worker'], age: 6, bond: { affection: 4, respect: 2 }, title: 'A Kind Word' },
  'hang-out': { groups: ['peer'], age: 6, bond: { affection: 5, familiarity: 6, compatibility: 2 }, effects: { happiness: 5, stress: -3 }, title: 'Time Together' },
  'study-together': { groups: ['peer'], age: 6, bond: { trust: 3, familiarity: 3 }, effects: { energy: -2 },
    academic: { performance: 2, attendance: 0, stress: -2 }, title: 'Study Partners' },
  'academic-help': { groups: ['educator'], age: 6, bond: { respect: 3, familiarity: 2 }, effects: { stress: -2 }, academic: { performance: 3, attendance: 2, stress: -4 }, title: 'Help with Coursework' },
  'mentor-guidance': { groups: ['educator'], age: 12, bond: { trust: 3, respect: 4 }, effects: { discipline: 2, stress: -3 }, title: 'Mentor Guidance' },
  'thank-educator': { groups: ['educator'], age: 6, bond: { respect: 4, affection: 2 }, title: 'A Word of Thanks' },
  'work-break': { groups: ['worker'], age: 18, bond: { affection: 4, familiarity: 5 }, effects: { happiness: 4, stress: -3 }, title: 'Time Together' },
  'discuss-work': { groups: ['worker'], age: 18, bond: { respect: 3, trust: 3 }, title: 'A Work Discussion' },
  insult: { groups: ['parent', 'peer', 'educator', 'worker'], age: 6, bond: { affection: -8, trust: -5, respect: -6, resentment: 7 }, effects: { reputation: -2, stress: 3 }, title: 'Words That Hurt' },
  'mess-with': { groups: ['parent', 'peer', 'educator', 'worker'], age: 6, bond: { affection: -4, trust: -4, resentment: 5 }, effects: { reputation: -1 }, title: 'A Joke Gone Wrong' },
} as const satisfies Record<string, Rule>;

export type RelationshipActivity = keyof typeof relationshipActivities;
const legacyWorkInteractions: Partial<Record<RelationshipActivity, WorkInteraction>> = {
  'work-break': 'time', 'discuss-work': 'discuss-work', compliment: 'compliment', insult: 'argue', 'mess-with': 'argue',
};

export function contactGroup(person: Contact): ContactGroup {
  if (isWorkContact(person)) return 'worker';
  if ('hobby' in person) return 'peer';
  if (!('stage' in person)) return 'friend' in person ? 'peer' : 'parent';
  return isPeer(person) ? 'peer' : 'educator';
}

export function contactIssue(life: Life, person: Contact, { allowUnmet = false } = {}) {
  if (!person.alive) return 'This person is no longer available.';
  if (!allowUnmet && !hasMetPlayer(life, person.id)) return 'You haven’t met this person yet.';
  if (communicationEnded(life, person.id)) return 'Communication with this person has ended.';
  if ('stage' in person && !person.friend && !isCurrentClassContact(life, person)) return 'This contact is from a previous class.';
  return null;
}

export function canStudyWith(life: Life, person: Contact) {
  return 'stage' in person && isCurrentClassContact(life, person);
}

export function relationshipIssue(life: Life, person: Contact, activity: RelationshipActivity) {
  if (!Object.hasOwn(relationshipActivities, activity)) return 'This interaction is unavailable.';
  const work = legacyWorkInteractions[activity];
  if (work && isWorkContact(person) && isCurrentCoworker(life, person)) return workplaceInteractionIssue(life, person, work);
  if (activity === 'work-break' || activity === 'discuss-work') return 'Available with your current workplace.';
  const rule: Rule = relationshipActivities[activity];
  const unavailable = contactIssue(life, person);
  if (unavailable) return unavailable;
  if (takingSpace(life, person.id)) return 'They’ve asked for time apart.';
  if (!rule.groups.includes(contactGroup(person))) return 'This interaction is unavailable for this relationship.';
  if (life.character.age < rule.age) return `Available from age ${rule.age}.`;
  if (['family-time', 'hang-out', 'study-together', 'mess-with'].includes(activity)) {
    const location = inPersonIssue(life, person, activity === 'family-time' || activity === 'hang-out' ? 'local' : 'shared');
    if (location) return location;
  }
  if (activity === 'ask-allowance') {
    if (!isParent(life, person.id)) return 'Only a parent can give an allowance.';
    if (life.character.age >= 18) return 'Pocket money is available before age 18.';
    if (person.bond.trust < 45) return 'Build more trust before asking for pocket money.';
    if (life.usedActions.filter((key) => key === allowanceKey(person.id)).length >= 2) return 'They already gave you pocket money twice this year.';
    if (life.character.bank === Number.MAX_SAFE_INTEGER) return 'Your balance cannot receive pocket money.';
    if (allowanceAmount(life, person) <= 0) return 'They cannot afford pocket money right now.';
  }
  if (rule.academic) {
    const enrollment = life.academic.enrollment;
    if (!enrollment || !canStudyWith(life, person)) return 'Available with your current class.';
    if (isTuitionDue(enrollment)) return 'Pay this year’s tuition to attend.';
    if (activity === 'academic-help' && !studyPracticeBenefit(life, activity)) return 'Further academic help adds no benefit this year.';
  }
  return null;
}

export function performRelationshipActivity(life: Life, id: string, activity: RelationshipActivity, title?: string) {
  const person = findContact(life, id);
  if (!person) return 'This person is no longer available.';
  const work = legacyWorkInteractions[activity];
  if (work && isWorkContact(person) && isCurrentCoworker(life, person)) return performWorkplaceInteraction(life, id, work);
  const issue = relationshipIssue(life, person, activity);
  if (issue) return issue;
  const rule: Rule = relationshipActivities[activity];
  const stats = Object.keys(rule.bond) as (keyof Contact['bond'])[];
  const tracked = stats[0]!;
  const previous = person.bond[tracked];
  const before = relationshipSnapshot(life, person);
  const profile = ensureNpc(life, person);
  const conflict = activity === 'insult' || activity === 'mess-with';
  const occasion = { key: activity, demanding: activity === 'family-time' || activity === 'hang-out' };
  const unavailable = conflict ? null : availability(life, person, occasion);
  const outcome = contextualOutcome(life, person, occasion);
  trackConnection(life, person.id, activity);
  if (unavailable) {
    const story = `I reached out to ${person.name}. ${unavailable.reason} ${unavailable.alternative ?? ''}`.trim();
    recordNotice(life, 'community', 'Maybe Another Time', story).relationships = [relationshipResult(life, person, before)];
    return null;
  }
  if (activity === 'academic-help' && life.academic.enrollment) {
    const enrollment = life.academic.enrollment;
    const response = courseworkResponse(life, enrollment, person, recordStudyPractice(life, activity));
    if ((response.grades ?? 0) > 0) successfulContact(life, person);
    applyAcademicResponse(life, enrollment, title ?? rule.title, response);
    return null;
  }
  const reception = conflict ? 1 : outcome.weight;
  const payment = activity === 'ask-allowance' && reception > 0 ? allowanceAmount(life, person, profile) : 0;
  if (reception >= 0) changeBond(person, rule.bond, reception);
  else tenseInteraction(person, reception);
  const enrollment = life.academic.enrollment;
  if (enrollment && rule.academic) {
    const benefit = activity === 'study-together' && reception > 0 ? recordStudyPractice(life, activity) : 0;
    if (benefit > 0) {
      enrollment.performance = clamp(enrollment.performance + Math.round(rule.academic.performance * benefit));
      enrollment.performanceRecorded = true;
      enrollment.attendance = clamp(enrollment.attendance + Math.round(rule.academic.attendance * benefit));
      enrollment.stress = clamp(enrollment.stress + Math.round(rule.academic.stress * benefit));
    }
  }
  const group = contactGroup(person);
  if (knownRelationship(life, person)) {
    if (conflict || reception <= -.60) openConcern(life, id, 'argument', Math.min(75, 25 + person.bond.resentment));
  }
  if (payment > 0) {
    profile.savings -= payment;
    life.usedActions.push(allowanceKey(id));
  }
  const difficult = activity === 'ask-allowance' ? payment === 0 : reception < 0;
  const story = interactionStory(life, person, activity, difficult) + (conflict ? '' : ` ${outcome.note}`);
  if (reception > 0 && !conflict && ['family-time', 'hang-out', 'study-together', 'ask-advice'].includes(activity)) {
    recordSocialExperience(life, person, activity, reception, story, activity === 'ask-advice' ? 'support' : 'time', 5);
  } else if (reception > 0) successfulContact(life, person);
  remember(life, person, story, conflict || reception <= -.60);
  if (!conflict) friendshipExperience(life, person, reception);
  const effects = { ...rule.effects };
  if (!conflict) {
    if (effects.discipline !== undefined && effects.discipline > 0) {
      const disciplineCount = life.usedActions.filter((entry) => entry === 'social:discipline').length;
      const disciplineScale = reception > 0 ? (disciplineCount === 0 ? 1 : disciplineCount === 1 ? .5 : 0) : 0;
      const gain = Math.round(effects.discipline * disciplineScale);
      if (gain > 0) {
        effects.discipline = gain;
        life.usedActions.push('social:discipline');
      } else delete effects.discipline;
    }
    const moodCount = life.usedActions.filter((entry) => entry === 'social:mood').length;
    const moodScale = reception > 0 ? (moodCount < 3 ? 1 : moodCount < 6 ? .5 : 0) : 1;
    let gainedMood = false;
    if (effects.happiness !== undefined) {
      effects.happiness = Math.round(effects.happiness * reception * moodScale);
      if (effects.happiness > 0) gainedMood = true;
    }
    if (effects.stress !== undefined) {
      effects.stress = Math.round(effects.stress * reception * moodScale);
      if (effects.stress < 0) gainedMood = true;
    }
    if (gainedMood) life.usedActions.push('social:mood');
  }
  const notice = recordNotice(life, rule.academic ? 'school' : group === 'parent' ? 'family' : group === 'worker' ? 'career' : 'community',
    rule.title, story, {
    ...effects,
    ...(payment > 0 ? { bank: payment } : {}),
  });
  notice.meter = resultMeter(eventTitle(tracked), previous, person.bond[tracked]);
  notice.relationships = [relationshipResult(life, person, before)];
  return null;
}
