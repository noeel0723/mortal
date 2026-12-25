import { isSchoolCampusCohort } from '../data/academics.ts';
import { eventById } from '../data/events.ts';
import { libraryHobbies } from '../data/libraryEvents.ts';
import { isSchoolClubId } from '../data/schoolClubs.ts';
import { isHouseAmenityId } from '../data/houseAmenities.ts';
import { legacyCarBasePrices } from '../data/cars.ts';
import { legacyHouseBasePrices } from '../data/houses.ts';
import { legacyMotorcycleBasePrices } from '../data/motorcycles.ts';
import { assetById, legacyStarterHomeId, starterHome } from '../data/shops.ts';
import { academicStateAtBirth, migrateAcademics } from '../engine/academics.ts';
import { academicLevels } from '../engine/academicTypes.ts';
import { initialCareer } from '../engine/career.ts';
import { validateSportsCareer } from './sportsCodec.ts';
import { initialFinance } from '../engine/finance.ts';
import { transactionCategories } from '../engine/financeTypes.ts';
import { caseId, playerPatient } from '../engine/healthTypes.ts';
import { repairPhase4MedicalSubsidies } from './advancedMedicalCodec.ts';
import { repairLegacyTraumaRecovery, validMedicalCases } from './medicalCodec.ts';
import { validPersonalCare } from './personalCareCodec.ts';
import { contactIdentity, generateAppearance, validAppearance } from '../engine/appearance.ts';
import { validateProfile } from '../engine/create.ts';
import { repairLegacyGrandparentSurnames, validBirthSurname } from '../engine/familyNames.ts';
import { identifyScheduledConsequences } from '../engine/journal.ts';
import { advanceContactOccupation, createSchoolClass, isSchoolStage } from '../engine/school.ts';
import { maxAge } from '../engine/simulation.ts';
import { initialProperty, makeOwnership, movingAge, vehicleGiftAge } from '../engine/property.ts';
import { initialWealth } from '../engine/wealth.ts';
import { indexedCents, wholeDollarCents } from '../engine/pricing.ts';
import { worldBounds } from '../engine/worldTypes.ts';
import { stats } from '../engine/types.ts';
import { newSkills } from '../engine/skills.ts';
import { newWorld, restoreEmployerMarkets } from '../engine/world.ts';
import type { Life, ProfileInput } from '../engine/types.ts';
import { genders } from '../data/veyra.ts';
import { birthLocation, countryOf, isCity, isCountryId, residenceLocation } from '../data/geography.ts';
import { policyForCountry } from '../data/nationalPolicies.ts';
import { identityGenders, sexualities } from '../engine/identity.ts';
import { validAcademicDecision, validAcademicState, validSchoolClubHistory } from './academicCodec.ts';
import { migrateLegacyCareerExperience, validateCareer, validateFinance, validateProfessionalDecision, validateRecruitment, validateWorkplaceDecision, validateWorkplaceEmployment } from './careerCodec.ts';
import { allContacts, isParent, newSocial, syncNpcs } from '../engine/npcs.ts';
import { refreshLegacyNpcOutfit } from '../engine/npcAppearance.ts';
import { reconcileLegacyWorkplace } from '../engine/workplace.ts';
import { restoreLegacyNpcUnions } from '../engine/npcUnions.ts';
import { restoreLegacyRomanticDeath } from '../engine/death.ts';
import { validateSocial } from './socialCodec.ts';
import { validateTravel } from './travelCodec.ts';
import { historicalCountry, validateInternational } from './internationalCodec.ts';
import { validateJustice } from './crimeCodec.ts';
import { validatePrison } from './prisonCodec.ts';
import { validateLivingLaw } from './livingLawCodec.ts';
import { validatePets } from './petCodec.ts';
import { petInteractionLimits } from '../engine/petTypes.ts';
import { validGeneticRecords } from './geneticCodec.ts';
import { validateSkills } from './skillCodec.ts';
import { validLifestyle } from './lifestyleCodec.ts';
import { validateEntertainment } from './entertainmentCodec.ts';
import { validateSocialRecreation } from './socialRecreationCodec.ts';
import { validatePersonalHobbies } from './personalHobbyCodec.ts';
import { validWorld } from './worldCodec.ts';
import { validateOwnership, validateWealth } from './wealthCodec.ts';
import { validateLegacy } from './legacyCodec.ts';
import { validateBusiness } from './businessCodec.ts';
import { validateFame } from './fameCodec.ts';
import { validateAdult } from './adultCodec.ts';
import { validateCombat } from './combatCodec.ts';
import { validateSocialMedia } from './socialMediaCodec.ts';
import { validatePolitics } from './politicsCodec.ts';
import { validateSyndicate } from './syndicateCodec.ts';
import { validateService } from './serviceCodec.ts';
import { validateLuxury } from './luxuryCodec.ts';
import { validateRoyalty } from './royaltyCodec.ts';
import { validateBrandEmpire } from './brandEmpireCodec.ts';
import { validateSpace } from './spaceCodec.ts';
import { validateMogul } from './mogulCodec.ts';
import { spaceDilemmaKinds } from '../engine/spaceTypes.ts';
import type { SpaceDilemmaKind } from '../engine/spaceTypes.ts';
import { worldEraIds } from '../data/worldEras.ts';
import { politicalDilemmaKinds } from '../engine/politicsTypes.ts';
import type { PoliticalDilemmaKind } from '../engine/politicsTypes.ts';
import { syndicateDilemmaKinds } from '../engine/syndicateTypes.ts';
import type { SyndicateDilemmaKind } from '../engine/syndicateTypes.ts';
import { serviceDilemmaKinds } from '../engine/serviceTypes.ts';
import type { ServiceDilemmaKind } from '../engine/serviceTypes.ts';
import { royalDilemmaKinds } from '../engine/royaltyTypes.ts';
import type { RoyalDilemmaKind } from '../engine/royaltyTypes.ts';
import { maxLegacyYear } from '../engine/legacyTypes.ts';

const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const integer = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;
const bounded = (value: unknown) => integer(value, 0, 100);
const strings = (value: unknown): value is string[] => Array.isArray(value) && value.every((item) => typeof item === 'string');
const bondKeys = ['affection', 'trust', 'respect', 'compatibility', 'resentment', 'familiarity'];
const categories = ['life', 'family', 'school', 'health', 'community', 'decision', 'career', 'finance'];
const effects = (value: unknown) => record(value) && Object.entries(value).every(([key, amount]) =>
  (key === 'bank' || key === 'energy' || stats.some((stat) => stat === key)) && integer(amount, -Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER));

function validBirthLocation(value: Record<string, unknown>) {
  if (value.nationality !== undefined && !isCountryId(value.nationality)) return false;
  if (!isCity(value.birthCity)) return value.birthCity === undefined && value.birthCityId === undefined &&
    value.birthCountry === undefined && value.birthCountryId === undefined;
  const location = birthLocation(value.birthCity);
  return (value.birthCityId === undefined || value.birthCityId === location.birthCityId) &&
    (value.birthCountryId === undefined || value.birthCountryId === location.birthCountryId) &&
    (value.birthCountry === undefined || value.birthCountry === location.birthCountry);
}

function savedPerson(person: unknown, withAppearance: boolean): person is Record<string, unknown> {
  if (!record(person)) return false;
  const bond = person.bond;
  return typeof person.id === 'string' && typeof person.name === 'string' && integer(person.age, 0, maxAge) &&
    (person.nameOrder === undefined || (person.nameOrder === 'family-first' && typeof person.lastName === 'string')) &&
    (person.lastName === undefined || person.lastName === '' || (typeof person.lastName === 'string' &&
      (person.nameOrder === 'family-first' ? person.name.startsWith(`${person.lastName} `) : person.name.endsWith(` ${person.lastName}`)))) &&
    (person.birthSurname === undefined || validBirthSurname(person.birthSurname)) &&
    (person.surnameRepair === undefined || (person.surnameRepair === 'assigned-lineage' && person.role === 'Grandparent' &&
      typeof person.lastName === 'string' && person.birthSurname === undefined)) &&
    validBirthLocation(person) && typeof person.occupation === 'string' && isCity(person.city) &&
    bounded(person.health) && typeof person.alive === 'boolean' &&
    record(bond) && bondKeys.every((key) => bounded(bond[key])) &&
    (!withAppearance || (genders.some((gender) => gender === person.gender) && validAppearance(person.appearance)));
}

function validHealthAndNotices(life: Life) {
  const contacts = new Map(allContacts(life).map((person) => [person.id, person]));
  const patients = new Set([...contacts.values()].filter((person) => person.alive).map((person) => person.id));
  if (!life.character.causeOfDeath) patients.add(playerPatient);
  if (life.reproductive !== undefined && (!record(life.reproductive) || !Object.entries(life.reproductive).every(([id, clinic]) => {
    const born = id === playerPatient ? life.character.birthYear : life.social.profiles[id]?.born;
    if (born === undefined || (id !== playerPatient && !contacts.has(id)) || born + 18 > life.year || !record(clinic) || !record(clinic.cases)) return false;
    const date = (value: unknown) => integer(value, born + 18, life.year);
    const flag = (value: unknown) => value === undefined || value === true;
    return flag(clinic.vaccinated) && flag(clinic.hepatitisBImmunity) &&
      (!clinic.hepatitisBImmunity || !Object.hasOwn(clinic.cases, 'hepatitisB')) &&
      (clinic.birthControlYear === undefined || (id === playerPatient && life.character.gender === 'woman' && date(clinic.birthControlYear))) &&
      (clinic.vasectomyYear === undefined || (id === playerPatient && life.character.gender === 'man' && date(clinic.vasectomyYear))) &&
      Object.entries(clinic.cases).every(([infection, info]) => record(info) && date(info.year) && flag(info.diagnosed) &&
        (infection === 'chlamydia' ? info.chronic === undefined && info.managed === undefined :
          infection === 'hepatitisB' && flag(info.chronic) && flag(info.managed) && (!info.managed || (info.chronic && info.diagnosed))));
  }))) return false;
  function validDetails(details: unknown, entry: number) {
    if (details === undefined) return true;
    if (!record(details)) return false;
    if (details.kind === 'medical-care') return typeof details.caseId === 'string' && life.journal[entry]?.category === 'health' &&
      (life.illnesses.some((item) => item.patient === playerPatient && caseId(item) === details.caseId) ||
       !!life.medical?.resolved?.some(({ id, case: item }) => item.patient === playerPatient && id === details.caseId) ||
       [life.medical?.advanced?.recent, life.medical?.advanced?.milestones].some((records) =>
         records?.some((item) => item.patient === playerPatient && item.caseId === details.caseId)));
    if (details.kind === 'casual-followup') return typeof details.person === 'string' && life.character.age >= 18 &&
      (contacts.get(details.person)?.age ?? 0) >= 18 && bounded(details.enjoyment);
    if (details.kind === 'adult-drama') return life.character.age >= 21 &&
      (details.drama === 'fwb-feelings' || details.drama === 'fwb-cohabit-invite'
        ? typeof details.person === 'string' && contacts.has(details.person)
        : details.drama === 'fwb-cohabit-night'
          ? typeof details.person === 'string' && contacts.has(details.person) && (details.scene === undefined || integer(details.scene, 0, 20))
          : details.drama === 'after-hours-party'
            ? details.person === undefined && (details.scene === undefined || integer(details.scene, 0, 5))
            : details.drama === 'creator-stigma' && details.person === undefined);
    if (details.kind === 'fame-crisis') return Boolean(life.fame);
    if (details.kind === 'sports-award') return (details.sport === 'football' || details.sport === 'basketball' || details.sport === 'combat') &&
      typeof details.award === 'string' && details.award.trim().length > 0 && details.award.length <= 80 &&
      integer(details.value, 0, 500_000);
    if (details.kind === 'politics-dilemma') return Boolean(life.politics) &&
      politicalDilemmaKinds.includes(details.dilemma as PoliticalDilemmaKind);
    if (details.kind === 'syndicate-dilemma') return Boolean(life.syndicate) &&
      syndicateDilemmaKinds.includes(details.dilemma as SyndicateDilemmaKind);
    if (details.kind === 'service-dilemma') return Boolean(life.service) &&
      serviceDilemmaKinds.includes(details.dilemma as ServiceDilemmaKind);
    if (details.kind === 'royal-dilemma') return Boolean(life.royalty) &&
      royalDilemmaKinds.includes(details.dilemma as RoyalDilemmaKind);
    if (details.kind === 'divorce-settlement') return typeof details.person === 'string' && contacts.has(details.person);
    if (details.kind === 'paparazzi-encounter') return Boolean(life.fame);
    if (details.kind === 'space-dilemma') return Boolean(life.space) &&
      spaceDilemmaKinds.includes(details.dilemma as SpaceDilemmaKind);
    if (details.kind === 'death') {
      if (typeof details.person !== 'string' || typeof details.role !== 'string' || !details.role.trim() || details.role.length > 64 ||
        typeof details.cause !== 'string' || !details.cause.trim() || details.cause.length > 100) return false;
      if (details.person === 'self') return life.character.causeOfDeath === details.cause && details.age === life.character.age;
      const contact = contacts.get(details.person);
      return contact?.alive === false && contact.age === details.age;
    }
    if (details.kind === 'pet-interaction') {
      const pair = (value: unknown) => record(value) && bounded(value.before) && bounded(value.after);
      return typeof details.pet === 'string' && !!life.pets?.records.some(({ id }) => id === details.pet) &&
        typeof details.interaction === 'string' && Object.hasOwn(petInteractionLimits, details.interaction) &&
        pair(details.relationship) &&
        (details.happiness === undefined || pair(details.happiness)) &&
        (details.training === undefined || (record(details.training) && typeof details.training.behavior === 'string' &&
          details.training.behavior.length > 0 && pair(details.training)));
    }
    if (details.kind === 'birth' || details.kind === 'wedding-names' || details.kind === 'driving-lesson' || details.kind === 'car-gift' || details.kind === 'motorcycle-gift') {
      if (typeof details.person !== 'string' || !contacts.has(details.person)) return false;
      if (details.kind === 'wedding-names') return life.social.romances.some(({ person, wedding }) => person === details.person && wedding !== null);
      if (details.kind === 'car-gift' || details.kind === 'motorcycle-gift') {
        const expectedKind = details.kind === 'motorcycle-gift' ? 'motorcycles' : 'cars';
        return isParent(life, details.person) && typeof details.vehicle === 'string' &&
          assetById.get(details.vehicle)?.kind === expectedKind && integer(details.price, 1, Number.MAX_SAFE_INTEGER);
      }
      const child = life.social.children[details.person];
      if (details.kind === 'birth') return !!child && !child.adopted;
      return !!child && typeof details.asset === 'string' && life.property.owned.some(({ ownershipId, reliability }) =>
        ownershipId === details.asset && reliability !== null);
    }
    if (details.kind !== 'enjoyment' || !Array.isArray(details.scores) || details.scores.length < 2 || details.scores.length > 3 ||
      life.character.age < 18) return false;
    const seen = new Set<string>();
    return details.scores.every((score: unknown, index: number) => {
      if (!record(score) || typeof score.person !== 'string' || !bounded(score.value) || seen.has(score.person)) return false;
      seen.add(score.person);
      return index === 0 ? score.person === 'self' : (contacts.get(score.person)?.age ?? 0) >= 18;
    });
  }
  const scorePair = (value: unknown) => record(value) && bounded(value.before) && bounded(value.after);
  const validResults = (value: unknown) => value === undefined || (Array.isArray(value) && value.length > 0 &&
    value.length <= contacts.size && new Set(value.map((item: unknown) => record(item) && item.person)).size === value.length &&
    value.every((item: unknown) => record(item) && typeof item.person === 'string' && contacts.has(item.person) && scorePair(item) &&
      record(item.bond) && Object.entries(item.bond).every(([key, pair]) => bondKeys.includes(key) && scorePair(pair))));
  return validMedicalCases(life, patients) && Array.isArray(life.notices) && life.notices.every((notice, index) => record(notice) &&
    integer(notice.entry, 0, life.journal.length - 1) && (index === 0 || notice.entry > life.notices[index - 1]!.entry) &&
    typeof notice.title === 'string' && notice.title.trim().length > 0 && validDetails(notice.details, notice.entry) && validResults(notice.relationships) &&
    (notice.meter === undefined || (record(notice.meter) &&
      typeof notice.meter.label === 'string' && notice.meter.label.trim().length > 0 && bounded(notice.meter.value) &&
      integer(notice.meter.change, notice.meter.value - 100, notice.meter.value))));
}

function validAssetsAndFriends(life: Life, marketRecords: boolean, ownershipRecords: boolean) {
  const { property, communityFriends } = life;
  if (!record(property) || typeof property.residence !== 'string' || !Array.isArray(property.owned)) return false;
  const owned = new Set<string>();
  for (const item of property.owned) {
    const listing = record(item) && typeof item.id === 'string' ? assetById.get(item.id) : undefined;
    const validGiftVehicle = record(item) && item.source === 'gift' && (listing?.kind === 'cars' || listing?.kind === 'motorcycles');
    const isInherited = record(item) && item.source === 'inheritance';
    const minYear = isInherited ? life.character.birthYear : life.character.birthYear + (validGiftVehicle ? vehicleGiftAge : movingAge);
    if (!record(item) || typeof item.id !== 'string' || !listing || (!ownershipRecords && owned.has(item.id)) ||
      !integer(item.year, minYear, life.year) ||
      (item.source !== 'purchase' && !isInherited && (item.source !== 'gift' || (item.id !== starterHome.id && item.id !== legacyStarterHomeId && listing.kind !== 'cars' && listing.kind !== 'motorcycles'))) ||
      (item.giftedBy !== undefined && ((item.source !== 'gift' && !isInherited) || typeof item.giftedBy !== 'string' || !item.giftedBy)) ||
      (item.amenities !== undefined && (listing.kind !== 'houses' || !Array.isArray(item.amenities) ||
        new Set(item.amenities).size !== item.amenities.length || !item.amenities.every((entry: unknown) => isHouseAmenityId(entry))))) return false;
    const { acquisition } = item;
    const legacyPrice = legacyHouseBasePrices.get(listing.id)
      ?? legacyCarBasePrices.get(listing.id)
      ?? legacyMotorcycleBasePrices.get(listing.id);
    const validAcqPrice = (price: number, pIdx: number, mIdx: number) =>
      price === wholeDollarCents(indexedCents(listing.price, pIdx, mIdx)) ||
      price === indexedCents(listing.price, pIdx, mIdx) ||
      (legacyPrice !== undefined && (
        price === wholeDollarCents(indexedCents(legacyPrice, pIdx, mIdx)) ||
        price === indexedCents(legacyPrice, pIdx, mIdx)
      ));
    if (marketRecords && (!isCity(item.city) || (acquisition !== null && (!record(acquisition) ||
      !integer(acquisition.priceIndex, ...worldBounds.priceIndex) || !integer(acquisition.marketIndex, ...worldBounds.localIndex) ||
      !validAcqPrice(acquisition.price as number, acquisition.priceIndex as number, acquisition.marketIndex as number))))) return false;
    owned.add(item.id);
  }
  if (property.residence !== 'family' && (life.character.age < movingAge || (!ownershipRecords && property.residence !== 'rent' &&
    (!owned.has(property.residence) || assetById.get(property.residence)?.kind !== 'houses' ||
      (marketRecords && property.owned.find(({ id }) => id === property.residence)?.city !== life.character.city))))) return false;

  const contacts = new Set([...life.family, ...life.schoolContacts, ...life.career.contacts].map(({ id }) => id));
  return Array.isArray(communityFriends) && communityFriends.every((person) => {
    if (!savedPerson(person, true) || typeof person.id !== 'string' || !/^library-\d{4}$/.test(person.id) ||
      person.role !== 'Friend' || person.friend !== true || !libraryHobbies.some((hobby) => hobby === person.hobby) ||
      contacts.has(person.id)) return false;
    contacts.add(person.id);
    return true;
  });
}

function validConsequenceId(value: unknown) {
  return typeof value === 'string' && /^(?:decision:[a-z0-9-]+:[a-z0-9-]+|legacy:\d+):\d+$/.test(value);
}

export function decodeLife(json: string): Life {
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    throw new Error('This saved life is damaged.');
  }
  if (!record(value)) throw new Error('This saved life is damaged.');
  const version = value.version;
  if (!integer(version, 1, 11)) throw new Error('This saved life uses an unsupported version.');
  const { character, family, schoolContacts, journal, pending, scheduled, seen, usedActions, transactions, year } = value;
  const hasLegacyContinuation = record(value.legacy) && integer(value.legacy.generation, 2, 500);
  const maxYearLimit = hasLegacyContinuation ? maxLegacyYear + maxAge : 2100 + maxAge;
  if (!record(character) || typeof character.firstName !== 'string' || typeof character.lastName !== 'string' ||
    (character.nameOrder !== undefined && character.nameOrder !== 'family-first') ||
    validateProfile(character as ProfileInput, isCity(character.birthCity) ? character.birthCity : undefined, hasLegacyContinuation) ||
    !validBirthLocation(character) || (character.birthSurname !== undefined && !validBirthSurname(character.birthSurname) &&
    !(character.birthSurname === '' && (isCity(character.birthCity) ? countryOf(character.birthCity) === 'id' : character.country === 'Indonesia'))) ||
    (character.genderIdentity !== undefined && !identityGenders.some((gender) => gender === character.genderIdentity)) ||
    (character.sexuality !== undefined && !sexualities.some((sexuality) => sexuality === character.sexuality)) ||
    (version >= 3 && !validAppearance(character.appearance)) || !integer(character.age, 0, maxAge) ||
    !integer(year, 1950, maxYearLimit) || year !== Number(character.birthYear) + character.age ||
    !integer(character.bank, 0, Number.MAX_SAFE_INTEGER) ||
    !['early', 'primary', 'secondary', 'high', 'completed'].some((stage) => stage === character.education) ||
    !['curious', 'steady', 'outgoing', 'thoughtful'].some((trait) => trait === character.personality) ||
    (character.causeOfDeath !== null && typeof character.causeOfDeath !== 'string') ||
    !integer(value.seed, 0, 0xffffffff) || !integer(value.random, 0, 0xffffffff) ||
    (version >= 9 && !isCity(character.birthCity))) {
    throw new Error('This saved life has invalid character data.');
  }
  const attributes = character.attributes;
  const age = character.age;
  if (!record(attributes) || !bounded(attributes.energy) || !stats.every((stat) => bounded(attributes[stat])) ||
    !Array.isArray(family) || !family.every((person: unknown) =>
      savedPerson(person, version >= 3) && (person.role === 'Mother' || person.role === 'Father')) ||
    ((version !== 1 || schoolContacts !== undefined) && (!Array.isArray(schoolContacts) ||
      !schoolContacts.every((person: unknown) => savedPerson(person, version >= 3) && academicLevels.some((level) => level === person.stage) &&
        (person.clubAdviser === undefined || (isSchoolClubId(person.clubAdviser) && (person.role === 'Teacher' || person.role === 'Professor'))) &&
        typeof person.friend === 'boolean' && (isSchoolStage(person.stage) ?
          (person.role === 'Teacher' || person.role === 'Classmate') && (person.role === 'Classmate' || !person.friend) &&
            (person.cohortId === undefined ||
              (version !== 1 && isSchoolCampusCohort(person.stage, person.cohortId))) :
          version !== 1 && typeof person.cohortId === 'string' && (person.role === 'Professor' || person.role === 'Student') &&
            (person.role === 'Student' ? integer(person.graduationAge, 18, maxAge) : !person.friend))) ||
      new Set([...family, ...schoolContacts].map((person) => person.id)).size !== family.length + schoolContacts.length)) ||
    !Array.isArray(journal) || !journal.length || !journal.every((entry: unknown) => record(entry) &&
      integer(entry.age, 0, age) && typeof entry.text === 'string' && categories.some((category) => category === entry.category) && effects(entry.changes) &&
      (entry.event === undefined || typeof entry.event === 'string' && eventById.has(entry.event)) &&
      (entry.participant === undefined || typeof entry.participant === 'string' && !!entry.participant && entry.event !== undefined) &&
      (entry.consequenceId === undefined || entry.category === 'decision' && validConsequenceId(entry.consequenceId)) &&
      (entry.templateId === undefined || (typeof entry.templateId === 'string' && /^[a-z0-9][a-z0-9._:-]{1,95}$/.test(entry.templateId)))) ||
    !strings(seen) || !strings(usedActions) ||
    (pending !== null && (typeof pending !== 'string' || !eventById.get(pending)?.choices?.length || !seen.includes(pending))) ||
    !Array.isArray(scheduled) || !scheduled.every((entry: unknown) => record(entry) &&
      integer(entry.year, Number(character.birthYear) + 1, maxYearLimit + 2) && typeof entry.text === 'string' && effects(entry.effects) &&
      (entry.id === undefined || validConsequenceId(entry.id))) ||
    !Array.isArray(transactions) || !transactions.every((item: unknown) => record(item) &&
      integer(item.year, Number(character.birthYear), year) && typeof item.label === 'string' &&
      integer(item.amount, -Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER) &&
      (item.category === undefined || transactionCategories.some((category) => category === item.category)))) {
    throw new Error('This saved life has invalid simulation data.');
  }
  const life = value as Life;
  identifyScheduledConsequences(life);
  if (version === 1) {
    life.academic = academicStateAtBirth();
    migrateAcademics(life);
    if (schoolContacts === undefined) {
      life.schoolContacts = [];
      const stage = life.character.education;
      if (isSchoolStage(stage)) life.schoolContacts = createSchoolClass(life, stage, true);
    }
    for (const person of life.schoolContacts) if (person.alive) advanceContactOccupation(person);
  } else if (!validAcademicState(value.academic, Number(character.birthYear), year)) {
    throw new Error('This saved life has invalid academic data.');
  }
  if (version < 3) {
    life.character.appearance = generateAppearance(life.seed, 'player');
    for (const person of [...life.family, ...life.schoolContacts]) {
      Object.assign(person, contactIdentity(life.seed, person.id, person.name, person.role));
    }
  }
  if (version >= 4) migrateLegacyCareerExperience(value.career, year, Number(character.birthYear));
  if (version < 4) {
    life.career = initialCareer();
    life.finance = initialFinance();
  } else if (!validateCareer(value.career, year, Number(character.birthYear), !!life.academic.enrollment,
    !!character.causeOfDeath, (person): person is Record<string, unknown> => savedPerson(person, true), life.character.city) ||
    !validateFinance(value.finance, year, Number(character.birthYear), life.transactions) || !validateRecruitment(life)) {
    throw new Error('This saved life has invalid career or finance data.');
  }
  if (version < 6) {
    life.property = initialProperty();
    life.communityFriends = [];
  } else if (!validAssetsAndFriends(life, version >= 9, version >= 10)) {
    throw new Error('This saved life has invalid assets or community friends.');
  }
  if (version < 7) {
    life.social = newSocial(life);
    syncNpcs(life);
  } else {
    if (version < 11 && record(life.social)) life.social.relationships = {};
    if (!validateSocial(life, (person): person is Record<string, unknown> => savedPerson(person, true))) {
      throw new Error('This saved life has invalid social data.');
    }
    restoreLegacyNpcUnions(life, allContacts(life));
    restoreLegacyRomanticDeath(life);
  }
  if (!validateWorkplaceEmployment(life) || !validateWorkplaceDecision(life)) throw new Error('This saved life has invalid workplace data.');
  if (!validateProfessionalDecision(life)) throw new Error('This saved life has an invalid professional decision.');
  if (!validAcademicDecision(life)) throw new Error('This saved life has an invalid academic decision.');
  if (!validSchoolClubHistory(life)) throw new Error('This saved life has invalid school club history.');
  if (!validGeneticRecords(life)) throw new Error('This saved life has invalid genetic data.');
  if (version === 11) repairPhase4MedicalSubsidies(life);
  if (version >= 5) repairLegacyTraumaRecovery(life);
  if (version < 5) {
    life.notices = [];
    life.illnesses = [];
  } else if (!validHealthAndNotices(life)) {
    throw new Error('This saved life has invalid health or event data.');
  }
  if (version < 8) {
    life.skills = newSkills();
  } else if (!validateSkills(life)) {
    throw new Error('This saved life has invalid skill data.');
  }
  if (version < 9) {
    life.character.birthCity = life.character.city;
    life.world = newWorld(life.seed, life.year, true);
  } else if (!validWorld(value.world, year, Number(character.birthYear)) || life.world.country !== life.character.country) {
    throw new Error('This saved life has invalid world data.');
  }
  restoreEmployerMarkets(life.world);
  if (version < 10) {
    life.wealth = initialWealth();
    const { residence } = life.property;
    life.property.owned = life.property.owned.map(({ id, year, source, city, acquisition }, sequence) =>
      makeOwnership({ id, year, source, city: version >= 9 ? city : life.character.city, acquisition: version >= 9 ? acquisition : null }, sequence));
    life.property.residence = life.property.owned.find(({ id }) => id === residence)?.ownershipId ?? residence;
  } else {
    if (!validateOwnership(life)) throw new Error('This saved life has invalid assets or ownership data.');
    if (!validateWealth(life)) throw new Error('This saved life has invalid banking or investment data.');
  }
  if (!validPersonalCare(life)) throw new Error('This saved life has invalid personal care records.');
  life.version = 11;
  if (!validLifestyle(life)) throw new Error('This saved life has invalid lifestyle data.');
  const location = birthLocation(life.character.birthCity);
  Object.assign(life.character, location, residenceLocation(life.character.city), { nationality: life.character.nationality ?? location.nationality });
  const region = countryOf(life.character.city);
  const contacts = allContacts(life);
  if (!validateInternational(life, contacts)) throw new Error('This saved life has invalid immigration or residency data.');
  if (!validateSportsCareer(life)) throw new Error('This saved life has invalid professional sports data.');
  if (!validateJustice(life, contacts)) throw new Error('This saved life has invalid incidents, legal cases or payments.');
  if (!validatePets(life, contacts)) throw new Error('This saved life has invalid pet ownership, care or acquisition data.');
  if (!validatePrison(life, savedPerson)) throw new Error('This saved life has invalid custodial sentences, prison records, or work receipts.');
  if (!validateLivingLaw(life, contacts)) throw new Error('This saved life has invalid living-world justice records or receipts.');
  if (!validateTravel(life, contacts)) throw new Error('This saved life has invalid travel data.');
  if (!validateEntertainment(life)) throw new Error('This saved life has invalid entertainment records or receipts.');
  if (!validatePersonalHobbies(life)) throw new Error('This saved life has invalid personal interests or creative project records.');
  if (!validateSocialRecreation(life)) throw new Error('This saved life has invalid shared recreation records.');
  if (!validateLegacy(life)) throw new Error('This saved life has invalid generational legacy data.');
  if (!validateBusiness(life)) throw new Error('This saved life has invalid business or company data.');
  if (!validateFame(life)) throw new Error('This saved life has invalid fame or entertainment data.');
  if (!validateAdult(life)) throw new Error('This saved life has invalid 21+ adult lifestyle data.');
  if (!validateCombat(life)) throw new Error('This saved life has invalid combat sports data.');
  if (!validateSocialMedia(life)) throw new Error('This saved life has invalid social media data.');
  if (!validatePolitics(life)) throw new Error('This saved life has invalid politics or public office data.');
  if (!validateSyndicate(life)) throw new Error('This saved life has invalid syndicate data.');
  if (!validateService(life)) throw new Error('This saved life has invalid military or agency service data.');
  if (!validateLuxury(life)) throw new Error('This saved life has invalid luxury lifestyle data.');
  if (!validateRoyalty(life)) throw new Error('This saved life has invalid royalty data.');
  if (!validateBrandEmpire(life)) throw new Error('This saved life has invalid brand empire data.');
  if (!validateSpace(life)) throw new Error('This saved life has invalid space agency data.');
  if (!validateMogul(life)) throw new Error('This saved life has invalid media mogul data.');
  if (life.worldEra !== undefined) {
    const era = life.worldEra;
    if (!record(era) || !worldEraIds.includes(era.id as never) ||
      !integer(era.startYear, life.character.birthYear, life.year) ||
      !integer(era.endYear, era.startYear, era.startYear + 10)) {
      throw new Error('This saved life has invalid world era data.');
    }
  }
  const retired = life.career.retiredYear;
  if (retired !== null) {
    const sameYearMove = life.international?.moves.find(({ year }) => year === retired);
    const regions = [historicalCountry(life, retired), ...(sameYearMove ? [countryOf(sameYearMove.origin)] : [])];
    if (!regions.some((country) => retired - life.character.birthYear >= policyForCountry(country).pension.voluntaryAge)) {
      throw new Error('This saved life has invalid retirement data for its historical residence.');
    }
  }
  if (!life.transactions.every((item, index) => {
    const sources = item.incomeSources;
    if (sources === undefined) return item.category !== 'freelance-income';
    if (!Array.isArray(sources) || !sources.length || item.amount <= 0 ||
      !sources.every((source) => record(source) && isCountryId(source.country) && integer(source.amount, 1, item.amount)) ||
      new Set(sources.map(({ country }) => country)).size !== sources.length ||
      sources.reduce((total, source) => total + source.amount, 0) !== item.amount) return false;
    if (item.category === 'pension-income') return sources.every(({ country }) =>
      life.wealth.pension.credits.some((credit) => (credit.country ?? 'veyra') === country && credit.year < item.year));
    if (sources.length !== 1) return false;
    if (item.category === 'rental-income' && item.detail?.kind === 'asset') {
      const ref = item.detail.ref;
      const asset = life.property.owned.find(({ ownershipId }) => ownershipId === ref);
      return !!asset && countryOf(asset.city) === sources[0]!.country;
    }
    if (item.category === 'investment-trade' || item.category === 'investment-income' || item.category === 'freelance-income') {
      return sources[0]!.country === historicalCountry(life, item.year, index);
    }
    return item.category === 'salary' || item.category === 'employment-bonus';
  })) throw new Error('This saved life has invalid income source records.');
  if (life.travel?.passport) {
    const passport = life.travel.passport;
    life.travel.passports = { [passport.nationality]: passport };
    delete life.travel.passport;
  }
  if (life.property.owned.some(({ city, ownershipId, acquisitionCountry }) => {
    const location = countryOf(city);
    const firstImport = life.international?.moves.find(({ vehicles }) => vehicles.includes(ownershipId));
    return location !== region && !life.international?.archivedWorlds[location] ||
      acquisitionCountry !== undefined && acquisitionCountry !== (firstImport ? countryOf(firstImport.origin) : location);
  }) ||
    (life.career.current && !Object.hasOwn(life.world.employers, life.career.current.employerId))) {
    throw new Error('This saved life has invalid residence or workplace data.');
  }
  for (const person of contacts) {
    Object.assign(person, residenceLocation(person.city));
    refreshLegacyNpcOutfit(life.seed, person);
    if (person.birthCity) {
      const born = birthLocation(person.birthCity);
      Object.assign(person, born, { nationality: person.nationality ?? born.nationality });
    }
  }
  repairLegacyGrandparentSurnames(life);
  reconcileLegacyWorkplace(life);
  return life;
}
