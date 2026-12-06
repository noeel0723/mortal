import { mindAndBodyActivities, type ActivityControl } from './activityView.ts';
import { venueFor } from './data/localVenues.ts';
import { fitnessQuote, gymAnnualPrice, gymQuote, leisureQuote, lifestyleActionIssue, lifestyleCompanions, togetherLabels, wellbeingLabel } from './engine/lifestyleProgress.ts';
import { conditioning, foodExpenseFactors, gyms, habitKeys, initialLifestyle, leisure, routines, trainingActivities } from './engine/lifestyleState.ts';
import type { GymId, Habit, LeisureId, LifestyleAction, TrainingActivity } from './engine/lifestyleState.ts';
import { trainingIssue } from './engine/skills.ts';
import type { Life } from './engine/types.ts';
import { money } from './i18n/en.ts';
import type { Emoji } from './theme/tokens.ts';
import { trainingMethods } from './data/skills.ts';

export const lifestylePages = { fitness: 'Physical Fitness', nutrition: 'Nutrition', sleep: 'Sleep & Recovery', mental: 'Mental Wellbeing',
  leisure: 'Personal Leisure', 'my-lifestyle': 'My Lifestyle', 'wellbeing-history': 'Wellbeing History',
  'shared-wellbeing': 'Shared Activities', gym: 'Gym Membership' } as const;
export type LifestylePage = keyof typeof lifestylePages;
export type LifestyleLink = { label: string; icon: Emoji; page: LifestylePage | 'doctor' | 'entertainment' | 'entertainment-museum' | 'hobbies'; detail?: string };
export type LifestyleGroup = { title: string; rows?: ActivityControl[]; links?: LifestyleLink[]; values?: { label: string; value: string }[] };

const link = (page: LifestylePage, icon: Emoji, detail?: string): LifestyleLink => ({ page, icon, label: lifestylePages[page], detail });
const hobbiesLink: LifestyleLink = { label: 'Hobbies', icon: 'art', page: 'hobbies', detail: 'Make time for a personal hobby' };
const control = (life: Life, action: LifestyleAction, label: string, icon: Emoji, detail?: string): ActivityControl =>
  ({ action, label, icon, detail, issue: lifestyleActionIssue(life, action) });
const habitLabels: Record<Habit, string> = { physical: 'Physical activity', nutrition: 'Nutrition', sleep: 'Sleep', coping: 'Stress management', recreation: 'Recreation' };

export function mindAndBodyGroups(life: Life): LifestyleGroup[] {
  const rows = mindAndBodyActivities(life);
  const select = (...labels: string[]) => rows.filter(({ label }) => labels.includes(label));
  return [
    { title: 'Physical Health', rows: select('Take a Walk'), links: [link('fitness', 'fitness'), link('nutrition', 'food'), link('sleep', 'rest')] },
    { title: 'Mental Wellbeing', rows: select('Meditate', 'Rest'), links: [link('mental', 'meditation', wellbeingLabel(life))] },
    { title: 'Recreation', rows: select('Relax in the Park'), links: [
      { page: 'entertainment', label: 'Entertainment', icon: 'cinema' }, link('leisure', 'park'), link('shared-wellbeing', 'family'),
    ] },
    { title: 'Lifestyle Management', links: [link('my-lifestyle', 'person'), link('wellbeing-history', 'history')] },
  ];
}

function routineControls(life: Life, habit: Habit) {
  const current = life.lifestyle?.habits[habit];
  return Object.entries(routines[habit]).map(([choice, label]) => {
    const delta = habit === 'nutrition' ? Math.round(((foodExpenseFactors[choice] ?? 1) - 1) * 100) : 0;
    const annualCost = delta ? `${delta > 0 ? '+' : ''}${delta}% annual Food & Utilities` : undefined;
    const consistency = current?.choice === choice ? `${current.consistency}% consistency · ${current.streak}-year streak` : undefined;
    return control(life, { type: 'lifestyle-routine', habit, choice }, label, 'calendar', [annualCost, consistency].filter(Boolean).join(' · ') || undefined);
  }).concat(current ?
      [control(life, { type: 'lifestyle-routine', habit }, 'Discontinue Routine', 'exit')] : []);
}

const leisureIcons: Record<LeisureId, Emoji> = { music: 'music', games: 'chess', museum: 'art', nature: 'park', gardening: 'park',
  'personal-day': 'calendar', spa: 'health', journal: 'study', mindfulness: 'meditation', hobby: 'art' };

function leisureControls(life: Life, ids: LeisureId[]) {
  return ids.map((activity) => {
    const cost = leisureQuote(life, activity);
    return control(life, { type: 'personal-leisure', activity }, leisure[activity].label, leisureIcons[activity], cost ? money(cost) : undefined);
  });
}

function exerciseControls(life: Life) {
  return (Object.keys(trainingActivities) as TrainingActivity[]).map((session) => {
    const cost = fitnessQuote(life, session);
    return control(life, { type: 'fitness-session', session }, trainingActivities[session].label, session === 'swimming' ? 'swimming' : 'fitness',
      cost ? money(cost) : 'No session fee');
  });
}

export function lifestyleFacts(life: Life) {
  const state = life.lifestyle;
  if (!state) return [];
  const best = Math.max(...Object.values(state.habits).map(({ best }) => best), 0);
  const latest = state.achievements?.at(-1);
  const recentMilestone = latest ? `${latest.id.split(':')[1]} years · ${habitLabels[latest.id.split(':')[0] as Habit]}` : undefined;
  return [{ label: 'Physical conditioning', value: `${conditioning(state)}%` }, { label: 'Sleep quality', value: `${state.sleep}%` },
    { label: 'Nutrition quality', value: `${state.nutrition}%` }, { label: 'Longest current routine streak', value: `${best} years` },
    ...(recentMilestone ? [{ label: 'Recent lifestyle milestone', value: recentMilestone }] : [])];
}

export function lifestyleDetails(life: Life, page: LifestylePage): LifestyleGroup[] {
  const state = life.lifestyle ?? initialLifestyle(life);
  const value = (label: string, amount: number) => ({ label, value: `${amount}%` });
  const rows = mindAndBodyActivities(life);
  switch (page) {
    case 'fitness': return [
      { title: 'Conditioning', values: [value('Health', life.character.attributes.health), value('Athleticism', life.character.attributes.athleticism),
        value('Conditioning', conditioning(state)), value('Strength', state.strength), value('Endurance', state.endurance), value('Mobility', state.mobility), value('Recovery', state.recovery)] },
      { title: 'Exercise', rows: exerciseControls(life), links: [link('gym', 'fitness')] },
      { title: 'Physical Activity Routine', rows: routineControls(life, 'physical') },
    ];
    case 'nutrition': return [{ title: 'Nutrition', values: [value('Diet quality', state.nutrition)], rows: rows.filter(({ label }) => label === 'Eat a Balanced Meal') },
      { title: 'Eating Habits', rows: routineControls(life, 'nutrition') }];
    case 'sleep': return [{ title: 'Sleep & Recovery', values: [value('Sleep quality', state.sleep), value('Readiness', state.recovery), value('Accumulated exertion', state.strain)],
      rows: rows.filter(({ label }) => label === 'Rest') }, { title: 'Sleep Routine', rows: routineControls(life, 'sleep') }];
    case 'mental': return [{ title: wellbeingLabel(life), values: [value('Stress', life.character.attributes.stress), value('Happiness', life.character.attributes.happiness)],
      rows: [...rows.filter(({ label }) => label === 'Meditate'), ...leisureControls(life, ['journal', 'mindfulness', 'personal-day'])],
      links: [hobbiesLink, link('shared-wellbeing', 'support', 'Ask for emotional support'), { page: 'doctor', label: 'Seek Professional Help', icon: 'medical' }] },
      { title: 'Stress Management Routine', rows: routineControls(life, 'coping') }];
    case 'leisure': return [{ title: 'Personal Leisure', rows: leisureControls(life, ['nature', 'gardening', 'personal-day', 'spa']),
      links: [hobbiesLink, { page: 'entertainment-museum', label: 'Museum', icon: 'art' }] },
      { title: 'Recreation Routine', rows: routineControls(life, 'recreation') }];
    case 'my-lifestyle': return [{ title: 'Current Wellbeing', values: [...lifestyleFacts(life), { label: 'Emotional state', value: wellbeingLabel(life) }] },
      ...habitKeys.map((habit) => {
        const current = state.habits[habit];
        return { title: habitLabels[habit], rows: routineControls(life, habit), values: current ? [
          { label: 'Consistency', value: `${current.consistency}% · ${current.streak}-year streak` },
          { label: 'Active duration', value: `${life.year - current.since} years` },
          { label: 'Latest participation', value: String(current.last ?? '—') },
          { label: 'Interrupted years', value: String(current.interruptions) },
        ] : [] };
      })];
    case 'wellbeing-history': return [{ title: 'Recorded Years', values: state.history.length ? [...state.history].reverse().map((entry) => ({ label: String(entry.year),
      value: `Health ${entry.health}% · Conditioning ${entry.conditioning}% · Sleep ${entry.sleep}% · Nutrition ${entry.nutrition}% · Stress ${entry.stress}% · Happiness ${entry.happiness}% · Routine ${entry.consistency}% · ${entry.activity} physical activities · ${money(entry.costs)}${entry.milestone ? ` · ${entry.milestone}` : ''}` })) :
      [{ label: 'History', value: 'Your first snapshot appears after Age Up.' }] }];
    case 'shared-wellbeing': {
      const contacts = lifestyleCompanions(life).slice(0, 16);
      return contacts.length ? contacts.map((person) => ({ title: person.name,
        rows: (Object.keys(togetherLabels) as (keyof typeof togetherLabels)[]).map((activity) => control(life,
          { type: 'lifestyle-together', person: person.id, activity }, togetherLabels[activity], 'family')) })) :
        [{ title: 'Shared Activities', values: [{ label: 'Companions', value: 'No eligible contacts right now.' }] }];
    }
    case 'gym': {
      const membership = state.gym;
      const trainer: ActivityControl[] = membership?.id === 'premium' && membership.status === 'active' && membership.city === life.character.city ? [{
        label: 'Book a Fitness Coach', detail: `Fitness skill coaching · ${money(trainingMethods.coaching.fee)}`, icon: 'fitness', issue: trainingIssue(life, 'fitness', 'coaching'),
        action: { type: 'train-skill', skill: 'fitness', method: 'coaching' },
      }] : [];
      return [{ title: 'Membership', values: membership ? [{ label: `${gyms[membership.id].label} · ${venueFor(membership.city, 'gym').name}`,
        value: `${membership.status} · ${membership.city} · auto renewal ${membership.auto ? 'on' : 'off'}` }] : [{ label: 'Home Workout', value: 'No membership required' }],
      rows: [...(membership && membership.status !== 'cancelled' ? [
        control(life, { type: 'gym', change: 'toggle' }, membership.auto ? 'Disable Auto Renewal' : 'Enable Auto Renewal', 'calendar',
          membership.city === life.character.city ? `${money(gymAnnualPrice(life, membership.id))} per year at current prices` : undefined),
        ...membership.status === 'suspended' && membership.city === life.character.city ? [control(life, { type: 'gym', change: 'renew' }, 'Renew Membership', 'bank', money(gymQuote(life, membership.id)))] : [],
        control(life, { type: 'gym', change: 'cancel' }, 'Cancel Membership', 'exit'),
      ] : []), ...trainer] }, { title: venueFor(life.character.city, 'gym').name, rows: (Object.keys(gyms) as GymId[]).map((provider) => control(life,
        { type: 'gym', change: 'join', provider }, gyms[provider].label, 'fitness', `${gyms[provider].facilities} · ${money(gymQuote(life, provider))} today`)) },
      { title: 'Workouts', rows: exerciseControls(life) }];
    }
  }
}
