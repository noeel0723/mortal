import type { SkillId } from '../data/skills.ts';
import { physicalSkill } from '../data/skills.ts';
import { money } from '../i18n/en.ts';
import type { Emoji } from '../theme/tokens.ts';
import { recordNotice, resultMeter } from './eventNotices.ts';
import { cinemaVenue, entertainmentLocationIssue, rememberEntertainment } from './entertainment.ts';
import { discoverInterest, interestModifier, noteEntertainmentMilestones } from './interests.ts';
import type { EntertainmentOutcome, EntertainmentReceipt } from './entertainmentTypes.ts';
import { eyeCase, playerPatient } from './healthTypes.ts';
import { clinicalDefinition } from '../data/medicalCatalog.ts';
import { medicalMobilityIssue, needsInjuryRest } from './medicalFunction.ts';
import { clamp } from './journal.ts';
import { leisureBudgetIssue, noteLifestyle, recreationBenefit, recreationSequence, useLeisureAllowance } from './lifestyleProgress.ts';
import { localExpense } from './pricing.ts';
import { openingIssue, skillRandom } from './skills.ts';
import { skillLimits } from './skillTypes.ts';
import type { Effect, Life, Stat } from './types.ts';
import { cinemaInterests, cinemaListing, cinemaParticipationIssue, screeningPrice } from './cinema.ts';

export const wellbeingActivities = {
  walk: { label: 'Take a Walk', title: 'A Walk Outside', detail: 'Get a little fresh air', icon: 'walk', age: 4, limit: 6 },
  rest: { label: 'Rest', title: 'Time to Rest', detail: 'Take a quiet break', icon: 'rest', age: 4, limit: 6 },
  exercise: { label: 'Exercise', title: 'Exercise', detail: 'Move at a pace you can manage', icon: 'fitness', age: 8, limit: skillLimits.lifestyleBenefits },
  'balanced-meal': { label: 'Eat a Balanced Meal', title: 'Eat a Balanced Meal', detail: 'Build a balanced routine', icon: 'food', age: 6, limit: skillLimits.lifestyleBenefits },
  meditate: { label: 'Meditate', title: 'Meditate', detail: 'Settle your thoughts', icon: 'meditation', age: 8, limit: skillLimits.lifestyleBenefits },
  movie: { label: 'Go to the Cinema', title: 'Go to the Cinema', detail: 'Choose a film and ticket', icon: 'cinema', age: 8, limit: skillLimits.lifestyleBenefits },
  park: { label: 'Relax in the Park', title: 'Relax in the Park', detail: 'Make some time outdoors', icon: 'park', age: 5, limit: skillLimits.lifestyleBenefits },
} as const satisfies Record<string, { label: string; title: string; detail: string; icon: Emoji; age: number; limit: number }>;

export type WellbeingId = keyof typeof wellbeingActivities;
export const walkPaces = ['Easy', 'Steady', 'Brisk'] as const;
export const walkMinutes = [15, 30, 45, 60] as const;
export type WalkPlan = { pace: typeof walkPaces[number]; minutes: typeof walkMinutes[number] };

export const cinemaFilms = {
  comedy: { title: 'The Last Bus Home', genre: 'Comedy', showing: 'Matinee', base: 550, interests: ['acting', 'singing'], personality: 'outgoing' },
  adventure: { title: 'Beyond the Tide', genre: 'Adventure', showing: 'Evening screening', base: 625, interests: ['running', 'photography'], personality: 'curious' },
  mystery: { title: 'The Lantern on Ash Street', genre: 'Mystery', showing: 'Evening screening', base: 625, interests: ['chess', 'writing'], personality: 'thoughtful' },
  documentary: { title: 'A Year in the Reedbeds', genre: 'Documentary', showing: 'Indie screening', base: 500, interests: ['photography', 'drawing'], personality: 'steady' },
} as const satisfies Record<string, { title: string; genre: string; showing: string; base: number; interests: readonly SkillId[]; personality: Life['character']['personality'] }>;
export type CinemaFilm = keyof typeof cinemaFilms;
export const defaultCinemaFilm: CinemaFilm = 'adventure';
const filmInterests = (id: string) => Object.hasOwn(cinemaFilms, id) ? [`movie:${id}`] : cinemaInterests(id);

const nutritionMarker = 'wellbeing:nutrition';
const recoveryMarker = 'wellbeing:physical-rest';
const physicalGainMarker = 'wellbeing:physical-health';
const walkHealthMarker = 'wellbeing:walk-health';

function count(life: Life, id: WellbeingId) {
  return id === 'walk' || id === 'rest' ? life.usedActions.filter((entry) => entry === `repeat:${id}`).length : life.skills.annual.lifestyle[id] ?? 0;
}

function illnessSeverity(life: Life) {
  return life.illnesses.reduce((level, illness) => illness.patient !== playerPatient || eyeCase(illness) || clinicalDefinition(illness.illness) ? level :
    Math.max(level, illness.level === 'severe' ? 3 : illness.level === 'moderate' ? 2 : 1), 0);
}

function physicalContext(life: Life) {
  const { age, attributes } = life.character;
  const training = (Object.keys(life.skills.annual.sessions) as SkillId[]).reduce((sum, skill) =>
    sum + (physicalSkill(skill) ? life.skills.annual.sessions[skill] ?? 0 : 0), 0);
  const fitness = (Object.keys(life.skills.entries) as SkillId[]).reduce((best, skill) =>
    physicalSkill(skill) ? Math.max(best, life.skills.entries[skill]?.proficiency ?? 0) : best, 0);
  const effort = Math.max(0, training + count(life, 'exercise') * 2 + Math.floor(count(life, 'walk') / 2) -
    (life.usedActions.includes(recoveryMarker) ? 3 : 0));
  const illness = illnessSeverity(life);
  const light = age < 13 || age >= 72 || illness > 0 || attributes.health < 57 || attributes.stress >= 72 || effort >= 5;
  return { training, fitness, effort, illness, light };
}

function personalPressure(life: Life) {
  let grief = 0;
  let relationship = 0;
  for (const state of Object.values(life.social.relationships)) {
    grief = Math.max(grief, state.grief?.intensity ?? 0);
    for (const conflict of state.conflicts) if (conflict.state !== 'resolved' && (conflict.kind !== 'boundary' || conflict.breach?.discovered)) {
      relationship = Math.max(relationship, conflict.severity);
    }
  }
  return { work: life.career.current?.stress ?? 0, school: life.academic.enrollment?.stress ?? 0, grief, relationship };
}

export function recoverAnnualStress(life: Life) {
  const { work, school, grief, relationship } = personalPressure(life);
  const carryover = Math.round(Math.max(work, school, grief, relationship) / 22);
  life.character.attributes.stress = clamp(life.character.attributes.stress - 5 + carryover);
}

function nutritionChoices(life: Life) {
  return life.usedActions.filter((key) => key === nutritionMarker).length;
}

export function activityAgingOffset(life: Life, change: number) {
  const { age, attributes } = life.character;
  const canBuffer = change <= -2 && age >= 18 && age < 70 && attributes.health >= 45 && attributes.health <= 84 &&
    illnessSeverity(life) < 2 && nutritionChoices(life) >= 2;
  return canBuffer ? 1 : 0;
}

export function cinemaQuote(life: Life, film: string) {
  return Object.hasOwn(cinemaFilms, film) ? localExpense(life.world, life.character.city, cinemaFilms[film as CinemaFilm].base) : screeningPrice(life, film);
}

function eligibility(life: Life, id: WellbeingId, film?: string) {
  const blocked = openingIssue(life);
  if (blocked) return blocked;
  const item = wellbeingActivities[id];
  const { age, attributes } = life.character;
  if (age < item.age) return `Available from age ${item.age}.`;
  const illness = illnessSeverity(life);
  if (id === 'exercise' || id === 'walk') {
    const restriction = medicalMobilityIssue(life, id === 'walk' ? 4 : 9);
    if (restriction) return restriction;
  }
  if (id === 'exercise' && illness === 3) return 'Exercise is unavailable during severe illness.';
  if ((id === 'exercise' || id === 'walk') && attributes.health < 24) return 'Your health is too low for this activity right now.';
  if (id === 'walk' && illness === 3) return 'A walk should wait until your illness improves.';
  if (id !== 'walk' && id !== 'meditate' && id !== 'movie' && id !== 'park' && count(life, id) >= item.limit) return 'No more benefits from this activity this year.';
  if (id === 'rest' && !needsInjuryRest(life) && attributes.stress === 0 && (physicalContext(life).effort < 3 || life.usedActions.includes(recoveryMarker)) &&
    ((life.lifestyle?.strain ?? 0) < 8 || life.usedActions.includes('lifestyle:rest-recovery')) &&
    attributes.energy >= 100) {
    return 'You are already rested right now.';
  }
  if (id === 'balanced-meal' && nutritionChoices(life) >= 2) {
    return 'Your balanced meal routine is already set for this year.';
  }
  if (id === 'movie') {
    const cinemaIssue = entertainmentLocationIssue(life, 4) ?? leisureBudgetIssue(life) ?? cinemaParticipationIssue(life);
    if (cinemaIssue) return cinemaIssue;
  }
  if (id === 'park' && leisureBudgetIssue(life)) return leisureBudgetIssue(life);
  if (id === 'movie' && film !== undefined) {
    const listing = cinemaListing(film);
    if (!Object.hasOwn(cinemaFilms, film) && (!listing || listing.year > life.year)) return 'Choose a film from the current listings.';
    const price = cinemaQuote(life, film);
    if (life.character.bank < price) return `You need ${money(price)} for this ticket.`;
  }
  return null;
}

export function exerciseDetail(life: Life) {
  return physicalContext(life).light ? 'A gentle session at your own pace' : wellbeingActivities.exercise.detail;
}

type Experience = { text: string; effects: Effect; meter: Stat; marker?: string; mealProgress?: boolean; outcome?: EntertainmentOutcome };

function experience(life: Life, id: WellbeingId, film: string, repeat: number, walk?: WalkPlan): Experience {
  const { age, city, personality, attributes: { athleticism, health, happiness, stress } } = life.character;
  const { illness, effort, fitness, training, light } = physicalContext(life);
  const pressure = personalPressure(life);
  const session = id === 'movie' || id === 'park' ? recreationSequence(life) : repeat;
  const random = skillRandom(life.seed, `wellbeing:${life.year}:${id}:${session}${id === 'movie' ? `:${film}` : ''}`);
  const story = (options: readonly [string, string]) => options[(skillRandom(life.seed, `wellbeing-story:${life.year}:${id}`).integer(0, 1) + repeat) % options.length]!;
  const relieve = (base: number) => -Math.min(stress, Math.max(0, Math.ceil(base / (repeat + 1))));
  const mayImproveHealth = !illness && health >= 44 && health <= 86 && !life.usedActions.includes(physicalGainMarker);

  switch (id) {
    case 'walk': {
      const gentle = age < 12 || age >= 71 || health < 57 || illness > 0 || effort >= 5;
      const gain = Number(health < 100 && illness < 2 && !life.usedActions.includes(walkHealthMarker));
      const routineBenefit = repeat < wellbeingActivities.walk.limit;
      const options: [string, string] = illness || health < 45 ? ['I kept to a short route close to home.', 'I chose a level path and turned back when I felt tired.'] :
        age < 12 ? ['I counted the dogs I passed on a walk near home.', 'I looked for interesting leaves along the neighborhood path.'] :
          gentle ? ['I followed a quiet route and stopped at a bench halfway.', 'I took an easy loop and gave myself time to catch my breath.'] :
            [`I walked through ${city} and took a street I usually pass by.`, 'I took a steady walk and stopped by the water on my way home.'];
      const reliefBonus = walk && !gentle && walk.minutes >= 30 ?
        1 + Number(walk.pace === 'Brisk' || (walk.pace === 'Steady' && walk.minutes >= 45)) : 0;
      const text = walk ? `I took a ${walk.minutes}-minute walk at ${walk.pace === 'Easy' ? 'an' : 'a'} ${walk.pace.toLowerCase()} pace.` : story(options);
      return { text, effects: { health: gain, stress: routineBenefit ? relieve((stress >= 45 ? 3 : 2) + reliefBonus) : 0,
        happiness: Number(!illness && happiness < 55 && repeat === 0) }, meter: gain ? 'health' : 'stress', ...(gain ? { marker: walkHealthMarker } : {}) };
    }
    case 'rest': {
      const recovered = effort >= 3 && !life.usedActions.includes(recoveryMarker) ||
        (life.lifestyle?.strain ?? 0) >= 8 && !life.usedActions.includes('lifestyle:rest-recovery');
      const text = illness ? 'I put things aside and rested while my symptoms were still bothering me.' :
        pressure.grief >= 40 ? 'I gave myself a quiet afternoon and some space to miss them.' :
          recovered ? 'I skipped another workout and gave myself time to recover from the effort.' :
            pressure.work >= 48 && pressure.work >= pressure.school ? 'I set work messages aside and took a break from the workday.' :
              pressure.school >= 40 ? 'I put my coursework away for a while and took a break.' :
                ['I turned down the noise around me and took a quiet break.', 'I left a few chores for later and rested for a while.'][random.integer(0, 1)]!;
      return { text, effects: { stress: relieve(illness || recovered || stress >= 40 ? 5 : 3),
        energy: Math.max(8, 22 - repeat * 3) }, meter: 'energy', ...(recovered ? { marker: recoveryMarker } : {}) };
    }
    case 'exercise': {
      const readiness = health * .38 + athleticism * .22 + fitness * .15 - stress * .18 - illness * 12 - effort * 4 + random.integer(-12, 12);
      const productive = !light && readiness >= 30;
      const gain = Number(productive && age >= 18 && age < 66 && repeat === 0 && mayImproveHealth);
      const conditioning = Number(productive && !training && athleticism < 76 && repeat === 0);
      return { text: productive ? ['I finished a short circuit at a steady pace.', 'I picked a manageable routine and finished feeling refreshed.'][random.integer(0, 1)]! :
        readiness < 18 && effort >= 4 ? 'I stopped early when I realized I had done too much already.' :
          light ? 'I kept to gentle movement and took breaks when I needed them.' : 'I tried a short routine and kept the session easy.',
      effects: { health: gain, athleticism: conditioning, stress: relieve(readiness < 18 ? 0 : 2), energy: light ? -2 : -4 },
      meter: gain ? 'health' : conditioning ? 'athleticism' : 'stress', ...(gain ? { marker: physicalGainMarker } : {}) };
    }
    case 'balanced-meal': {
      const firstMeals = nutritionChoices(life) < 2;
      return { text: illness ? 'I chose a balanced meal I felt up to eating and took my time with it.' :
        ['I made time for a meal with vegetables, grains, and something filling.', 'I sat down for a varied meal instead of skipping it.'][random.integer(0, 1)]!,
      effects: { happiness: Number(repeat === 0 && happiness < 76 && illness < 2) }, meter: 'happiness',
      ...(firstMeals ? { marker: nutritionMarker, mealProgress: true } : {}) };
    }
    case 'meditate': {
      const strongest = Math.max(pressure.grief, pressure.relationship, pressure.work, pressure.school);
      const text = strongest >= 40 ? strongest === pressure.grief ? 'I took a few quiet minutes to sit with my feelings.' :
        strongest === pressure.relationship ? 'I stepped back from the disagreement long enough to settle my thoughts.' :
          strongest === pressure.work ? 'I paused and paid attention to my breathing after thinking about work.' :
            'I made some quiet space between study sessions.' :
        ['I sat quietly and followed my breathing for a few minutes.', 'I put my phone down and noticed the sounds around me.'][random.integer(0, 1)]!;
      return { text, effects: { stress: repeat < wellbeingActivities.meditate.limit ? relieve(stress >= 30 ? 4 : 2) : 0,
        energy: repeat < 2 ? 2 : 0 }, meter: 'stress' };
    }
    case 'movie': {
      const legacy = Object.hasOwn(cinemaFilms, film) ? cinemaFilms[film as CinemaFilm] : undefined;
      const choice = cinemaListing(film) ?? legacy!;
      const hobby = legacy?.interests.some((interest) => life.skills.hobbies.includes(interest)) ??
        life.skills.hobbies.some((interest) => interest === 'acting' || interest === 'writing' || interest === 'photography');
      const recreation = Math.min(recreationSequence(life) - 1, 6);
      const benefit = recreationBenefit(life);
      const score = 49 + interestModifier(life, filmInterests(film)) + (hobby ? 12 : 0) + (legacy?.personality === personality ? 7 : 0) + (happiness - 50) * .12 -
        stress * .16 - illness * 4 - pressure.grief * .05 - repeat * 4 - recreation * 3 + random.integer(-25, 25);
      const outcome = random.next() < .05 ? 'disappointed' : score >= 68 ? 'favorite' : score >= 52 ? 'enjoyed' : score >= 31 ? 'quiet' : 'disappointed';
      const endings: Record<EntertainmentOutcome, readonly [string, string, string]> = {
        favorite: ['I left thinking about the ending.', 'One scene hit me harder than I expected.', 'It stayed with me well after the lights came up.'],
        enjoyed: ['The story drew me in.', 'I enjoyed the screening more than I expected.', 'It was an easy couple of hours to lose myself in.'],
        quiet: ['It was a pleasant change of pace.', 'I watched it all the way through and felt fairly indifferent.', 'It passed the afternoon without leaving much of a mark.'],
        disappointed: ['I struggled to get into the story.', 'By the credits, I wished I’d picked a different film.', 'The pacing dragged and my mind kept wandering.'],
      };
      const opening = random.pick([
        `I saw ${choice.title} at ${cinemaVenue(city)}.`,
        `I caught a screening of ${choice.title} at ${cinemaVenue(city)}.`,
        `I went to ${cinemaVenue(city)} to watch ${choice.title}.`,
      ]);
      const gain = outcome === 'favorite' ? 3 : outcome === 'enjoyed' ? 2 : outcome === 'disappointed' ? (benefit > 0 ? -1 : 0) : 0;
      return { text: `${opening} ${random.pick(endings[outcome])}`, outcome,
        effects: { happiness: gain > 0 ? Math.ceil(gain * benefit) : gain,
          stress: gain > 0 ? relieve(2 * benefit) : 0, bank: -cinemaQuote(life, film) }, meter: 'happiness' };
    }
    case 'park': {
      const benefit = repeat < wellbeingActivities.park.limit ? recreationBenefit(life) : 0;
      const creative = life.skills.hobbies.some((skill) => skill === 'photography' || skill === 'drawing' || skill === 'painting');
      const comfortable = (personality === 'outgoing' && stress < 50) || (personality !== 'outgoing' && (stress >= 30 || creative));
      const text = health < 45 || illness >= 2 ? 'I sat near the park entrance and kept the outing short.' : age < 13 ?
        'I found a spot to watch the ducks from the edge of the park.' : creative ? 'I stopped to notice the light and colors among the trees.' :
          personality === 'outgoing' && stress < 50 ? 'I watched a pickup game and enjoyed the sound of people cheering.' :
            age >= 70 ? 'I picked a bench near the gardens and watched the afternoon go by.' :
              ['I found a quiet bench away from the busy paths.', 'I sat under the trees and watched the afternoon go by.'][random.integer(0, 1)]!;
      const happiness = comfortable && health >= 45 ? Math.floor(2 / (repeat + 1)) : Number(repeat === 0 && illness < 2);
      return { text, effects: { happiness: Math.ceil(happiness * benefit),
        stress: relieve(Math.ceil((comfortable ? 3 : 1) * benefit)) }, meter: 'happiness' };
    }
  }
}

function wellbeingPlan(life: Life, id: WellbeingId, film?: string, walk?: WalkPlan) {
  if (walk && (!walkPaces.includes(walk.pace) || !walkMinutes.includes(walk.minutes))) return { issue: 'Choose a valid pace and duration.' };
  const issue = eligibility(life, id, film);
  if (issue || (id === 'movie' && film === undefined)) return { issue };
  if (walk) {
    const restriction = medicalMobilityIssue(life, 4 + (walk.pace === 'Brisk' ? 5 : 0) + (walk.minutes >= 45 ? 2 : 0));
    if (restriction) return { issue: restriction };
    if (physicalContext(life).light && (walk.pace === 'Brisk' || walk.minutes >= 45)) {
      return { issue: 'Choose an easy or steady walk of 30 minutes or less right now.' };
    }
  }
  const repeat = count(life, id);
  const result = experience(life, id, film ?? defaultCinemaFilm, repeat, walk);
  const attributes = life.character.attributes;
  const changed = (Object.keys(result.effects) as (Stat | 'bank')[]).filter((key): key is Stat =>
    key !== 'bank' && attributes[key] !== clamp(attributes[key] + (result.effects[key] ?? 0)));
  if (!changed.length && !result.marker && !result.effects.bank && id !== 'walk' && id !== 'meditate' && id !== 'exercise' && id !== 'park' && id !== 'movie' &&
    (id !== 'rest' || !needsInjuryRest(life))) {
    return { issue: 'There is no further benefit right now.' };
  }
  return { issue: null, result, repeat, changed };
}

export function wellbeingIssue(life: Life, id: WellbeingId, film?: string) {
  return wellbeingPlan(life, id, film).issue;
}

export function walkIssue(life: Life, walk: WalkPlan) {
  return wellbeingPlan(life, 'walk', undefined, walk).issue;
}

export function doWellbeing(life: Life, id: WellbeingId, film: string = defaultCinemaFilm, walk?: WalkPlan, ticket?: number, sequence?: number) {
  const { issue, result, changed, repeat } = wellbeingPlan(life, id, film, walk);
  if (!result) return issue;
  const price = -(result.effects.bank ?? 0);
  if (id === 'movie' && ticket !== undefined && ticket !== price) return 'The ticket price changed. Review the updated quote.';
  if (id === 'movie' && sequence !== undefined && sequence !== recreationSequence(life)) return 'Review the ticket for a new screening.';
  const leisure = id === 'movie' ? useLeisureAllowance(life, price) : undefined;
  if (id === 'park') useLeisureAllowance(life);
  const attributes = life.character.attributes;
  const routine = id === 'walk' || id === 'meditate';
  const repeatable = routine || id === 'movie' || id === 'park';
  if (!repeatable || repeat < wellbeingActivities[id].limit) {
    if (id === 'walk' || id === 'rest') life.usedActions.push(`repeat:${id}`);
    else life.skills.annual.lifestyle[id] = repeat + 1;
    if (routine) noteLifestyle(life, id === 'walk' ? 'physical' : 'coping');
  }
  const beforeMeal = result.mealProgress ? nutritionChoices(life) : 0;
  if (result.marker) life.usedActions.push(result.marker);
  const stat = changed.includes(result.meter) || !changed.length ? result.meter : changed[0]!;
  const before = attributes[stat];
  const booking: EntertainmentReceipt | undefined = leisure ? { kind: 'entertainment', activity: 'cinema', ref: film,
    city: life.character.city, sequence: leisure.sequence } : undefined;
  const notice = recordNotice(life, 'life', wellbeingActivities[id].title, result.text, result.effects, 'leisure', price > 0 ? booking : undefined);
  if (booking && result.outcome) {
    const receipt = price > 0 ? life.transactions.length - 1 : undefined;
    rememberEntertainment(life, booking, result.outcome, receipt);
    noteEntertainmentMilestones(life, 'cinema', receipt);
    for (const interest of filmInterests(film)) discoverInterest(life, interest, result.outcome, film);
  }
  if (!repeatable || changed.length) notice.meter = result.mealProgress ? resultMeter('Meal Routine', beforeMeal * 50, (beforeMeal + 1) * 50) :
    resultMeter(stat[0]!.toUpperCase() + stat.slice(1), before, attributes[stat]);
  return null;
}
