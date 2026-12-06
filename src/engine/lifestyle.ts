import { money } from '../i18n/en.ts';
import { recordNotice, resultMeter } from './eventNotices.ts';
import { leisureBudgetIssue, useLeisureAllowance } from './lifestyleProgress.ts';
import { openingIssue, skillRandom } from './skills.ts';
import { skillLimits } from './skillTypes.ts';
import type { Life } from './types.ts';

export const dayTrip = { label: 'Take a Day Trip', description: 'Explore out of town', icon: 'train', age: 16, cost: 1600 } as const;

export function dayTripIssue(life: Life) {
  const blocked = openingIssue(life);
  if (blocked) return blocked;
  if (life.character.age < dayTrip.age) return `Available from age ${dayTrip.age}.`;
  if ((life.skills.annual.lifestyle['day-trip'] ?? 0) >= skillLimits.lifestyleBenefits) return null;
  const limit = leisureBudgetIssue(life);
  if (limit) return limit;
  return life.character.bank < dayTrip.cost ? `You need ${money(dayTrip.cost)} for this activity.` : null;
}

export function doDayTrip(life: Life) {
  const issue = dayTripIssue(life);
  if (issue) return issue;
  const count = life.skills.annual.lifestyle['day-trip'] ?? 0;
  if (count >= skillLimits.lifestyleBenefits) return null;
  const stories = ['I took the train out of town and spent the afternoon exploring a market.',
    'I spent the day near the coast and made it home on the last train.'];
  const start = skillRandom(life.seed, `lifestyle:day-trip:${life.year}`).integer(0, stories.length - 1);
  const before = life.character.attributes.happiness;
  life.skills.annual.lifestyle['day-trip'] = count + 1;
  const { benefit } = useLeisureAllowance(life, dayTrip.cost);
  recordNotice(life, 'life', dayTrip.label, stories[(start + count) % stories.length]!, { happiness: Math.trunc(6 * benefit / (count + 1)),
    stress: Math.trunc(-4 * benefit / (count + 1)), bank: -dayTrip.cost }, 'leisure').meter = resultMeter('Happiness', before, life.character.attributes.happiness);
  return null;
}
