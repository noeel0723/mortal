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
import { exertionInjury, medicalMobilityIssue, needsInjuryRest, physicalIllnessSeverity, restAnInjury } from './medicalFunction.ts';
import { clamp } from './journal.ts';
import { leisureBudgetIssue, noteLifestyle, noteLifestyleRest, recreationBenefit, recreationSequence, useLeisureAllowance } from './lifestyleProgress.ts';
import { conditioning, physicalHealthMarkers, physicalTrainingLoad, trainingFatigueIssue } from './lifestyleState.ts';
import { localExpense } from './pricing.ts';
import { openingIssue, skillRandom } from './skills.ts';
import { skillLimits } from './skillTypes.ts';
import { pickStoryTemplate } from './stories.ts';
import type { StoryTemplate } from './stories.ts';
import type { Effect, Life, Stat } from './types.ts';
import { cinemaInterests, cinemaListing, cinemaMinAge, cinemaParticipationIssue, screeningPrice } from './cinema.ts';
import { buildCinemaNarrative } from './entertainmentNarratives.ts';

export const wellbeingActivities = {
  walk: { label: 'Take a Walk', title: 'A Walk Outside', detail: 'Get a little fresh air', icon: 'walk', age: 4, limit: 6 },
  rest: { label: 'Rest', title: 'Time to Rest', detail: 'Take a quiet break', icon: 'rest', age: 4, limit: 3 },
  exercise: { label: 'Exercise', title: 'Exercise', detail: 'Move at a pace you can manage', icon: 'fitness', age: 8, limit: skillLimits.lifestyleBenefits },
  'balanced-meal': { label: 'Eat a Balanced Meal', title: 'Eat a Balanced Meal', detail: 'Build a balanced routine', icon: 'food', age: 6, limit: skillLimits.lifestyleBenefits },
  meditate: { label: 'Meditate', title: 'Meditate', detail: 'Settle your thoughts', icon: 'meditation', age: 8, limit: skillLimits.lifestyleBenefits },
  movie: { label: 'Go to the Cinema', title: 'Cinema', detail: 'Choose a film and ticket', icon: 'cinema', age: 8, limit: skillLimits.lifestyleBenefits },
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
const [physicalGainMarker, walkHealthMarker] = physicalHealthMarkers;

function count(life: Life, id: WellbeingId) {
  return id === 'walk' || id === 'rest' ? life.usedActions.filter((entry) => entry === `repeat:${id}`).length : life.skills.annual.lifestyle[id] ?? 0;
}

function illnessSeverity(life: Life) {
  return life.illnesses.reduce((level, illness) => illness.patient !== playerPatient || eyeCase(illness) || clinicalDefinition(illness.illness) ? level :
    Math.max(level, illness.level === 'severe' ? 3 : illness.level === 'moderate' ? 2 : 1), 0);
}

function physicalContext(life: Life) {
  const { age, attributes } = life.character;
  const training = physicalTrainingLoad(life);
  const fitness = (Object.keys(life.skills.entries) as SkillId[]).reduce((best, skill) =>
    physicalSkill(skill) ? Math.max(best, life.skills.entries[skill]?.proficiency ?? 0) : best, 0);
  const effort = Math.max(0, training + Math.floor(count(life, 'walk') / 2) - Number(life.usedActions.includes(recoveryMarker)) * 2);
  const illness = physicalIllnessSeverity(life);
  const capacity = life.lifestyle ? conditioning(life.lifestyle) : 42;
  const light = age < 13 || illness > 0 || attributes.health < 50 || attributes.energy < 35 || attributes.stress >= 75 ||
    (life.lifestyle?.strain ?? 0) >= 45 || effort >= 5 || age >= 70 && (attributes.health < 70 || capacity < 53);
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

function nutritionLimit(life: Life) {
  const diet = life.lifestyle?.habits.nutrition;
  return diet && diet.since < life.year && diet.choice !== 'unrestricted' && diet.choice !== 'convenience' ? 1 : 2;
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
  if (id === 'exercise' || id === 'walk') {
    const { illness, light } = physicalContext(life);
    const restriction = medicalMobilityIssue(life, id === 'walk' ? 4 : light ? 6 : 9);
    if (restriction) return restriction;
    if (illness === 3 || attributes.health < 24) return 'This activity should wait until your health improves.';
    if (id === 'exercise') {
      const fatigue = trainingFatigueIssue(life);
      if (fatigue) return fatigue;
    }
  }
  if (id === 'exercise' && count(life, id) >= item.limit) return 'No more benefits from this activity this year.';
  if (id === 'balanced-meal' && nutritionChoices(life) >= nutritionLimit(life)) {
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
    if (!Object.hasOwn(cinemaFilms, film) && age < cinemaMinAge(film)) return `Available from age ${cinemaMinAge(film)}.`;
    const price = cinemaQuote(life, film);
    if (life.character.bank < price) return `You need ${money(price)} for this ticket.`;
  }
  return null;
}

export function exerciseDetail(life: Life) {
  return physicalContext(life).light ? 'A gentle session at your own pace' : wellbeingActivities.exercise.detail;
}

type Experience = { text: string; effects: Effect; meter: Stat; marker?: string; outcome?: EntertainmentOutcome };

function experience(life: Life, id: WellbeingId, film: string, repeat: number, walk?: WalkPlan): Experience {
  const { age, city, personality, attributes: { athleticism, energy, health, happiness, stress } } = life.character;
  const { illness, effort, fitness, training, light } = physicalContext(life);
  const pressure = personalPressure(life);
  const session = id === 'movie' || id === 'park' ? recreationSequence(life) : repeat;
  const random = skillRandom(life.seed, `wellbeing:${life.year}:${id}:${session}${id === 'movie' ? `:${film}` : ''}`);
  const tpl = (templateId: string, text: string): StoryTemplate => ({ id: templateId, text });
  const story = (prefix: string, options: readonly StoryTemplate[]) => pickStoryTemplate(life, `wellbeing:${prefix}`, options);
  const relieve = (base: number) => -Math.min(stress, Math.max(0, Math.ceil(base / (repeat + 1))));
  const mayImproveHealth = !physicalHealthMarkers.some((marker) => life.usedActions.includes(marker));

  switch (id) {
    case 'walk': {
      const { minutes, pace } = walk!;
      const demanding = pace === 'Brisk' || minutes >= 45;
      const strain = demanding && (energy < 65 || effort >= 3 || (life.lifestyle?.strain ?? 0) >= 28);
      const routineBenefit = repeat < wellbeingActivities.walk.limit;
      const gain = Number(routineBenefit && mayImproveHealth && !strain && energy >= 25 && health >= 30 && health < 100 && illness < 2);
      const injury = needsInjuryRest(life);
      const paceWord = pace.toLowerCase();
      const article = pace === 'Easy' ? 'an' : 'a';
      const detail: StoryTemplate[] = strain ? [
        tpl('wellbeing.walk.strain.01', 'My legs felt heavier than expected by the time I headed back.'),
        tpl('wellbeing.walk.strain.02', 'The pace took more out of me than I had planned, and I was glad to sit down afterward.'),
      ] : injury || illness ? [
        tpl('wellbeing.walk.recovery.01', 'I kept my pace comfortable and gave myself time to rest whenever I needed it.'),
        tpl('wellbeing.walk.recovery.02', 'I paid close attention to how my body felt and kept the effort manageable while recovering.'),
      ] : pressure.grief >= 35 ? [
        tpl('wellbeing.walk.grief.01', 'I walked without any particular destination, giving myself quiet time alone with my thoughts.'),
        tpl('wellbeing.walk.grief.02', 'Getting outside didn’t fix the weight I was carrying, though the fresh air gave me room to breathe.'),
      ] : age < 13 ? [
        tpl('wellbeing.walk.child.01', 'I kept stopping to look at interesting things along the sidewalk on the way.'),
        tpl('wellbeing.walk.child.02', 'It felt good to get outside, stretch my legs, and explore the block for a while.'),
      ] : stress >= 40 ? [
        tpl('wellbeing.walk.stress.01', 'I needed a break from everything demanding my attention, and the walk made the day feel less crowded.'),
        tpl('wellbeing.walk.stress.02', 'For a little while I left the rest of the day’s pressure behind and just focused on the street ahead.'),
      ] : age >= 68 ? [
        tpl('wellbeing.walk.elder.01', 'I took my time along familiar streets and enjoyed getting some fresh air at my own rhythm.'),
        tpl('wellbeing.walk.elder.02', 'A steady stroll through the neighborhood left the afternoon feeling unhurried and clear.'),
      ] : [
        tpl('wellbeing.walk.ordinary.01', 'I wandered around the neighborhood and enjoyed getting some fresh air.'),
        tpl('wellbeing.walk.ordinary.02', 'I used the time to clear my head and think through the rest of the day.'),
        tpl('wellbeing.walk.ordinary.03', 'It was nice having a simple reason to step away from what I was doing.'),
      ];
      const suffix = pickStoryTemplate(life, 'wellbeing:walk', detail, { embedded: true });
      return { text: `I walked for ${minutes} minutes at ${article} ${paceWord} pace. ${suffix}`,
        effects: { health: gain, stress: routineBenefit ? relieve((stress >= 45 ? 3 : 2) + Number(minutes >= 30 && !strain)) : 0,
          energy: strain ? -3 : demanding ? -1 : 0, happiness: Number(!illness && !strain && happiness < 55 && repeat === 0) },
        meter: gain ? 'health' : 'stress', ...(gain ? { marker: walkHealthMarker } : {}) };
    }
    case 'rest': {
      const injury = needsInjuryRest(life);
      const recoveryAvailable = repeat < wellbeingActivities.rest.limit;
      const recovered = (effort >= 3 || (life.lifestyle?.strain ?? 0) >= 8) && !life.usedActions.includes(recoveryMarker);
      const restPool: StoryTemplate[] = injury ? [
        tpl('wellbeing.rest.injury.01', 'I stayed off my feet and gave my injury quiet time to settle.'),
        tpl('wellbeing.rest.injury.02', 'I slowed everything down so my body had a proper chance to recover from the injury.'),
      ] : illness ? [
        tpl('wellbeing.rest.illness.01', 'I put my plans aside and rested while my body was still fighting off symptoms.'),
        tpl('wellbeing.rest.illness.02', 'I made room for a slow, quiet break while I was still recovering.'),
      ] : recovered ? [
        tpl('wellbeing.rest.recovery.01', 'I gave myself proper downtime to recover from all the physical effort I had put in.'),
        tpl('wellbeing.rest.recovery.02', 'My muscles appreciated an unhurried break after pushing harder than usual.'),
      ] : Math.max(pressure.grief, pressure.relationship) >= 40 ? [
        tpl('wellbeing.rest.emotion.01', 'I gave myself quiet space to process what had been weighing on me.'),
        tpl('wellbeing.rest.emotion.02', 'Stepping back for an hour gave me room to breathe through everything on my mind.'),
      ] : pressure.work >= 45 && pressure.work >= pressure.school ? [
        tpl('wellbeing.rest.work.01', 'I set work completely aside for a while and took a real break without checking the clock.'),
        tpl('wellbeing.rest.work.02', 'I let my workload wait while I took a quiet afternoon to recharge.'),
      ] : pressure.school >= 40 ? [
        tpl('wellbeing.rest.school.01', 'I closed my notebooks, stepped away from studying, and gave my brain a breather.'),
        tpl('wellbeing.rest.school.02', 'I paused my coursework and let myself have the rest of the afternoon off.'),
      ] : [
        tpl('wellbeing.rest.ordinary.01', 'I turned down the noise around me and rested quietly for a while.'),
        tpl('wellbeing.rest.ordinary.02', 'I left a few small chores for later and took a slow, unhurried break.'),
        tpl('wellbeing.rest.ordinary.03', 'An hour of doing nothing in particular left me feeling steadier.'),
      ];
      const text = story('rest', restPool);
      return { text, effects: { stress: recoveryAvailable ? relieve(illness || recovered || stress >= 40 ? 4 : 2) : 0,
        energy: recoveryAvailable ? Math.min(Math.max(0, 94 - energy), Math.floor((injury || illness || recovered ? 12 : 8) / (repeat + 1))) : 0 },
        meter: 'energy', ...(recovered ? { marker: recoveryMarker } : {}) };
    }
    case 'exercise': {
      const readiness = health * .38 + athleticism * .22 + fitness * .15 - stress * .18 - illness * 12 - effort * 4 + random.integer(-12, 12);
      const productive = !light && readiness >= 30;
      const gain = Number(productive && health >= 44 && health <= 86 && repeat === 0 && mayImproveHealth && training < 3);
      const conditioning = Number(productive && training < 2 && athleticism < 76 && repeat === 0);
      const exercisePool: StoryTemplate[] = productive ? [
        tpl('wellbeing.ex.prod.01', 'I finished a focused workout circuit at a steady pace and felt energized afterward.'),
        tpl('wellbeing.ex.prod.02', 'I picked a solid routine, kept my form clean, and wrapped up feeling stronger.'),
        tpl('wellbeing.ex.prod.03', 'A disciplined workout shook off the stiffness and cleared my head.'),
      ] : readiness < 18 && effort >= 4 ? [
        tpl('wellbeing.ex.tired.01', 'I cut the workout short once I realized I had already pushed my body hard enough.'),
        tpl('wellbeing.ex.tired.02', 'My energy ran dry partway through, so I cooled down early instead of forcing it.'),
      ] : light ? [
        tpl('wellbeing.ex.light.01', 'I kept to gentle movement and stretching, pausing whenever I needed a breather.'),
        tpl('wellbeing.ex.light.02', 'I chose a low-impact session and kept the effort comfortably within my limits.'),
      ] : [
        tpl('wellbeing.ex.easy.01', 'I ran through a short routine and kept the intensity modest.'),
        tpl('wellbeing.ex.easy.02', 'I got moving with a brief session that felt manageable without draining me.'),
      ];
      return { text: story('exercise', exercisePool),
      effects: { health: gain, athleticism: conditioning, stress: relieve(readiness < 18 ? 0 : 2), energy: light ? -2 : -4 },
      meter: gain ? 'health' : conditioning ? 'athleticism' : 'stress', ...(gain ? { marker: physicalGainMarker } : {}) };
    }
    case 'balanced-meal': {
      const mealPool: StoryTemplate[] = illness ? [
        tpl('wellbeing.meal.ill.01', 'I chose a gentle, balanced meal I felt up to eating and took my time with it.'),
        tpl('wellbeing.meal.ill.02', 'I ate something warm and simple to keep my strength up while recovering.'),
      ] : [
        tpl('wellbeing.meal.ord.01', 'I made time for a proper meal with fresh vegetables, grains, and something filling.'),
        tpl('wellbeing.meal.ord.02', 'I sat down for a balanced, unhurried meal instead of grabbing whatever was quickest.'),
        tpl('wellbeing.meal.ord.03', 'Putting together a well-rounded plate made the middle of the day feel much steadier.'),
      ];
      return { text: story('balanced-meal', mealPool),
      effects: { happiness: Number(repeat === 0 && happiness < 76 && illness < 2) }, meter: 'happiness',
      marker: nutritionMarker };
    }
    case 'meditate': {
      const strongest = Math.max(pressure.grief, pressure.relationship, pressure.work, pressure.school);
      const medPool: StoryTemplate[] = strongest >= 40 ? strongest === pressure.grief ? [
        tpl('wellbeing.med.grief.01', 'I sat quietly and gave myself room to feel the grief without trying to push it away.'),
        tpl('wellbeing.med.grief.02', 'I spent a still few minutes remembering the person I had lost and steadying my breathing.'),
      ] : strongest === pressure.relationship ? [
        tpl('wellbeing.med.rel.01', 'I stepped back from the tension and gave myself quiet space to breathe before reacting.'),
        tpl('wellbeing.med.rel.02', 'Sitting in silence helped me untangle what had happened without letting frustration take over.'),
      ] : strongest === pressure.work ? [
        tpl('wellbeing.med.work.01', 'I put my attention on steady breathing instead of replaying my workload in my head.'),
        tpl('wellbeing.med.work.02', 'For a few quiet minutes I let the pressure of work fade into the background.'),
      ] : [
        tpl('wellbeing.med.school.01', 'I gave my mind a break from exams and coursework, focusing simply on slow breaths.'),
        tpl('wellbeing.med.school.02', 'I set my studies aside for a few still minutes until my thoughts stopped racing.'),
      ] : [
        tpl('wellbeing.med.ord.01', 'I sat quietly and followed my breathing until the noise in my head settled.'),
        tpl('wellbeing.med.ord.02', 'I took a few calm minutes to notice the sounds around me without rushing anywhere.'),
        tpl('wellbeing.med.ord.03', 'I sat still and let stray thoughts pass without chasing any of them.'),
      ];
      const text = story('meditate', medPool);
      return { text, effects: { stress: repeat < wellbeingActivities.meditate.limit ? relieve(stress >= 35 ? 4 : stress >= 12 ? 2 : 1) : 0,
        energy: repeat < 2 && stress > 0 ? Math.min(Math.max(0, 88 - energy), repeat === 0 && stress >= 30 ? 2 : 1) : 0 }, meter: 'stress' };
    }
    case 'movie': {
      const legacy = Object.hasOwn(cinemaFilms, film) ? cinemaFilms[film as CinemaFilm] : undefined;
      const choice = cinemaListing(film) ?? legacy!;
      const hobby = legacy?.interests.some((interest) => life.skills.hobbies.includes(interest)) ??
        life.skills.hobbies.some((interest) => interest === 'acting' || interest === 'writing' || interest === 'photography');
      const recreation = Math.min(recreationSequence(life) - 1, 6);
      const benefit = recreationBenefit(life);
      const score = 49 + interestModifier(life, filmInterests(film)) + (hobby ? 12 : 0) + (legacy?.personality === personality ? 7 : 0) + (happiness - 50) * .12 -
        stress * .16 - illnessSeverity(life) * 4 - pressure.grief * .05 - repeat * 4 - recreation * 3 + random.integer(-25, 25);
      const outcome = random.next() < .05 ? 'disappointed' : score >= 68 ? 'favorite' : score >= 52 ? 'enjoyed' : score >= 31 ? 'quiet' : 'disappointed';
      const text = buildCinemaNarrative(
        life,
        film,
        choice.title,
        'year' in choice ? choice.year : undefined,
        cinemaVenue(city),
        outcome,
        random,
        legacy?.genre.toLowerCase(),
      );
      const gain = outcome === 'favorite' ? 3 : outcome === 'enjoyed' ? 2 : outcome === 'disappointed' ? (benefit > 0 ? -1 : 0) : 0;
      return { text, outcome,
        effects: { happiness: gain > 0 ? Math.ceil(gain * benefit) : gain,
          stress: gain > 0 ? relieve(2 * benefit) : 0, bank: -cinemaQuote(life, film) }, meter: 'happiness' };
    }
    case 'park': {
      const benefit = repeat < wellbeingActivities.park.limit ? recreationBenefit(life) : 0;
      const illness = illnessSeverity(life);
      const creative = life.skills.hobbies.some((skill) => skill === 'photography' || skill === 'drawing' || skill === 'painting');
      const comfortable = (personality === 'outgoing' && stress < 50) || (personality !== 'outgoing' && (stress >= 30 || creative));
      const parkPool: StoryTemplate[] = health < 45 || illness >= 2 ? [
        tpl('wellbeing.park.low.01', 'I found a bench near the park entrance and kept the outing short and easy.'),
        tpl('wellbeing.park.low.02', 'I sat out in the fresh air for a brief spell before heading back home to rest.'),
      ] : pressure.grief >= 35 ? [
        tpl('wellbeing.park.grief.01', 'I sat quietly under the trees and let the park’s ordinary sounds keep me company for a while.'),
        tpl('wellbeing.park.grief.02', 'Spending a quiet spell on a shaded bench gave me space to sit with my thoughts.'),
      ] : age < 13 ? [
        tpl('wellbeing.park.child.01', 'I found a spot by the water to watch the ducks paddle across the park pond.'),
        tpl('wellbeing.park.child.02', 'I spent a happy stretch exploring the grass and spotting squirrels in the trees.'),
      ] : creative ? [
        tpl('wellbeing.park.creative.01', 'I lingered under the trees noticing how the afternoon light shifted across the paths.'),
        tpl('wellbeing.park.creative.02', 'Watching the colors and movement around the park gave me a few quiet ideas to sketch later.'),
      ] : personality === 'outgoing' && stress < 50 ? [
        tpl('wellbeing.park.out.01', 'I watched a lively pickup game on the grass and enjoyed the energy around the park.'),
        tpl('wellbeing.park.out.02', 'I sat near the busy paths and enjoyed watching neighbors and dogs stream past.'),
      ] : age >= 70 ? [
        tpl('wellbeing.park.elder.01', 'I picked a comfortable bench near the gardens and watched the afternoon drift by.'),
        tpl('wellbeing.park.elder.02', 'I enjoyed a unhurried hour in the park listening to the birds and watching families pass.'),
      ] : [
        tpl('wellbeing.park.ord.01', 'I found a quiet bench tucked away from the busy paths and let my shoulders drop.'),
        tpl('wellbeing.park.ord.02', 'I sat under the trees for a while and watched the afternoon go by at an easy pace.'),
        tpl('wellbeing.park.ord.03', 'Getting out into the greenery for a short break made the day feel noticeably calmer.'),
      ];
      const text = story('park', parkPool);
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
  if (id === 'walk') {
    walk ??= { pace: 'Easy', minutes: 15 };
    const effort = 4 + (walk.pace === 'Brisk' ? 5 : walk.pace === 'Steady' ? 1 : 0) + (walk.minutes >= 45 ? 2 : 0);
    const restriction = medicalMobilityIssue(life, effort);
    if (restriction) return { issue: restriction };
    const { light, illness } = physicalContext(life);
    if (light && (walk.pace === 'Brisk' || walk.minutes >= 45)) {
      return { issue: 'Choose an easy or steady walk of 30 minutes or less right now.' };
    }
    if ((life.character.attributes.energy < 25 || illness >= 2) && (walk.pace !== 'Easy' || walk.minutes > 15)) {
      return { issue: 'Keep this walk easy and short while you recover.' };
    }
  }
  const repeat = count(life, id);
  const result = experience(life, id, film ?? defaultCinemaFilm, repeat, walk);
  const attributes = life.character.attributes;
  const changed = (Object.keys(result.effects) as (Stat | 'bank')[]).filter((key): key is Stat =>
    key !== 'bank' && attributes[key] !== clamp(attributes[key] + (result.effects[key] ?? 0)));
  if (!changed.length && !result.marker && !result.effects.bank && id !== 'walk' && id !== 'meditate' && id !== 'exercise' && id !== 'park' && id !== 'movie' &&
    (id !== 'rest' || !needsInjuryRest(life))) {
    return { issue: id === 'rest' ? 'You are already rested or have finished recovering for now.' : 'There is no further benefit right now.' };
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
  const exerciseCanStrain = id === 'exercise' && !physicalContext(life).light;
  const leisure = id === 'movie' ? useLeisureAllowance(life, price) : undefined;
  if (id === 'park') useLeisureAllowance(life);
  const attributes = life.character.attributes;
  const routine = id === 'walk' || id === 'meditate';
  const repeatable = routine || id === 'rest' || id === 'movie' || id === 'park';
  if (!repeatable || repeat < wellbeingActivities[id].limit) {
    if (id === 'walk' || id === 'rest') life.usedActions.push(`repeat:${id}`);
    else life.skills.annual.lifestyle[id] = repeat + 1;
    if (routine) noteLifestyle(life, id === 'walk' ? 'physical' : 'coping');
  }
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
  if (changed.length) notice.meter = resultMeter(stat[0]!.toUpperCase() + stat.slice(1), before, attributes[stat]);
  if (id === 'rest') {
    if (changed.includes('stress')) noteLifestyle(life, 'coping');
    noteLifestyleRest(life);
    restAnInjury(life);
  }
  if (exerciseCanStrain) exertionInjury(life, 9, 'exercise');
  return null;
}
