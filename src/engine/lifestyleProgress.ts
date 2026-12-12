import { recordNotice, resultMeter } from './eventNotices.ts';
import { entertainmentIssue, entertainmentOptions, legacyEntertainmentAction, performEntertainment } from './entertainment.ts';
import { clinicalDefinition } from '../data/medicalCatalog.ts';
import { venueFor } from '../data/localVenues.ts';
import { exertionInjury, hospitalizationIssue, isHospitalized, medicalMobilityIssue, physicalIllnessSeverity } from './medicalFunction.ts';
import { mostSevereIllness, playerPatient } from './healthTypes.ts';
import { discoverInterest } from './interests.ts';
import { clamp, postTransaction, record } from './journal.ts';
import { dependentChildren } from './household.ts';
import { isFamily } from './npcs.ts';
import { localExpense } from './pricing.ts';
import { activePrison } from './prisonState.ts';
import { activeFor, communicationEnded, inPersonIssue, recordSocialExperience, trackConnection } from './relationships.ts';
import { findContact } from './school.ts';
import { availability, contextualOutcome } from './socialContext.ts';
import { incidentalPractice, openingIssue, skillAt, skillRandom } from './skills.ts';
import { conditioning, foodExpenseFactors, gyms, historyLimit, initialLifestyle, leisure, leisureLimit, lifestyleContactLimit, lifestyleReadiness, physicalHealthMarkers, physicalTrainingLoad, recreationLimit, routines, trainingActivities, trainingFatigueIssue } from './lifestyleState.ts';
import { pickStory } from './stories.ts';
import type { GymId, Habit, LifestyleAction, TrainingActivity } from './lifestyleState.ts';
import type { Contact, Life } from './types.ts';
import type { WorldState } from './worldTypes.ts';

const ensured = (life: Life) => life.lifestyle ??= initialLifestyle(life);
export function activeGym(life: Life) {
  const gym = life.lifestyle?.gym;
  return gym?.status === 'active' && gym.city === life.character.city && gym.paid === life.year ? gym : undefined;
}
const illness = (life: Life) => mostSevereIllness(life.illnesses.filter((item) => !clinicalDefinition(item.illness)))?.level;
const grief = (life: Life) => Object.values(life.social.relationships).reduce((max, state) => Math.max(max, state.grief?.intensity ?? 0), 0);
const conflict = (life: Life) => Object.values(life.social.relationships).reduce((max, state) => Math.max(max,
  ...state.conflicts.filter((item) => item.state !== 'resolved' && (item.kind !== 'boundary' || item.breach?.discovered)).map(({ severity }) => severity)), 0);
const hasHobbyFit = (life: Life, interests: readonly string[]) => life.skills.hobbies.some((skill) => interests.includes(skill));
const proteinDietRestricted = (life: Life) => life.illnesses.some((item) => item.patient === playerPatient &&
  item.illness === 'kidney-disease' && item.diagnosis === 'diagnosed' && item.status !== 'remission');
export const gymAnnualPrice = (life: Life, provider: GymId) => localExpense(life.world, life.character.city, gyms[provider].fee);

export function gymAutoRenewEligible(life: Life) {
  const gym = life.lifestyle?.gym;
  return gym?.status === 'active' && gym.auto && gym.city === life.character.city && !activePrison(life) && !isHospitalized(life);
}

export function noteLifestyle(life: Life, habit: Habit, cost = 0) {
  const state = ensured(life);
  state.current.participation[habit] = Math.min(16, (state.current.participation[habit] ?? 0) + 1);
  state.current.costs += cost;
  if (state.habits[habit]) state.habits[habit]!.last = life.year;
}

export function recreationUsed(life: Life) {
  const loggedCinema = life.entertainment?.filter(({ year, activity, party }) => year === life.year && activity === 'cinema' && !party).length ?? 0;
  // Old saves counted cinema separately. Include those screenings in the current
  // allowance without rewriting the saved counters or counting new tickets twice.
  const earlierCinema = Math.max(0, (life.skills.annual.lifestyle.movie ?? 0) - loggedCinema);
  return (life.lifestyle?.current.leisure ?? 0) + earlierCinema;
}

export function leisureBudgetIssue(life: Life) {
  return recreationSequence(life) > recreationLimit ? 'You’ve used this year’s recreation sessions.' : null;
}

export function recreationSequence(life: Life) {
  const current = life.lifestyle?.current;
  return (current?.recreation ?? current?.leisure ?? 0) + 1;
}

export function recreationBenefit(life: Life) {
  const used = recreationUsed(life);
  return used < 3 ? 1 : used < leisureLimit ? .5 : 0;
}

export function useLeisureAllowance(life: Life, cost = 0, habit: Habit = 'recreation') {
  const sequence = recreationSequence(life);
  const benefit = recreationBenefit(life);
  if (sequence > recreationLimit) throw new Error('Recreation must be eligible before settlement.');
  const current = ensured(life).current;
  current.recreation = sequence;
  if (benefit > 0) current.leisure++;
  noteLifestyle(life, habit, cost);
  return { sequence, benefit };
}

// Reading and supportive conversations have their own participation rules.
export function optionalLeisureBenefit(life: Life, habit: Habit = 'recreation') {
  return leisureBudgetIssue(life) ? 0 : useLeisureAllowance(life, 0, habit).benefit;
}

export function noteLifestyleRest(life: Life) {
  const state = ensured(life);
  if (!life.usedActions.includes('lifestyle:rest-recovery') && state.strain >= 8) {
    life.usedActions.push('lifestyle:rest-recovery');
    state.strain = Math.max(0, state.strain - 5);
    state.recovery = clamp(state.recovery + 3);
  }
}

export function gymQuote(life: Life, provider: GymId) {
  const membership = life.lifestyle?.gym;
  const credit = membership?.city === life.character.city && membership.paid === life.year ? membership.paidFee : 0;
  return Math.max(0, gymAnnualPrice(life, provider) - credit);
}

export function fitnessQuote(life: Life, session: TrainingActivity) {
  const covered = gymCovers(life, session);
  return covered ? 0 : localExpense(life.world, life.character.city, trainingActivities[session].fee);
}

export function gymCovers(life: Life, session: TrainingActivity) {
  const gym = activeGym(life);
  return !!gym && (session === 'strength' || session === 'swimming' && gym.id !== 'community');
}

export const leisureQuote = (life: Life, id: keyof typeof leisure) => localExpense(life.world, life.character.city, leisure[id].fee);

function eligibleCompanion(life: Life, person: Contact) {
  return person.alive && !communicationEnded(life, person.id) &&
    (isFamily(life, person.id) || activeFor(life, person.id) || 'friend' in person && person.friend && person.bond.trust >= 55);
}

export function lifestyleCompanions(life: Life) {
  const priority = (person: { id: string; role: string }) => person.role === 'Mother' || person.role === 'Father' || person.role === 'Child' || activeFor(life, person.id) ? 0 :
    isFamily(life, person.id) ? 2 : 1;
  return [...new Map([...life.family, ...life.social.people, ...life.communityFriends, ...life.schoolContacts, ...life.career.contacts]
    .map((person) => [person.id, person])).values()]
    .filter((person) => eligibleCompanion(life, person))
    .sort((a, b) => priority(a) - priority(b));
}

export const togetherLabels = { walk: 'Take a Walk Together', exercise: 'Exercise Together', meal: 'Share a Meal', outing: 'Enjoy an Outing Together', support: 'Ask for Emotional Support' } as const;

export function lifestyleActionIssue(life: Life, action: LifestyleAction): string | null {
  const blocked = openingIssue(life) ?? hospitalizationIssue(life, action);
  if (blocked) return blocked;
  const { age, bank, attributes } = life.character;
  if (action.type === 'lifestyle-routine') {
    if (action.habit !== 'nutrition') return 'This routine is now managed automatically.';
    if (age < 8) return 'Available from age 8.';
    if (!Object.hasOwn(routines, action.habit) || action.choice !== undefined && !Object.hasOwn(routines[action.habit], action.choice)) return 'Choose a valid routine.';
    if (action.choice === 'protein' && proteinDietRestricted(life)) {
      return 'Choose another diet while following your kidney care plan.';
    }
    if (life.lifestyle?.habits[action.habit]?.choice === action.choice) return 'This routine is already selected.';
  } else if (action.type === 'gym') {
    if (age < 16) return 'Available from age 16.';
    const membership = life.lifestyle?.gym;
    if (action.change === 'join') {
      if (!Object.hasOwn(gyms, action.provider)) return 'Choose a gym.';
      if (activeGym(life)?.id === action.provider) return 'This membership is already active.';
      if (bank < gymQuote(life, action.provider)) return 'Your balance does not cover the membership.';
    } else {
      if (!membership || membership.status === 'cancelled') return 'There is no membership to manage.';
      if (action.change === 'renew' && (activeGym(life) || membership.city !== life.character.city || bank < gymQuote(life, membership.id))) {
        return 'Renewal requires an inactive membership in your city and enough available cash.';
      }
      if (action.change === 'toggle' && !membership.auto && !activeGym(life)) return 'Reactivate your membership before turning on automatic renewal.';
    }
  } else if (action.type === 'fitness-session') {
    if (!Object.hasOwn(trainingActivities, action.session)) return 'Choose an exercise.';
    const item = trainingActivities[action.session];
    if (age < item.age) return `Available from age ${item.age}.`;
    const medical = medicalMobilityIssue(life, item.exertion);
    if (medical) return medical;
    const severity = physicalIllnessSeverity(life);
    if (attributes.health < 24 || severity === 3) return 'This exercise should wait until your health improves.';
    if ((severity >= 2 || attributes.health < 43) && item.exertion > 9) return 'Choose a gentle session while recovering.';
    const fatigue = trainingFatigueIssue(life);
    if (fatigue) return fatigue;
    if (item.exertion > 9 && (attributes.energy < 30 || (life.lifestyle?.strain ?? 0) >= 65)) return 'Choose a gentler session while you recover.';
    if ((life.lifestyle?.current.training ?? 0) >= 6) return 'Further training offers no conditioning benefit this year.';
    if (bank < fitnessQuote(life, action.session)) return 'Your balance does not cover this session.';
  } else if (action.type === 'personal-leisure') {
    if (!Object.hasOwn(leisure, action.activity)) return 'Choose a leisure activity.';
    if (action.activity === 'music' || action.activity === 'games' || action.activity === 'museum') {
      const selection = legacyEntertainmentAction(life, action.activity);
      const item = selection && entertainmentOptions(life, action.activity).find(({ ref }) => ref === selection.ref);
      return item ? entertainmentIssue(life, action.activity, item) : 'This activity is unavailable.';
    }
    const item = leisure[action.activity];
    if (age < item.age) return `Available from age ${item.age}.`;
    if (illness(life) === 'severe' && (item.outdoors || item.fee > 0)) return 'Choose something quiet at home while recovering.';
    const limit = leisureBudgetIssue(life);
    if (limit) return limit;
    if (bank < leisureQuote(life, action.activity)) return 'Your balance does not cover this outing.';
  } else {
    const person = findContact(life, action.person);
    if (!Object.hasOwn(togetherLabels, action.activity) || age < 6 || !person || !eligibleCompanion(life, person)) return 'Choose an eligible family member, friend, or partner.';
    if (action.activity !== 'support') {
      const location = inPersonIssue(life, person, 'local') ?? leisureBudgetIssue(life);
      if (location) return location;
    }
    if (action.activity === 'exercise' && (age < 8 || person.age < 8 || Math.min(attributes.health, person.health) < 43 || illness(life) === 'severe')) {
      return 'Choose a lighter shared activity.';
    }
    if (action.activity === 'exercise') {
      const medical = medicalMobilityIssue(life, 9) ?? medicalMobilityIssue(life, 9, person.id);
      if (medical) return medical;
    }
  }
  return null;
}

function changeGym(life: Life, id: GymId) {
  const state = ensured(life);
  const prior = state.gym;
  const cost = gymQuote(life, id);
  const credit = prior?.city === life.character.city && prior.paid === life.year ? prior.paidFee : 0;
  const sameMembership = prior?.id === id && prior.city === life.character.city;
  state.gym = { id, city: life.character.city, since: sameMembership ? prior.since : life.year,
    paid: life.year, paidFee: cost + credit, auto: sameMembership && prior.status !== 'cancelled' && prior.auto, status: 'active' };
  state.current.costs += cost;
  const notice = recordNotice(life, 'life', 'Gym Membership',
    `I ${sameMembership ? 'renewed' : 'started'} my ${gyms[id].label} membership at ${venueFor(life.character.city, 'gym').name}.`, { bank: -cost }, 'leisure');
  if (cost) notice.context = { money: { amount: -cost, label: 'Membership fee' } };
}

const workoutStories = {
  home: ['I made space at home and got through a short workout.', 'I worked through a few exercises at home and gave myself breaks between sets.'],
  cardio: ['I kept a steady rhythm during my cardio workout.', 'I started slowly and settled into a pace I could hold.'],
  strength: ['I worked through my sets and paid close attention to my form.', 'I kept the weights manageable and finished my strength session.'],
  swimming: ['I swam at a pace that let me keep my breathing steady.', 'I took my time between laps and finished my swim.'],
  yoga: ['I moved through a gentle yoga session and took my time with each stretch.', 'I focused on breathing and moved only as far as felt comfortable.'],
  cycling: ['I kept my pedaling steady and stayed within my limits.', 'I warmed up slowly and settled into a comfortable ride.'],
} as const;

function trainFitness(life: Life, session: TrainingActivity) {
  const state = ensured(life);
  const item = trainingActivities[session];
  const cost = fitnessQuote(life, session);
  const { age, attributes } = life.character;
  const workload = physicalTrainingLoad(life);
  const skill = session === 'swimming' ? 'swimming' : session === 'cardio' ? 'running' : 'fitness';
  const practice = skillAt(life, skill);
  const variation = skillRandom(life.seed, `fitness:${life.year}:${session}:${state.current.training}`).integer(-12, 12);
  const intensity = item.exertion + (age >= 65 && item.exertion > 9 ? 3 : 0) + (physicalIllnessSeverity(life) ? 4 : 0);
  const readiness = state.recovery * .46 + state.sleep * .2 + state.nutrition * .13 + attributes.health * .14 +
    attributes.athleticism * .07 + practice.proficiency * .1 + (practice.aptitude - 50) * .08 - attributes.stress * .15 - state.strain * .30 -
    intensity * .4 - workload * 1.5 - Math.max(0, 60 - attributes.energy) * .17 + variation;
  const scale = readiness >= 63 ? 1 : readiness >= 40 ? .55 : 0;
  const interrupted = item.exertion > 9 && readiness < 34;
  const effort = interrupted ? Math.ceil(intensity / 2) : intensity;
  const dimensions = ['strength', 'endurance', 'mobility'] as const;
  for (const [i, stat] of dimensions.entries()) state[stat] = clamp(state[stat] + Math.round(item.gains[i]! * scale * (1 - state[stat] / 125) /
    (1 + workload * .32)));
  if (readiness >= 60 && workload < 3 && session !== 'yoga') incidentalPractice(life, skill, 1, 42);
  state.strain = clamp(state.strain + effort);
  state.recovery = clamp(state.recovery - Math.ceil(effort / 4));
  state.current.training++;
  noteLifestyle(life, 'physical', cost);
  const text = interrupted ? pickStory(life, `fitness:${session}:tired`, [
    `I cut my ${item.label.toLowerCase()} session short when I realized how tired I was.`,
    `I started ${item.label.toLowerCase()}, then called it a day when the effort became too much.`,
  ]) : pickStory(life, `fitness:${session}`, workoutStories[session]);
  const notice = recordNotice(life, 'life', session === 'yoga' ? 'Yoga' : item.label, text,
    { bank: -cost, stress: readiness >= 47 ? -Math.max(0, 2 - Math.floor(workload / 3)) : interrupted ? 1 : 0,
      energy: -Math.ceil(effort / 4) }, 'leisure');
  if (cost) notice.context = { money: { amount: -cost, label: 'Session fee' } };
  else if (gymCovers(life, session)) notice.context = { coveredBy: 'Covered by your gym membership' };
  const skillAfter = skillAt(life, skill).proficiency;
  if (skillAfter > practice.proficiency) notice.meter = resultMeter(skill === 'fitness' ? 'Fitness' : skill === 'running' ? 'Running' : 'Swimming', practice.proficiency, skillAfter);
  exertionInjury(life, interrupted ? Math.ceil(item.exertion / 2) : item.exertion, session);
}

export function performAdvancedLifestyle(life: Life, action: LifestyleAction) {
  if (action.type === 'personal-leisure' && (action.activity === 'music' || action.activity === 'games' || action.activity === 'museum')) {
    const selection = legacyEntertainmentAction(life, action.activity);
    return selection ? performEntertainment(life, selection) : 'This activity is unavailable.';
  }
  const issue = lifestyleActionIssue(life, action);
  if (issue) return issue;
  const state = ensured(life);
  if (action.type === 'lifestyle-routine') {
    if (action.choice === undefined) delete state.habits.nutrition;
    else state.habits.nutrition = { choice: action.choice, since: life.year, consistency: 45, streak: 0, best: 0, interruptions: 0 };
    const labels: Readonly<Record<string, string>> = {
      balanced: 'a balanced diet', vegetarian: 'a vegetarian diet', vegan: 'a vegan diet', protein: 'a high-protein diet',
      'home-cooked': 'home-cooked meals', convenience: 'convenience food', unrestricted: 'an unrestricted diet',
    };
    recordNotice(life, 'life', 'Diet', action.choice === undefined ? pickStory(life, 'diet:clear', [
      'I returned to my usual eating habits.', 'I dropped the eating routine I’d been following.',
    ]) : pickStory(life, `diet:${action.choice}`, [
      `I settled on ${labels[action.choice]} for my everyday meals.`,
      `I changed my eating routine and switched to ${labels[action.choice]}.`,
    ]));
  } else if (action.type === 'gym') {
    if (action.change === 'join') changeGym(life, action.provider);
    else if (action.change === 'renew') changeGym(life, state.gym!.id);
    else {
      if (action.change === 'cancel') {
        state.gym!.status = 'cancelled';
        state.gym!.auto = false;
      }
      else state.gym!.auto = !state.gym!.auto;
      recordNotice(life, 'life', 'Gym Membership', action.change === 'cancel' ? 'I cancelled my membership.' :
        `I ${state.gym!.auto ? 'enabled' : 'disabled'} automatic renewal.`);
    }
  } else if (action.type === 'fitness-session') trainFitness(life, action.session);
  else if (action.type === 'personal-leisure') {
    const item = leisure[action.activity];
    const { personality, attributes: { happiness, stress, health } } = life.character;
    const random = skillRandom(life.seed, `leisure:${life.year}:${action.activity}:${recreationSequence(life)}`).integer(-22, 22);
    const hobby = action.activity === 'hobby' ? life.skills.hobbies.length > 0 : hasHobbyFit(life, item.interests);
    const fit = personality === 'curious' ? item.outdoors : personality === 'thoughtful' ?
      action.activity === 'journal' || action.activity === 'mindfulness' : personality === 'steady' ?
        action.activity === 'gardening' : action.activity === 'hobby';
    const score = 48 + random + (hobby ? 16 : 0) + (fit ? 5 : 0) + (happiness - 50) / 5 - stress / 8 -
      Math.max(0, 55 - health) / 6 - state.current.leisure * 4 + lifestyleReadiness(life);
    const cost = leisureQuote(life, action.activity);
    const reflective = ['journal', 'mindfulness', 'personal-day'].includes(action.activity);
    const { benefit } = useLeisureAllowance(life, cost, reflective ? 'coping' : 'recreation');
    recordNotice(life, 'life', item.label, `I made time to ${item.label.toLowerCase()}. ${score >= 57 ? 'It helped me unwind.' : score >= 34 ?
      'It was a quiet change of pace.' : 'I had trouble getting into it today.'}`, { bank: -cost, stress: score >= 45 ? -2 * benefit : 0,
      happiness: !reflective && score >= 57 ? 2 * benefit : score < 30 ? -1 : 0 }, 'leisure');
    if (action.activity === 'nature' || action.activity === 'gardening') {
      discoverInterest(life, 'subject:nature', score >= 67 ? 'favorite' : score >= 52 ? 'enjoyed' : score >= 33 ? 'quiet' : 'disappointed', action.activity);
    }
  } else {
    const person = findContact(life, action.person)!;
    const occasion = { key: `lifestyle-${action.activity}`, location: action.activity === 'support' ? 'remote' : 'local', demanding: action.activity === 'exercise' } as const;
    const unavailable = availability(life, person, occasion) ?? (action.activity === 'exercise' && (state.contacts[person.id]?.readiness ?? 50) < 35 ?
      { reason: 'They wanted to recover before training again.' } : null);
    if (unavailable) {
      trackConnection(life, person.id, occasion.key);
      recordNotice(life, 'community', 'Maybe Another Time', `${person.name} passed this time. ${unavailable.reason}`);
      return null;
    }
    const outcome = contextualOutcome(life, person, occasion);
    trackConnection(life, person.id, occasion.key);
    const activity = { walk: 'took a gentle walk', exercise: 'exercised', meal: 'shared a meal', outing: 'went on a quiet outing', support: 'talked about what was on my mind' }[action.activity];
    const text = `${person.name} and I ${activity}. ${outcome.note}`;
    const habit = { walk: 'physical', exercise: 'physical', meal: 'nutrition', outing: 'recreation', support: 'coping' }[action.activity] as Habit;
    const benefit = action.activity === 'support' ? optionalLeisureBenefit(life, habit) : useLeisureAllowance(life, 0, habit).benefit;
    const contact = state.contacts[person.id];
    if (contact && action.activity === 'exercise') state.contacts[person.id] = { ...contact,
      activity: clamp(contact.activity + Number(outcome.weight >= .35)), readiness: clamp(contact.readiness - 3) };
    recordSocialExperience(life, person, occasion.key, outcome.weight, text, action.activity === 'support' ? 'support' : 'time');
    recordNotice(life, 'community', outcome.title, text, { stress: outcome.weight > .35 ? -2 * benefit : 0 });
  }
  return null;
}

export function foodLifestyleFactor(life: Life) {
  const choice = life.lifestyle?.habits.nutrition?.choice;
  return choice ? foodExpenseFactors[choice] ?? 1 : 1;
}

export function longTermAgingOffset(life: Life, natural: number) {
  const state = life.lifestyle;
  const { age, attributes } = life.character;
  if (!state || age < 45 || natural >= 0 || physicalIllnessSeverity(life) >= 2 || attributes.health < 40) return 0;
  const recent = state.history.slice(-3);
  const sustained = recent.filter((year) => year.sleep >= 60 && year.nutrition >= 60 && year.conditioning >= 53).length >= 2;
  const manualGain = age >= 66 && physicalHealthMarkers.some((marker) => life.usedActions.includes(marker)) ? 1 : 0;
  if (natural + manualGain <= -2 && sustained && state.sleep >= 60 && state.nutrition >= 60 && state.recovery >= 55) return 1;
  return age >= 60 && state.sleep <= 32 && state.recovery <= 42 && recent.filter((year) => year.sleep <= 38).length >= 2 ? -1 : 0;
}

export function elapsedLifestyleContext(life: Life) {
  const hours = life.career.current?.hours ?? 0;
  const school = life.academic.enrollment?.stress ?? 0;
  const children = dependentChildren(life).filter((child) => child.city === life.character.city && life.social.custody?.[child.id]?.residence !== 'other').length;
  const sickness = physicalIllnessSeverity(life);
  const pressure = Math.max(0, hours - 32) * .6 + school * .13 + children * 4 + life.character.attributes.stress * .16 +
    grief(life) * .12 + conflict(life) * .08 + [0, 4, 11, 21][sickness]! +
    (life.usedActions.includes('relocate') ? 8 : 0);
  const foodPressure = Math.min(24, life.finance.arrears['food-utilities'] / 90);
  return { children, pressure, foodPressure, livingWithFamily: life.property.residence === 'family' };
}

export function closeLifestyleYear(life: Life, elapsedWorld: WorldState, physicalSessions: number, context: ReturnType<typeof elapsedLifestyleContext>) {
  if (life.character.causeOfDeath) return;
  if (life.character.age < 9) {
    if (life.lifestyle) life.lifestyle.current = { training: 0, leisure: 0, costs: 0, participation: {} };
    return;
  }
  const state = ensured(life);
  const elapsed = life.year - 1;
  if (state.history.at(-1)?.year === elapsed) return;
  const { age, attributes } = life.character;
  const { pressure, foodPressure, children, livingWithFamily } = context;
  const training = Math.min(8, physicalSessions);
  let milestone: string | undefined;
  const habit = state.habits.nutrition;
  if (habit && habit.since <= elapsed) {
    const practice = Math.min(2, state.current.participation.nutrition ?? 0);
    const random = skillRandom(life.seed, `habit:${elapsed}:nutrition`).integer(-13, 13);
    const score = 66 + practice * 6 + habit.consistency * .16 - pressure - foodPressure + random;
    const sustained = score >= 47;
    if (sustained) {
      habit.last = elapsed;
      habit.streak++;
      habit.best = Math.max(habit.best, habit.streak);
      if ([3, 10, 25].includes(habit.streak)) {
        const id = `nutrition:${habit.streak}`;
        if (!state.achievements?.some((entry) => entry.id === id)) {
          (state.achievements ??= []).push({ id, year: elapsed });
          milestone = `${habit.streak}-year nutrition routine`;
        }
      }
    } else {
      if (habit.streak >= 3) record(life, 'life', 'I found it harder to keep up my usual diet this year.');
      habit.streak = 0;
      habit.interruptions++;
    }
    habit.consistency = clamp(Math.round(habit.consistency * .7 + score * .3));
  }
  const calmingActivity = Math.min(5, state.current.participation.coping ?? 0);
  const sleepTarget = 65 + calmingActivity * 2 + (attributes.health - 65) * .12 - Math.max(0, training - 4) * 2;
  state.sleep = clamp(Math.round(state.sleep * .65 + (sleepTarget - pressure * .57 + (livingWithFamily ? -1 : 2)) * .35));
  const nutritionHabit = state.habits.nutrition;
  const diet = nutritionHabit?.choice;
  const balancedRoutine = diet && diet !== 'unrestricted' && diet !== 'convenience' && !(diet === 'protein' && proteinDietRestricted(life));
  const dietBonus = balancedRoutine ? Math.round((nutritionHabit?.consistency ?? 0) / 12) : diet === 'convenience' ? -4 : 0;
  const nutritionTarget = 60 + dietBonus + Math.min(4, (state.current.participation.nutrition ?? 0) * 2) - foodPressure -
    pressure * .09 - (training >= 6 ? 4 : 0) - (children && !nutritionHabit ? 3 : 0);
  state.nutrition = clamp(Math.round(state.nutrition * .68 + nutritionTarget * .32));
  state.recovery = clamp(Math.round(state.recovery * .3 + (state.sleep * .62 + state.nutrition * .32 + attributes.health * .14 -
    pressure * .16 - Math.max(0, training - 4) * 3 - state.strain * .06) * .7));
  const decline = Number(age >= 55) + Number(age >= 75) + Number(!training);
  const progression = Number(training >= 2 && state.recovery >= 48) + Number(training >= 4 && state.recovery >= 65) - decline;
  const baseCapacity = Math.round(7 + attributes.athleticism * .12 + attributes.health * .10);
  for (const dimension of ['strength', 'endurance', 'mobility'] as const) {
    const change = progression > 0 ? state[dimension] >= 82 ? 0 : progression : Math.max(progression, Math.min(0, baseCapacity - state[dimension]));
    state[dimension] = clamp(state[dimension] + change);
  }
  if (calmingActivity >= 2 && attributes.stress >= 30) attributes.stress = clamp(attributes.stress - 1);
  if ((state.current.participation.recreation ?? 0) >= 2 && attributes.happiness < 75) attributes.happiness++;
  if (milestone) record(life, 'life', `I kept up a ${milestone}.`);
  state.history = [...state.history.slice(-(historyLimit - 1)), { year: elapsed, health: attributes.health, conditioning: conditioning(state), stress: attributes.stress,
    happiness: attributes.happiness, sleep: state.sleep, nutrition: state.nutrition,
    consistency: habit?.consistency ?? 0,
    activity: training, costs: state.current.costs, ...(milestone ? { milestone } : {}) }];
  state.current = { training: 0, leisure: 0, costs: 0, participation: {} };
  state.strain = Math.round(state.strain * .15);
  const gym = state.gym;
  if (gym?.status === 'active' && gym.paid < life.year) {
    const cost = localExpense(elapsedWorld, gym.city, gyms[gym.id].fee);
    if (gymAutoRenewEligible(life) && life.character.bank >= cost) {
      gym.paid = life.year;
      gym.paidFee = cost;
      state.current.costs += -postTransaction(life, `${venueFor(gym.city, 'gym').name} membership renewal`, -cost, 'leisure');
    } else {
      gym.status = 'suspended';
      recordNotice(life, 'finance', 'Gym Membership Ended', gym.auto ? 'My gym membership is suspended. No renewal payment was taken.' : 'My gym membership expired. I can renew it when I’m ready.');
    }
  }
  const contacts: typeof state.contacts = {};
  for (const person of lifestyleCompanions(life).slice(0, lifestyleContactLimit)) {
    const profile = life.social.profiles[person.id];
    if (!profile || profile.progression?.year !== life.year && !state.contacts[person.id]) continue;
    const previous = state.contacts[person.id];
    if (profile.progression?.year !== life.year && previous) { contacts[person.id] = previous; continue; }
    const random = skillRandom(life.seed, `npc-lifestyle:${elapsed}:${person.id}`).integer(-9, 9);
    const activity = clamp(Math.round((previous?.activity ?? 50) * .62 + (profile.traits.discipline * .48 + person.health * .42 -
      (profile.status === 'employed' ? 3 : 0) - (profile.savings < profile.commitments ? 8 : 0) - (person.age >= 70 ? 9 : 0) + random) * .38));
    const readiness = clamp(Math.round((previous?.readiness ?? 55) * .64 + (person.health * .64 + activity * .25 -
      Math.min(12, profile.commitments / 600) + random) * .36));
    contacts[person.id] = { activity, readiness, year: life.year };
  }
  state.contacts = contacts;
}

export function wellbeingLabel(life: Life) {
  const { happiness, stress } = life.character.attributes;
  if (grief(life) >= 45) return 'Grieving';
  if (stress >= 75) return 'Overwhelmed';
  if (stress >= 50 && (life.lifestyle?.sleep ?? 65) < 45) return 'Emotionally exhausted';
  if (stress >= 48) return 'Stressed';
  if (happiness < 42 && !lifestyleCompanions(life).some(({ bond }) => bond.affection >= 55)) return 'Lonely';
  return happiness >= 60 ? 'Content' : 'Calm';
}
