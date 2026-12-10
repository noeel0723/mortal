import { progressNpcStyle } from './personalStyle.ts';
import { jobs, jobById } from '../data/jobs.ts';
import { employersForJob, workplaceOffersPromotion } from '../data/employers.ts';
import { professionForJob } from '../data/professions.ts';
import { jobCompetencies } from '../data/skillLinks.ts';
import { genders } from '../data/veyra.ts';
import { birthLocation, countryCities, countryOf, residenceLocation } from '../data/geography.ts';
import type { City } from '../data/geography.ts';
import { policyForCity, schoolGraduationAge, schoolStartAges } from '../data/nationalPolicies.ts';
import { nationalIncomeDeductions } from './finance.ts';
import { activeNpcCustody, caregiverAvailable, childPlacement } from './legalStatus.ts';
import { creditNpcPension, employeePensionContribution, npcPensionIncome, npcRetirementReady } from './pension.ts';
import { jobMinimumAge, workHourLimit } from './career.ts';
import { activeGender, activeGenderPreferences, contactGender, generateAppearance } from './appearance.ts';
import { founderGenetics, inheritPhysicalTraits } from './geneticInheritance.ts';
import type { GeneticParent } from './geneticInheritance.ts';
import { generateNpcAppearanceV2, progressNpcAppearanceAtBoundary } from './npcAppearance.ts';
import { recordContactDeath } from './death.ts';
import { recordNotice } from './eventNotices.ts';
import { hasMetPlayer } from './introductions.ts';
import { childStaysWithPlayer, coveredChildCommitments, dependentChildren, hasSharedEssentials, settleHousehold } from './household.ts';
import { clamp, postTransaction } from './journal.ts';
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
import { qualifiedNpc } from './npcQualifications.ts';
import { advanceNpcProfession, npcSpecialtyPay } from './professionalDevelopment.ts';
import { seededRandom } from './random.ts';
import { national } from './world.ts';
import { isCurrentCoworker, isWorkplaceEmployee, leadershipAvailable } from './workplace.ts';
import type { WorldState } from './worldTypes.ts';
import { traits } from './socialTypes.ts';
import type { NpcProfile, SocialPerson, SocialState, Traits } from './socialTypes.ts';
import type { Contact, Gender, Life } from './types.ts';

export const npcAnnualLimit = 18;
export const newPeopleLimit = 36;
export const storedPeopleLimit = 112;
export function familyArchiveIds(life: Life) {
  const active = new Set(life.social.unions?.filter(({ ended }) => !ended).flatMap(({ people }) => people));
  const former = new Set(life.social.unions?.filter(({ ended }) => !!ended).flatMap(({ people }) => people));
  return new Set(life.social.people.filter((person) => {
    const generatedPartner = person.id.startsWith('npc-family-partner-') || person.id.startsWith('npc-step-parent-');
    return (!person.alive && (person.role !== 'Acquaintance' || generatedPartner)) ||
      (generatedPartner && former.has(person.id) && !active.has(person.id));
  }).map(({ id }) => id));
}
export function hasPeopleRoom(life: Life, count = 1, reserved = life.social.pregnancies?.length ?? 0) {
  if (life.social.people.length + count + reserved <= newPeopleLimit) return true;
  return life.social.people.length + count + reserved <= storedPeopleLimit &&
    life.social.people.length - familyArchiveIds(life).size + count + reserved <= newPeopleLimit;
}
export const communicationCapacity = (life: Life) => hasPeopleRoom(life) &&
  life.social.people.filter(({ role, id }) => role === 'Acquaintance' && !id.startsWith('npc-family-partner-')).length < newPeopleLimit - 8;
export const interests = ['reading', 'cooking', 'hiking', 'music', 'sketching', 'chess', 'gardening', 'photography'] as const;
const savings = { 'working-class': 15500, 'middle-income': 41500, affluent: 82000 };

export function allContacts(life: Life): Contact[] {
  return [...life.family, ...life.schoolContacts, ...(life.career?.contacts ?? []), ...(life.communityFriends ?? []), ...(life.social?.people ?? [])];
}

export function npcTiers(life: Life, contacts = allContacts(life)) {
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
    const core = active.has(id) || dependents.has(id) || kin === 'parent' || kin === 'step-parent' ||
      stage === 'best' || (state?.perspective?.npc ?? 0) >= 86 && life.year - (state?.contact?.success ?? profile.lastInteraction) <= 3;
    const recent = state?.contact?.success ?? profile.lastInteraction;
    const relevant = kin || stage === 'close' || stage === 'friend' || stage === 'casual' || shared.has(id) || recentFormer.has(id) ||
      !!profile.familyStudies || ('employerId' in person && isCurrentCoworker(life, person)) ||
      (id.startsWith('npc-venue-neighborhood-') && person.city === life.character.city) ||
      (life.year - recent <= 2 && (state?.contact?.success !== undefined || state?.conflicts.some(({ state, severity }) => state !== 'resolved' && severity >= 45)));
    const tier = state?.archived ? 3 : core ? 1 : relevant ? 2 : 3;
    return { person, tier, profile } as const;
  });
}

function detailedNpcs(life: Life, schedule: ReturnType<typeof npcTiers>) {
  const groups = [1, 2, 3].map((tier) => schedule.filter((entry) => entry.tier === tier).sort((a, b) => {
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
    romances: social.romances.map((entry) => ({ ...entry, history: [...entry.history] })),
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
    if (person.age > 61) person.health = clamp(person.health - 2);
    if (person.age >= maxAge || person.health === 0) {
      recordContactDeath(life, person, person.health === 0 ? 'Declining health' : 'Natural causes', isFamily(life, person.id) ? 'family' : 'community');
    }
    progressNpcAppearanceAtBoundary(life.seed, person, person.age - 1);
    const child = life.social.children[person.id];
    if (child && person.alive && person.age <= 18) {
      const profile = ensureNpc(life, person);
      child.wellbeing = clamp(child.wellbeing + (person.health < 45 ? -2 : 1));
      child.learning = clamp(child.learning + (person.age < 6 ? 2 : profile.traits.discipline >= 60 ? 4 : 3));
      child.confidence = clamp(child.confidence + (profile.traits.confidence >= 55 ? 2 : 1));
    }
  }
}

export function advanceNpcLives(life: Life, elapsedWorld: WorldState = life.world, previousWorlds = life.international?.archivedWorlds) {
  for (const profile of Object.values(life.social.profiles)) {
    if (profile.educationOffer && profile.educationOffer.year < life.year) delete profile.educationOffer;
  }
  const contacts = allContacts(life);
  const byId = new Map(contacts.map((person) => [person.id, person]));
  for (const [id, child] of Object.entries(life.social.children)) {
    const person = byId.get(id);
    if (child.supportEnded || (person?.alive && person.age <= 18)) continue;
    child.supportEnded = true;
    for (const parent of life.social.parents[id] ?? []) {
      const profile = life.social.profiles[parent];
      if (profile) profile.commitments = Math.max(0, profile.commitments - 2000);
    }
  }
  const partners = new Set(life.social.romances.filter(({ ended }) => ended === null).map(({ person }) => person));
  const schedule = npcTiers(life, contacts);
  const selected = detailedNpcs(life, schedule);
  const important = schedule.filter(({ tier }) => tier < 3).map(({ person }) => person);
  const minorChildren = dependentChildren(life);
  let updates = 0;
  for (const { person, tier } of schedule) {
    const profile = ensureNpc(life, person);
    const previous = profile.progression;
    if (previous?.year === life.year) continue;
    const custody = activeNpcCustody(life, person.id);
    if (custody) {
      const city = custody.city;
      const region = countryOf(city);
      const market = region === countryOf(life.character.city) ? elapsedWorld :
        previousWorlds?.[region] ?? unvisitedMarket(life, region, life.year - 1);
      const pension = profile.status === 'retired' ? npcPensionIncome(person, profile, national(market).priceIndex, life) : 0;
      const { tax, employee } = nationalIncomeDeductions(policyForCity(city), { earnings: 0, rent: 0, investment: 0, pension });
      const essentials = localExpense(market, city, 900);
      const children = minorChildren.filter(({ id }) => life.social.parents[id]?.includes(person.id));
      const commitments = Math.max(0, profile.commitments - children.length * 2000);
      profile.income = pension;
      profile.expenses = essentials;
      const net = pension - tax - employee - essentials - commitments;
      profile.savings = Math.max(0, profile.savings + Math.min(Number.MAX_SAFE_INTEGER - profile.savings, net));
      for (const child of children) {
        const amount = Math.min(profile.savings, 3600, Math.round(Math.max(0, pension - tax) * .09));
        if (!amount) break;
        const placement = childPlacement(life, child.id);
        const caregiver = findContact(life, placement);
        if (placement === 'family-services') profile.savings -= amount;
        else if (caregiverAvailable(life, caregiver) && caregiver.city === child.city && caregiver.id !== person.id) {
          const payee = ensureNpc(life, caregiver);
          const paid = Math.min(amount, Number.MAX_SAFE_INTEGER - payee.savings);
          payee.savings += paid;
          profile.savings -= paid;
        } else if (childStaysWithPlayer(life, child.id)) {
          profile.savings -= postTransaction(life, `Child support for ${child.name} from ${person.name}`, amount, 'relationships');
        }
      }
      profile.progression = { year: life.year, tier, updates: previous?.updates ?? 0, ...(previous?.detailed !== undefined && { detailed: previous.detailed }) };
      person.occupation = custody.known === undefined ? 'Away' : 'In custody';
      continue;
    }
    const detailed = selected.has(person.id);
    advanceNpcResidency(life, person, profile);
    const residence = migrantResidence(life, person);
    const permitExpired = residence?.status === 'Expired Residency';
    const elapsed = Math.min(3, life.year - (previous?.year ?? life.year - 1));
    if (!detailed && tier === 3 && elapsed < 3 && previous) continue;
    profile.progression = { year: life.year, tier, updates: (previous?.updates ?? 0) + Number(detailed),
      ...(detailed ? { detailed: life.year } : previous?.detailed !== undefined ? { detailed: previous.detailed } : {}) };
    const random = npcRandom(life, person.id, life.year);
    const family = isFamily(life, person.id);
    const reportToPlayer = hasMetPlayer(life, person.id) && (family || partners.has(person.id) || ('friend' in person && person.friend));
    const policy = policyForCity(person.city);
    const region = countryOf(person.city);
    const sameCountry = region === countryOf(life.character.city);
    const localWorld = worldForCity(life, person.city);
    const previousLocalWorld = sameCountry ? elapsedWorld : previousWorlds?.[region] ?? unvisitedMarket(life, region, life.year - 1);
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
    const currentSchool = 'stage' in person && person.role === 'Classmate' && isSchoolStage(person.stage) && isCurrentClassContact(life, person);
    if ((person.age < schoolGraduation && (profile.education === 'Early childhood' || profile.education === 'School')) ||
      ('stage' in person && person.role === 'Student' && person.age < graduation) || currentSchool) {
      if (!profile.educationProgram) profile.education = person.age < school.entry ? 'Early childhood' : 'School';
      if ('friend' in person && (person.role === 'Child' || person.role === 'Sibling')) {
        person.occupation = person.age < school.entry ? 'At home' : 'Student';
        if (Object.values(schoolStartAges(school)).includes(person.age)) remember(life, person, 'Started a new school stage.');
      }
      if (!permitExpired && detailed && countryOf(person.city) !== 'veyra' && profile.education === 'School' &&
        person.age >= policy.employment.partTimeAge && person.health >= 50 && random.next() < profile.traits.ambition / 225) {
        const available = jobs.filter((job) => job.type === 'part-time' && person.age >= jobMinimumAge(job, person.city) &&
          qualifiedNpc(person.age, profile, job) && employersForJob(job.id).some(({ city }) => city === person.city));
        const shift = available[random.integer(0, Math.max(0, available.length - 1))];
        if (shift) {
          const hours = Math.min(shift.hours, workHourLimit(shift, person.city, person.age, true));
          const wages = indexedCents(shift.salary[0] * hours / shift.hours, residentEarningsFactor(previousLocalWorld, person.city));
          const { tax, employee } = nationalIncomeDeductions(policy, { earnings: wages, rent: 0, investment: 0, pension: 0 });
          const contribution = person.age >= 18 ? employeePensionContribution(wages, policy.pension) : 0;
          if (person.age >= 18) creditNpcPension(profile, region, wages, contribution, 1);
          profile.savings = Math.min(20000000, Math.max(0, profile.savings + wages - tax - employee - contribution));
          remember(life, person, `Worked part-time as ${shift.title} alongside school.`);
        }
      }
      continue;
    }
    if (profile.education === 'School' || profile.education === 'Early childhood') profile.education = 'High school';
    if (profile.status === 'employed') {
      const job = profile.job ? jobById.get(profile.job) : undefined;
      profile.experience += elapsed;
      if (job) {
        const experience = profile.industryExperience ?? {};
        profile.industryExperience = { ...experience, [job.industry]: (experience[job.industry] ?? 0) + elapsed };
        const jobSkills = { ...profile.jobSkills };
        for (const skill of jobCompetencies(job)) jobSkills[skill] = Math.min(100, (jobSkills[skill] ?? 0) + elapsed * 3);
        profile.jobSkills = jobSkills;
      }
    }
    if ('stage' in person && person.age === graduation) {
      if (!profile.educationProgram && person.stage === 'undergraduate') profile.education = 'Undergraduate';
      if (!profile.educationProgram && person.stage === 'postgraduate') profile.education = 'Postgraduate';
      if (!profile.educationProgram && person.stage === 'vocational') profile.education = 'Vocational';
    }
    const directRelative = person.role === 'Sibling' || person.role === 'Child' || familyRelation(life, person.id) === 'step-sibling';
    const child = life.social.children[person.id];
    if (child && person.age === 18) child.atHome = person.city === life.character.city && life.social.custody?.[person.id]?.residence !== 'other';
    if (directRelative && person.age === schoolGraduation) {
      if (updates < 2) {
        recordNotice(life, 'family', person.role === 'Sibling' ? 'Sibling Graduation' : 'A Family Graduation', `${person.name} finished high school.`);
        updates++;
      }
    }
    const onStaff = isWorkplaceEmployee(life, person);
    const education = onStaff ? undefined : advanceNpcEducation(life, person, profile, graduation, !permitExpired);
    if (education?.graduated && reportToPlayer && updates < 2) {
      recordNotice(life, family ? 'family' : 'community', 'A Graduation', `${person.name} graduated from ${education.graduated.title}.`);
      updates++;
    }
    if (education?.studying) {
      advanceNpcProfession(life, person, profile, 0, false);
      continue;
    }
    if (profile.status === 'student') {
      profile.status = 'seeking';
      person.occupation = education?.graduated ? 'Graduate' : 'Job Seeker';
    }
    const expenses = hasSharedEssentials(life, person.id) ? 7000 : profile.status === 'retired' ? 22000 : 36000;
    if (profile.status === 'retired' && profile.pension) {
      profile.income = npcPensionIncome(person, profile, national(previousLocalWorld).priceIndex, life);
    }
    const wages = profile.status === 'employed' ? profile.income : 0;
    const { tax, employee } = nationalIncomeDeductions(policy, {
      earnings: wages, pension: profile.status === 'retired' ? profile.income : 0, rent: 0, investment: 0,
    });
    const contribution = wages ? employeePensionContribution(wages, policy.pension) : 0;
    creditNpcPension(profile, region, wages, contribution, elapsed);
    profile.savings = Math.min(20000000, Math.max(0, profile.savings + elapsed * (profile.income - tax - employee - contribution -
      localExpense(previousLocalWorld, person.city, expenses) - Math.max(0, profile.commitments - coveredChildCommitments(life, person.id)))));
    advanceNpcProfession(life, person, profile, elapsed, onStaff || detailed);
    const market = localWorld.cities[person.city];
    const economy = national(localWorld);
    const physicallyDemanding = !!profile.job && !!jobById.get(profile.job)?.attributes.includes('health');
    if (!onStaff && profile.status !== 'retired' && npcRetirementReady(person, profile, physicallyDemanding, () => random.next())) {
      profile.status = 'retired';
      profile.job = null;
      delete profile.currentEmployerId;
      delete profile.professionalSpecialty;
      profile.income = 0;
      person.occupation = 'Retired';
    } else if (!onStaff && detailed && profile.status !== 'retired' && person.age >= graduation + 2) {
      const current = profile.job ? jobById.get(profile.job) : undefined;
      const company = profile.currentEmployerId ? localWorld.employers[profile.currentEmployerId] : undefined;
      const demand = current ? market.industryDemand?.[current.industry] ?? localWorld.industries[current.industry].demand : company?.demand ?? market.jobs;
      const downturn = economy.regime === 'crisis' || economy.regime === 'recession';
      const lostJob = profile.status === 'employed' && downturn && demand < 44 && random.next() < (45 - demand) / 210;
      if (lostJob) {
        profile.status = 'seeking';
        profile.job = null;
        delete profile.currentEmployerId;
        delete profile.professionalSpecialty;
        profile.income = 0;
        person.occupation = 'Job Seeker';
        if (reportToPlayer && updates < 2) {
          recordNotice(life, 'community', 'A Job Lost', `${person.name} lost their job during the downturn and is looking for work.`);
          updates++;
        }
      }
      const qualifies = (job: typeof jobs[number]) => person.age >= jobMinimumAge(job, person.city) && qualifiedNpc(person.age, profile, job);
      const fits = (job: typeof jobs[number]) => !permitExpired && qualifies(job) && !npcNeedsRecognition(life, person, profile, job);
      const existingEmployer = profile.currentEmployerId;
      const promoted = profile.status === 'employed' && current && random.next() < (profile.traits.ambition + profile.traits.discipline) / 900 * (demand / 55)
        ? current.promotions.map((id) => jobById.get(id)!).find((job) => fits(job) && (!existingEmployer || workplaceOffersPromotion(existingEmployer, current.id, job.id))) : undefined;
      const canChange = profile.status === 'seeking' ? !lostJob && random.next() < Math.max(.18, Math.min(.82, .65 + (market.jobs - 53) / 105)) :
        (!current && (person.occupation === 'Employed' || person.occupation === 'Library member')) || random.next() < profile.traits.riskTolerance / 1800;
      const hiringCompanies = (jobId: string) => employersForJob(jobId).filter((employer) =>
        employer.city === person.city && (localWorld.employers[employer.id]?.demand ?? 0) >= 27 &&
        (!('employerId' in person) || leadershipAvailable(life, employer.id, jobById.get(jobId)!, person.id)));
      if (residence && !permitExpired && profile.status === 'seeking') {
        considerNpcRecognition(life, person, profile, jobs.filter((job) =>
          !!professionForJob(job.id) && qualifies(job) && hiringCompanies(job.id).length > 0));
      }
      const options = promoted || !canChange ? [] : jobs.filter((job) => fits(job) &&
        (market.industryDemand?.[job.industry] ?? localWorld.industries[job.industry].demand) >= 27 &&
        hiringCompanies(job.id).length > 0);
      const next = promoted ?? options[random.integer(0, Math.max(0, options.length - 1))];
      if (next && next.id !== profile.job) {
        profile.job = next.id;
        profile.status = 'employed';
        const companyId = (promoted && existingEmployer) || hiringCompanies(next.id)[0]?.id;
        if (companyId && ('employerId' in person || professionForJob(next.id))) profile.currentEmployerId = companyId;
        else delete profile.currentEmployerId;
        if ('employerId' in person && companyId) {
          person.department = next.industry;
          person.role = next.leadership ?? 'Co-worker';
          person.positionStartedYear = life.year;
        }
        profile.income = npcSpecialtyPay(life, profile, next, companyId ?? '', person.city);
        person.occupation = next.title;
        if (promoted) profile.promotionYear = life.year;
        if (reportToPlayer && promoted && updates < 2) {
          recordNotice(life, 'community', 'A Promotion', `${person.name} was promoted to ${next.title}.`);
          updates++;
        }
      } else if (profile.status === 'seeking' && person.age > graduation + 2) person.occupation = 'Job Seeker';
    }
    if (profile.status === 'retired' && profile.pension) profile.income = npcPensionIncome(person, profile, economy.priceIndex, life);
    profile.expenses = localExpense(localWorld, person.city, profile.status === 'retired' ? 22000 : 36000);
    if (detailed && tier < 3) progressNpcStyle(life, person, profile);
    const linked = profile.localPartner ? byId.get(profile.localPartner) : undefined;
    if (linked && !linked.alive) profile.localPartner = null;
    const dependent = life.social.parents[person.id]?.includes('self') && person.age < 18;
    const union = activeNpcUnion(life, person.id);
    const separated = union?.separation && union.separation.resumed === undefined;
    const coparent = Object.values(life.social.custody ?? {}).some(({ other }) => other === person.id);
    if (!onStaff && detailed && (!family || directRelative && !dependent || coparent || separated) && !partners.has(person.id) && person.age >= 18) {
      const previous = person.city;
      const movingHome = sameCountry && child && child.atHome !== true && !union && profile.status === 'seeking' &&
        profile.savings < 3200 && person.bond.trust >= 60 && random.next() < .16;
      if (movingHome) {
        Object.assign(person, residenceLocation(life.character.city));
        child.atHome = true;
      } else if (child?.atHome && (union && !separated || (profile.status === 'employed' && profile.savings >= 9000 &&
        random.next() < .1 + child.confidence / 625))) {
        child.atHome = false;
        remember(life, person, 'Moved into a place of their own.');
        if (updates < 2) {
          recordNotice(life, 'family', 'A Place of Their Own', `${person.name} moved into a place of their own in ${person.city}.`);
          updates++;
        }
      } else if (!('employerId' in person) && (!union || separated || !linked?.alive) && random.next() < (directRelative ? .025 : .012)) {
        const options = countryCities(countryOf(previous));
        Object.assign(person, residenceLocation(options[random.integer(0, options.length - 1)]!));
      }
      if (previous !== person.city) {
        profile.movedFrom = previous;
        if (child && !movingHome) child.atHome = false;
      }
      if ((movingHome || previous !== person.city) && reportToPlayer && updates < 2) {
        recordNotice(life, family ? 'family' : 'community', movingHome ? 'Coming Back Home' : family ? 'A Relative Relocates' : 'A Friend Relocates',
          movingHome ? `${person.name} returned to ${person.city} while looking for work.` : `${person.name} moved to ${person.city}.`);
        updates++;
      }
      if (!union && profile.localPartner && random.next() < .08) {
        const other = life.social.profiles[profile.localPartner];
        if (other?.localPartner === person.id) other.localPartner = null;
        profile.localPartner = null;
      } else if (!union && !directRelative && !profile.localPartner && (life.social.unions?.length ?? 0) < npcUnionLimit - 24 &&
        random.next() < profile.traits.sociability / 2200) {
        const other = important.find((candidate) => candidate.id !== person.id && candidate.age >= 18 && candidate.city === person.city && !isFamily(life, candidate.id) &&
          !partners.has(candidate.id) && !ensureNpc(life, candidate).localPartner &&
          profile.preferences.includes(candidate.gender) && ensureNpc(life, candidate).preferences.includes(person.gender));
        if (other) startNpcUnion(life, person, other);
      }
    }
  }
  for (const entry of life.social.romances) {
    if (entry.ended !== null || byId.get(entry.person)?.alive) continue;
    const person = byId.get(entry.person);
    if (person && entry.status === 'married') settleHousehold(life, person, true);
    entry.status = entry.status === 'interest' || entry.status === 'getting-to-know' ? 'broken-up' : 'widowed';
    entry.ended = life.year;
    entry.history = [...entry.history.slice(-29), { year: life.year, text: 'The relationship ended after their death.' }];
    const state = life.social.relationships[entry.person];
    if (state) state.endedBecause = 'death';
  }
}
