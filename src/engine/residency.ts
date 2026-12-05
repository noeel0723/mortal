import { countries, countryOf } from '../data/geography.ts';
import type { CountryId } from '../data/geography.ts';
import { policyForCountry } from '../data/nationalPolicies.ts';
import { recordNotice } from './eventNotices.ts';
import { postTransaction } from './journal.ts';
import { citizenshipReceipt, residencyReceipt } from './migrationTypes.ts';
import type { Citizenship, InternationalState } from './migrationTypes.ts';
import type { Contact, Life } from './types.ts';

export const originalCitizenship = (life: Life): Citizenship => ({
  country: life.character.nationality ?? countryOf(life.character.birthCity), year: life.character.birthYear, method: 'birth',
});

export function internationalState(life: Life): InternationalState {
  return life.international ??= { initialCountry: countryOf(life.character.city), archivedWorlds: {},
    applications: [], moves: [], citizenships: [originalCitizenship(life)],
    residences: [{ country: countryOf(life.character.city), arrived: life.character.birthYear, type: 'permanent' }],
    residencyHistory: [], recognitions: [] };
}

export const citizenships = (life: Life) => life.international?.citizenships ?? [originalCitizenship(life)];
export const activeCitizenships = (life: Life) => citizenships(life).filter(({ releasedYear }) => releasedYear === undefined);
export const isCitizen = (life: Life, country: CountryId) => activeCitizenships(life).some((entry) => entry.country === country);

export function currentResidency(life: Life) {
  const country = countryOf(life.character.city);
  const residence = life.international?.residences.at(-1);
  const type = isCitizen(life, country) ? 'Citizen' : residence?.type === 'temporary' ?
    (residence.expires ?? 0) <= life.year ? 'Expired Residency' : 'Temporary Resident' : 'Permanent Resident';
  return { country, residence, type, years: life.year - (residence?.arrived ?? life.character.birthYear) };
}

export function migrantResidence(life: Life, person: Contact) {
  const move = life.international?.moves.findLast(({ members }) => members.some(({ id }) => id === person.id));
  if (!move || countryOf(move.destination) !== countryOf(person.city)) return undefined;
  const member = move.members.find(({ id }) => id === person.id)!;
  const years = life.year - move.year;
  const country = countryOf(person.city);
  const local = policyForCountry(country).immigration;
  const status = member.residence === 'citizen' ? 'Citizen' : years >= local.permanentYears ? 'Permanent Resident' : 'Temporary Resident';
  return { status, years, country };
}

export function residentMedicalShare(life: Life, country: CountryId, patient?: Contact) {
  if (patient) return migrantResidence(life, patient)?.status === 'Temporary Resident' &&
    policyForCountry(country).immigration.residentHealth === 'limited' ? .5 : 1;
  if (country !== countryOf(life.character.city)) return 0;
  const { type } = currentResidency(life);
  return type === 'Expired Residency' ? 0 : type === 'Temporary Resident' &&
    policyForCountry(country).immigration.residentHealth === 'limited' ? .5 : 1;
}

export function residenceServiceQuote(life: Life, service: 'renew' | 'permanent') {
  const current = currentResidency(life);
  const policy = policyForCountry(current.country).immigration;
  const fee = service === 'renew' ? policy.renewalFee : policy.permanentFee;
  const issue = life.pending || life.character.causeOfDeath ? 'Resolve the current life event first.' :
    !current.residence || current.residence.type !== 'temporary' || current.type === 'Citizen' ? 'This service requires temporary residency.' :
    service === 'renew' && (current.residence.expires ?? 0) > life.year + 1 ? 'Renewal opens in the year before your permit expires.' :
    service === 'permanent' && current.type === 'Expired Residency' ? 'Regularize your existing permit first.' :
    service === 'permanent' && current.years < policy.permanentYears ? `Complete ${policy.permanentYears} years of continuous residence.` :
    life.character.bank < fee || life.character.bank + life.wealth.savings - fee < (service === 'renew' ? policy.funds / 5 : policy.funds / 2) ?
      'Your available funds do not meet this service’s requirements.' : null;
  return { ...current, fee, policy, issue };
}

export function updateResidence(life: Life, service: 'renew' | 'permanent') {
  if (service !== 'renew' && service !== 'permanent') return 'This service is unavailable.';
  const quote = residenceServiceQuote(life, service);
  if (quote.issue || !quote.residence) return quote.issue ?? 'Residency is unavailable.';
  const state = internationalState(life);
  if (service === 'renew') quote.residence.expires = life.year + quote.policy.permitYears;
  else {
    quote.residence.type = 'permanent';
    delete quote.residence.expires;
  }
  const kind = service === 'renew' ? 'renewal' : 'permanent';
  state.residencyHistory.push({ country: quote.country, year: life.year, kind, fee: quote.fee });
  postTransaction(life, residencyReceipt(quote.country, life.year, kind), -quote.fee, 'travel');
  const name = countries[quote.country].name;
  recordNotice(life, 'life', service === 'renew' ? 'Residence Permit Renewed' : 'Permanent Residency',
    service === 'renew' ? `I renewed my permit to live in ${name}. It now runs through ${life.year + quote.policy.permitYears - 1}.` :
      `After ${quote.years} years living in ${name}, I was granted permanent residency.`);
  return null;
}

export function naturalizationQuote(life: Life) {
  const current = currentResidency(life);
  const policy = policyForCountry(current.country).immigration;
  const active = activeCitizenships(life);
  const release = active.filter(({ country }) => country !== current.country && (!policy.dual || !policyForCountry(country).immigration.dual));
  const fee = policy.naturalizationFee;
  const score = Math.round(life.character.attributes.smarts * .35 + life.character.attributes.discipline * .30 +
    life.character.attributes.charisma * .15 + Math.min(20, current.years * 2));
  const issue = life.pending || life.character.causeOfDeath ? 'Resolve the current life event first.' :
    current.type === 'Citizen' ? 'You already hold citizenship here.' : current.type !== 'Permanent Resident' ? 'Permanent residency is required.' :
    current.years < policy.citizenshipYears ? `Complete ${policy.citizenshipYears} years of continuous residence.` :
    life.character.age < policy.age ? `Available from age ${policy.age}.` :
    life.character.bank < fee || life.character.bank + life.wealth.savings - fee < policy.funds / 2 ? 'Additional financial reserves are required.' :
    score < 47 ? 'The integration assessment requires a score of 47.' : null;
  return { ...current, active, release, fee, issue, score };
}

export function naturalize(life: Life, release: boolean) {
  const quote = naturalizationQuote(life);
  if (quote.issue) return quote.issue;
  if (quote.release.length && release !== true) return 'Confirm the release of the listed citizenships first.';
  const state = internationalState(life);
  state.citizenships.push({ country: quote.country, method: 'naturalization', year: life.year, fee: quote.fee });
  for (const entry of quote.release) entry.releasedYear = life.year;
  if (quote.release.some(({ country }) => country === life.character.nationality)) life.character.nationality = quote.country;
  const former = quote.release.map(({ country }) => countries[country].name).join(', ');
  const retained = quote.active.filter((entry) => !quote.release.includes(entry)).map(({ country }) => countries[country].name).join(', ');
  postTransaction(life, citizenshipReceipt(quote.country, life.year), -quote.fee, 'travel');
  recordNotice(life, 'life', 'Citizenship Granted', `I became a citizen of ${countries[quote.country].name}.` +
    (former ? ` I released my citizenship in ${former}.` : '') + (retained ? ` I kept my citizenship in ${retained}.` : ''));
  return null;
}

export function residenceYearNotice(life: Life) {
  const current = currentResidency(life);
  if (current.type === 'Citizen' || current.residence?.expires === undefined) return;
  const remaining = current.residence.expires - life.year;
  const name = countries[current.country].name;
  if (remaining === 1) recordNotice(life, 'life', 'Residency Renewal', `My residence permit in ${name} runs out next year. I can apply to renew it.`);
  if (remaining === 0) recordNotice(life, 'life', 'Residence Permit Expired', `My residence permit in ${name} expired. I can apply to regularize my stay or arrange a return.`);
}
