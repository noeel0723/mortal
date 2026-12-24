import { jobById } from '../data/jobs.ts';
import { employerById } from '../data/employers.ts';
import { professionForJob, professionHasSpecialty, professionIds, specialties, workplaceSupportsSpecialty } from '../data/professions.ts';
import { policyForCountry } from '../data/nationalPolicies.ts';
import { recognitionPolicies } from '../data/recognitionPolicies.ts';
import { programTuitionBase, validQuotedCost } from '../engine/pricing.ts';
import { isSkillId } from '../data/skills.ts';
import { industries } from '../engine/careerTypes.ts';
import { institutionById, programAdmissionAge, programById, schoolCampusById } from '../data/academics.ts';
import { genders } from '../data/veyra.ts';
import { cityIdFor, countryOf, isCity, isCountryId } from '../data/geography.ts';
import { venueById } from '../data/localVenues.ts';
import { allContacts, storedPeopleLimit } from '../engine/npcs.ts';
import { npcUnionLimit, unionEndReasons, unionId, unionOther } from '../engine/npcUnions.ts';
import { familyRelation } from '../engine/kinship.ts';
import { programPrerequisite, programYears, validNpcProgram } from '../engine/npcQualifications.ts';
import type { Program } from '../data/academics.ts';
import { isActiveRomance } from '../engine/love.ts';
import { adoptionApplicationFee, validAdoptionCandidateId } from '../engine/adoption.ts';
import { validAppearance } from '../engine/appearance.ts';
import { validFounderSnapshot } from '../engine/geneticInheritance.ts';
import { contributions, custodyArrangements } from '../engine/householdTypes.ts';
import { isFormerInmateId } from '../engine/prisonTypes.ts';
import { datingGoals } from '../engine/dating.ts';
import { playerGender } from '../engine/identity.ts';
import { discoveryEvent, validDatingState } from '../engine/datingDiscovery.ts';
import { validSearchMatchId } from '../engine/loveSearch.ts';
import { protectionEvent } from '../engine/reproductiveHealth.ts';
import { validPendingMeeting } from '../engine/meetings.ts';
import { canShareInvitation, contactHookupIssue, isIntimacyContact, isIntimacyEvent } from '../engine/intimacy.ts';
import { validateRelationships } from './relationshipCodec.ts';
import { validProfessionalTraining } from './careerCodec.ts';
import { validateFriendship, validateLocalSocial } from './localSocialCodec.ts';
import { inPersonIssue, knownRelationship, visibleConcerns } from '../engine/relationships.ts';
import { employment, npcEducation, romanceStatuses, socialEvents, traits } from '../engine/socialTypes.ts';
import { canMakeFriend } from '../engine/workplace.ts';
import type { Life } from '../engine/types.ts';

const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const integer = (value: unknown, min: number, max: number) =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;

function validPensionRegions(pension: unknown, regions: unknown) {
  if (regions === undefined) return true;
  if (!record(regions)) return false;
  const totals = { years: 0, earnings: 0, contributed: 0 };
  for (const [country, credit] of Object.entries(regions)) {
    if (!isCountryId(country) || !record(credit) || !integer(credit.years, 1, 115) ||
      !integer(credit.earnings, 1, Number.MAX_SAFE_INTEGER) || !integer(credit.contributed, 0, Number(credit.earnings))) return false;
    for (const key of ['years', 'earnings', 'contributed'] as const) totals[key] += Number(credit[key]);
  }
  if (!totals.years) return pension === undefined;
  return record(pension) && pension.years === totals.years && pension.earnings === totals.earnings && pension.contributed === totals.contributed;
}

function validMeetingPlace(value: unknown) {
  if (value === undefined) return true;
  if (!record(value)) return false;
  if (value.kind === 'academic') return typeof value.institutionId === 'string' &&
    (institutionById.has(value.institutionId) || schoolCampusById.has(value.institutionId)) &&
    typeof value.enrollmentId === 'string' && /^[a-z0-9-]{1,160}$/.test(value.enrollmentId);
  const city = value.city;
  if (!isCity(city)) return false;
  if (value.kind === 'travel') return value.cityId === cityIdFor(city) && value.countryId === countryOf(city) &&
    typeof value.tripId === 'string' && /^vacation-\d{4}-[12]$/.test(value.tripId) &&
    (value.venueId === undefined || typeof value.venueId === 'string' && venueById.get(value.venueId)?.city === city);
  if (value.kind === 'library' || value.kind === 'nightlife' || value.kind === 'community' || value.kind === 'dating') {
    if (value.venueId === undefined) return true;
    const venue = typeof value.venueId === 'string' ? venueById.get(value.venueId) : undefined;
    return venue?.city === city && (value.kind === 'nightlife' ? venue.type === 'bar' || venue.type === 'nightclub' || venue.type === 'cafe' :
      value.kind === 'dating' ? venue.type === 'cafe' || venue.type === 'restaurant' || venue.type === 'community' : venue.type === value.kind);
  }
  if (value.kind !== 'neighborhood' || typeof value.site !== 'string') return false;
  const prefix = `${cityIdFor(city)}-`;
  return value.site.startsWith(prefix) && /^[a-z0-9]+$/.test(value.site.slice(prefix.length));
}

function validStudyCost(cost: unknown, scholarship: unknown, program: Program, pricing?: unknown) {
  if (pricing === undefined) {
    const tuition = program.tuition * program.duration;
    return (cost === tuition || cost === tuition + 1500 * program.duration) && integer(scholarship, 0, tuition);
  }
  if (!record(pricing) || !validQuotedCost(pricing.tuition, programTuitionBase(program)) ||
    !(pricing.room === 0 || validQuotedCost(pricing.room, 1500))) return false;
  const tuition = Number(pricing.tuition) * program.duration;
  return cost === tuition + Number(pricing.room) * program.duration && integer(scholarship, 0, tuition);
}

function validStudyFunding(funding: unknown, program: Program, parents: readonly string[]) {
  if (!record(funding) || !validStudyCost(funding.cost, funding.scholarship, program, funding.pricing) ||
    !integer(funding.savings, 0, Number(funding.cost)) || !Array.isArray(funding.family) || funding.family.length > 2) return false;
  const payers = new Set<string>();
  let total = Number(funding.scholarship) + Number(funding.savings);
  for (const contribution of funding.family) {
    if (!record(contribution) || typeof contribution.person !== 'string' || !parents.includes(contribution.person) ||
      payers.has(contribution.person) ||
      !integer(contribution.amount, 1, Number(funding.cost))) return false;
    payers.add(contribution.person);
    total += Number(contribution.amount);
  }
  return total === funding.cost;
}

function validStudyPrerequisite(prerequisite: unknown, program: Program, completionAge: number, required = false) {
  if (prerequisite === undefined) return program.directEntry ? completionAge >= programAdmissionAge(program) + program.duration :
    !required || program.level !== 'postgraduate';
  return typeof prerequisite === 'string' && !!programPrerequisite(program, prerequisite) &&
    completionAge >= programAdmissionAge(program) + programYears(program, prerequisite);
}

export function validateSocial(life: Life, savedPerson: (value: unknown) => value is Record<string, unknown>) {
  const social = life.social;
  const { year, character } = life;
  const date = (value: unknown) => integer(value, character.birthYear, year);
  const amount = (value: unknown) => integer(value, 0, Number.MAX_SAFE_INTEGER);
  const history = (value: unknown, length: number) => Array.isArray(value) && value.length <= length &&
    value.every((item: unknown) => record(item) && date(item.year) && typeof item.text === 'string');
  if (!record(social) || !Array.isArray(social.people) || social.people.length > storedPeopleLimit ||
    !social.people.every((person: unknown) => savedPerson(person) && typeof person.id === 'string' &&
      (/^npc-[a-z0-9-]+$/.test(person.id) || isFormerInmateId(person.id) && person.role === 'Acquaintance') &&
      ['Sibling', 'Grandparent', 'Child', 'Relative', 'Acquaintance'].includes(String(person.role)) &&
      typeof person.friend === 'boolean') || !record(social.profiles) || !record(social.parents) || !record(social.children) ||
      !Array.isArray(social.romances)) return false;
  const contacts = allContacts(life);
  const ids = new Set(contacts.map(({ id }) => id));
  if (ids.has('self') || ids.size !== contacts.length || Object.keys(social.profiles).length !== ids.size) return false;
  if (!validateRelationships(life, ids)) return false;
  if (!validateLocalSocial(life, ids)) return false;
  if (!validDatingState(life)) return false;
  for (const person of contacts) {
    const { id } = person;
    if (!Object.hasOwn(social.profiles, id)) return false;
    const profile = social.profiles[id];
    const parents = Array.isArray(social.parents[id]) ? social.parents[id]! : [];
    const currentCredential = Array.isArray(profile?.educationHistory) ?
      profile.educationHistory.find((entry) => entry?.program === profile.educationProgram) : undefined;
    if (!record(profile) || !record(profile.traits) || !traits.every((trait) => integer(profile.traits[trait], 0, 100)) ||
      !Array.isArray(profile.interests) || profile.interests.length !== 2 || !profile.interests.every((item) => typeof item === 'string') ||
      !Array.isArray(profile.preferences) || !profile.preferences.length || !profile.preferences.every((item) => genders.includes(item)) ||
      (profile.datingGoal !== undefined && (typeof profile.datingGoal !== 'string' || !Object.hasOwn(datingGoals, profile.datingGoal))) ||
      (profile.casualContact !== undefined && profile.casualContact !== 'connected' && profile.casualContact !== 'closed') ||
      (profile.localHousehold !== undefined && !['alone', 'shared', 'family'].includes(profile.localHousehold)) ||
      (profile.introduced !== undefined && profile.introduced !== true) ||
      (profile.unmet !== undefined && (profile.unmet !== true || profile.firstMeeting !== undefined)) ||
      (profile.firstMeeting !== undefined && (!record(profile.firstMeeting) || !date(profile.firstMeeting.year) ||
        typeof profile.firstMeeting.source !== 'string' || !profile.firstMeeting.source.trim() || profile.firstMeeting.source.length > 160 ||
        profile.firstMeeting.year > profile.lastInteraction || !validMeetingPlace(profile.firstMeeting.place))) ||
      [profile.promotionYear, profile.lastHelpOffer].some((entry) => entry !== undefined && (!date(entry) || entry < profile.met)) ||
      (profile.progression !== undefined && (!record(profile.progression) || !date(profile.progression.year) || profile.progression.year < profile.met ||
        (profile.progression.detailed !== undefined && (!date(profile.progression.detailed) || profile.progression.detailed > profile.progression.year || profile.progression.detailed < profile.met)) ||
        !integer(profile.progression.updates, 0, year - character.birthYear + 1) || ![1, 2, 3].includes(profile.progression.tier))) ||
      !validateFriendship(profile.friendship, life, 'friend' in person && person.friend, profile.formerFriend) ||
      !npcEducation.includes(profile.education) || !employment.includes(profile.status) ||
      (profile.schoolDelay !== undefined && profile.schoolDelay !== 1) ||
      (profile.pension !== undefined && (!record(profile.pension) || !integer(profile.pension.years, 1, 115) ||
        !integer(profile.pension.earnings, 1, Number.MAX_SAFE_INTEGER) || !integer(profile.pension.contributed, 0, profile.pension.earnings))) ||
      !validPensionRegions(profile.pension, profile.pensionRegions) ||
      (profile.educationProgram !== undefined && !validNpcProgram(profile.educationProgram, profile.education, year - profile.born,
        currentCredential?.prerequisite, currentCredential?.prerequisite === undefined)) ||
      (profile.educationHistory !== undefined && (!Array.isArray(profile.educationHistory) ||
        new Set(profile.educationHistory.map((entry) => entry?.program)).size !== profile.educationHistory.length ||
        !profile.educationHistory.every((entry) => {
          const program = record(entry) && typeof entry.program === 'string' && programById.get(entry.program);
          return !!program && program.level !== 'equivalency' &&
            validStudyPrerequisite(entry.prerequisite, program, (entry.graduated ?? year) - profile.born, entry.funding !== undefined) &&
            (entry.funding === undefined || (entry.started !== undefined && validStudyFunding(entry.funding, program, parents))) &&
            (entry.grades === undefined || integer(entry.grades, 0, 100)) &&
            (entry.graduated === undefined || (date(entry.graduated) && entry.graduated >= profile.born + 18)) &&
            (entry.started === undefined || (date(entry.started) && entry.started >= profile.born + programAdmissionAge(program) &&
              entry.graduated !== undefined && entry.graduated >= entry.started + program.duration));
        }))) ||
      (profile.familyStudies !== undefined && (!record(profile.familyStudies) || typeof profile.familyStudies.program !== 'string' ||
        !date(profile.familyStudies.started) || profile.familyStudies.started < profile.born + 18 ||
        !['vocational', 'undergraduate', 'postgraduate'].includes(programById.get(profile.familyStudies.program)?.level ?? '') ||
        (profile.familyStudies.grades !== undefined && !integer(profile.familyStudies.grades, 0, 100)) ||
        profile.familyStudies.graduation !== profile.familyStudies.started + programById.get(profile.familyStudies.program)!.duration ||
        !validStudyPrerequisite(profile.familyStudies.prerequisite, programById.get(profile.familyStudies.program)!,
          profile.familyStudies.graduation - profile.born, profile.familyStudies.funding !== undefined) ||
        (profile.familyStudies.funding !== undefined && !validStudyFunding(profile.familyStudies.funding, programById.get(profile.familyStudies.program)!, parents)) ||
        (person.alive && profile.familyStudies.graduation <= year))) ||
      (profile.educationOffer !== undefined && !(() => {
        const offer = profile.educationOffer;
        const program = record(offer) && typeof offer.program === 'string' && programById.get(offer.program);
        return !!program && !program.legacy && program.level !== 'equivalency' && !profile.familyStudies && person.alive &&
          parents.includes('self') && offer!.year === year &&
          year - profile.born >= programAdmissionAge(program) && integer(offer!.grades, 0, 100) && validStudyCost(offer!.cost, offer!.scholarship, program, offer!.pricing) &&
          validStudyPrerequisite(offer!.prerequisite, program, year - profile.born + program.duration, true);
      })()) ||
      (profile.job !== null && !jobById.has(profile.job)) ||
      (profile.currentEmployerId !== undefined && (typeof profile.currentEmployerId !== 'string' ||
        !employerById.has(profile.currentEmployerId) || profile.status !== 'employed')) ||
      (profile.relocationJobs !== undefined && (!Array.isArray(profile.relocationJobs) ||
        !profile.relocationJobs.every((entry: unknown, index: number, history: unknown[]) => {
          if (!record(entry) || typeof entry.job !== 'string' || !jobById.has(entry.job) || !isCity(entry.city) ||
            !amount(entry.salary) || !integer(entry.year, profile.born, year)) return false;
          const previous = history[index - 1];
          if (record(previous) && Number(previous.year) >= entry.year) return false;
          const employer = typeof entry.employer === 'string' ? employerById.get(entry.employer) : undefined;
          const profession = professionForJob(entry.job);
          return (entry.employer === undefined || employer?.countryId === countryOf(entry.city)) &&
            (entry.specialty === undefined || typeof entry.specialty === 'string' && !!profession && professionHasSpecialty(profession, entry.specialty));
        }))) ||
      (profile.credentialRecognitions !== undefined && (!Array.isArray(profile.credentialRecognitions) ||
        !profile.credentialRecognitions.every((entry: unknown, index: number, history: unknown[]) => {
          if (!record(entry) || !isCountryId(entry.country) || typeof entry.program !== 'string' || !integer(entry.year, profile.born, year)) return false;
          const profession = professionIds.find((id) => id === entry.profession);
          const rule = profession && recognitionPolicies[entry.country][profession];
          const program = programById.get(entry.program);
          const credential = profile.educationHistory?.find((item) => item.program === entry.program);
          const source = program && institutionById.get(program.institutionId)?.countryId;
          const previous = history[index - 1];
          return !!rule && !!source && source !== entry.country &&
            (credential ? (credential.graduated ?? entry.year) <= entry.year : profile.educationProgram === entry.program) &&
            entry.fee === Math.round(policyForCountry(entry.country).immigration.fee * rule[2]) &&
            (!record(previous) || Number(previous.year) < entry.year) &&
            !history.slice(0, index).some((other) => record(other) && other.country === entry.country &&
              other.profession === entry.profession && other.program === entry.program);
        }))) ||
      !validProfessionalTraining(profile.professionalTraining, profile.born, year) ||
      (profile.professionalYears !== undefined && (!record(profile.professionalYears) ||
        !Object.entries(profile.professionalYears).every(([profession, years]) =>
          professionIds.some((id) => id === profession) && integer(years, 0, 115)))) ||
      (profile.professionalSpecialty !== undefined && !(() => {
        const id = profile.professionalSpecialty;
        const profession = profile.job && professionForJob(profile.job);
        const employer = profile.currentEmployerId;
        const specialty = typeof id === 'string' ? specialties[id] : undefined;
        return typeof id === 'string' && !!profession && !!employer && profile.status === 'employed' &&
          !!specialty && professionHasSpecialty(profession, id) && workplaceSupportsSpecialty(specialty, employer) &&
          !!profile.professionalTraining?.some((course) => course.id === id && course.completedYear !== undefined);
      })()) ||
      (profile.industryExperience !== undefined && (!record(profile.industryExperience) ||
        !Object.entries(profile.industryExperience).every(([industry, years]) => industries.some((item) => item === industry) && integer(years, 0, profile.experience)))) ||
      (profile.experienceHalf !== undefined && profile.experienceHalf !== 1) ||
      (profile.industryExperienceHalf !== undefined && (!record(profile.industryExperienceHalf) ||
        !Object.entries(profile.industryExperienceHalf).every(([industry, half]) => industries.some((item) => item === industry) && half === 1))) ||
      Object.values(profile.industryExperience ?? {}).reduce((total, years) => total + Number(years) * 2, 0) +
        Object.keys(profile.industryExperienceHalf ?? {}).length > profile.experience * 2 + (profile.experienceHalf ?? 0) ||
      (profile.jobSkills !== undefined && (!record(profile.jobSkills) ||
        !Object.entries(profile.jobSkills).every(([skill, value]) => isSkillId(skill) && integer(value, 0, 100)))) ||
      ![profile.income, profile.expenses, profile.savings, profile.commitments, profile.experience, profile.conflicts].every(amount) ||
      !integer(profile.born, 1800, year) || !date(profile.met) || !date(profile.lastInteraction) || profile.lastInteraction < profile.met ||
      (profile.friendsSince !== null && (!date(profile.friendsSince) || profile.friendsSince < profile.met)) ||
      typeof profile.formerFriend !== 'boolean' || !history(profile.memories, 12) ||
      (profile.localPartner !== null && (!ids.has(profile.localPartner) || profile.localPartner === id)) ||
      (profile.movedFrom !== undefined && !isCity(profile.movedFrom))) return false;
  }
  const exists = (id: string) => id === 'self' || ids.has(id);
  const born = (id: string) => id === 'self' ? character.birthYear : social.profiles[id]!.born;
  const gender = (id: string) => id === 'self' ? character.gender : contacts.find((person) => person.id === id)?.gender;
  const mothers = new Set<string>();
  const pregnancies = social.pregnancies;
  if (pregnancies !== undefined && (!Array.isArray(pregnancies) || pregnancies.length + social.people.filter((person) =>
    person.alive && person.age < 18 && Object.hasOwn(social.children, person.id)).length > 4 || !pregnancies.every((item) => {
      if (!record(item) || typeof item.mother !== 'string' || item.dueYear !== year + 1 ||
        (item.name !== undefined && (typeof item.name !== 'string' || !/^\p{L}[\p{L}\p{M} '’.-]{0,27}$/u.test(item.name))) ||
        mothers.has(item.mother) || character.causeOfDeath) return false;
      if (item.method === 'surrogate') {
        if (item.mother !== 'clinic' || item.father !== undefined || character.age < 18) return false;
      } else if ((item.method !== undefined && (item.method !== 'ivf' || item.mother !== 'self')) || typeof item.father !== 'string' ||
        (item.mother === 'self') === (item.father === 'self') || gender(item.mother) !== 'woman' || gender(item.father) !== 'man' ||
        year - born(item.mother) < 18 || year - born(item.mother) > 45 || year - born(item.father) < 18) return false;
      mothers.add(item.mother);
      return true;
    }))) return false;
  if (!Array.isArray(social.parents.self) || social.parents.self.length !== life.family.length ||
    !life.family.every(({ id }) => social.parents.self!.includes(id))) return false;
  for (const [child, parents] of Object.entries(social.parents)) {
    const childRecord = social.children[child];
    const parentYear = childRecord?.adopted === true && date(childRecord.year) ? childRecord.year : exists(child) ? born(child) : 0;
    if (!exists(child) || !Array.isArray(parents) || parents.length === 0 || parents.length > 2 || new Set(parents).size !== parents.length ||
      !parents.every((parent) => typeof parent === 'string' && parent !== child && exists(parent) && parentYear - born(parent) >= 18)) return false;
  }
  const checkedAncestry = new Set<string>();
  const activeAncestry = new Set<string>();
  function acyclic(id: string): boolean {
    if (checkedAncestry.has(id)) return true;
    if (activeAncestry.has(id)) return false;
    activeAncestry.add(id);
    if (!(social.parents[id] ?? []).every(acyclic)) return false;
    activeAncestry.delete(id);
    checkedAncestry.add(id);
    return true;
  }
  if (!Object.keys(social.parents).every(acyclic)) return false;
  const unionKeys = new Set<string>();
  if (social.unions !== undefined && (!Array.isArray(social.unions) || social.unions.length > npcUnionLimit || !social.unions.every((union) => {
    if (!record(union) || !date(union.since) || !Array.isArray(union.people) || union.people.length !== 2 ||
      new Set(union.people).size !== 2 || union.people.some((id) => !ids.has(id) || union.since - born(id) < 18) ||
      (union.married !== undefined && (!date(union.married) || union.married < union.since))) return false;
    const key = unionId(union.people, union.since);
    if (unionKeys.has(key) || (union.id !== undefined && union.id !== key)) return false;
    unionKeys.add(key);
    if (union.ended !== undefined && (union.id === undefined || !record(union.ended) || !date(union.ended.year) ||
      union.ended.year < (union.married ?? union.since) || !unionEndReasons.includes(union.ended.reason) ||
      (['breakup', 'death'].includes(union.ended.reason) !== (union.married === undefined)) ||
      (union.ended.reason === 'death' && union.people.every((id) => contacts.find((person) => person.id === id)?.alive)))) return false;
    if (union.separation !== undefined && (union.id === undefined || !record(union.separation) || union.married === undefined ||
      !date(union.separation.year) || union.separation.year < union.married || union.separation.year > (union.ended?.year ?? year) ||
      (union.separation.resumed !== undefined && (!date(union.separation.resumed) || union.separation.resumed < union.separation.year ||
        union.separation.resumed > (union.ended?.year ?? year))))) return false;
    if (union.id && !union.ended && union.people.some((id) => !contacts.find((person) => person.id === id)?.alive ||
      social.profiles[id]?.localPartner !== unionOther(union, id))) return false;
    return true;
  }))) return false;
  const unionUntil = new Map<string, number>();
  for (const union of [...(social.unions ?? [])].sort((a, b) => a.since - b.since || (a.ended?.year ?? Infinity) - (b.ended?.year ?? Infinity))) {
    if (union.people.some((id) => (unionUntil.get(id) ?? -Infinity) > union.since)) return false;
    union.people.forEach((id) => unionUntil.set(id, union.ended?.year ?? Infinity));
  }
  // Active capacity gates new arrivals. Reconnecting with retained contacts can exceed it without adding records.
  if (social.people.length + (pregnancies?.length ?? 0) > storedPeopleLimit) return false;
  for (const [id, child] of Object.entries(social.children)) {
    if (!social.people.some((person) => person.id === id && person.role === 'Child') ||
      !record(child) || !date(child.year) || child.year < born(id) || typeof child.adopted !== 'boolean' || typeof child.supportEnded !== 'boolean' ||
      ![child.wellbeing, child.learning, child.confidence].every((value) => integer(value, 0, 100)) ||
      (child.atHome !== undefined && (typeof child.atHome !== 'boolean' || year - born(id) < 18)) ||
      (child.driving !== undefined && (!Array.isArray(child.driving) || new Set(child.driving).size !== child.driving.length ||
        child.driving.some((kind) => kind !== 'cars' && kind !== 'motorcycles') || year - born(id) < 15)) ||
      !social.parents[id]?.includes('self') || (child.assistedBirth !== undefined
        ? child.assistedBirth !== 'surrogate' || child.adopted || social.parents[id]?.length !== 1
        : !child.adopted && social.parents[id]?.length !== 2)) return false;
  }
  const seen = new Set<string>();
  let commitments = 0;
  for (const entry of social.romances) {
    if (!record(entry) || !ids.has(entry.person) || seen.has(entry.person) || !romanceStatuses.includes(entry.status) ||
      !date(entry.started) || entry.started < character.birthYear + 18 || entry.started < born(entry.person) + 18 ||
      !history(entry.history, 30) ||
      ![entry.engagement, entry.wedding, entry.ended].every((value) => value === null || (date(value) && value >= entry.started)) ||
      (entry.wedding !== null && (entry.engagement === null || entry.wedding < entry.engagement)) ||
      (entry.status === 'married' && entry.wedding === null) || (entry.status === 'engaged' && entry.engagement === null) ||
      (['contact-ended', 'broken-up', 'divorced', 'widowed'].includes(entry.status) !== (entry.ended !== null)) ||
      (entry.prenup !== undefined && (!record(entry.prenup) || typeof entry.prenup.signed !== 'boolean' ||
        !amount(entry.prenup.premaritalNetWorth) || !date(entry.prenup.year)))) return false;
    seen.add(entry.person);
    if ((entry.status === 'engaged' || entry.status === 'married') && ++commitments > 1) return false;
  }
  for (const person of social.people) {
    if (person.role === 'Child' && !Object.hasOwn(social.children, person.id)) return false;
    if (person.role === 'Sibling' && !['sibling', 'half-sibling'].includes(familyRelation(life, person.id) ?? '')) return false;
    if (person.role === 'Grandparent' && !social.parents.self.some((id) => social.parents[id]?.includes(person.id))) return false;
  }
  if (social.romances.some(({ person, ended }) => ended === null && familyRelation(life, person))) return false;
  if (social.alimony !== undefined) {
    if (!Array.isArray(social.alimony) || social.alimony.length > 10 || !social.alimony.every((item) =>
      record(item) && typeof item.person === 'string' && ids.has(item.person) &&
      amount(item.annualAmount) && integer(item.remainingYears, 1, 20))) return false;
  }
  if (social.pendingDivorce !== undefined) {
    const pd = social.pendingDivorce;
    if (!record(pd) || typeof pd.person !== 'string' || !ids.has(pd.person) || !amount(pd.claim) ||
      !amount(pd.alimonyAnnual) || !integer(pd.alimonyYears, 0, 20) ||
      (pd.fault !== 'mutual' && pd.fault !== 'betrayal') || typeof pd.hasPrenup !== 'boolean') return false;
  }
  const household = social.household;
  if (household !== undefined && (!record(household) || !social.romances.some(({ person, status }) => person === household.spouse && status === 'married') ||
    !['together', 'separate'].includes(household.living) || !contributions.includes(household.contribution) ||
    (household.duties !== undefined && !['shared', 'player', 'partner'].includes(household.duties)) ||
    !record(household.savings) || !amount(household.savings.player) || !amount(household.savings.partner) ||
    (household.familyPlan !== undefined && (!record(household.familyPlan) || !date(household.familyPlan.year) ||
      !['ready', 'wait'].includes(household.familyPlan.answer))))) return false;
  if (social.jointTitles !== undefined) {
    const titles = social.jointTitles;
    if (!Array.isArray(titles) || titles.length > 12 || !titles.every((title) => record(title) && ids.has(title.partner) &&
      life.property.owned.some(({ ownershipId, sale }) => ownershipId === title.asset && !sale) &&
      integer(title.basis, 1, Number.MAX_SAFE_INTEGER) && integer(title.contribution, 1, title.basis)) ||
      new Set(titles.map(({ asset }) => asset)).size !== titles.length) return false;
  }
  if (social.custody !== undefined && (!record(social.custody) || !Object.entries(social.custody).every(([child, arrangement]) =>
    Object.hasOwn(social.children, child) && record(arrangement) && social.parents[child]?.includes(arrangement.other) &&
    arrangement.other !== 'self' && custodyArrangements.includes(arrangement.residence) && date(arrangement.since) &&
    arrangement.since >= social.children[child]!.year))) return false;
  const application = social.adoption;
  if (application !== undefined && (!record(application) || application.applied !== year || application.due !== year + 1 ||
    typeof application.candidate !== 'string' || !isCity(application.city) || !validAdoptionCandidateId(application.candidate, year, application.city) ||
    ids.has(application.candidate) || application.fee !== adoptionApplicationFee ||
    (application.totalFee !== undefined && !integer(application.totalFee, adoptionApplicationFee, Number.MAX_SAFE_INTEGER)) ||
    (application.appearance !== undefined && !validAppearance(application.appearance)) ||
    !validFounderSnapshot(application.genetics, application.appearance) ||
    (application.partner !== undefined && !ids.has(application.partner)))) return false;
  if (life.pending === protectionEvent ? !isIntimacyEvent(social.pendingEncounter ?? null) : social.pendingEncounter !== undefined) return false;
  const encounter = life.pending === protectionEvent ? social.pendingEncounter! : life.pending;
  if (encounter !== 'social-threesome' && social.pendingGuest !== undefined) return false;
  if (!validPendingMeeting(life)) return false;
  if (life.pending === discoveryEvent) return true;
  if (life.pending === 'social-meeting') return !character.causeOfDeath;
  if (!socialEvents.some((event) => event === life.pending)) return social.pendingPerson === null;
  const participant = contacts.find(({ id, alive }) => id === social.pendingPerson && alive);
  if (!participant) return false;
  if (life.pending === 'social-friendship') return character.age >= 6 && 'friend' in participant && !participant.friend && canMakeFriend(participant);
  if (isIntimacyEvent(encounter)) {
    if (character.causeOfDeath || character.age < 18 || participant.age < 18 || inPersonIssue(life, participant)) return false;
    if (encounter === 'social-hookup') {
      return validSearchMatchId(participant.id, year, 'hookup') && participant.role === 'Acquaintance' && !seen.has(participant.id) &&
        social.profiles[participant.id]!.preferences.includes(playerGender(character));
    }
    if (encounter === 'social-contact-hookup') return !contactHookupIssue(life, participant);
    if (!isIntimacyContact(life, participant)) return false;
    if (encounter === 'social-make-love') return true;
    const guest = contacts.find(({ id }) => id === social.pendingGuest);
    return !!guest && !inPersonIssue(life, guest) && isIntimacyContact(life, guest) && canShareInvitation(life, participant, guest);
  }
  if (life.pending === 'social-affair') {
    const partners = social.romances.filter(isActiveRomance);
    return partners.some(({ person }) => person === participant.id) &&
      (visibleConcerns(life, participant.id).some((entry) => entry.breach?.discovered) ||
        contacts.some(({ id, alive }) => alive && id !== participant.id && partners.some(({ person }) => person === id)));
  }
  if (life.pending === 'social-dating-match' || life.pending === 'social-casual-match') {
    return character.age >= 18 && participant.age >= 18 && validSearchMatchId(participant.id, year, 'dating') &&
      !seen.has(participant.id) && social.profiles[participant.id]!.preferences.includes(playerGender(character));
  }
  if (life.pending === 'social-proposal') {
    return commitments === 0 && social.romances.some(({ person, status }) => person === participant.id && (status === 'dating' || status === 'committed'));
  }
  if (life.pending === 'social-expectations' || life.pending === 'social-space') {
    return participant.age >= 18 && social.romances.some((entry) => entry.person === participant.id && isActiveRomance(entry));
  }
  if (life.pending === 'social-concern') return knownRelationship(life, participant) && visibleConcerns(life, participant.id).length > 0;
  if (life.pending === 'social-reconnect') return social.profiles[participant.id]!.formerFriend ||
    ['distant', 'estranged'].includes(social.profiles[participant.id]!.friendship?.stage ?? '');
  if (life.pending === 'social-friend-aid') return character.age >= 18 && knownRelationship(life, participant) &&
    social.profiles[participant.id]!.lastHelpOffer === year && social.profiles[participant.id]!.savings >= 1200;
  if (life.pending === 'social-celebrate-promotion') return knownRelationship(life, participant) && social.profiles[participant.id]!.promotionYear === year;
  return true;
}
