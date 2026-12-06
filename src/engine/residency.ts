import { countries, countryOf } from '../data/geography.ts';
import type { CountryId } from '../data/geography.ts';
import { policyForCountry } from '../data/nationalPolicies.ts';
import { recordNotice } from './eventNotices.ts';
import { postTransaction } from './journal.ts';
import { internationalLegalIssue } from './legalStatus.ts';
import { allContacts, npcRandom, remember } from './npcs.ts';
import { citizenshipReceipt, dependentResidencyReceipt, residencyReceipt } from './migrationTypes.ts';
import type { Citizenship, InternationalState, MigrationRecord, NpcResidence, NpcResidencyChange } from './migrationTypes.ts';
import type { NpcProfile } from './socialTypes.ts';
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
  const latest = life.international?.residences.at(-1);
  const residence = latest?.country === country ? latest : undefined;
  const type = isCitizen(life, country) ? 'Citizen' : residence?.type === 'temporary' ?
    (residence.expires ?? 0) <= life.year ? 'Expired Residency' : 'Temporary Resident' : 'Permanent Resident';
  return { country, residence, type, years: life.year - (residence?.arrived ?? life.character.birthYear) };
}

function npcArrival(move: MigrationRecord, member: MigrationRecord['members'][number]): NpcResidence {
  const country = countryOf(move.destination);
  const record = { application: move.application, arrived: move.year, country, pathway: move.pathway, changes: [] };
  return member.residence === 'citizen' ? { ...record, initial: 'citizen' } :
    { ...record, initial: 'temporary', initialExpiry: move.year + policyForCountry(country).immigration.permitYears };
}

function previousNpcArrivals(life: Life) {
  const people: Record<string, NpcResidence[]> = Object.create(null);
  for (const move of life.international?.moves ?? []) {
    for (const member of move.members) (people[member.id] ??= []).push(npcArrival(move, member));
  }
  return people;
}

export function npcCitizenships(life: Life, person: Contact) {
  const citizenships = new Set<CountryId>();
  if (person.nationality) citizenships.add(person.nationality);
  for (const residence of life.international?.npcResidences?.[person.id] ?? []) {
    for (const change of residence.changes) {
      if (change.kind !== 'citizenship') continue;
      citizenships.add(residence.country);
      for (const released of change.released) citizenships.delete(released);
    }
  }
  return citizenships;
}

export function recordNpcArrivals(life: Life, move: MigrationRecord) {
  const state = internationalState(life);
  const arrivals = state.npcResidences ??= previousNpcArrivals(life);
  for (const member of move.members) arrivals[member.id] = [...(arrivals[member.id] ?? []), npcArrival(move, member)];
}

export function migrantResidence(life: Life, person: Contact) {
  const state = life.international;
  const country = countryOf(person.city);
  const legacy = state?.npcResidences === undefined &&
    state?.moves.findLast(({ members }) => members.some(({ id }) => id === person.id));
  const entry = state?.npcResidences?.[person.id]?.at(-1) ||
    (legacy ? npcArrival(legacy, legacy.members.find(({ id }) => id === person.id)!) : undefined);
  if (!entry || entry.country !== country) return;
  const renewed = entry.changes.findLast((change) => change.kind === 'renewal');
  const expiry = renewed?.expires ?? entry.initialExpiry ?? 0;
  const status = entry.initial === 'citizen' || entry.changes.some(({ kind }) => kind === 'citizenship') ? 'Citizen' :
    entry.changes.some(({ kind }) => kind === 'permanent') ? 'Permanent Resident' :
      expiry <= life.year ? 'Expired Residency' : 'Temporary Resident';
  return { entry, status, years: life.year - entry.arrived, country,
    expiry: status === 'Temporary Resident' || status === 'Expired Residency' ? expiry : undefined };
}

export function advanceNpcResidency(life: Life, person: Contact, profile: NpcProfile) {
  const state = life.international;
  if (!state || !state.moves.length) return;
  const residents = state.npcResidences ??= previousNpcArrivals(life);
  const residence = migrantResidence(life, person);
  if (!residence || residence.status === 'Citizen') return;
  const { country, entry, years, expiry } = residence;
  const policy = policyForCountry(country).immigration;
  const familyHere = (life.social.parents[person.id]?.includes('self') || life.social.household?.spouse === person.id) &&
    countryOf(life.character.city) === country;
  const random = npcRandom(life, `npc-residency:${person.id}:${country}`, life.year);
  const readiness = profile.traits.discipline * .29 + profile.traits.ambition * .15 + profile.traits.loyalty * .11 +
    person.health * .16 + (familyHere ? 20 : 0) + (profile.status === 'employed' ? 12 : 0) + Math.min(12, years * 2);
  const budget = Math.max(0, profile.savings - profile.commitments);
  const year = life.year;
  let change: NpcResidencyChange | undefined;
  if (expiry !== undefined && expiry <= year + 1 && years >= 1 &&
    budget - policy.renewalFee >= policy.funds / 5 && random.integer(32, 66) <= readiness) {
    change = { kind: 'renewal', year, fee: policy.renewalFee, expires: year + policy.permitYears };
  } else if (residence.status === 'Temporary Resident' && years >= policy.permanentYears &&
    budget - policy.permanentFee >= policy.funds / 2 && random.integer(49, 84) <= readiness) {
    change = { kind: 'permanent', year, fee: policy.permanentFee };
  } else if (residence.status === 'Permanent Resident' && person.age >= policy.age && years >= policy.citizenshipYears &&
    budget - policy.naturalizationFee >= policy.funds / 2 &&
    profile.traits.confidence * .35 + profile.traits.discipline * .3 + Math.min(20, years * 2) >= 47) {
    const released = [...npcCitizenships(life, person)].filter((id) => id !== country && (!policy.dual || !policyForCountry(id).immigration.dual));
    if (random.integer(57, 94) + (released.length ? profile.traits.loyalty / 7 : 0) <= readiness) {
      change = { kind: 'citizenship', year, fee: policy.naturalizationFee, released };
      if (!person.nationality || released.includes(person.nationality)) person.nationality = country;
    }
  }
  const name = countries[country].name;
  if (!change) {
    if (expiry === year) remember(life, person, `Their residence permit in ${name} expired.`);
    return;
  }
  profile.savings -= change.fee;
  residents[person.id] = [...residents[person.id]!.slice(0, -1), { ...entry, changes: [...entry.changes, change] }];
  remember(life, person, change.kind === 'renewal' ? `Renewed their ${name} residence permit through ${change.expires - 1}.` :
    change.kind === 'permanent' ? `Applied for and received permanent residency in ${name}.` : `Became a citizen of ${name}.`);
}

export function dependentResidenceQuote(life: Life, person: Contact) {
  const residence = migrantResidence(life, person);
  const country = countryOf(life.character.city);
  const eligible = person.alive && person.age < 18 && !!life.social.parents[person.id]?.includes('self') &&
    residence?.country === country && residence.expiry !== undefined;
  const policy = policyForCountry(country).immigration;
  const fee = policy.renewalFee;
  const issue = !eligible ? 'Only a local dependent with a temporary permit qualifies.' :
    life.pending || life.character.causeOfDeath ? 'Resolve the current life event first.' :
    (residence?.expiry ?? Infinity) > life.year + 1 ? 'Renewal opens in the year before the permit expires.' :
    life.character.bank < fee || life.character.bank + life.wealth.savings - fee < policy.funds / 5 ?
      'Your available funds do not cover the permit and required reserves.' : null;
  return { eligible, issue, fee, country, policy, residence };
}

function renewDependentResidence(life: Life, id: string) {
  const person = allContacts(life).find((contact) => contact.id === id);
  if (!person) return 'This dependent is unavailable.';
  const quote = dependentResidenceQuote(life, person);
  if (quote.issue || !quote.residence) return quote.issue ?? 'This permit is unavailable.';
  const residents = internationalState(life).npcResidences ??= previousNpcArrivals(life);
  const year = life.year;
  const expires = year + quote.policy.permitYears;
  const entry = quote.residence.entry;
  const change = { kind: 'renewal', year, fee: quote.fee, expires, sponsored: true } as const;
  residents[id] = [...residents[id]!.slice(0, -1), { ...entry, changes: [...entry.changes, change] }];
  postTransaction(life, dependentResidencyReceipt(id, quote.country, year), -quote.fee, 'travel');
  remember(life, person, `I paid to renew their residence permit through ${expires - 1}.`);
  recordNotice(life, 'family', 'Dependent Permit Renewed', `I renewed ${person.name}’s permit in ${countries[quote.country].name} through ${expires - 1}.`);
  return null;
}

export function residentMedicalShare(life: Life, country: CountryId, patient?: Contact) {
  if (country !== countryOf(patient?.city ?? life.character.city)) return 0;
  const type = patient ? migrantResidence(life, patient)?.status : currentResidency(life).type;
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

export function updateResidence(life: Life, service: 'renew' | 'permanent', member?: string) {
  if (member !== undefined) return service === 'renew' ? renewDependentResidence(life, member) : 'Choose a dependent permit renewal.';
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
  const legal = internationalLegalIssue(life, current.country, 'citizenship');
  const issue = life.pending || life.character.causeOfDeath ? 'Resolve the current life event first.' :
    current.type === 'Citizen' ? 'You already hold citizenship here.' : current.type !== 'Permanent Resident' ? 'Permanent residency is required.' :
    legal ? legal :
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
  if (!activeCitizenships(life).some(({ country }) => country === life.character.nationality)) life.character.nationality = quote.country;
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
