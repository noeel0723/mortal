import { countryOf, isCity, isCountryId, residenceLocation } from '../data/geography.ts';
import type { CountryId } from '../data/geography.ts';
import { policyForCity, policyForCountry } from '../data/nationalPolicies.ts';
import { vacationRoute } from '../data/travelRoutes.ts';
import { activeFwbFor } from './adultLife.ts';
import { activeCaseIssue } from './justice.ts';
import { activeNpcCustody, caregiverAvailable, internationalLegalIssue, legalCaregivers } from './legalStatus.ts';
import { communicationEnded, activeFor, takingSpace } from './relationships.ts';
import { hasMetPlayer, introductionsList } from './introductions.ts';
import { medicalMobilityIssue } from './medicalFunction.ts';
import { findContact } from './school.ts';
import { availability } from './socialContext.ts';
import { allContacts, ensureNpc, isFamily, npcProfile, npcRandom } from './npcs.ts';
import { travelMarket } from './travelEconomy.ts';
import { isCitizen } from './residency.ts';
import { characterName } from './personNames.ts';
import { indexedCents } from './pricing.ts';
import { postTransaction, record } from './journal.ts';
import { recordNotice } from './eventNotices.ts';
import {
  accommodationTiers, companionGroups, companionLimit, flightClasses, travelEvent, tripLimit, vacationBookingLabel,
  vacationDurations,
} from './travelTypes.ts';
import type { ActiveVacation, TravelAction, VacationPlan } from './travelTypes.ts';
import { vacationItinerary } from './vacationExperience.ts';
import type { Contact, Life } from './types.ts';

const flightFactors = { economy: 10000, business: 18500, first: 29000 };
const roomRates = { budget: 525, standard: 1100, luxury: 2450 };
const mealRates = { budget: 210, standard: 340, luxury: 485 };

function authority(life: Life) {
  const { birthCity, nationality } = life.character;
  return life.travel?.selectedPassport ?? nationality ?? countryOf(birthCity);
}

function travelAdulthood(origin: Contact['city'], destination = origin) {
  return Math.max(18, policyForCity(origin).legal.adulthood, policyForCity(destination).legal.adulthood);
}

export function vacationRequiresGuardian(life: Life, destination = life.character.city) {
  return life.character.age < travelAdulthood(life.character.city, destination);
}

function isGuardian(life: Life, person: Contact, child = 'self') {
  return caregiverAvailable(life, person) && person.age >= policyForCity(person.city).legal.adulthood &&
    legalCaregivers(life, child).includes(person.id);
}

export function passportFor(life: Life, country = authority(life)) {
  return life.travel?.passports?.[country] ?? (life.travel?.passport?.nationality === country ? life.travel.passport : undefined);
}

export function passportStatus(life: Life, country = authority(life)) {
  const passport = passportFor(life, country);
  if (!passport) return 'Not issued';
  if (!isCitizen(life, passport.nationality)) return 'Citizenship released';
  if (passport.expires <= life.year) return 'Expired';
  if (passport.fullName !== characterName(life.character)) return 'Name update required';
  return 'Valid';
}

export function passportQuote(life: Life, change: Extract<TravelAction, { type: 'passport' }>['change'], nationality = authority(life)) {
  const rules = policyForCountry(nationality).legal;
  const status = passportStatus(life, nationality);
  const passport = passportFor(life, nationality);
  const fee = change === 'update' ? Math.round(rules.passport.fee * .4) : rules.passport.fee;
  const guardianApproval = vacationRequiresGuardian(life) || life.character.age < rules.adulthood;
  const guardian = guardianApproval ? allContacts(life).find((person) => {
    if (!person.alive || activeNpcCustody(life, person.id) || !isGuardian(life, person)) return false;
    const { traits } = npcProfile(life, person);
    return (person.bond.trust * .48 + person.bond.affection * .22 + traits.empathy * .30) >=
      npcRandom(life, `passport-consent:${person.id}`, life.year).integer(32, 58);
  }) : undefined;
  const issue = life.character.causeOfDeath || life.pending ? 'Resolve the current life event first.' :
    !isCitizen(life, nationality) ? 'You must hold citizenship of the issuing country.' :
    change === 'apply' && passport ? 'You already have a passport from this country.' :
    change !== 'apply' && !passport ? 'Apply for a passport first.' :
    change === 'update' && status !== 'Name update required' ? 'A valid passport with an outdated name is required.' :
    guardianApproval && !guardian ? 'A parent or guardian must approve this application.' :
    life.character.bank < fee ? 'Your balance does not cover the passport fee.' : null;
  return { fee, issue, guardian, nationality, years: rules.passport.years };
}

export function selectPassport(life: Life, country: CountryId) {
  if (life.pending || !isCountryId(country) || !isCitizen(life, country)) return 'Choose a country where you hold citizenship.';
  life.travel ??= { history: [] };
  life.travel.selectedPassport = country;
  return null;
}

export function updatePassport(life: Life, change: Extract<TravelAction, { type: 'passport' }>['change'], country = authority(life)) {
  if (change !== 'apply' && change !== 'renew' && change !== 'update') return 'Choose a passport service.';
  if (!isCountryId(country)) return 'Choose a valid issuing country.';
  const quote = passportQuote(life, change, country);
  if (quote.issue) return quote.issue;
  life.travel ??= { history: [] };
  const previous = passportFor(life, country);
  if (previous) (life.travel.passportHistory ??= []).push(previous);
  const passports = life.travel.passports ??= {};
  const legacy = life.travel.passport;
  if (legacy) {
    passports[legacy.nationality] ??= legacy;
    delete life.travel.passport;
  }
  const fullName = characterName(life.character);
  if (change === 'update' && previous) passports[country] = { ...previous, fullName };
  else passports[country] = { fullName, nationality: quote.nationality, birthCity: life.character.birthCity,
    issued: life.year, expires: life.year + quote.years };
  life.travel.selectedPassport = country;
  recordNotice(life, 'life', 'Passport', (quote.guardian ? `${quote.guardian.name} approved my application. ` : '') +
    (change === 'update' ? 'I updated the name on my passport.' : change === 'renew' ? 'I renewed my passport.' : 'I received my passport.'),
  { bank: -quote.fee }, 'travel');
  return null;
}

export function vacationCompanions(life: Life, group: VacationPlan['group']) {
  if (group === 'solo') return [];
  return allContacts(life).filter((person) => person.alive && !activeNpcCustody(life, person.id) && hasMetPlayer(life, person.id) &&
    person.city === life.character.city && !communicationEnded(life, person.id) && !takingSpace(life, person.id) &&
    (group === 'partner' ? activeFor(life, person.id) :
      group === 'fwb' ? Boolean(activeFwbFor(life, person.id)) :
      group === 'family' ? isFamily(life, person.id) :
      'friend' in person && person.friend && !npcProfile(life, person).formerFriend));
}

const tripsThisYear = (life: Life) => life.travel?.history.filter(({ year }) => year === life.year).length ?? 0;
export const vacationBookingId = (life: Life) => `vacation-${life.year}-${tripsThisYear(life) + 1}`;

function companionDecision(life: Life, person: Contact, plan: VacationPlan, share: number) {
  const key = `vacation:${plan.destination}:${plan.days}`;
  const cannotAttend = availability(life, person, { key, location: 'local', group: plan.companions, demanding: plan.days >= 14 });
  if (cannotAttend) return { response: 'declined', reason: cannotAttend.reason } as const;
  const profile = npcProfile(life, person);
  const { sociability, riskTolerance, loyalty, discipline } = profile.traits;
  const interests = profile.interests.some((interest) => /food|music|art|outdoor|travel|history/i.test(interest));
  const preference = person.bond.trust * .33 + person.bond.affection * .30 + loyalty * .15 + sociability * .12 + riskTolerance * .10;
  const fwb = plan.group === 'fwb' ? activeFwbFor(life, person.id) : undefined;
  const fwbBoost = fwb ? Math.round((fwb.chemistry - 40) / 3) : 0;
  const obligations = plan.days >= 14 && (profile.status === 'employed' || profile.status === 'student') ? discipline / 12 : 0;
  const willingness = preference + (interests ? 6 : 0) + fwbBoost - obligations - (plan.days === 30 ? 9 : 0);
  if (npcRandom(life, `${key}:${person.id}`, life.year).integer(23, 66) > willingness) {
    return { response: 'declined', reason: 'They would prefer a different trip.' } as const;
  }
  if (person.age < travelAdulthood(person.city, plan.destination) || profile.savings - profile.commitments < share) {
    return { response: 'needs-help', reason: 'They can join if you cover their share.' } as const;
  }
  return { response: 'accepted', reason: 'They are able to join.' } as const;
}

export function vacationQuote(life: Life, plan: VacationPlan) {
  const legalIssue = activeCaseIssue(life);
  if (legalIssue) return { issue: legalIssue };
  if (!plan || !isCity(plan.destination) || !vacationDurations.includes(plan.days) || !accommodationTiers.includes(plan.accommodation) ||
    !companionGroups.includes(plan.group) || !Array.isArray(plan.companions) ||
    !['split', 'sponsor'].includes(plan.payment) ||
    (plan.transport === 'flight' ? !plan.flightClass || !flightClasses.includes(plan.flightClass) : plan.flightClass !== undefined)) {
    return { issue: 'Choose valid trip options.' };
  }
  const origin = life.character.city;
  const route = vacationRoute(origin, plan.destination);
  if (!route.options.includes(plan.transport)) return { issue: 'This route does not support that transportation.' };
  const country = countryOf(plan.destination);
  const international = country !== countryOf(origin);
  const legal = international && internationalLegalIssue(life, country, 'visit');
  if (legal) return { issue: legal };
  const adultAge = travelAdulthood(origin, plan.destination);
  const market = travelMarket(life, plan.destination);
  const party = plan.companions.length + 1;
  if (party > companionLimit + 1 || new Set(plan.companions).size !== party - 1 ||
    (plan.group === 'solo') !== (party === 1) || plan.group === 'partner' && party !== 2) return { issue: 'Choose a valid group of travelers.' };
  const eligible = vacationCompanions(life, plan.group);
  const people = plan.companions.map((id) => eligible.find((person) => person.id === id));
  if (people.some((person) => !person)) return { issue: 'One or more companions are unavailable for this trip.' };
  const local = (base: number) => indexedCents(base, market.cost, market.priceIndex);
  const transport = indexedCents(route.fares[plan.transport] * (plan.transport === 'road' ? Math.ceil(party / 4) : party),
    life.world.history.at(-1)!.priceIndex, plan.flightClass ? flightFactors[plan.flightClass] : 10000);
  const lodging = local(roomRates[plan.accommodation] * (plan.days - 1) * Math.ceil(party / 2));
  const daily = local(mealRates[plan.accommodation] * plan.days * party);
  const fees = local((international ? 980 : 210) * party);
  const cost = { transport, lodging, daily, fees, total: transport + lodging + daily + fees };
  const share = Math.floor(cost.total / party);
  const companions = people.map((person) => ({ person: person!, ...companionDecision(life, person!, plan, share) }));
  const playerPaid = plan.payment === 'split' ? cost.total - share * companions.length : cost.total;
  const blocked = life.character.causeOfDeath || life.pending || life.travel?.active ? 'Resolve the current life event first.' :
    tripsThisYear(life) >= tripLimit ? `You can take up to ${tripLimit} vacations per year.` :
    international && passportStatus(life) !== 'Valid' ? 'A current passport in your legal name is required for international travel.' :
    life.character.age < adultAge && !companions.some(({ person }) => person.age >= adultAge && isGuardian(life, person)) ?
      'A parent or guardian must travel with you.' :
    companions.some(({ person }) => person.age < adultAge &&
      !(life.character.age >= adultAge && life.social.parents[person.id]?.includes('self')) &&
      !companions.some(({ person: adult }) => adult.age >= adultAge && isGuardian(life, adult, person.id))) ?
      'A minor companion must travel with a parent or guardian.' :
    life.character.attributes.health < 30 ? 'You need to recover before traveling.' : medicalMobilityIssue(life, plan.days >= 14 ? 9 : 5);
  const refusal = companions.find(({ response }) => response === 'declined');
  const assistance = plan.payment === 'split' && companions.find(({ response }) => response === 'needs-help');
  const issue = blocked ?? (refusal ? `${refusal.person.name} declined the invitation.` :
    assistance ? `${assistance.person.name} needs you to cover their share.` :
    life.character.bank < playerPaid ? 'Your balance does not cover your share of this trip.' : null);
  return { issue, cost, market, companions, playerPaid, share };
}

export function startVacation(life: Life, booking: string, plan: VacationPlan) {
  if (booking !== vacationBookingId(life)) return 'This booking quote has expired.';
  const quote = vacationQuote(life, plan);
  if (quote.issue || !quote.cost || !quote.market || !quote.companions) return quote.issue ?? 'This itinerary is unavailable.';
  const { destination, companions: _ids, ...options } = plan;
  const itinerary = vacationItinerary(life, booking, plan, quote.market);
  const trip: ActiveVacation = {
    id: booking, origin: residenceLocation(life.character.city), destination: residenceLocation(destination),
    year: life.year, age: life.character.age, plan: options, market: quote.market, cost: quote.cost, playerPaid: quote.playerPaid,
    companions: quote.companions.map(({ person }) => ({ id: person.id, name: person.name,
      contribution: plan.payment === 'split' ? quote.share : 0 })),
    status: 'active', scenario: itinerary[0]!, itinerary, experiences: [],
  };
  postTransaction(life, vacationBookingLabel(trip.id), -trip.playerPaid, 'travel');
  for (const traveler of trip.companions) {
    if (traveler.contribution) ensureNpc(life, findContact(life, traveler.id)!).savings -= traveler.contribution;
  }
  life.travel ??= { history: [] };
  life.travel.active = trip;
  life.pending = travelEvent;
  if (!life.seen.includes(travelEvent)) life.seen.push(travelEvent);
  const company = quote.companions.length ? ` with ${introductionsList(quote.companions.map(({ person }) => person))}` : ' on my own';
  const subject = quote.companions.length ? 'We' : 'I';
  record(life, 'life', `I left for ${destination}${company}. ${subject} had ${plan.days} days to spend there.`);
  return null;
}
