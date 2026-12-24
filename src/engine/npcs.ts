import { progressNpcStyle } from './personalStyle.ts';
import { jobs, jobById } from '../data/jobs.ts';
import { employerById, employersForJob, workplaceOffersPromotion, workplaceSupportsExistingRole } from '../data/employers.ts';
import { professionForJob } from '../data/professions.ts';
import { jobCompetencies } from '../data/skillLinks.ts';
import { genders } from '../data/veyra.ts';
import { birthLocation, countryCities, countryOf, residenceLocation } from '../data/geography.ts';
import type { City } from '../data/geography.ts';
import { policyForCity, schoolGraduationAge, schoolStartAges } from '../data/nationalPolicies.ts';
import { nationalIncomeDeductions } from './finance.ts';
import { activeNpcCustody, legalCaregivers } from './legalStatus.ts';
import { creditNpcPension, employeePensionContribution, npcPensionIncome, npcRetirementReady } from './pension.ts';
import { creditExperienceHalves, jobMinimumAge, workHourLimit } from './career.ts';
import { activeGender, activeGenderPreferences, contactGender, generateAppearance } from './appearance.ts';
import { founderGenetics, inheritPhysicalTraits } from './geneticInheritance.ts';
import type { GeneticParent } from './geneticInheritance.ts';
import { generateNpcAppearanceV2, progressNpcAppearanceAtBoundary } from './npcAppearance.ts';
import { closeNpcRomanceOnDeath, npcAnnualHealthDecay, recordContactDeath, shouldNpcDieNaturally } from './death.ts';
import { hasMetPlayer } from './introductions.ts';
import { childStaysWithPlayer, coveredChildCommitments, dependentChildren, householdFinancialContext } from './household.ts';
import type { HouseholdFinancialContext, NpcPeriodIncome } from './household.ts';
import { clamp, record } from './journal.ts';
import { familyRelation } from './kinship.ts';
import { friendshipStage } from './friendships.ts';
import { indexedCents, localExpense, residentEarningsFactor } from './pricing.ts';
import { unvisitedMarket, worldForCity } from './internationalWorld.ts';
import { advanceNpcResidency, migrantResidence } from './residency.ts';
import { considerNpcRecognition, npcNeedsRecognition } from './qualificationRecognition.ts';
import { npcNamePicker } from './npcNames.ts';
import { advanceNpcEducation } from './npcEducation.ts';
import { findContact, isCurrentClassContact, isSchoolStage } from './school.ts';
import { activeNpcUnion, npcUnionLimit, startNpcUnion } from './npcUnions.ts';
import { npcCanTakeJob } from './npcQualifications.ts';
import { advanceNpcProfession, npcSpecialtyPay } from './professionalDevelopment.ts';
import { seededRandom } from './random.ts';
import { national } from './world.ts';
import { closeNpcEmployment, isCurrentCoworker, isWorkplaceEmployee, leadershipAvailable, resignNpcForRelocation, workplaceEmployer } from './workplace.ts';
import { communicationEnded, relationshipIdleYears, stateFor } from './relationships.ts';
import { activePrison } from './prisonState.ts';
import { petOwner, petRecords } from './petOwnership.ts';
import { inpatient } from './advancedMedical.ts';
import type { WorldState } from './worldTypes.ts';
import { traits } from './socialTypes.ts';
import type { NpcProfile, SocialPerson, SocialState, Traits } from './socialTypes.ts';
import type { Contact, Gender, Life } from './types.ts';

export const npcAnnualLimit = 18;
export const newPeopleLimit = 36;
export const storedPeopleLimit = 112;
function activeSocialReferences(life: Life) {
  const social = life.social;
  return new Set([
    ...social.romances.filter(({ ended }) => ended === null).map(({ person }) => person),
    ...legalCaregivers(life),
    ...Object.values(social.custody ?? {}).map(({ other }) => other),
    ...Object.values(social.local?.memberships ?? {}).filter(({ active }) => active).flatMap(({ members }) => members),
    ...Object.values(social.parents).flat(),
    ...Object.keys(social.children),
    ...(social.jointTitles?.map(({ partner }) => partner) ?? []),
    ...(social.unions?.filter(({ ended }) => !ended).flatMap(({ people }) => people) ?? []),
    ...life.illnesses.filter(({ status }) => status !== 'remission').map(({ patient }) => patient),
    ...(life.livingLaw?.npcCases.filter(({ stage, custody, fine }) => stage !== 'resolved' || custody && !custody.exit ||
      fine && fine.paid < fine.due).map(({ person }) => person) ?? []),
    ...(life.livingLaw?.civil.filter(({ stage, result, payments }) => stage !== 'closed' ||
      (result?.award ?? 0) > payments.reduce((paid, payment) => paid + payment.amount, 0)).map(({ person }) => person) ?? []),
    ...Object.values(life.livingLaw?.childPlacement ?? {}),
    ...Object.values(activePrison(life)?.childCare ?? {}),
    ...Object.values(activePrison(life)?.petCare ?? {}),
    ...petRecords(life).filter(({ status }) => status === 'owned').map((pet) => petOwner(pet)),
    social.pendingPerson, social.pendingGuest, social.household?.spouse, life.livingLaw?.minorCare,
  ]);
}

function protectedContact(life: Life, person: Contact, references: ReturnType<typeof activeSocialReferences>) {
  const profile = life.social.profiles[person.id];
  const state = life.social.relationships[person.id];
  const kin = familyRelation(life, person.id);
  return references.has(person.id) || !!kin && kin !== 'former-step-parent' && kin !== 'former-step-sibling' || !!profile?.localPartner ||
    !!profile?.commitments || !!profile?.familyStudies || !!profile?.educationOffer ||
    ('employerId' in person && isCurrentCoworker(life, person)) || ('stage' in person && isCurrentClassContact(life, person)) ||
    state?.promise?.status === 'pending' || !!state?.conflicts.some(({ state }) => state !== 'resolved') ||
    ('friend' in person && person.friend && ['best', 'close', 'friend'].includes(friendshipStage(life, person)));
}

export function npcArchiveIssue(life: Life, person: Contact, restoring: boolean) {
  if (restoring) {
    const archived = familyArchiveIds(life);
    if (archived.has(person.id) && life.social.people.length - archived.size + (life.social.pregnancies?.length ?? 0) >= newPeopleLimit) {
      return 'Your active social circle is full.';
    }
  } else if (protectedContact(life, person, activeSocialReferences(life))) return 'This contact is still active in your life.';
  return null;
}

export function familyArchiveIds(life: Life) {
  const active = new Set(life.social.unions?.filter(({ ended }) => !ended).flatMap(({ people }) => people));
  const former = new Set(life.social.unions?.filter(({ ended }) => !!ended).flatMap(({ people }) => people));
  const references = activeSocialReferences(life);
  return new Set(life.social.people.filter((person) => {
    const generatedPartner = person.id.startsWith('npc-family-partner-') || person.id.startsWith('npc-step-parent-');
    return !person.alive || !protectedContact(life, person, references) &&
      (life.social.relationships[person.id]?.archived || generatedPartner && former.has(person.id) && !active.has(person.id));
  }).map(({ id }) => id));
}

export function archiveInactiveNpcs(life: Life) {
  const references = activeSocialReferences(life);
  for (const person of life.social.people) {
    if (!person.alive || person.role !== 'Acquaintance' || protectedContact(life, person, references) ||
      life.social.relationships[person.id]?.archived || relationshipIdleYears(life, person) < 10) continue;
    stateFor(life, person.id).archived = true;
  }
}
export function hasPeopleRoom(life: Life, count = 1, reserved = life.social.pregnancies?.length ?? 0) {
  if (life.social.people.length + count + reserved <= newPeopleLimit) return true;
  return life.social.people.length + count + reserved <= storedPeopleLimit &&
    life.social.people.length - familyArchiveIds(life).size + count + reserved <= newPeopleLimit;
}
export function communicationCapacity(life: Life) {
  if (!hasPeopleRoom(life)) return false;
  const archived = familyArchiveIds(life);
  return life.social.people.filter(({ role, id }) =>
    role === 'Acquaintance' && !id.startsWith('npc-family-partner-') && !archived.has(id)).length < newPeopleLimit - 8;
}
export const interests = ['reading', 'cooking', 'hiking', 'music', 'sketching', 'chess', 'gardening', 'photography'] as const;
const savings = { 'working-class': 15500, 'middle-income': 41500, affluent: 82000 };

export function allContacts(life: Life): Contact[] {
  return [...life.family, ...life.schoolContacts, ...(life.career?.contacts ?? []), ...(life.communityFriends ?? []), ...(life.social?.people ?? [])];
}

export function npcTiers(life: Life, contacts = allContacts(life)) {
  const obligations = new Set([
    ...Object.values(life.social.custody ?? {}).map(({ other }) => other),
    ...Object.values(life.livingLaw?.childPlacement ?? {}),
    ...Object.values(activePrison(life)?.childCare ?? {}),
    life.livingLaw?.minorCare,
  ]);
  const active = new Set(life.social.romances.filter(({ ended }) => ended === null).map(({ person }) => person));
  const recentFormer = new Set(life.social.romances.filter(({ ended }) => ended !== null && life.year - ended <= 8).map(({ person }) => person));
  const dependents = new Set(life.social.people.filter((person) => person.alive && person.age < 18 && life.social.children[person.id]).map(({ id }) => id));
  const shared = new Set(Object.values(life.social.local?.memberships ?? {}).filter(({ active }) => active).flatMap(({ members }) => members));
  return [...new Map(contacts.map((person) => [person.id, person])).values()].filter(({ alive }) => alive).map((person) => {
    const { id } = person;
    const state = life.social.relationships[id];
    const profile = npcProfile(life, person);
    const stage = 'friend' in person && person.friend ? friendshipStage(life, person) : 'acquaintance';
    const kin = familyRelation(life, id);
    const core = active.has(id) || dependents.has(id) || obligations.has(id) || profile.commitments > 0 ||
      kin === 'parent' || kin === 'step-parent' ||
      stage === 'best' || (state?.perspective?.npc ?? 0) >= 86 && life.year - (state?.contact?.success ?? profile.lastInteraction) <= 3;
    const recent = state?.contact?.success ?? profile.lastInteraction;
    const relevant = kin || stage === 'close' || stage === 'friend' || stage === 'casual' || shared.has(id) || recentFormer.has(id) ||
      !!profile.familyStudies || ('stage' in person && isCurrentClassContact(life, person)) ||
      ('employerId' in person && isCurrentCoworker(life, person)) ||
      (id.startsWith('npc-venue-neighborhood-') && person.city === life.character.city) ||
      (life.year - recent <= 2 && (state?.contact?.success !== undefined || state?.conflicts.some(({ state, severity }) => state !== 'resolved' && severity >= 45)));
    const tier = core ? 1 : state?.archived ? 3 : relevant ? 2 : 3;
    return { person, tier, profile } as const;
  });
}

function detailedNpcs(life: Life, schedule: ReturnType<typeof npcTiers>) {
  const groups = [1, 2, 3].map((tier) => schedule.filter(({ person, tier: current }) =>
    current === tier && !activeNpcCustody(life, person.id) && (tier === 1 || !life.social.relationships[person.id]?.archived)).sort((a, b) => {
    const last = (a.profile.progression?.detailed ?? a.profile.met - 1) - (b.profile.progression?.detailed ?? b.profile.met - 1);
    return last || a.person.id.localeCompare(b.person.id);
  }));
  const reserved = [npcAnnualLimit - 7, 4, 3];
  const selected = groups.flatMap((group, index) => group.splice(0, reserved[index]!));
  for (const group of groups) selected.push(...group.slice(0, npcAnnualLimit - selected.length));
  return new Set(selected.map(({ person }) => person.id));
}

export function newSocial(life: Pick<Life, 'family'>): SocialState {
  return { people: [], profiles: {}, parents: { self: life.family.map(({ id }) => id) }, children: {}, romances: [], relationships: {}, pendingPerson: null };
}

export function npcRandom(life: Pick<Life, 'seed'>, key: string, year = 0) {
  let seed = life.seed ^ Math.imul(year, 0x9e3779b9);
  for (const letter of key) seed = Math.imul(seed ^ letter.charCodeAt(0), 16777619);
  return seededRandom(seed);
}

export function isParent(life: Life, id: string) {
  return life.social.parents.self?.includes(id) ?? false;
}

export function isFamily(life: Life, id: string) {
  return !!familyRelation(life, id) || life.social.romances.some((entry) => entry.person === id && entry.status === 'married');
}

export function npcProfile(life: Life, person: Contact): NpcProfile {
  return Object.hasOwn(life.social.profiles, person.id) ? life.social.profiles[person.id]! : initialNpcProfile(life, person);
}

export function initialNpcProfile(life: Life, person: Contact): NpcProfile {
  const random = npcRandom(life, person.id);
  const traitsForPerson = Object.fromEntries(traits.map((trait) => [trait, random.integer(18, 92)])) as Traits;
  const parent = isParent(life, person.id);
  const teacher = person.role === 'Teacher' || person.role === 'Professor';
  const work = 'employerId' in person;
  const schoolRules = policyForCity(person.city).education;
  const adult = person.age >= schoolGraduationAge(schoolRules) || parent || teacher || work;
  const educated = ('stage' in person && person.graduationAge !== undefined && person.age >= person.graduationAge);
  const education = person.age < schoolRules.entry ? 'Early childhood' : !adult ? 'School' : teacher ? 'Postgraduate' :
    educated && person.stage === 'undergraduate' ? 'Undergraduate' : educated && person.stage === 'postgraduate' ? 'Postgraduate' :
      educated && person.stage === 'vocational' ? 'Vocational' : 'High school';
  const status = !adult ? 'student' : parent || teacher || work ? 'employed' : 'seeking';
  const entry = schoolStartAges(schoolRules);
  const knownAge = parent ? 0 : Math.min(life.character.age, 'stage' in person && person.stage === 'primary' ? entry.primary :
    'stage' in person && person.stage === 'secondary' ? entry.secondary : 'stage' in person && person.stage === 'high' ? entry.high : life.character.age);
  const met = life.character.birthYear + knownAge;
  const hobby = random.pick(interests);
  const extraHobby = random.pick(interests.filter((item) => item !== hobby) as [string, ...string[]]);
  const preferences = random.next() < .33 ? [...genders] : [...new Set([random.pick(genders), random.pick(genders)])];
  return {
    traits: traitsForPerson, interests: [hobby, extraHobby],
    preferences: life.character.gender === 'nonbinary' ? preferences : activeGenderPreferences(preferences),
    education, status, job: null, experience: 0,
    income: status === 'employed' ? indexedCents(parent ? 36000 + Math.floor(savings[life.character.background] * .5) : 53000,
      residentEarningsFactor(worldForCity(life, person.city), person.city)) : 0,
    savings: parent ? savings[life.character.background] + Math.min(24, Math.max(0, person.age - 39)) * 520 : adult ? random.integer(1500, 18500) : 0,
    expenses: adult ? 36000 : 0, commitments: 0,
    born: parent ? Math.min(life.character.birthYear - 18, life.year - person.age) : life.year - person.age,
    met, friendsSince: 'friend' in person && person.friend ? met : null, lastInteraction: life.year, formerFriend: false,
    memories: [], conflicts: 0, localPartner: null,
  };
}

export function ensureNpc(life: Life, person: Contact) {
  return life.social.profiles[person.id] ??= npcProfile(life, person);
}

export function syncNpcs(life: Life) {
  for (const person of allContacts(life)) {
    Object.assign(person, residenceLocation(person.city));
    ensureNpc(life, person);
  }
}

export function cloneSocial(social: SocialState): SocialState {
  return {
    ...social, people: social.people.map((person) => ({ ...person, bond: { ...person.bond } })),
    ...(social.local ? { local: {
      neighborhoods: Object.fromEntries(Object.entries(social.local.neighborhoods).map(([id, entry]) =>
        [id, { rotations: { ...entry.rotations } }])),
      memberships: Object.fromEntries(Object.entries(social.local.memberships).map(([id, entry]) =>
        [id, { ...entry, members: [...entry.members], history: [...entry.history] }])),
      reading: [...social.local.reading],
    } } : {}),
    ...(social.graph ? { graph: social.graph.map((entry) => ({ ...entry, memories: [...entry.memories] })) } : {}),
    ...(social.unions ? { unions: social.unions.map((entry) => ({ ...entry })) } : {}),
    ...(social.household ? { household: { ...social.household, savings: { ...social.household.savings } } } : {}),
    ...(social.custody ? { custody: { ...social.custody } } : {}),
    profiles: Object.fromEntries(Object.entries(social.profiles).map(([id, profile]) => [id, { ...profile, memories: [...profile.memories] }])),
    parents: { ...social.parents }, children: Object.fromEntries(Object.entries(social.children).map(([id, child]) => [id, { ...child }])),
    romances: social.romances.map((entry) => ({
      ...entry,
      history: [...entry.history],
      ...(entry.prenup ? { prenup: { ...entry.prenup } } : {}),
    })),
    ...(social.alimony ? { alimony: social.alimony.map((item) => ({ ...item })) } : {}),
    ...(social.pendingDivorce ? { pendingDivorce: { ...social.pendingDivorce } } : {}),
    relationships: Object.fromEntries(Object.entries(social.relationships).map(([id, state]) => [id, {
      ...state, conflicts: state.conflicts.map((entry) => ({ ...entry, ...(entry.breach ?
        { breach: { ...entry.breach, evidence: [...entry.breach.evidence] } } : {}) })), memories: [...state.memories],
      milestones: { ...state.milestones }, ...(state.promise ? { promise: { ...state.promise } } : {}),
    }])),
  };
}

export function recordedBiologicalParents(life: Life, ids: readonly string[]): GeneticParent[] {
  const contacts = allContacts(life);
  return ids.flatMap((id) => {
    const person = id === 'self' ? life.character : contacts.find((entry) => entry.id === id);
    return person ? [{ id, genetics: person.genetics }] : [];
  });
}

export function makeNpc(life: Life, id: string, age: number, role: SocialPerson['role'], name?: string,
  options?: { gender?: Gender; legacyAppearance?: boolean; biologicalParents?: readonly GeneticParent[]; city?: City }): SocialPerson {
  const random = npcRandom(life, id);
  const gender = random.pick(genders);
  const city = options?.city ?? life.character.city;
  const regionalName = !name && countryOf(city) !== 'veyra';
  if (regionalName) {
    random.next();
    random.next();
  }
  // Keep the name stream stable for people reconstructed from older pending encounters.
  const identity = name ? { name, gender: options?.gender ?? contactGender(life.seed, id, name, role) } :
    npcNamePicker(life, false, city)(regionalName ? npcRandom(life, `${id}:cultural-name`) : random, options?.gender ?? gender);
  const anatomy = activeGender(life.seed, id, identity.gender);
  const inherited = !options?.legacyAppearance && options?.biologicalParents &&
    inheritPhysicalTraits(life.seed, id, options.biologicalParents, anatomy);
  const appearance = options?.legacyAppearance ? generateAppearance(life.seed, id) :
    generateNpcAppearanceV2(life.seed, id, { age, gender: anatomy }, inherited ? inherited.physical : undefined);
  const genetics = options?.legacyAppearance ? undefined : inherited ? inherited.genetics : founderGenetics(appearance);
  return { id, role, ...identity, gender: anatomy, appearance, ...(genetics && { genetics }), friend: false, age,
    ...residenceLocation(city), ...birthLocation(city), alive: true, health: random.integer(75, 96), occupation: age < 6 ? 'At home' : age < 18 ? 'Student' : 'Job seeker',
    bond: { affection: role === 'Acquaintance' ? 40 : 73, trust: role === 'Acquaintance' ? 35 : 73,
      familiarity: 20, compatibility: random.integer(48, 88), respect: 48, resentment: 0 } };
}

export function remember(life: Life, person: Contact, text: string, conflict = false) {
  const profile = ensureNpc(life, person);
  if (profile.memories.some((memory) => memory.year === life.year && memory.text === text)) return;
  profile.memories = [...profile.memories.slice(-11), { year: life.year, text }];
  if (conflict) profile.conflicts++;
}

export function ageNewPeople(life: Life, maxAge: number, aged = new Set<string>()) {
  for (const person of life.social.people) {
    if (!person.alive || aged.has(person.id)) continue;
    aged.add(person.id);
    person.age++;
    const decay = npcAnnualHealthDecay(person.age);
    if (decay > 0) person.health = clamp(person.health - decay);
    if (shouldNpcDieNaturally(life, person, maxAge)) {
      recordContactDeath(life, person, person.health === 0 ? 'Declining health' : 'Natural causes', isFamily(life, person.id) ? 'family' : 'community');
    }
    progressNpcAppearanceAtBoundary(life.seed, person, person.age - 1);
    const child = life.social.children[person.id];
    if (child && person.alive && person.age <= 18) {
      const profile = ensureNpc(life, person);
      child.wellbeing = clamp(child.wellbeing + (person.health < 45 ? -2 : 1));
      const schoolAge = person.age >= policyForCity(person.city).education.entry;
      const learning = schoolAge ? 2 + Number(profile.traits.discipline >= 60) : 1;
      child.learning = clamp(child.learning + Math.max(0, learning - Number(person.health < 45) - Number(child.learning >= 85)));
      child.confidence = clamp(child.confidence + Math.max(0, 1 + Number(profile.traits.confidence >= 55 && child.wellbeing >= 50) -
        Number(child.confidence >= 85)));
    }
  }
}

export function closeChildDependency(life: Life, household: HouseholdFinancialContext) {
  for (const [id, child] of Object.entries(life.social.children)) {
    const person = findContact(life, id);
    if (!person || person.alive && person.age < 18) continue;
    if (person.alive && child.atHome === undefined) child.atHome = person.city === life.character.city &&
      (household.children.find((entry) => entry.id === id)?.atHome ?? childStaysWithPlayer(life, id));
    if (!child.supportEnded) {
      child.supportEnded = true;
      if (person.alive && person.age === 18 && hasMetPlayer(life, id) &&
        (child.atHome || !communicationEnded(life, id) && relationshipIdleYears(life, person) <= 4)) {
        record(life, 'family', `${person.name} turned 18 this year.`);
      }
      for (const parent of life.social.parents[id] ?? []) {
        const profile = life.social.profiles[parent];
        if (profile) profile.commitments = Math.max(0, profile.commitments - 2000);
      }
    }
    if (life.social.custody) delete life.social.custody[id];
  }
}

function elapsedNpcFinances(life: Life, person: Contact, profile: NpcProfile, world: WorldState, detailed: boolean,
  previousMarket: (city: City) => WorldState, household: HouseholdFinancialContext, custody?: NonNullable<ReturnType<typeof activeNpcCustody>>) {
  const city = custody?.city ?? person.city;
  const policy = policyForCity(city);
  const country = countryOf(city);
  const child = life.social.children[person.id];
  const dependents = household.children.filter(({ parents }) => parents.includes(person.id));
  const permit = migrantResidence(life, person);
  const workAllowed = !custody && (permit?.expiry === undefined || permit.expiry > life.year - 1);
  const regularWages = workAllowed && profile.status === 'employed' ? profile.income : 0;
  const random = npcRandom(life, `school-employment:${person.id}`, life.year);
  let job = regularWages && profile.job ? jobById.get(profile.job) : undefined;
  let wages = regularWages;
  if (workAllowed && detailed && country !== 'veyra' && profile.status === 'student' && profile.education === 'School' &&
    person.age >= policy.employment.partTimeAge && person.health >= 50 && random.next() < profile.traits.ambition / 225) {
    const available = jobs.filter((candidate) => candidate.type === 'part-time' && npcCanTakeJob(life, person, profile, candidate) &&
      employersForJob(candidate.id).some((employer) => employer.city === city && (world.employers[employer.id]?.demand ?? 0) >= 27));
    job = available[random.integer(0, Math.max(0, available.length - 1))];
    if (job) {
      const hours = Math.min(job.hours, workHourLimit(job, city, person.age, true));
      wages = indexedCents(job.salary[0] * hours / job.hours, residentEarningsFactor(world, city));
      if (wages > 0) remember(life, person, `Worked part-time as ${job.title} alongside school over the past year.`);
    }
  }
  // Paid part-time employment over this period is half a year of experience. One-off paid activities do not come through this path.
  if (wages > 0 && job) {
    const halves = job.type === 'part-time' ? 1 : 2;
    creditExperienceHalves(profile, job.industry, halves);
    const jobSkills = { ...profile.jobSkills };
    for (const skill of jobCompetencies(job)) jobSkills[skill] = Math.min(100, (jobSkills[skill] ?? 0) + (halves === 1 ? 1 : 3));
    profile.jobSkills = jobSkills;
  } else if (regularWages > 0) profile.experience++;
  const pension = profile.status === 'retired' ? npcPensionIncome({ ...person, city }, profile,
    national(world).priceIndex, life, previousMarket) : 0;
  const { tax, employee } = nationalIncomeDeductions(policy, { earnings: wages, pension, rent: 0, investment: 0 });
  const contribution = wages && person.age >= 18 ? employeePensionContribution(wages, policy.pension) : 0;
  if (person.age >= 18) creditNpcPension(profile, country, wages, contribution, 1);
  const expenses = custody ? 900 : household.contribution?.spouse === person.id ? 7000 : profile.status === 'retired' ? 22000 :
    child && (person.age < 18 ? household.children.some(({ id, atHome }) => id === person.id && atHome) :
      child.atHome && person.city === life.character.city) ? 10500 :
      profile.familyStudies ? 15500 : 36000;
  const covered = custody ? dependents.length * 2000 : coveredChildCommitments(life, person.id, household);
  const commitments = Math.max(0, profile.commitments - covered);
  const atSchool = profile.education === 'Early childhood' || profile.education === 'School' ||
    'stage' in person && person.role === 'Student' && !profile.educationProgram && !profile.familyStudies;
  const essentials = !custody && profile.status !== 'employed' && atSchool ? 0 : localExpense(world, city, expenses);
  const net = wages + pension - tax - employee - contribution - essentials - commitments;
  profile.savings = Math.max(0, profile.savings + Math.min(Number.MAX_SAFE_INTEGER - profile.savings, net));
  profile.expenses = essentials;
  return { regularWages, gross: wages + pension, availableSavings: profile.savings, commitments: profile.commitments,
    ...(custody && { custodyPensionAfterTax: Math.max(0, pension - tax) }) };
}

export function settleNpcYear(life: Life, elapsedWorld: WorldState, previousWorlds: NonNullable<Life['international']>['archivedWorlds'],
  household: HouseholdFinancialContext, alreadyAged = false) {
  const schedule = npcTiers(life);
  const detailed = detailedNpcs(life, schedule);
  const previousMarkets = new Map(Object.entries(previousWorlds ?? {}));
  previousMarkets.set(countryOf(life.character.city), elapsedWorld);
  const previousMarket = (city: City) => {
    const region = countryOf(city);
    const stored = previousMarkets.get(region);
    if (stored) return stored;
    const market = unvisitedMarket(life, region, life.year - 1);
    previousMarkets.set(region, market);
    return market;
  };
  const income = new Map<string, NpcPeriodIncome & { regularWages: number }>();
  for (const { person } of schedule) {
    const profile = ensureNpc(life, person);
    if (profile.progression?.year === life.year) continue;
    const custody = activeNpcCustody(life, person.id);
    const world = previousMarket(custody?.city ?? person.city);
    const elapsedPerson = alreadyAged ? { ...person, age: Math.max(0, person.age - 1) } : person;
    income.set(person.id, elapsedNpcFinances(life, elapsedPerson, profile, world, detailed.has(person.id), previousMarket, household, custody));
  }
  return { income, detailed };
}

export function advanceNpcLives(life: Life, elapsed: WorldState | ReturnType<typeof settleNpcYear> = life.world,
  previousWorlds = life.international?.archivedWorlds ?? {}) {
  const period = 'income' in elapsed ? elapsed : settleNpcYear(life, elapsed, previousWorlds, householdFinancialContext(life), true);
  for (const profile of Object.values(life.social.profiles)) {
    if (profile.educationOffer && profile.educationOffer.year < life.year) delete profile.educationOffer;
  }
  const contacts = allContacts(life);
  const byId = new Map(contacts.map((person) => [person.id, person]));
  for (const { person, ended } of life.social.romances) {
    const contact = byId.get(person);
    if (ended === null && contact && !contact.alive) closeNpcRomanceOnDeath(life, contact, npcProfile(life, contact).born + contact.age);
  }
  const partners = new Set(life.social.romances.filter(({ ended }) => ended === null).map(({ person }) => person));
  const schedule = npcTiers(life, contacts);
  const important = schedule.filter(({ tier }) => tier < 3).map(({ person }) => person);
  const minorChildren = dependentChildren(life);
  let updates = 0;
  for (const { person, tier } of schedule) {
    const profile = ensureNpc(life, person);
    const previous = profile.progression;
    if (previous?.year === life.year) continue;
    const detailed = period.detailed.has(person.id);
    profile.progression = { year: life.year, tier, updates: (previous?.updates ?? 0) + Number(detailed),
      ...(detailed ? { detailed: life.year } : previous?.detailed !== undefined ? { detailed: previous.detailed } : {}) };
    const custody = activeNpcCustody(life, person.id);
    const elapsed = period.income.get(person.id);
    if (custody) {
      profile.income = profile.status === 'retired' ? npcPensionIncome({ ...person, city: custody.city }, profile,
        national(worldForCity(life, custody.city)).priceIndex, life) : 0;
      person.occupation = custody.known === undefined ? 'Away' : 'In custody';
      continue;
    }
    const residence = migrantResidence(life, person);
    const random = npcRandom(life, person.id, life.year);
    const family = isFamily(life, person.id);
    const reportToPlayer = hasMetPlayer(life, person.id) && !communicationEnded(life, person.id) && (partners.has(person.id) ||
      (family && (tier === 1 || relationshipIdleYears(life, person) <= 5)) ||
      ('friend' in person && person.friend && relationshipIdleYears(life, person) <= 4));
    const report = (variants: [string, string]) => {
      if (!reportToPlayer || updates >= 2) return;
      record(life, family ? 'family' : 'community', npcRandom(life, `npc-news:${person.id}:${variants[0]}`, life.year).pick(variants));
      updates++;
    };
    const policy = policyForCity(person.city);
    const region = countryOf(person.city);
    const sameCountry = region === countryOf(life.character.city);
    const localWorld = worldForCity(life, person.city);
    const school = policy.education;
    const expectedGraduation = schoolGraduationAge(school);
    const learning = life.social.children[person.id]?.learning;
    if (person.age === expectedGraduation && profile.education === 'School' && learning !== undefined &&
      learning < school.graduationGrade && !profile.schoolDelay) {
      profile.schoolDelay = 1;
      remember(life, person, 'Repeated the final school year after falling below graduation requirements.');
    }
    const schoolGraduation = expectedGraduation + (profile.schoolDelay ?? 0);
    const graduation = 'stage' in person ? person.graduationAge ?? schoolGraduation : schoolGraduation;
    if (!profile.familyStudies && ((person.age < schoolGraduation && (profile.education === 'Early childhood' || profile.education === 'School')) ||
      ('stage' in person && person.role === 'Student' && person.age < graduation))) {
      if (!profile.educationProgram) profile.education = person.age < school.entry ? 'Early childhood' : 'School';
      if (profile.status !== 'employed') {
        profile.status = 'student';
        person.occupation = person.age < school.entry ? 'At home' : 'Student';
        if (Object.values(schoolStartAges(school)).includes(person.age) && !('stage' in person && person.role === 'Student')) {
          remember(life, person, 'Started a new school stage.');
        }
      }
      advanceNpcResidency(life, person, profile);
      continue;
    }
    const completedSchool = profile.education === 'School' || profile.education === 'Early childhood';
    if (completedSchool) profile.education = 'High school';
    const directRelative = person.role === 'Sibling' || person.role === 'Child' || familyRelation(life, person.id) === 'step-sibling';
    const child = life.social.children[person.id];
    if (completedSchool && person.age >= schoolGraduation && (directRelative || 'stage' in person && isSchoolStage(person.stage))) {
      remember(life, person, 'Finished high school.');
      report([`I heard that ${person.name} had finished high school.`, `I learned that ${person.name} had graduated from high school this year.`]);
    }
    const onStaff = isWorkplaceEmployee(life, person);
    const teaching = 'stage' in person && (person.role === 'Teacher' || person.role === 'Professor') && isCurrentClassContact(life, person);
    advanceNpcResidency(life, person, profile);
    const current = profile.job ? jobById.get(profile.job) : undefined;
    const employerId = onStaff ? workplaceEmployer(life, person) : profile.currentEmployerId;
    const employer = employerId ? employerById.get(employerId) : undefined;
    const expired = migrantResidence(life, person)?.status === 'Expired Residency';
    if (onStaff && profile.status === 'retired') closeNpcEmployment(life, person, 'retired');
    else if (profile.status === 'employed' && (expired || current && person.age < jobMinimumAge(current, person.city) ||
      employer && (countryOf(employer.city) !== countryOf(person.city) ||
      current && !workplaceSupportsExistingRole(employer.id, current.id)))) {
      closeNpcEmployment(life, person, 'resigned');
      remember(life, person, 'Left their job when they could no longer work at that location.');
    }
    const unavailable = life.illnesses.some((condition) => condition.patient === person.id && inpatient(condition));
    const education = advanceNpcEducation(life, person, profile, graduation, detailed && !onStaff && !teaching && !expired && !unavailable);
    if (education?.graduated) report([`I learned that ${person.name} had completed ${education.graduated.title}.`,
      `I heard that ${person.name} graduated from ${education.graduated.title} this year.`]);
    if (education?.studying) {
      advanceNpcProfession(life, person, profile, 0, false);
      continue;
    }
    if (profile.status === 'student') {
      profile.status = 'seeking';
      person.occupation = education?.graduated || completedSchool ? 'Graduate' : 'Job Seeker';
    }
    advanceNpcProfession(life, person, profile, elapsed?.regularWages ? 1 : 0, detailed && !unavailable);
    const market = localWorld.cities[person.city];
    const economy = national(localWorld);
    if (profile.status !== 'retired' && npcRetirementReady(person, profile, !!current?.physical,
      () => npcRandom(life, `npc-retirement:${person.id}`, life.year).next())) {
      closeNpcEmployment(life, person, 'retired');
      remember(life, person, 'Retired.');
      report([`I heard that ${person.name} had retired.`, `I learned that ${person.name} entered retirement this year.`]);
    } else if (!onStaff && !teaching && detailed && profile.status !== 'retired' && person.age >= graduation) {
      const current = profile.job ? jobById.get(profile.job) : undefined;
      const company = profile.currentEmployerId ? localWorld.employers[profile.currentEmployerId] : undefined;
      const demand = current ? market.industryDemand?.[current.industry] ?? localWorld.industries[current.industry].demand : company?.demand ?? market.jobs;
      const downturn = economy.regime === 'crisis' || economy.regime === 'recession';
      const lostJob = profile.status === 'employed' && downturn && demand < 44 && random.next() < (45 - demand) / 210;
      if (lostJob) {
        closeNpcEmployment(life, person, 'redundant');
        remember(life, person, 'Lost their job during the downturn.');
        report([`I heard that ${person.name} had lost their job during the downturn.`,
          `I learned that ${person.name} was looking for work after a layoff.`]);
      }
      const qualifies = (job: typeof jobs[number]) => npcCanTakeJob(life, person, profile, job);
      const fits = (job: typeof jobs[number]) => !expired && qualifies(job) && !npcNeedsRecognition(life, person, profile, job);
      const existingEmployer = profile.currentEmployerId;
      const promoted = profile.status === 'employed' && current && existingEmployer &&
        random.next() < (profile.traits.ambition + profile.traits.discipline) / 900 * (demand / 55)
        ? current.promotions.map((id) => jobById.get(id)!).find((job) => fits(job) &&
          workplaceOffersPromotion(existingEmployer, current.id, job.id) && leadershipAvailable(life, existingEmployer, job, person.id)) : undefined;
      const canChange = profile.status === 'seeking' ? !lostJob && random.next() < Math.max(.18, Math.min(.82, .65 + (market.jobs - 53) / 105)) :
        !current || random.next() < profile.traits.riskTolerance / 1800;
      const hiringCompanies = (jobId: string) => employersForJob(jobId).filter((employer) =>
        employer.city === person.city && (localWorld.employers[employer.id]?.demand ?? 0) >= 27 &&
        leadershipAvailable(life, employer.id, jobById.get(jobId)!, person.id));
      if (residence && !expired && profile.status === 'seeking') {
        considerNpcRecognition(life, person, profile, jobs.filter((job) =>
          !!professionForJob(job.id) && qualifies(job) && hiringCompanies(job.id).length > 0));
      }
      const options = promoted || !canChange ? [] : jobs.filter((job) => fits(job) &&
        (market.industryDemand?.[job.industry] ?? localWorld.industries[job.industry].demand) >= 27 &&
        hiringCompanies(job.id).length > 0);
      const next = promoted ?? options[random.integer(0, Math.max(0, options.length - 1))];
      if (next && next.id !== profile.job) {
        const wasEmployed = profile.status === 'employed';
        const specialty = profile.professionalSpecialty;
        if (wasEmployed) closeNpcEmployment(life, person, promoted ? 'promotion' : 'changed jobs');
        profile.job = next.id;
        profile.status = 'employed';
        const companyId = (promoted && existingEmployer) || hiringCompanies(next.id)[0]?.id;
        if (companyId) profile.currentEmployerId = companyId;
        else delete profile.currentEmployerId;
        if ('employerId' in person && companyId) {
          person.department = next.industry;
          person.role = next.leadership ?? 'Co-worker';
          person.positionStartedYear = life.year;
        }
        if (specialty) profile.professionalSpecialty = specialty;
        profile.income = npcSpecialtyPay(life, profile, next, companyId ?? '', person.city);
        person.occupation = next.title;
        if (promoted) profile.promotionYear = life.year;
        remember(life, person, promoted ? `Was promoted to ${next.title}.` : `Started working as ${next.title}.`);
        if (promoted) report([`I heard that ${person.name} had been promoted to ${next.title}.`,
          `I learned that ${person.name} had moved up to ${next.title}.`]);
        else if (!wasEmployed) report([`I heard that ${person.name} had started working as ${next.title}.`,
          `I learned that ${person.name} took a job as ${next.title}.`]);
      } else if (profile.status === 'seeking' && person.age > graduation + 2) person.occupation = 'Job Seeker';
    }
    if (profile.status === 'retired') profile.income = npcPensionIncome(person, profile, economy.priceIndex, life);
    if (detailed && tier < 3) progressNpcStyle(life, person, profile);
    const linked = profile.localPartner ? byId.get(profile.localPartner) : undefined;
    if (linked && !linked.alive) profile.localPartner = null;
    const dependent = life.social.parents[person.id]?.includes('self') && person.age < 18;
    const union = activeNpcUnion(life, person.id);
    const separated = union?.separation && union.separation.resumed === undefined;
    const coparent = Object.values(life.social.custody ?? {}).some(({ other }) => other === person.id);
    if (!onStaff && detailed && !unavailable && (!family || directRelative && !dependent || coparent || separated) && !partners.has(person.id) &&
      person.age >= 18 && !(child && !child.supportEnded && person.age === 18)) {
      const previous = person.city;
      const movingHome = sameCountry && child && child.atHome !== true && !union && profile.status !== 'retired' &&
        (profile.status === 'seeking' || person.health < 50) && profile.savings < 3200 && person.bond.trust >= 60 && random.next() < .16;
      if (movingHome) {
        Object.assign(person, residenceLocation(life.character.city));
        child.atHome = true;
      } else if (child?.atHome && (union && !separated || (profile.status === 'employed' && profile.savings >= 9000 &&
        random.next() < .1 + child.confidence / 625))) {
        const sharedBefore = child.atHome === true && person.city === life.character.city;
        child.atHome = false;
        remember(life, person, 'Moved into a place of their own.');
        const childNoun = person.gender === 'woman' ? 'daughter' : person.gender === 'man' ? 'son' : 'child';
        report(sharedBefore ? [
          `My ${childNoun}, ${person.name}, moved into a place of their own this year. The house felt a little quieter without them.`,
          `${person.name} packed up and moved into a place of their own in ${person.city}. Having the house quieter took some getting used to.`,
        ] : [
          `I learned that ${person.name} had moved into a place of their own in ${person.city}.`,
          `My ${childNoun}, ${person.name}, settled into a place of their own this year.`,
        ]);
      } else if (!('employerId' in person) && (!union || separated || !linked?.alive) &&
        (!coparent || !minorChildren.some(({ id }) => life.social.parents[id]?.includes(person.id))) &&
        (!child?.atHome || profile.savings >= 9000) && random.next() < (directRelative ? .025 : .012)) {
        const options = countryCities(countryOf(previous));
        Object.assign(person, residenceLocation(options[random.integer(0, options.length - 1)]!));
      }
      if (previous !== person.city) {
        profile.movedFrom = previous;
        if (profile.status === 'employed') {
          const destination = person.city;
          Object.assign(person, residenceLocation(previous));
          resignNpcForRelocation(life, person);
          Object.assign(person, residenceLocation(destination));
        }
        if (child && !movingHome) child.atHome = false;
      }
      if (movingHome) {
        remember(life, person, 'Moved back in with family.');
        report([`${person.name} moved back in with me this year.`, `I had ${person.name} back home with me this year.`]);
      } else if (previous !== person.city) {
        remember(life, person, `Moved from ${previous} to ${person.city}.`);
        report([`I heard that ${person.name} moved to ${person.city}.`, `I learned that ${person.name} had left ${previous} for ${person.city}.`]);
      }
      if (!union && profile.localPartner && random.next() < .08) {
        const other = life.social.profiles[profile.localPartner];
        if (other?.localPartner === person.id) other.localPartner = null;
        profile.localPartner = null;
      } else if (!union && !directRelative && !profile.localPartner && (life.social.unions?.length ?? 0) < npcUnionLimit - 24 &&
        random.next() < profile.traits.sociability / 2200) {
        const other = important.find((candidate) => candidate.id !== person.id && candidate.age >= 18 && candidate.city === person.city && !isFamily(life, candidate.id) &&
          !partners.has(candidate.id) && !activeNpcCustody(life, candidate.id) && !ensureNpc(life, candidate).localPartner &&
          profile.preferences.includes(candidate.gender) && ensureNpc(life, candidate).preferences.includes(person.gender));
        if (other) startNpcUnion(life, person, other);
      }
    }
  }
}
