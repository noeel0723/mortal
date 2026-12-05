import { institutionById, programs } from '../data/academics.ts';
import { employerById } from '../data/employers.ts';
import { countries, countryOf, isCity, residenceLocation } from '../data/geography.ts';
import type { City, CountryId } from '../data/geography.ts';
import { policyForCountry } from '../data/nationalPolicies.ts';
import { vacationRoute } from '../data/travelRoutes.ts';
import { academicActionIssue, admissionMinimum, admissionsScore } from './academics.ts';
import { vacancies, vacancyIssue } from './career.ts';
import { recordNotice } from './eventNotices.ts';
import { introductionsList } from './introductions.ts';
import { medicalMobilityIssue } from './medicalFunction.ts';
import { allContacts, ensureNpc, isFamily, npcProfile, npcRandom, remember } from './npcs.ts';
import { activeFor, communicationEnded, takingSpace } from './relationships.ts';
import { currentResidency, internationalState, isCitizen, residenceYearNotice } from './residency.ts';
import { destinationWorld } from './internationalWorld.ts';
import { indexedCents, residentialRent } from './pricing.ts';
import { isHouse, ownedAssets } from './property.ts';
import { postTransaction } from './journal.ts';
import { immigrationReceipt, migrationPaths, migrationReceipt } from './migrationTypes.ts';
import type { ImmigrationApplication, MigrationPath } from './migrationTypes.ts';
import { passportStatus } from './vacations.ts';
import { national } from './world.ts';
import { needsRecognition } from './qualificationRecognition.ts';
import type { Contact, Life } from './types.ts';

function migrationProspects(life: Life, city: City, pathway: MigrationPath) {
  if (pathway !== 'employment' && pathway !== 'education') return;
  const country = countryOf(city);
  const context = { ...life, pending: null, world: destinationWorld(life, country),
    character: { ...life.character, ...residenceLocation(city), country: countries[country].name },
    academic: { ...life.academic, enrollment: null }, career: { ...life.career, current: null } };
  if (pathway === 'employment') {
    const candidate = vacancies(context).find((item) => item.employer.city === city && item.job.type === 'full-time' && !vacancyIssue(context, item, true));
    return candidate ? candidate.job.title + (needsRecognition(context, candidate.job.id) ? ' · recognition required after arrival' : '') : undefined;
  }
  return programs.find((program) => institutionById.get(program.institutionId)?.city === city &&
    !academicActionIssue(context, { type: 'apply-program', programId: program.id }) &&
    admissionsScore(context, program) >= admissionMinimum(program))?.title;
}

function pathwayTerms(life: Life, city: City, pathway: MigrationPath) {
  const country = countryOf(city);
  const policy = policyForCountry(country).immigration;
  const financial = { employment: .65, education: .55, family: .35, independent: 1.35, returning: 0 }[pathway];
  const fee = Math.round(policy.fee * { employment: 1, education: .8, family: .7, independent: 1.25, returning: .15 }[pathway]);
  const funds = Math.round(policy.funds * financial);
  const family = pathway === 'family' ? allContacts(life).find((person) => person.alive && countryOf(person.city) === country &&
    person.age >= policy.age && (isFamily(life, person.id) || activeFor(life, person.id)) && person.bond.trust >= policy.familyTrust &&
    !communicationEnded(life, person.id)) : undefined;
  const prospect = migrationProspects(life, city, pathway);
  const issue = pathway === 'returning' && !isCitizen(life, country) ? 'This pathway requires citizenship in the destination.' :
    pathway === 'family' && !family ? `An eligible relative or partner in the destination must have at least ${policy.familyTrust}% trust.` :
    pathway === 'employment' && !prospect ? 'No suitable local vacancy matches your current qualifications and experience.' :
    pathway === 'education' && !prospect ? 'You do not meet admission requirements for a program in this city.' : null;
  return { policy, country, fee, funds, family, prospect, issue };
}

const unavailable = (life: Life) => life.character.causeOfDeath || life.pending ? 'Resolve the current life event first.' : null;
const availableFunds = (life: Life) => life.character.bank + life.wealth.savings;

export function immigrationQuote(life: Life, city: City, pathway: MigrationPath) {
  const terms = pathwayTerms(life, city, pathway);
  const last = life.international?.applications.findLast((entry) => countryOf(entry.city) === terms.country);
  const issue = unavailable(life) ?? (terms.country === countryOf(life.character.city) ? 'Choose a different country.' :
    life.character.age < terms.policy.age ? `Independent applications open at age ${terms.policy.age}.` :
    passportStatus(life) !== 'Valid' ? 'Select a valid passport in your legal name first.' :
    last?.status === 'pending' || last?.status === 'approved' ? 'You already have an open application for this country.' :
    last && (last.decisionYear ?? last.year) >= life.year ? 'You can reapply to this country next year.' :
    terms.issue ?? (life.character.bank < terms.fee || availableFunds(life) - terms.fee < terms.funds ?
      'Your balance and reserves do not cover this application.' : null));
  return { ...terms, issue };
}

export function applyForImmigration(life: Life, city: City, pathway: MigrationPath) {
  if (!isCity(city) || !migrationPaths.includes(pathway)) return 'Choose a valid destination and pathway.';
  const quote = immigrationQuote(life, city, pathway);
  if (quote.issue) return quote.issue;
  const state = internationalState(life);
  const id = `immigration-${life.year}-${state.applications.length + 1}`;
  state.applications.push({ id, city, pathway, origin: countryOf(life.character.city), year: life.year, fee: quote.fee, status: 'pending' });
  postTransaction(life, immigrationReceipt(id), -quote.fee, 'travel');
  recordNotice(life, 'life', 'Immigration Application', `I filed my application to move to ${city}, ${countries[quote.country].name}.`);
  return null;
}

function decide(life: Life, application: ImmigrationApplication) {
  const terms = pathwayTerms(life, application.city, application.pathway);
  const reserved = availableFunds(life);
  const experience = Object.values(life.career.industryExperience).reduce((years, value) => years + value, 0);
  const education = Math.min(8, life.academic.qualifications.length * 2);
  const score = 48 + Math.min(16, reserved / Math.max(1, terms.funds) * 8) + life.character.attributes.discipline / 8 +
    (terms.family?.bond.trust ?? 0) / 9 + (terms.prospect ? 8 : 0) + (life.property.residence === 'family' ? 0 : 5) +
    (application.pathway === 'employment' ? Math.min(8, experience) : application.pathway === 'education' ? education : 0);
  const roll = npcRandom(life, `immigration:${terms.country}:${application.pathway}`, application.year).integer(42, 88);
  application.reason = terms.issue ?? (passportStatus(life) !== 'Valid' ? 'The passport requirement is no longer met.' :
    reserved < terms.funds ? 'Financial reserves fell below the pathway requirement.' :
    application.pathway !== 'returning' && roll > score ? 'The review found the settlement plan and financial reserves too uncertain.' : undefined);
  application.status = application.reason ? 'rejected' : 'approved';
  application.decisionYear = life.year;
  recordNotice(life, 'life', application.reason ? 'Immigration Application Declined' : 'Immigration Application Approved',
    application.reason ? `My application for ${application.city} was declined. ${application.reason}` :
      `My application for ${application.city} was approved. I still needed to arrange the move.`);
}

export function reviewImmigration(life: Life, id: string, withdraw = false) {
  const issue = unavailable(life);
  if (issue) return issue;
  const entry = life.international?.applications.find((application) => application.id === id);
  if (!entry || entry.status !== 'pending' && !(withdraw && entry.status === 'approved')) return 'This application is unavailable.';
  if (!withdraw) decide(life, entry);
  else {
    entry.status = 'withdrawn';
    entry.decisionYear = life.year;
    recordNotice(life, 'life', 'Immigration Application Withdrawn', `I withdrew my application for ${entry.city}.`);
  }
  return null;
}

export function advanceImmigration(life: Life) {
  for (const entry of life.international?.applications ?? []) {
    if (entry.status === 'pending' && entry.year < life.year) decide(life, entry);
    else if (entry.status === 'approved' && life.year > (entry.decisionYear ?? entry.year) + 2) entry.status = 'expired';
  }
  residenceYearNotice(life);
}

export function migratingFamily(life: Life, id: string, destination: City) {
  const home = life.character.city;
  return allContacts(life).filter((person) => person.alive && person.city === home && (isFamily(life, person.id) || activeFor(life, person.id)))
    .map((person) => {
      const profile = npcProfile(life, person);
      const parentIds = life.social.parents[person.id] ?? [];
      const minors = person.age < 18;
      const guardians = allContacts(life).filter((other) => other.alive && parentIds.includes(other.id));
      const probability = person.bond.trust * .38 + person.bond.affection * .26 + profile.traits.riskTolerance * .19 +
        profile.traits.loyalty * .17 + Math.min(8, profile.savings / 2800) - profile.commitments / 1600 -
        (profile.status === 'employed' ? 10 : 0);
      const roll = npcRandom(life, `migration:${id}:${person.id}:${destination}`, life.year).integer(32, 67);
      const reason = person.health < 40 || communicationEnded(life, person.id) || takingSpace(life, person.id) ?
        'They are unavailable to move right now.' : minors ?
          !parentIds.includes('self') ? 'Only a legal guardian may arrange this child’s move.' :
            guardians.some((guardian) => guardian.bond.trust < 54 || takingSpace(life, guardian.id) || communicationEnded(life, guardian.id)) ?
              'The other guardian has not given permission.' : null :
        profile.familyStudies || profile.status === 'student' || employerById.has(profile.currentEmployerId ?? '') ?
          'They want to stay for their current school or workplace.' : roll > probability ? 'They decided to stay.' : null;
      return { person, reason, guardians };
    });
}

export function emigrationQuote(life: Life, application: ImmigrationApplication, memberIds: string[], vehicleIds: string[]) {
  const terms = pathwayTerms(life, application.city, application.pathway);
  const world = destinationWorld(life, terms.country);
  const current = life.character.city;
  const family = migratingFamily(life, application.id, application.city);
  const members = family.filter(({ person }) => memberIds.includes(person.id));
  const transport = vacationRoute(current, application.city);
  const vehicles = ownedAssets(life).filter((asset) => !isHouse(asset) && asset.city === current);
  const validVehicles = vehicles.filter(({ ownershipId }) => vehicleIds.includes(ownershipId));
  const housing = ownedAssets(life).find((asset) => isHouse(asset) && asset.city === application.city && !asset.rental?.offered);
  const rent = housing ? 0 : Math.round(residentialRent(world, application.city) / 4);
  const moving = indexedCents((transport.options.includes('train') ? transport.fares.train : transport.fares.flight) *
    (1 + members.length) * .58 + 3600, national(life.world).priceIndex);
  const administration = application.pathway === 'returning' ? 0 : Math.round(terms.policy.fee * .25);
  const imports = indexedCents(validVehicles.length * (transport.options.includes('road') ? 4800 : 12800), national(world).priceIndex);
  const total = moving + rent + administration + imports;
  const issue = unavailable(life) ?? (life.travel?.active ? 'Finish your vacation before moving.' :
    application.status !== 'approved' || life.year > (application.decisionYear ?? application.year) + 2 ||
    application.origin !== countryOf(current) || terms.country === countryOf(current) ? 'This approval is no longer valid.' :
    life.international?.moves.at(-1)?.year === life.year ? 'You already moved countries this year.' :
    life.career.current ? 'Resign from your current job first. Your employment history will remain available.' :
    life.academic.enrollment ? 'Finish or withdraw from your current program first.' :
    passportStatus(life) !== 'Valid' ? 'Select a valid passport in your legal name first.' :
    members.length !== memberIds.length || members.some(({ reason }) => reason) ? 'One or more selected relatives are unable to move.' :
    validVehicles.length !== vehicleIds.length || vehicleIds.length && !transport.options.length ? 'A selected vehicle cannot be moved on this route.' :
    family.some(({ person, guardians }) => person.age < 18 && life.social.parents[person.id]?.includes('self') &&
      !memberIds.includes(person.id) && !guardians.some((guardian) => guardian.city === current && !memberIds.includes(guardian.id))) ?
      'A dependent needs either permission to move with you or a guardian who can stay with them.' :
    terms.issue ?? medicalMobilityIssue(life, 8) ?? (life.character.bank < total || availableFunds(life) - total < terms.funds ?
      'Your budget does not cover the move and required reserves.' : null));
  return { ...terms, world, family, members, vehicles, validVehicles, housing, rent, moving, administration, imports, total, issue };
}

export function emigrate(life: Life, id: string, members: string[], vehicles: string[]) {
  const state = life.international;
  const entry = state?.applications.find((item) => item.id === id);
  if (!state || !entry || !Array.isArray(members) || !Array.isArray(vehicles)) return 'Choose an approved application.';
  const quote = emigrationQuote(life, entry, members, vehicles);
  if (quote.issue) return quote.issue;
  const origin = life.character.city;
  const country = quote.country;
  const citizen = isCitizen(life, country);
  const era = state.residences.findLast((record) => record.country === country);
  const type = citizen || era?.type === 'permanent' ? 'permanent' : 'temporary';
  state.residences.push({ country, type, arrived: life.year, pathway: entry.pathway,
    ...(type === 'temporary' ? { expires: life.year + quote.policy.permitYears } : {}) });
  state.archivedWorlds[countryOf(origin)] = life.world;
  delete state.archivedWorlds[country];
  life.world = quote.world;
  Object.assign(life.character, residenceLocation(entry.city), { country: countries[country].name });
  life.property.residence = quote.housing?.ownershipId ?? 'rent';
  life.property.owned = life.property.owned.map((asset) => vehicles.includes(asset.ownershipId) ?
    { ...asset, city: entry.city, acquisitionCountry: asset.acquisitionCountry ?? countryOf(origin) } : asset);
  if (life.lifestyle?.gym?.status === 'active') life.lifestyle.gym.status = 'suspended';
  for (const { person, guardians } of quote.family) {
    const dependent = life.social.children[person.id];
    if (members.includes(person.id)) {
      const profile = ensureNpc(life, person);
      profile.pensionRegions ??= profile.pension ? { [entry.origin]: profile.pension } : {};
      Object.assign(person, residenceLocation(entry.city));
      if (dependent) dependent.atHome = true;
      if (life.social.custody?.[person.id]) life.social.custody[person.id]!.residence = 'player';
      remember(life, person, `Moved together from ${origin} to ${entry.city}.`);
    } else if (dependent) {
      dependent.atHome = false;
      const guardian = guardians.find((other) => other.city === origin && !members.includes(other.id));
      if (person.age < 18 && guardian) (life.social.custody ??= {})[person.id] = { other: guardian.id, residence: 'other', since: life.year };
    }
  }
  const household = life.social.household;
  if (household) household.living = members.includes(household.spouse) ? 'together' : 'separate';
  for (const relation of Object.values(life.social.relationships)) { delete relation.visit; delete relation.move; }
  for (const other of state.applications) {
    if (other !== entry && (other.status === 'approved' || other.status === 'pending')) other.status = 'expired';
  }
  entry.status = 'completed';
  const people = quote.members.map(({ person }) => person);
  const partnerAbroad = quote.family.find(({ person }) => activeFor(life, person.id) && !members.includes(person.id));
  state.moves.push({ application: entry.id, origin, destination: entry.city, year: life.year, age: life.character.age,
    pathway: entry.pathway, residence: citizen ? 'citizen' : type, members: people.map(({ id, name, nationality }) =>
      ({ id, name, residence: nationality === country ? 'citizen' : 'temporary' })), vehicles: [...vehicles], cost: quote.total });
  postTransaction(life, migrationReceipt(entry.id), -quote.total, 'travel');
  recordNotice(life, 'life', 'A New Country', `I moved from ${origin} to ${entry.city}, ${countries[country].name}.` +
    (people.length ? ` ${introductionsList(people)} moved with me.` : '') +
    (partnerAbroad ? ` ${partnerAbroad.person.name} stayed in ${origin}.` : '') +
    (quote.housing ? ' I settled into a home I already owned.' : ' I rented a place to live.'), { happiness: 2, stress: 2 });
  return null;
}
