import { currentSportsContract } from './sportsTypes.ts';
import { schoolCampuses } from '../data/academics.ts';
import { employerById } from '../data/employers.ts';
import { countries, countryOf, isCity, residenceLocation } from '../data/geography.ts';
import type { City } from '../data/geography.ts';
import { policyForCountry, schoolGraduationAge } from '../data/nationalPolicies.ts';
import { familyPets } from './petOwnership.ts';
import { emigrationPetQuote, movePetsInternationally, recordPetsStaying } from './petRelocation.ts';
import { vacationRoute } from '../data/travelRoutes.ts';
import { activeCaseIssue } from './justice.ts';
import { activeNpcCustody, internationalLegalIssue } from './legalStatus.ts';
import { recordNotice } from './eventNotices.ts';
import { hasMoveDecision, immigrationEvidenceIssue, immigrationJobOffer, immigrationPrograms, immigrationVacancies, requiresEvidence } from './immigrationEvidence.ts';
import { introductionsList } from './introductions.ts';
import { jointTitle, reconcileCustody } from './household.ts';
import { medicalMobilityIssue } from './medicalFunction.ts';
import { allContacts, ensureNpc, isFamily, npcProfile, npcRandom, remember } from './npcs.ts';
import { activeFor, communicationEnded, takingSpace } from './relationships.ts';
import { internationalState, isCitizen, npcCitizenships, recordNpcArrivals, residenceYearNotice } from './residency.ts';
import { destinationWorld } from './internationalWorld.ts';
import { indexedCents, residentialRent } from './pricing.ts';
import { isHouse, ownedAssets } from './property.ts';
import { postTransaction } from './journal.ts';
import { educationAt, isSchoolStage } from './school.ts';
import { immigrationReceipt, migrationPaths, migrationReceipt } from './migrationTypes.ts';
import type { ImmigrationApplication, MigrationPath, MigrationRecord } from './migrationTypes.ts';
import { passportStatus } from './vacations.ts';
import { national } from './world.ts';
import { resignNpcForRelocation } from './workplace.ts';
import type { Life } from './types.ts';

function migrationProspects(life: Life, city: City, pathway: MigrationPath) {
  if (pathway === 'employment') return immigrationVacancies(life, city)[0]?.job.title;
  if (pathway === 'education') return immigrationPrograms(life, city)[0]?.title;
}

function pathwayTerms(life: Life, city: City, pathway: MigrationPath, showProspects = false) {
  const country = countryOf(city);
  const policy = policyForCountry(country).immigration;
  const financial = { employment: .65, education: .55, family: .35, independent: 1.35, returning: 0 }[pathway];
  const fee = Math.round(policy.fee * { employment: 1, education: .8, family: .7, independent: 1.25, returning: .15 }[pathway]);
  const funds = Math.round(policy.funds * financial);
  const family = pathway === 'family' ? allContacts(life).find((person) => person.alive && !activeNpcCustody(life, person.id) && countryOf(person.city) === country &&
    person.age >= policy.age && (isFamily(life, person.id) || activeFor(life, person.id)) && person.bond.trust >= policy.familyTrust &&
    !communicationEnded(life, person.id)) : undefined;
  const prospect = showProspects ? migrationProspects(life, city, pathway) : undefined;
  const issue = pathway === 'returning' && !isCitizen(life, country) ? 'This pathway requires citizenship in the destination.' :
    pathway === 'family' && !family ? `An eligible relative or partner in the destination must have at least ${policy.familyTrust}% trust.` :
    null;
  return { policy, country, fee, funds, family, prospect, issue };
}

const unavailable = (life: Life) => life.character.causeOfDeath || life.pending ? 'Resolve the current life event first.' : null;
const availableFunds = (life: Life) => life.character.bank + life.wealth.savings;

export function immigrationQuote(life: Life, city: City, pathway: MigrationPath) {
  const terms = pathwayTerms(life, city, pathway, true);
  const last = life.international?.applications.findLast((entry) => countryOf(entry.city) === terms.country);
  const legal = internationalLegalIssue(life, terms.country, pathway === 'returning' ? 'visit' : 'review');
  const issue = unavailable(life) ?? (terms.country === countryOf(life.character.city) ? 'Choose a different country.' :
    legal ? legal :
    life.character.age < terms.policy.age ? `Independent applications open at age ${terms.policy.age}.` :
    passportStatus(life) !== 'Valid' ? 'Select a valid passport in your legal name first.' :
    last && (last.status === 'pending' || hasMoveDecision(last)) ? 'You already have an open application for this country.' :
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
  state.applications.push({ id, city, pathway, origin: countryOf(life.character.city), year: life.year, fee: quote.fee, status: 'pending',
    ...(requiresEvidence({ pathway }) ? { evidenceRequired: true } : {}) });
  postTransaction(life, immigrationReceipt(id), -quote.fee, 'travel');
  recordNotice(life, 'life', 'Immigration Application', `I filed my application to move to ${city}, ${countries[quote.country].name}.`);
  return null;
}

function decide(life: Life, application: ImmigrationApplication) {
  const terms = pathwayTerms(life, application.city, application.pathway, true);
  const reserved = availableFunds(life);
  const experience = Object.values(life.career.industryExperience).reduce((years, value) => years + value, 0);
  const education = Math.min(8, life.academic.qualifications.length * 2);
  const score = 48 + Math.min(16, reserved / Math.max(1, terms.funds) * 8) + life.character.attributes.discipline / 8 +
    (terms.family?.bond.trust ?? 0) / 9 + (terms.prospect ? 8 : 0) + (life.property.residence === 'family' ? 0 : 5) +
    (application.pathway === 'employment' ? Math.min(8, experience) : application.pathway === 'education' ? education : 0);
  const roll = npcRandom(life, `immigration:${terms.country}:${application.pathway}`, application.year).integer(42, 88);
  application.reason = terms.issue ?? internationalLegalIssue(life, terms.country, application.pathway === 'returning' ? 'visit' : 'review') ??
    (passportStatus(life) !== 'Valid' ? 'The passport requirement is no longer met.' :
    reserved < terms.funds ? 'Financial reserves fell below the pathway requirement.' :
    application.pathway !== 'returning' && roll > score ? 'The review found the settlement plan and financial reserves too uncertain.' : undefined);
  application.status = application.reason ? 'rejected' : requiresEvidence(application) ? 'conditional' : 'approved';
  application.decisionYear = life.year;
  recordNotice(life, 'life', application.reason ? 'Immigration Application Declined' :
    application.status === 'conditional' ? 'Conditional Immigration Approval' : 'Immigration Application Approved',
    application.reason ? `My application for ${application.city} was declined. ${application.reason}` :
      application.status === 'conditional' ? `My application for ${application.city} received approval in principle. I still needed evidence before moving.` :
        `My application for ${application.city} was approved. I still needed to arrange the move.`);
}

export function reviewImmigration(life: Life, id: string, withdraw = false) {
  const issue = unavailable(life);
  if (issue) return issue;
  const entry = life.international?.applications.find((application) => application.id === id);
  if (!entry || entry.status !== 'pending' && !(withdraw && hasMoveDecision(entry))) return 'This application is unavailable.';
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
    else if (hasMoveDecision(entry)) {
      if (life.year > (entry.decisionYear ?? entry.year) + 2) entry.status = 'expired';
      else if (requiresEvidence(entry) && !internationalLegalIssue(life, countryOf(entry.city), 'review')) {
        entry.status = immigrationEvidenceIssue(life, entry) ? 'conditional' : 'approved';
      }
    }
  }
  residenceYearNotice(life);
}

export function migratingFamily(life: Life, id: string, destination: City) {
  const home = life.character.city;
  const school = policyForCountry(countryOf(destination)).education;
  const contacts = allContacts(life).filter(({ alive }) => alive);
  const people = new Map(contacts.map((person) => [person.id, person]));
  const localDependents = new Set(Object.entries(life.social.parents).flatMap(([child, parents]) => {
    const dependent = people.get(child);
    return dependent && dependent.age < 18 && dependent.city === home && !parents.includes('self') ? parents : [];
  }));
  return contacts.filter((person) => person.city === home && (isFamily(life, person.id) || activeFor(life, person.id)))
    .map((person) => {
      const profile = npcProfile(life, person);
      const parentIds = life.social.parents[person.id] ?? [];
      const minors = person.age < 18;
      const guardians = parentIds.flatMap((id) => {
        const guardian = people.get(id);
        return guardian ? [guardian] : [];
      });
      const employed = profile.status === 'employed';
      const careerCommitment = employed ? 6 + profile.traits.ambition / 9 + Math.min(11, profile.experience) : 0;
      const hasDependents = localDependents.has(person.id);
      const probability = person.bond.trust * .38 + person.bond.affection * .26 + profile.traits.riskTolerance * .19 +
        profile.traits.loyalty * .17 + Math.min(10, Math.max(0, profile.savings - profile.commitments) / 2800) -
        careerCommitment - (hasDependents ? 19 : 0) + (activeFor(life, person.id) ? 10 : 0);
      const roll = npcRandom(life, `migration:${id}:${person.id}:${destination}`, life.year).integer(32, 67);
      const reason = activeNpcCustody(life, person.id) || person.health < 40 || medicalMobilityIssue(life, 8, person.id) ||
        communicationEnded(life, person.id) || takingSpace(life, person.id) ?
        'They are unavailable to move right now.' : minors ?
          !parentIds.includes('self') ? 'Only a legal guardian may arrange this child’s move.' :
            guardians.some((guardian) => guardian.bond.trust < 54 || takingSpace(life, guardian.id) || communicationEnded(life, guardian.id)) ?
              'The other guardian has not given permission.' : null :
        hasDependents ? 'They need to stay with a dependent who cannot move with your household.' :
        profile.familyStudies ? `They plan to finish their current program in ${profile.familyStudies.graduation} before reconsidering.` :
        'graduationAge' in person && person.role === 'Student' && (person.graduationAge ?? 0) > person.age ?
          'They want to finish their current program before moving.' :
        profile.status === 'student' && person.age < schoolGraduationAge(policyForCountry(countryOf(home)).education) ?
          'They want to finish their current school stage first.' :
        roll > probability ? employed ? 'They decided to keep their job and stay.' : 'They decided to stay.' : null;
      const stage = educationAt(person.age, school);
      const campus = minors && isSchoolStage(stage) ? schoolCampuses(destination, stage)[0] : undefined;
      const plan = employed ? 'Will resign and look for work after moving' :
        campus ? `Will attend ${campus.name}` : 'Will move with you';
      return { person, reason, guardians, plan, campus };
    });
}

export function emigrationQuote(life: Life, application: ImmigrationApplication, memberIds: string[], vehicleIds: string[], petIds?: string[],
  releasingContract?: number) {
  const terms = pathwayTerms(life, application.city, application.pathway);
  const world = destinationWorld(life, terms.country);
  const current = life.character.city;
  const family = migratingFamily(life, application.id, application.city);
  const members = family.filter(({ person }) => memberIds.includes(person.id));
  const contacts = allContacts(life);
  const dependentWithoutGuardian = contacts.some((child) => {
    const parents = life.social.parents[child.id];
    return child.alive && child.age < 18 && parents?.includes('self') && !memberIds.includes(child.id) &&
      !contacts.some((guardian) => guardian.alive && parents.includes(guardian.id) && guardian.city === child.city &&
        guardian.age >= 18 && guardian.health >= 40 && !medicalMobilityIssue(life, 8, guardian.id) && !memberIds.includes(guardian.id));
  });
  const transport = vacationRoute(current, application.city);
  const vehicles = ownedAssets(life).filter((asset) => {
    if (isHouse(asset) || asset.city !== current) return false;
    const coOwner = jointTitle(life, asset.ownershipId);
    return !coOwner || members.some(({ person, reason }) => person.id === coOwner.partner && !reason);
  });
  const validVehicles = vehicles.filter(({ ownershipId }) => vehicleIds.includes(ownershipId));
  const housing = ownedAssets(life).find((asset) => isHouse(asset) && asset.city === application.city && !asset.rental?.offered);
  const rent = housing ? 0 : Math.round(residentialRent(world, application.city) / 4);
  const moving = indexedCents((transport.options.includes('train') ? transport.fares.train : transport.fares.flight) *
    (1 + members.length) * .58 + 3600, national(life.world).priceIndex);
  const administration = application.pathway === 'returning' ? 0 : Math.round(terms.policy.fee * .25);
  const importMethod = transport.options.includes('road') ? 'Road transfer' : 'International shipping';
  const imports = indexedCents(validVehicles.length * (importMethod === 'Road transfer' ? 4800 : 12800), national(world).priceIndex);
  const pets = emigrationPetQuote(life, application.city, world, housing?.ownershipId ?? 'rent', memberIds, petIds,
    transport.options.includes('road'));
  const baseTotal = moving + rent + administration + imports;
  const total = baseTotal + pets.total;
  const issue = unavailable(life) ?? activeCaseIssue(life) ??
    internationalLegalIssue(life, terms.country, application.pathway === 'returning' ? 'visit' : 'move') ??
    (life.travel?.active ? 'Finish your vacation before moving.' :
    !hasMoveDecision(application) || life.year > (application.decisionYear ?? application.year) + 2 ||
    application.origin !== countryOf(current) || terms.country === countryOf(current) ? 'This approval is no longer valid.' :
    life.international?.moves.at(-1)?.year === life.year ? 'You already moved countries this year.' :
    life.career.current ? 'Resign from your current job first. Your employment history will remain available.' :
    currentSportsContract(life) && currentSportsContract(life)?.start !== releasingContract ? 'End your professional sports contract before moving abroad.' :
    life.academic.enrollment ? 'Finish or withdraw from your current program first.' :
    passportStatus(life) !== 'Valid' ? 'Select a valid passport in your legal name first.' :
    members.length !== memberIds.length || members.some(({ reason }) => reason) ? 'One or more selected relatives are unable to move.' :
    validVehicles.length !== vehicleIds.length || vehicleIds.length && !transport.options.length ? 'A selected vehicle cannot be moved on this route.' :
    dependentWithoutGuardian ?
      'A dependent needs either permission to move with you or a guardian who can stay with them.' :
    terms.issue ?? medicalMobilityIssue(life, 8) ?? pets.issue ?? (life.character.bank < total || availableFunds(life) - total < terms.funds ?
      'Your budget does not cover the move and required reserves.' : immigrationEvidenceIssue(life, application, life.character.bank - total)));
  return { ...terms, world, family, members, vehicles, validVehicles, housing, rent, moving, administration, imports, importMethod, pets, baseTotal, total, issue };
}

export function emigrate(life: Life, id: string, members: string[], vehicles: string[], pets?: string[]) {
  const state = life.international;
  const entry = state?.applications.find((item) => item.id === id);
  if (!state || !entry || !Array.isArray(members) || !Array.isArray(vehicles) || (pets !== undefined && !Array.isArray(pets))) {
    return 'Choose an approved application.';
  }
  const quote = emigrationQuote(life, entry, members, vehicles, pets);
  if (quote.issue) return quote.issue;
  const origin = life.character.city;
  const householdPetsBefore = familyPets(life);
  const country = quote.country;
  const citizen = isCitizen(life, country);
  const type = citizen ? 'permanent' : 'temporary';
  const offer = entry.pathway === 'employment' ? immigrationJobOffer(life, entry) : undefined;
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
  for (const { person, guardians, campus } of quote.family) {
    const dependent = life.social.children[person.id];
    if (members.includes(person.id)) {
      const profile = ensureNpc(life, person);
      profile.pensionRegions ??= profile.pension ? { [entry.origin]: profile.pension } : {};
      if (profile.status === 'employed') resignNpcForRelocation(life, person);
      delete profile.educationOffer;
      Object.assign(person, residenceLocation(entry.city));
      if (dependent) dependent.atHome = true;
      const custody = life.social.custody?.[person.id];
      if (custody && !members.includes(custody.other)) life.social.custody![person.id] = { ...custody, residence: 'player', since: life.year };
      if (campus) {
        profile.education = 'School';
        profile.status = 'student';
        person.occupation = 'Student';
      }
      remember(life, person, `Moved together from ${origin} to ${entry.city}.${campus ? ` Transferred to ${campus.name}.` : ''}`);
    } else if (dependent) {
      dependent.atHome = false;
      const guardian = guardians.find((other) => other.city === origin && other.age >= 18 && other.health >= 40 && !members.includes(other.id));
      if (person.age < 18 && guardian) (life.social.custody ??= {})[person.id] = { other: guardian.id, residence: 'other', since: life.year };
    }
  }
  const household = life.social.household;
  if (household) household.living = members.includes(household.spouse) ? 'together' : 'separate';
  reconcileCustody(life);
  for (const relation of Object.values(life.social.relationships)) { delete relation.visit; delete relation.move; }
  for (const other of state.applications) {
    if (other !== entry && (hasMoveDecision(other) || other.status === 'pending')) other.status = 'expired';
  }
  for (const application of life.career.applications) {
    if (application.result === 'offered' && employerById.get(application.employerId)?.countryId !== country) application.result = 'expired';
  }
  if (offer) {
    const id = `${life.year}-${offer.jobId}-${offer.employerId}`;
    const existing = life.career.applications.findIndex((item) => item.id === id);
    const { expires, ...terms } = offer;
    const localOffer = { ...terms, id, year: life.year, validUntil: expires };
    if (existing < 0) life.career.applications.push(localOffer);
    else life.career.applications[existing] = localOffer;
    life.career.seeking = true;
  }
  if (requiresEvidence(entry)) entry.evidenceRequired = true;
  entry.status = 'completed';
  const people = quote.members.map(({ person }) => person);
  const partnerAbroad = quote.family.find(({ person }) => activeFor(life, person.id) && !members.includes(person.id));
  const move: MigrationRecord = { application: entry.id, origin, destination: entry.city, year: life.year, age: life.character.age,
    pathway: entry.pathway, residence: citizen ? 'citizen' : type, members: quote.members.map(({ person, campus }) =>
      ({ id: person.id, name: person.name, residence: npcCitizenships(life, person).has(country) ? 'citizen' : 'temporary',
        ...(campus ? { school: campus.id } : {}) })),
    vehicles: [...vehicles], cost: quote.total, ...(offer ? { jobOffer: offer.id } : {}),
    ...(quote.pets.selected.length ? { petCosts: { base: quote.baseTotal, items: quote.pets.selected.map(({ pet, owner, transport, documents }) =>
      ({ id: pet.id, owner, transport, documents })) } } : {}) };
  recordNpcArrivals(life, move);
  state.moves.push(move);
  postTransaction(life, migrationReceipt(entry.id), -quote.total, 'travel');
  movePetsInternationally(life, quote.pets, entry.city, entry.id);
  recordPetsStaying(life, householdPetsBefore, members, origin);
  recordNotice(life, 'life', 'A New Country', `I moved from ${origin} to ${entry.city}, ${countries[country].name}.` +
    (people.length ? ` ${introductionsList(people)} moved with me.` : '') +
    (partnerAbroad ? ` ${partnerAbroad.person.name} stayed in ${origin}.${partnerAbroad.reason ? ` ${partnerAbroad.reason}` : ''}` : '') +
    (offer ? ' My employment offer is available in the local job listings.' :
      entry.pathway === 'education' ? ' My admission offer is ready. I still need to enroll and pay tuition.' : '') +
    (quote.housing ? ' I settled into a home I already owned.' : ' I rented a place to live.'), { happiness: 2, stress: 2 });
  return null;
}
