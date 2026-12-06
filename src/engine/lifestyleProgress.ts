import { recordNotice, resultMeter } from './eventNotices.ts';
import { entertainmentIssue, entertainmentOptions, legacyEntertainmentAction, performEntertainment } from './entertainment.ts';
import { clinicalDefinition } from '../data/medicalCatalog.ts';
import { venueFor } from '../data/localVenues.ts';
import { exertionInjury, medicalMobilityIssue } from './medicalFunction.ts';
import { mostSevereIllness } from './healthTypes.ts';
import { discoverInterest } from './interests.ts';
import { clamp, postTransaction } from './journal.ts';
import { dependentChildren } from './household.ts';
import { isFamily } from './npcs.ts';
import { localExpense } from './pricing.ts';
import { activePrison } from './prisonState.ts';
import { activeFor, communicationEnded, inPersonIssue, recordSocialExperience, trackConnection } from './relationships.ts';
import { findContact } from './school.ts';
import { availability, contextualOutcome } from './socialContext.ts';
import { openingIssue, skillAt, skillRandom } from './skills.ts';
import { conditioning, foodExpenseFactors, gyms, habitKeys, historyLimit, initialLifestyle, leisure, leisureLimit, lifestyleContactLimit, lifestyleReadiness, recreationLimit, routines, trainingActivities } from './lifestyleState.ts';
import type { GymId, Habit, LifestyleAction, TrainingActivity } from './lifestyleState.ts';
import type { Contact, Life } from './types.ts';
import type { WorldState } from './worldTypes.ts';

const ensured = (life: Life) => life.lifestyle ??= initialLifestyle(life);
const gymActive = (life: Life) => life.lifestyle?.gym?.status === 'active' && life.lifestyle.gym.city === life.character.city && life.lifestyle.gym.paid === life.year;
const illness = (life: Life) => mostSevereIllness(life.illnesses.filter((item) => !clinicalDefinition(item.illness)))?.level;
const grief = (life: Life) => Object.values(life.social.relationships).reduce((max, state) => Math.max(max, state.grief?.intensity ?? 0), 0);
const conflict = (life: Life) => Object.values(life.social.relationships).reduce((max, state) => Math.max(max,
  ...state.conflicts.filter((item) => item.state !== 'resolved' && (item.kind !== 'boundary' || item.breach?.discovered)).map(({ severity }) => severity)), 0);
const hasHobbyFit = (life: Life, interests: readonly string[]) => life.skills.hobbies.some((skill) => interests.includes(skill));
export const gymAnnualPrice = (life: Life, provider: GymId) => localExpense(life.world, life.character.city, gyms[provider].fee);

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
  const covered = gymActive(life) && (session === 'strength' || session === 'swimming' && life.lifestyle?.gym?.id !== 'community');
  return covered ? 0 : localExpense(life.world, life.character.city, trainingActivities[session].fee);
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
  const blocked = openingIssue(life);
  if (blocked) return blocked;
  const { age, bank, attributes } = life.character;
  if (action.type === 'lifestyle-routine') {
    if (age < 8) return 'Available from age 8.';
    if (!Object.hasOwn(routines, action.habit) || action.choice !== undefined && !Object.hasOwn(routines[action.habit], action.choice)) return 'Choose a valid routine.';
    if (life.lifestyle?.habits[action.habit]?.choice === action.choice) return 'This routine is already selected.';
  } else if (action.type === 'gym') {
    if (age < 16) return 'Available from age 16.';
    const membership = life.lifestyle?.gym;
    if (action.change === 'join') {
      if (!Object.hasOwn(gyms, action.provider)) return 'Choose a gym.';
      if (gymActive(life) && membership?.id === action.provider) return 'This membership is already active.';
      if (bank < gymQuote(life, action.provider)) return 'Your balance does not cover the membership.';
    } else {
      if (!membership || membership.status === 'cancelled') return 'There is no membership to manage.';
      if (action.change === 'renew' && (gymActive(life) || membership.city !== life.character.city || bank < gymQuote(life, membership.id))) {
        return 'Renewal requires an unpaid membership in your city and enough available cash.';
      }
    }
  } else if (action.type === 'fitness-session') {
    if (!Object.hasOwn(trainingActivities, action.session)) return 'Choose an exercise.';
    const item = trainingActivities[action.session];
    if (age < item.age) return `Available from age ${item.age}.`;
    const medical = medicalMobilityIssue(life, item.exertion);
    if (medical) return medical;
    if (attributes.health < 24 || illness(life) === 'severe') return 'This exercise should wait until your health improves.';
    if ((illness(life) === 'moderate' || attributes.health < 43) && item.exertion > 9) return 'Choose a gentle session while recovering.';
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
    paid: life.year, paidFee: cost + credit, auto: sameMembership && prior.auto, status: 'active' };
  state.current.costs += cost;
  recordNotice(life, 'life', 'Gym Membership', `My ${gyms[id].label.toLowerCase()} membership at ${venueFor(life.character.city, 'gym').name} is active.`, { bank: -cost }, 'leisure');
}

function trainFitness(life: Life, session: TrainingActivity) {
  const state = ensured(life);
  const item = trainingActivities[session];
  const cost = fitnessQuote(life, session);
  const before = conditioning(state);
  const { age, attributes } = life.character;
  const skill = session === 'swimming' ? 'swimming' : session === 'cardio' ? 'running' : 'fitness';
  const practice = skillAt(life, skill);
  const variation = skillRandom(life.seed, `fitness:${life.year}:${session}:${state.current.training}`).integer(-12, 12);
  const intensity = item.exertion + (age >= 65 ? 4 : 0) + (illness(life) ? 7 : 0);
  const readiness = state.recovery * .46 + state.sleep * .2 + state.nutrition * .13 + attributes.health * .14 +
    attributes.athleticism * .07 + practice.proficiency * .1 + (practice.aptitude - 50) * .08 - attributes.stress * .15 - state.strain * .4 - intensity * .4 + variation;
  const title = readiness >= 63 ? 'Productive Training' : readiness >= 47 ? 'Comfortable Session' : readiness >= 34 ? 'Ordinary Session' :
    readiness >= 20 ? 'Poor Recovery' : 'Excessive Strain';
  const scale = readiness >= 63 ? 1 : readiness >= 40 ? .55 : 0;
  const dimensions = ['strength', 'endurance', 'mobility'] as const;
  for (const [i, stat] of dimensions.entries()) state[stat] = clamp(state[stat] + Math.round(item.gains[i]! * scale * (1 - state[stat] / 125) /
    (1 + state.current.training * .45)));
  state.strain = clamp(state.strain + intensity);
  state.recovery = clamp(state.recovery - Math.ceil(intensity / 3));
  state.current.training++;
  noteLifestyle(life, 'physical', cost);
  recordNotice(life, 'life', title, `I tried ${item.label.toLowerCase()}. ${scale > 0 ? 'I kept a pace I could manage.' : 'I cut the session short because I needed more recovery.'}`,
    { bank: -cost, stress: readiness >= 47 ? -2 : readiness < 20 ? 2 : 0 }, 'leisure').meter = resultMeter('Conditioning', before, conditioning(state));
  exertionInjury(life, item.exertion, session);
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
    if (action.choice === undefined) delete state.habits[action.habit];
    else state.habits[action.habit] = { choice: action.choice, since: life.year, consistency: 45, streak: 0, best: 0, interruptions: 0 };
    const labels: Readonly<Record<string, string>> = routines[action.habit];
    if (action.habit === 'nutrition') {
      recordNotice(life, 'life', 'Diet', action.choice === undefined ? 'I returned to my usual diet.' :
        `I chose the ${labels[action.choice]!.toLowerCase()} option.`);
    } else {
      recordNotice(life, 'life', 'Lifestyle Routine', action.choice === undefined ? `I stopped my ${action.habit} routine.` :
        `I decided to try ${labels[action.choice]!.toLowerCase()} as a routine.`);
    }
  } else if (action.type === 'gym') {
    if (action.change === 'join') changeGym(life, action.provider);
    else if (action.change === 'renew') changeGym(life, state.gym!.id);
    else {
      if (action.change === 'cancel') state.gym!.status = 'cancelled';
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
  if (!state || age < 45 || illness(life) === 'severe' || illness(life) === 'moderate' || attributes.health < 40 || attributes.health > 85) return 0;
  if (age < 80 && natural <= -2 && conditioning(state) >= 60 && state.sleep >= 64 && state.nutrition >= 66 && state.recovery >= 60 &&
    (state.habits.physical?.streak ?? 0) >= 3) return 1;
  return age >= 60 && natural < 0 && state.sleep <= 30 && state.recovery <= 40 ? -1 : 0;
}

export function elapsedLifestyleContext(life: Life) {
  const hours = life.career.current?.hours ?? 0;
  const school = life.academic.enrollment?.stress ?? 0;
  const children = dependentChildren(life).filter((child) => child.city === life.character.city && life.social.custody?.[child.id]?.residence !== 'other').length;
  const sickness = illness(life);
  const pressure = Math.max(0, hours - 32) * .6 + school * .13 + children * 4 + life.character.attributes.stress * .16 +
    grief(life) * .12 + conflict(life) * .08 + (sickness === 'severe' ? 26 : sickness ? 10 : 0) +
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
  const training = Math.min(8, physicalSessions + (state.current.participation.physical ?? 0));
  let milestone: string | undefined;
  const interrupted: Habit[] = [];
  for (const key of habitKeys) {
    const habit = state.habits[key];
    if (!habit || habit.since > elapsed) continue;
    const practice = key === 'physical' ? training : state.current.participation[key] ?? 0;
    const difficulty = key === 'physical' && habit.choice === 'intensive' ? 19 : key === 'physical' && habit.choice === 'gentle' ? -8 :
      key === 'sleep' && habit.choice === 'consistent' ? 8 : 0;
    const random = skillRandom(life.seed, `habit:${elapsed}:${key}`).integer(-13, 13);
    const score = 66 + practice * 6 + habit.consistency * .16 - pressure - difficulty - (key === 'nutrition' ? foodPressure : 0) + random;
    const sustained = score >= 47;
    if (sustained) {
      habit.last = elapsed;
      habit.streak++;
      habit.best = Math.max(habit.best, habit.streak);
      if ([3, 10, 25].includes(habit.streak)) {
        const id = `${key}:${habit.streak}`;
        if (!state.achievements?.some((entry) => entry.id === id)) {
          (state.achievements ??= []).push({ id, year: elapsed });
          milestone ??= `${habit.streak}-year ${key} routine`;
        }
      }
    } else {
      if (habit.streak >= 3) interrupted.push(key);
      habit.streak = 0;
      habit.interruptions++;
    }
    habit.consistency = clamp(Math.round(habit.consistency * .7 + score * .3));
  }
  const sleepChoice = state.habits.sleep?.choice;
  const sleepTarget = sleepChoice === 'consistent' ? 82 : sleepChoice === 'irregular' ? 53 : sleepChoice === 'insufficient' ? 35 : sleepChoice === 'variable' ?
    skillRandom(life.seed, `sleep:${elapsed}`).integer(49, 71) : 65;
  state.sleep = clamp(Math.round(state.sleep * .65 + (sleepTarget - pressure * .57 + (livingWithFamily ? -1 : 2)) * .35));
  const nutritionHabit = state.habits.nutrition;
  const nutritionTarget = 53 + (nutritionHabit?.consistency ?? 42) * .20 + Math.min(9, (state.current.participation.nutrition ?? 0) * 3) - foodPressure -
    pressure * .09 - (training >= 6 ? 4 : 0) - (children && !nutritionHabit ? 3 : 0);
  state.nutrition = clamp(Math.round(state.nutrition * .68 + nutritionTarget * .32));
  state.recovery = clamp(Math.round(state.recovery * .3 + (state.sleep * .62 + state.nutrition * .32 + attributes.health * .14 -
    pressure * .16 - Math.max(0, training - 4) * 3 - state.strain * .06) * .7));
  const physical = state.habits.physical;
  const routine = physical && physical.streak > 0 ? (physical.choice === 'gentle' ? 1 : 2) : 0;
  const decline = Number(age >= 55) + Number(age >= 75) + Number(!training && !routine);
  const progression = Math.min(2, routine + Number(training >= 2 && state.recovery >= 52)) - decline;
  const baseCapacity = Math.round(7 + attributes.athleticism * .12 + attributes.health * .10);
  for (const dimension of ['strength', 'endurance', 'mobility'] as const) {
    const change = progression > 0 ? state[dimension] >= 82 ? 0 : progression : Math.max(progression, Math.min(0, baseCapacity - state[dimension]));
    state[dimension] = clamp(state[dimension] + change);
  }
  const coping = state.habits.coping;
  if (coping && coping.streak >= 2 && attributes.stress >= 30) attributes.stress = clamp(attributes.stress - 1);
  if ((state.habits.recreation?.streak ?? 0) >= 2 && attributes.happiness < 75) attributes.happiness++;
  if (interrupted.length) recordNotice(life, 'life', 'Routine Interrupted', `I had trouble keeping up these routines this year · ${interrupted.join(', ')}.`);
  if (milestone) recordNotice(life, 'life', 'Lifestyle Milestone', `I kept up a ${milestone}.`);
  const habitValues = Object.values(state.habits);
  state.history = [...state.history.slice(-(historyLimit - 1)), { year: elapsed, health: attributes.health, conditioning: conditioning(state), stress: attributes.stress,
    happiness: attributes.happiness, sleep: state.sleep, nutrition: state.nutrition,
    consistency: habitValues.length ? Math.round(habitValues.reduce((sum, habit) => sum + habit.consistency, 0) / habitValues.length) : 0,
    activity: training, costs: state.current.costs, ...(milestone ? { milestone } : {}) }];
  state.current = { training: 0, leisure: 0, costs: 0, participation: {} };
  state.strain = Math.round(state.strain * .15);
  const gym = state.gym;
  if (gym?.status === 'active' && gym.paid < life.year) {
    const cost = localExpense(elapsedWorld, gym.city, gyms[gym.id].fee);
    if (gym.auto && gym.city === life.character.city && !activePrison(life) && life.character.bank >= cost) {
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
