import { jobs, legacyRecruitmentJobs } from '../data/jobs.ts';
import { institutionById, legacyDatingPrograms, npcProgramsIn, programAdmissionAge } from '../data/academics.ts';
import { policyForCity } from '../data/nationalPolicies.ts';
import { jobMinimumAge } from './career.ts';
import { employeePensionContribution, npcPensionIncome } from './pension.ts';
import { national } from './world.ts';
import { npcGivenNames, npcSurnames } from '../data/npcNames.ts';
import { genders } from '../data/veyra.ts';
import { countryCities, countryOf } from '../data/geography.ts';
import { culturalIdentity } from './npcNames.ts';
import { datingAgeOptions, datingWorthOptions } from './dating.ts';
import type { DatingGoal, DatingPreferences } from './dating.ts';
import { matchesLoveInterest, playerGender } from './identity.ts';
import { initialNpcProfile, makeNpc, npcRandom } from './npcs.ts';
import { indexedCents, residentEarningsFactor } from './pricing.ts';
import { legacyProgramYears, programPrerequisite, programYears, qualifiedNpc } from './npcQualifications.ts';
import type { DatingSource, NpcProfile, SocialPerson } from './socialTypes.ts';
import type { Life } from './types.ts';

const ageBands = Object.values(datingAgeOptions).flatMap((option) => 'range' in option ? [option.range] : []);
const peoplePerBand = 6;
export const datingPoolSizeFor = (life: Life) => countryCities(countryOf(life.character.city)).length * ageBands.length * peoplePerBand;
const goals = ['not-looking', 'casual', 'casual', 'long-term', 'long-term', 'marriage', 'companionship', 'undecided'] as const;
const educationLevels = ['Early childhood', 'School', 'High school', 'Vocational', 'Undergraduate', 'Postgraduate'] as const;
const qualifications = ['none', 'school', 'high-school', 'vocational', 'undergraduate', 'postgraduate'];

export type DatingCandidate = {
  index: number;
  person: SocialPerson;
  profile: NpcProfile & { datingGoal: DatingGoal };
  available: boolean;
};

export function datingCandidate(life: Life, index: number, background: 1 | 2 | 3 | 4 | 5 = 5): DatingCandidate {
  const id = `npc-pool-${life.year}-${index}`;
  const random = npcRandom(life, `${id}:dating-details`);
  const region = countryOf(life.character.city);
  const cities = countryCities(region);
  const city = cities[index % cities.length]!;
  const [min, max] = ageBands[Math.floor(index / (cities.length * peoplePerBand))]!;
  const age = random.integer(min, Math.min(max, 92));
  const gender = random.pick(genders);
  const surnameIndex = (index + Math.floor(npcRandom(life, 'dating-pool-names', life.year).next() * npcSurnames.length)) % npcSurnames.length;
  const legacySurname = npcSurnames[surnameIndex]!;
  const legacyGiven = random.pick(npcGivenNames[gender]);
  const { name, lastName, nameOrder } = region === 'veyra' ? { name: `${legacyGiven} ${legacySurname}`, lastName: legacySurname, nameOrder: undefined } :
    culturalIdentity(region, gender, npcRandom(life, `${id}:dating-name`));
  const person = { ...makeNpc(life, id, age, 'Acquaintance', name, { city, gender, legacyAppearance: true }), lastName, ...(nameOrder && { nameOrder }) };
  const profile = { ...initialNpcProfile(life, person), datingGoal: random.pick(goals) };
  const credential = random.integer(2, age < 21 ? 3 : age < 25 ? 4 : 5);
  profile.education = educationLevels[credential]!;
  profile.experience = Math.max(0, age - 18 - Math.max(0, credential - 2) * 2);
  const status = random.next();
  if (age >= 65 && status < .75) {
    profile.status = 'retired';
    person.occupation = 'Retired';
  } else if (age <= 25 && status < .25) {
    profile.status = 'student';
    person.occupation = 'Student';
  } else if (status > .16) {
    const eligible = (background === 5 ? jobs : legacyRecruitmentJobs).filter((job) => job.age <= age && job.experience <= profile.experience &&
      qualifications.indexOf(job.qualification ?? 'none') <= credential);
    const job = eligible.length ? eligible[random.integer(0, eligible.length - 1)] : undefined;
    if (job) {
      profile.job = job.id;
      profile.status = 'employed';
      profile.income = indexedCents(random.integer(job.salary[0], job.salary[1]), residentEarningsFactor(life.world, city));
      person.occupation = job.title;
    }
  }

  const financialTier = random.next();
  profile.savings = financialTier < .43 ? random.integer(0, 42000) :
    financialTier < .87 ? random.integer(42001, 350000) : random.integer(350001, 1100000);
  profile.commitments = random.integer(0, Math.floor(profile.savings / 4));
  const available = random.next() >= .14;
  if (background !== 1) {
    setCandidateBackground(life, person, profile, status, credential, background);
  }
  return { index, person, profile, available };
}

function setCandidateBackground(life: Life, person: SocialPerson, profile: NpcProfile, status: number, credential: number, background: 2 | 3 | 4 | 5) {
  const random = npcRandom(life, `${person.id}:work-and-finances`);
  const age = person.age;
  const attending = age <= 25 && status < .25;
  const pension = policyForCity(person.city).pension;
  const retirementAge = background >= 4 ? pension.normalAge : 65;
  const retired = age >= retirementAge + 5 || (age >= retirementAge && status < .75);
  const duration = background >= 4 ? programYears : legacyProgramYears;
  const region = countryOf(person.city);
  const catalog = background === 2 ? legacyDatingPrograms.filter(({ institutionId }) => institutionById.get(institutionId)?.countryId === region) :
    npcProgramsIn(region, background < 5);
  const completed = catalog.filter((program) => program.level !== 'equivalency' && age >= programAdmissionAge(program) + duration(program) &&
    qualifications.indexOf(program.level) <= credential);
  const highest = completed.at(-1)?.level;
  const level = completed.filter((program) => program.level === highest);
  const local = background === 2 ? [] : level.filter((program) => institutionById.get(program.institutionId)?.city === person.city);
  const choices = local.length ? local : level;
  const program = !attending && choices.length ? choices[random.integer(0, choices.length - 1)] : undefined;
  profile.education = educationLevels[program ? qualifications.indexOf(program.level) : 2]!;
  if (program) {
    profile.educationProgram = program.id;
    if (background >= 4) {
      const history: NonNullable<NpcProfile['educationHistory']> = [];
      for (let current: typeof program | undefined = program; current;) {
        const prerequisite = programPrerequisite(current);
        history.unshift({ program: current.id, ...(prerequisite && { prerequisite: prerequisite.id }) });
        current = prerequisite;
      }
      profile.educationHistory = history;
    }
  }
  const workingYears = Math.max(0, Math.min(age, retired ? retirementAge + 2 : age) -
    (program ? programAdmissionAge(program) + duration(program) : 18));
  profile.experience = attending ? 0 : Math.round(workingYears * (retired || status > .16 ? random.integer(65, 100) : random.integer(30, 80)) / 100);
  if (background === 5 && profile.experience) {
    const startingRoles = jobs.filter((job) => job.experience === 0 && qualifiedNpc(age, profile, job));
    const skilled = startingRoles.filter((job) => job.tags.length > 0);
    const roles = skilled.length ? skilled : startingRoles;
    const industry = roles[random.integer(0, Math.max(0, roles.length - 1))]?.industry;
    if (industry) profile.industryExperience = { [industry]: profile.experience };
  }
  const eligible = (background === 5 ? jobs : legacyRecruitmentJobs).filter((job) =>
    (background < 4 || age >= jobMinimumAge(job, person.city)) && qualifiedNpc(age, profile, job, background !== 5));
  const specialty = eligible.filter((job) => job.tags.length > 0);
  const options = specialty.length && random.next() < .72 ? specialty : eligible;
  const job = options.length ? options[random.integer(0, options.length - 1)] : undefined;
  const employed = !attending && !retired && status > .16 && !!job;
  profile.status = retired ? 'retired' : attending ? 'student' : employed ? 'employed' : 'seeking';
  profile.job = employed ? job!.id : null;
  const payFactor = residentEarningsFactor(life.world, person.city);
  profile.income = retired ? 12000 + profile.experience * 120 : employed ? indexedCents(random.integer(job!.salary[0], job!.salary[1]), payFactor) : 0;
  person.occupation = retired ? 'Retired' : attending ? 'Student' : employed ? job!.title : 'Job seeker';

  // The background represents abstract support and obligations without inventing contacts or dependents.
  const familyResources = random.integer(0, 100);
  const familyObligations = age >= 24 ? random.integer(0, 18000) : random.integer(0, 2000);
  const earlierIncome = indexedCents(job ? (job.salary[0] + job.salary[1]) / 2 : 39000, payFactor);
  if (background >= 4 && profile.experience) {
    profile.pension = { years: profile.experience, earnings: earlierIncome * profile.experience,
      contributed: employeePensionContribution(earlierIncome, pension) * profile.experience };
    if (retired) profile.income = npcPensionIncome(person, profile, national(life.world).priceIndex);
  }
  const yearlySavings = Math.max(0, earlierIncome - 35000 - familyObligations) * random.integer(12, 55) / 100;
  const startingSupport = familyResources < 65 ? familyResources * 220 : 15000 + (familyResources - 65) * 3500;
  const drawdown = retired ? Math.max(0, age - 67) * (22000 - Math.min(22000, profile.income)) : 0;
  profile.expenses = retired ? 22000 : attending ? 18500 : 36000;
  profile.savings = Math.max(0, Math.round(startingSupport + profile.experience * yearlySavings - drawdown));
  profile.commitments = Math.min(profile.savings, familyObligations);
}

export function datingPool(life: Life) {
  return Array.from({ length: datingPoolSizeFor(life) }, (_, index) => datingCandidate(life, index));
}

export const candidateNetWorth = ({ profile }: DatingCandidate) => profile.savings - profile.commitments;

export function matchesSearch(life: Life, candidate: DatingCandidate, source: DatingSource, preferences: DatingPreferences) {
  const { person, profile, available } = candidate;
  const age = datingAgeOptions[preferences.age];
  const worth = datingWorthOptions[preferences.netWorth];
  const local = person.city === life.character.city;
  return available && profile.preferences.includes(playerGender(life.character)) &&
    (source !== 'lgbtq' || profile.preferences.includes(person.gender)) &&
    matchesLoveInterest(life, person.gender) &&
    (!('range' in age) || (person.age >= age.range[0] && person.age <= age.range[1])) &&
    (!('range' in worth) || (candidateNetWorth(candidate) >= worth.range[0] && (preferences.netWorth === '5000+' || candidateNetWorth(candidate) <= worth.range[1]))) &&
    (source !== 'date' || local);
}
