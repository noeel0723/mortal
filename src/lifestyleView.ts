import type { ActivityControl } from './activityView.ts';
import { venueFor } from './data/localVenues.ts';
import { trainingMethods } from './data/skills.ts';
import { annualFoodUtilities } from './engine/finance.ts';
import { activeGym, fitnessQuote, gymAnnualPrice, gymCovers, gymQuote, lifestyleActionIssue } from './engine/lifestyleProgress.ts';
import { conditioning, foodExpenseFactors, gyms, routines, trainingActivities } from './engine/lifestyleState.ts';
import type { LifestyleAction, TrainingActivity } from './engine/lifestyleState.ts';
import { trainingIssue } from './engine/skills.ts';
import type { Life } from './engine/types.ts';
import { wellbeingActivities, wellbeingIssue } from './engine/wellbeing.ts';
import { money } from './i18n/en.ts';
import type { Emoji } from './theme/tokens.ts';

export const lifestylePages = { gym: 'Gym', diet: 'Diet' } as const;

const oldLifestylePages: Readonly<Record<string, 'gym' | 'diet' | 'mind-body'>> = {
  fitness: 'gym', nutrition: 'diet', 'wellbeing-routines': 'mind-body', sleep: 'mind-body', mental: 'mind-body',
  leisure: 'mind-body', 'my-lifestyle': 'mind-body', 'wellbeing-history': 'mind-body', 'shared-wellbeing': 'mind-body',
};

export function legacyLifestylePage(page?: string) {
  return page && Object.hasOwn(oldLifestylePages, page) ? oldLifestylePages[page] : undefined;
}

const control = (life: Life, action: LifestyleAction, label: string, icon: Emoji, detail?: string): ActivityControl =>
  ({ action, label, icon, detail, issue: lifestyleActionIssue(life, action) });

function workoutControl(life: Life, session: TrainingActivity, icon: Emoji) {
  const cost = fitnessQuote(life, session);
  return control(life, { type: 'fitness-session', session }, trainingActivities[session].label, icon,
    cost ? `${money(cost)} per session` : gymCovers(life, session) ? 'Included in your membership' : 'Free session');
}

export function mindAndBodyQuickActions(life: Life) {
  return {
    rest: { ...wellbeingActivities.rest, action: { type: 'activity', activity: 'rest' }, issue: wellbeingIssue(life, 'rest') },
    yoga: { ...workoutControl(life, 'yoga', 'meditation'), label: 'Yoga' },
  } satisfies Record<string, ActivityControl>;
}

export function dietControls(life: Life) {
  const current = life.lifestyle?.habits.nutrition;
  const base = annualFoodUtilities(life, 1);
  const options = Object.entries(routines.nutrition).map(([choice, label]) => {
    const difference = annualFoodUtilities(life, foodExpenseFactors[choice] ?? 1) - base;
    const cost = difference === 0 ? 'No extra annual cost' :
      `${difference > 0 ? '+' : ''}${money(difference)} per year on Food & Utilities`;
    const detail = current?.choice === choice ? `Current diet · ${cost}` : cost;
    return control(life, { type: 'lifestyle-routine', habit: 'nutrition', choice }, label, 'food', detail);
  });
  if (current) options.push(control(life, { type: 'lifestyle-routine', habit: 'nutrition' }, 'Clear Current Diet', 'exit', 'Restore the standard food budget'));
  return options;
}

export function gymControls(life: Life) {
  const gym = life.lifestyle?.gym;
  const current = gym?.status === 'cancelled' ? undefined : gym;
  const local = current?.city === life.character.city;
  const workouts: ActivityControl[] = [workoutControl(life, 'home', 'home'), workoutControl(life, 'cardio', 'running'),
    workoutControl(life, 'strength', 'fitness'), workoutControl(life, 'swimming', 'swimming')];
  if (activeGym(life)?.id === 'premium') {
    workouts.push({ label: 'Fitness Coaching', icon: 'fitness', detail: `${money(trainingMethods.coaching.fee)} per session`,
      issue: trainingIssue(life, 'fitness', 'coaching'), action: { type: 'train-skill', skill: 'fitness', method: 'coaching' } });
  }
  const management: ActivityControl[] = [];
  if (current) {
    if (current.status === 'suspended' && local) {
      management.push(control(life, { type: 'gym', change: 'renew' }, 'Renew Membership', 'bank', `Resume ${gyms[current.id].label} · ${money(gymQuote(life, current.id))} today`));
    }
    if ((local && current.status === 'active') || current.auto) {
      management.push(control(life, { type: 'gym', change: 'toggle' },
        current.auto ? 'Turn Off Auto-Renewal' : 'Turn On Auto-Renewal', 'calendar', current.auto ? 'Stop future automatic payments' :
          `${money(gymAnnualPrice(life, current.id))} per year at current prices`));
    }
    management.push(control(life, { type: 'gym', change: 'cancel' }, 'Cancel Membership', 'exit', 'End access and future payments'));
  }
  const plans = (['community', 'standard'] as const).filter((provider) => !local || current?.id !== provider)
    .map((provider) => control(life, { type: 'gym', change: 'join', provider }, gyms[provider].label, 'fitness',
      `${current ? 'Switch membership' : 'Join'} · ${money(gymQuote(life, provider))} today · ${gyms[provider].facilities}`));
  const membership = current ? { label: gyms[current.id].label,
    value: `${venueFor(current.city, 'gym').name} · ${current.status} · Auto-renewal ${current.auto ? 'on' : 'off'}${local ?
      ` · ${money(gymAnnualPrice(life, current.id))} per year at current prices` : ' · No renewal while away'}` } : undefined;
  return { workouts, plans, management, membership };
}

export function lifestyleFacts(life: Life) {
  const state = life.lifestyle;
  if (!state) return [];
  return [{ label: 'Physical conditioning', value: `${conditioning(state)}%` }, { label: 'Sleep quality', value: `${state.sleep}%` },
    { label: 'Nutrition quality', value: `${state.nutrition}%` }];
}
