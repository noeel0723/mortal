import { sportsWorkHours } from './sportsTypes.ts';
import { freelanceGigFor, freelanceRateFactors } from '../data/freelanceGigs.ts';
import type { FreelanceGig } from '../data/freelanceGigs.ts';
import { countryOf } from '../data/geography.ts';
import { policyForCity } from '../data/nationalPolicies.ts';
import { money } from '../i18n/en.ts';
import { enqueueNotice } from './eventNotices.ts';
import { worldForCity } from './internationalWorld.ts';
import { record } from './journal.ts';
import { medicalMobilityIssue } from './medicalFunction.ts';
import { npcRandom } from './npcs.ts';
import { indexedCents, residentEarningsFactor } from './pricing.ts';
import { currentResidency } from './residency.ts';
import { skillAt } from './skills.ts';
import type { Life } from './types.ts';

export type FreelanceAction = { type: 'post-freelance-ad'; gig: FreelanceGig['id']; rate: number };

const adPrefix = 'freelance-ad:';

export function freelanceHours(life: Life) {
  return life.transactions.reduce((hours, receipt) => hours + (receipt.year === life.year && receipt.detail?.kind === 'freelance' ?
    receipt.detail.hours : 0), 0);
}

export function freelanceHourLimit(life: Life) {
  const { age } = life.character;
  const capacity = age < 16 ? 32 : age < 18 ? 44 : age >= 65 ? 60 : 80;
  const schoolHours = life.academic.enrollment ? 12 : 0;
  const contractedHours = life.career.current?.hours ?? sportsWorkHours(life);
  return Math.max(16, capacity - schoolHours - Math.ceil(contractedHours * .8));
}

export function freelanceRates(life: Life, gig: FreelanceGig) {
  const city = life.character.city;
  const wages = residentEarningsFactor(worldForCity(life, city), city);
  return freelanceRateFactors.map((factor) => indexedCents(gig.rate, wages, factor));
}

export function freelanceIssue(life: Life, gig: FreelanceGig) {
  const { age, attributes, city } = life.character;
  const minimumAge = Math.max(gig.age, policyForCity(city).employment.partTimeAge - 3);
  if (life.character.causeOfDeath || life.pending || life.travel?.active) return 'Finish the current event before taking a gig.';
  if (age < minimumAge) return `Available from age ${minimumAge}.`;
  if (currentResidency(life).type === 'Expired Residency') return 'Renew your residence permit before working.';
  if (freelanceHours(life) + gig.hours > freelanceHourLimit(life)) return 'There is not enough time for this gig in your annual freelance schedule.';
  if (attributes.energy < 18 || attributes.stress >= 90) return 'Take a break before accepting more work.';
  return medicalMobilityIssue(life, gig.hours + 3);
}

export function postFreelanceAd(life: Life, action: FreelanceAction) {
  const gig = freelanceGigFor(action.gig);
  if (!gig) return 'Choose an available freelance gig.';
  const issue = freelanceIssue(life, gig);
  if (issue) return issue;
  const rateIndex = freelanceRates(life, gig).indexOf(action.rate);
  if (rateIndex < 0) return 'Choose one of the current hourly rates.';
  const payout = action.rate * gig.hours;
  if (life.character.bank > Number.MAX_SAFE_INTEGER - payout) return 'Your balance cannot receive the full payment.';

  const adKey = adPrefix + gig.id;
  const attempts = life.usedActions.filter((key) => key === adKey).length;
  life.usedActions.push(adKey);
  const bookingKey = attempts === 0 ? adKey : `${adKey}:${attempts + 1}`;
  const { city, attributes } = life.character;
  const demand = worldForCity(life, city).cities[city].jobs;
  const ability = gig.id === 'tutor' ? (attributes.smarts + skillAt(life, 'communication').proficiency) / 2 :
    gig.id === 'handyperson' || gig.id === 'lawn-mowing' || gig.id === 'dog-walker' ? (attributes.athleticism + attributes.discipline) / 2 :
      (attributes.discipline + attributes.charisma) / 2;
  const reputation = attributes.reputation * .65 + life.career.reputation * .35;
  const chance = Math.max(12, Math.min(94, 74 - rateIndex * 14 + (demand - 50) * .36 +
    (ability - 50) * .30 + (reputation - 50) * .18));
  if (npcRandom(life, bookingKey, life.year).next() * 100 >= chance) {
    record(life, 'career', `I advertised my ${gig.title.toLowerCase()} services at ${money(action.rate)} per hour, but no client booked.`);
    enqueueNotice(life, 'No Booking');
    return null;
  }

  record(life, 'career', `I completed a ${gig.hours}-hour ${gig.title.toLowerCase()} gig in ${city} at ${money(action.rate)} per hour and earned ${money(payout)}.`,
    { bank: payout, stress: Math.ceil(gig.hours / 2), energy: -(gig.hours + 2) }, 'freelance-income', countryOf(city),
    { kind: 'freelance', gig: gig.id, hours: gig.hours, hourlyRate: action.rate });
  enqueueNotice(life, 'Gig Completed');
  return null;
}
