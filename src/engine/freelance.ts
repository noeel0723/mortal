import { freelanceAdLimit, freelanceGigFor, freelanceRateFactors } from '../data/freelanceGigs.ts';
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
import type { Life } from './types.ts';

export type FreelanceAction = { type: 'post-freelance-ad'; gig: FreelanceGig['id']; rate: number };

const adPrefix = 'freelance-ad:';

export function freelanceHours(life: Life) {
  return life.transactions.reduce((hours, receipt) => hours + (receipt.year === life.year && receipt.detail?.kind === 'freelance' ?
    receipt.detail.hours : 0), 0);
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
  if (life.usedActions.includes(adPrefix + gig.id)) return 'You already advertised this service this year.';
  if (life.usedActions.filter((key) => key.startsWith(adPrefix)).length >= freelanceAdLimit) return 'You’ve reached your limit of three ads this year.';
  return medicalMobilityIssue(life, gig.hours + 3) ??
    (attributes.energy < 20 || attributes.stress >= 85 ? 'Rest before taking another gig.' : null);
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

  life.usedActions.push(adPrefix + gig.id);
  const { city, attributes } = life.character;
  const demand = worldForCity(life, city).cities[city].jobs;
  const chance = rateIndex === 0 ? 100 : (rateIndex === 1 ? 78 : 55) + (demand - 50) / 2 + (attributes.charisma - 50) / 4;
  if (npcRandom(life, adPrefix + gig.id, life.year).next() * 100 >= chance) {
    record(life, 'career', `I advertised my ${gig.title.toLowerCase()} services at ${money(action.rate)} per hour, but no client booked.`);
    enqueueNotice(life, 'No Booking');
    return null;
  }

  record(life, 'career', `I completed a ${gig.hours}-hour ${gig.title.toLowerCase()} gig in ${city} at ${money(action.rate)} per hour and earned ${money(payout)}.`,
    { bank: payout, stress: gig.hours, energy: -3 * gig.hours }, 'freelance-income', countryOf(city),
    { kind: 'freelance', gig: gig.id, hours: gig.hours, hourlyRate: action.rate });
  enqueueNotice(life, 'Gig Completed');
  return null;
}
