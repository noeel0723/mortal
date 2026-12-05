import { worldForCity } from './internationalWorld.ts';
import { jobById } from '../data/jobs.ts';
import { employersForJob } from '../data/employers.ts';
import type { Job } from '../data/jobs.ts';
import { professionForJob, professionHasSpecialty, professions, specialties, workplaceSupportsSpecialty } from '../data/professions.ts';
import type { ProfessionId, Specialty } from '../data/professions.ts';
import { skills } from '../data/skills.ts';
import { recognizedCredential } from './academicRequirements.ts';
import type { Qualification } from './academicTypes.ts';
import type { CurrentJob } from './careerTypes.ts';
import { recordNotice } from './eventNotices.ts';
import { clamp, record } from './journal.ts';
import { onMedicalLeave } from './medicalFunction.ts';
import { npcJobSkill, npcSpecialtyCredentials } from './npcQualifications.ts';
import { npcRandom } from './npcs.ts';
import { indexedCents, localExpense, marketSalaryFactor } from './pricing.ts';
import { credentialCleared, npcCredentialCleared } from './qualificationRecognition.ts';
import { currentResidency, migrantResidence } from './residency.ts';
import { countryOf } from '../data/geography.ts';
import { employerById } from '../data/employers.ts';
import { incidentalPractice } from './skills.ts';
import type { NpcProfile } from './socialTypes.ts';
import type { City, Contact, Life } from './types.ts';

type Credential = Pick<Qualification, 'level' | 'careerEligibility'>;
const qualificationFits = (entry: Specialty, credential: Credential) =>
  recognizedCredential(entry.level, entry.tags, credential) &&
  entry.tags.some((tag) => credential.careerEligibility.includes(tag));

function specialtyFits(entry: Specialty, credentials: readonly Credential[], years: number, skill: number, inTraining: boolean) {
  const experience = Math.max(0, entry.years - Number(inTraining));
  const minimum = Math.max(0, entry.minimum - (inTraining ? 8 : 0));
  if (!credentials.some((credential) => qualificationFits(entry, credential))) {
    return `Requires a ${entry.level} qualification in ${entry.tags.map((tag) => tag.replaceAll('-', ' ')).join(' or ')}.`;
  }
  if (years < experience) return `Requires ${experience} years working in this profession.`;
  if (skill < minimum) return `Requires ${minimum}% ${skills[entry.skill].name} proficiency.`;
  return null;
}

export function professionalYears(life: Life, profession: ProfessionId) {
  const career = life.career;
  const past = career.history.reduce((years, job) =>
    years + (professionForJob(job.initialJobId) === profession ? job.endedYear - job.startedYear : 0), 0);
  return past + (career.current && professionForJob(career.current.initialJobId) === profession ? life.year - career.current.startedYear : 0);
}

export function activeSpecialty(job: CurrentJob | null) {
  const selected = job?.specialties?.at(-1);
  if (!job || !selected) return undefined;
  const profession = professionForJob(job.jobId);
  const entry = specialties[selected.id];
  return profession && entry && professionHasSpecialty(profession, selected.id) && workplaceSupportsSpecialty(entry, job.employerId) ? entry : undefined;
}

export function specialtyAllowance(job: CurrentJob) {
  return Math.round(job.salary * (activeSpecialty(job)?.premium ?? 0) / 100);
}

export const trainingPrice = (life: Life, entry: Specialty) => localExpense(life.world, life.character.city, entry.fee);

export function professionalWorkIssue(life: Life) {
  if (life.character.causeOfDeath) return 'This life has ended.';
  if (life.pending) return 'Resolve the pending decision first.';
  if (!life.career.current || !professionForJob(life.career.current.jobId)) return 'Available with a supported professional job.';
  if (onMedicalLeave(life)) return 'Professional duties resume after medical leave.';
  return null;
}

export function specialtyIssue(life: Life, id: string, inTraining: boolean) {
  const blocked = professionalWorkIssue(life);
  if (blocked) return blocked;
  const job = life.career.current!;
  const profession = professionForJob(job.jobId)!;
  const entry = specialties[id];
  if (!entry || !professionHasSpecialty(profession, id)) return 'This specialty is outside your profession.';
  if (currentResidency(life).type === 'Expired Residency') return 'Renew your residence permit before changing specializations or starting training.';
  if (!workplaceSupportsSpecialty(entry, job.employerId)) return 'This employer does not offer this specialty.';
  const training = life.career.professionalTraining ?? [];
  const course = training.find((item) => item.id === id);
  if (inTraining && course) return course.completedYear === undefined ? 'This course is already in progress.' : 'You already hold this certificate.';
  if (!inTraining && course?.completedYear === undefined) return 'Complete the continuing education course first.';
  if (!inTraining && job.specialties?.at(-1)?.id === id) return 'This is your current assignment.';
  if (!inTraining && life.usedActions.includes('profession:specialty')) return 'You can change specialty once a year.';
  if (inTraining && training.some((item) => item.completedYear === undefined || item.startedYear === life.year)) {
    return 'One professional course can be started at a time each year.';
  }
  const country = countryOf(employerById.get(job.employerId)?.city ?? life.character.city);
  const cleared = life.academic.qualifications.filter((credential) => credentialCleared(life, profession, credential, country));
  if (life.academic.qualifications.some((credential) => qualificationFits(entry, credential)) &&
    !cleared.some((credential) => qualificationFits(entry, credential))) return 'Request recognition of the credential required by this specialty.';
  return specialtyFits(entry, cleared, professionalYears(life, profession),
    life.skills.entries[entry.skill]?.proficiency ?? 0, inTraining) ??
    (inTraining && life.character.bank < trainingPrice(life, entry) ? 'Your balance does not cover the course fee.' : null);
}

export function takeSpecialtyAction(life: Life, id: string, inTraining: boolean) {
  const blocked = specialtyIssue(life, id, inTraining);
  if (blocked) return blocked;
  const entry = specialties[id]!;
  const job = life.career.current!;
  if (inTraining) {
    life.career.professionalTraining = [...(life.career.professionalTraining ?? []), { id, startedYear: life.year }];
    recordNotice(life, 'career', 'Continuing Education', `I enrolled in the ${entry.title} course. It runs until next year.`,
      { bank: -trainingPrice(life, entry), stress: 3 }, 'training');
  } else {
    life.usedActions.push('profession:specialty');
    job.specialties = [...(job.specialties ?? []), { id, jobId: job.jobId, year: life.year }];
    recordNotice(life, 'career', 'Specialization', `I took an assignment in ${entry.title}. The new duties and pay allowance start this work period.`);
  }
  return null;
}

export function finishProfessionalTraining(life: Life) {
  if (life.character.causeOfDeath) return;
  const pending = life.career.professionalTraining?.find((course) => course.completedYear === undefined && course.startedYear < life.year);
  if (!pending) return;
  const entry = specialties[pending.id]!;
  life.career.professionalTraining = life.career.professionalTraining?.map((course) =>
    course === pending ? { ...course, completedYear: life.year } : course);
  incidentalPractice(life, entry.skill, 4, 72);
  recordNotice(life, 'career', 'Professional Certificate', `I completed the ${entry.title} course and earned the workplace certificate.`,
    { stress: -1 });
}

export function npcSpecialtyPay(life: Life, profile: NpcProfile, job: Job, employer: string, city?: City) {
  const id = profile.professionalSpecialty;
  const profession = professionForJob(job.id);
  const entry = id ? specialties[id] : undefined;
  if (!id || !entry || !profession || !professionHasSpecialty(profession, id) || !workplaceSupportsSpecialty(entry, employer)) {
    delete profile.professionalSpecialty;
  }
  const premium = profile.professionalSpecialty && entry ? entry.premium : 0;
  return indexedCents((job.salary[0] + job.salary[1]) / 2 * (1 + premium / 100), marketSalaryFactor(worldForCity(life, city ?? life.character.city), job, employer, city));
}

export function advanceNpcProfession(life: Life, person: Contact, profile: NpcProfile, elapsed: number, visible: boolean) {
  const job = profile.job ? jobById.get(profile.job) : undefined;
  const profession = job && professionForJob(job.id);
  let training = profile.professionalTraining ?? [];
  const pending = training.find((course) => course.completedYear === undefined);
  if (pending && pending.startedYear < life.year) {
    const entry = specialties[pending.id]!;
    training = training.map((course) => course === pending ? { ...course, completedYear: life.year } : course);
    profile.professionalTraining = training;
    profile.jobSkills = { ...profile.jobSkills, [entry.skill]: clamp(npcJobSkill(profile, entry.skill) + 4) };
  }
  if (profession && profile.status === 'employed') {
    const elapsedInPosition = 'positionStartedYear' in person && typeof person.positionStartedYear === 'number' ?
      Math.max(0, life.year - person.positionStartedYear - elapsed) : 0;
    profile.professionalYears = { ...profile.professionalYears, [profession]: (profile.professionalYears?.[profession] ?? elapsedInPosition) + elapsed };
  }
  const employer = profile.currentEmployerId ?? (job && profession && profile.status === 'employed' ?
    employersForJob(job.id).find((company) => company.city === person.city)?.id : undefined);
  if (!visible || !job || !profession || !employer || profile.status !== 'employed' || person.age >= 65) return;
  const residence = migrantResidence(life, person);
  if (residence?.status === 'Expired Residency') return;
  const company = worldForCity(life, person.city).employers[employer];
  if (!company || company.health < 45) return;
  profile.currentEmployerId = employer;
  const years = profile.professionalYears?.[profession] ?? 0;
  const credentials: Credential[] = npcSpecialtyCredentials(person.age, profile).flatMap((program) =>
    program.level === 'equivalency' || residence && !npcCredentialCleared(profile, profession, program, residence.country) ?
      [] : [{ level: program.level, careerEligibility: program.careerEligibility }]);
  const accepts = (entry: Specialty, learning: boolean) => workplaceSupportsSpecialty(entry, employer) &&
    !specialtyFits(entry, credentials, years, npcJobSkill(profile, entry.skill), learning);
  const choices = professions[profession].specialties.filter((id) => !training.some((course) => course.id === id) && accepts(specialties[id]!, true));
  const { ambition, discipline, empathy, riskTolerance } = profile.traits;
  const random = npcRandom(life, `professional-development:${person.id}`, life.year);
  const practice = professions[profession].specialties.map((id) => specialties[id]!).filter((entry) =>
    workplaceSupportsSpecialty(entry, employer) && credentials.some((credential) => qualificationFits(entry, credential)) &&
    npcJobSkill(profile, entry.skill) < entry.minimum).sort((a, b) =>
    (a.minimum - npcJobSkill(profile, a.skill)) - (b.minimum - npcJobSkill(profile, b.skill)))[0];
  if (practice && discipline >= 40) {
    profile.jobSkills = { ...profile.jobSkills, [practice.skill]: Math.min(practice.minimum, npcJobSkill(profile, practice.skill) + 2) };
  }
  if (!pending && choices.length && random.next() < (ambition + discipline + company.demand) / 690) {
    const ranked = [...choices].sort((a, b) => {
      const fit = (id: string) => specialties[id]!.pressure * (riskTolerance - 50) +
        Number(specialties[id]!.skill === 'communication') * (empathy - 35);
      return fit(b) - fit(a);
    });
    const choice = ranked[random.integer(0, Math.min(1, ranked.length - 1))]!;
    profile.professionalTraining = [...training, { id: choice, startedYear: life.year }];
  }
  const options = training.filter((course) => course.completedYear !== undefined && professionHasSpecialty(profession, course.id) &&
    accepts(specialties[course.id]!, false));
  const next = [...options].sort((a, b) => specialties[b.id]!.premium - specialties[a.id]!.premium)[0];
  if (!next || next.id === profile.professionalSpecialty || (profile.professionalSpecialty && ambition < 65)) return;
  profile.professionalSpecialty = next.id;
  profile.income = npcSpecialtyPay(life, profile, job, employer);
  if ('friend' in person && person.friend) record(life, 'career', `${person.name} started working in ${specialties[next.id]!.title}.`);
}
