import { institutionById, npcProgramsIn, programAdmissionAge, programById } from '../data/academics.ts';
import type { Program } from '../data/academics.ts';
import type { Job } from '../data/jobs.ts';
import { hasProfessionalCertificate, professionForJob } from '../data/professions.ts';
import type { SkillId } from '../data/skills.ts';
import type { NpcProfile } from './socialTypes.ts';
import type { QualificationLevel } from './academicTypes.ts';
import { meetsJobQualification, meetsProgramPrerequisite } from './academicRequirements.ts';
import { programCompetencies } from './skillIntegration.ts';
import { jobMinimumAge } from './career.ts';
import { medicalWorkIssueFor } from './medicalFunction.ts';
import type { Contact, Life } from './types.ts';

export const educationRank = { 'Early childhood': 0, School: 1, 'High school': 2, Vocational: 3, Undergraduate: 4, Postgraduate: 5 };

export function npcCanTakeJob(life: Life, person: Contact, profile: NpcProfile, job: Job) {
  return person.age >= jobMinimumAge(job, person.city) && qualifiedNpc(person.age, profile, job) &&
    !medicalWorkIssueFor(life, person.id, person.health, !!job.physical);
}
const programEducation = { vocational: 'Vocational', undergraduate: 'Undergraduate', postgraduate: 'Postgraduate' } as const;
const genericLevel: Partial<Record<NpcProfile['education'], QualificationLevel>> = {
  'High school': 'high-school', Vocational: 'vocational', Undergraduate: 'undergraduate', Postgraduate: 'postgraduate',
};

export function legacyProgramYears(program: Program): number {
  const prerequisite = program.prerequisite ? programById.get(program.prerequisite) : undefined;
  return program.duration + (program.level === 'postgraduate' ? prerequisite ? legacyProgramYears(prerequisite) : 3 : 0);
}

const inferredPrerequisites = new WeakMap<Program, Program | null>();

export function programPrerequisite(program: Program, prerequisiteId?: string): Program | undefined {
  if (program.level !== 'postgraduate' || program.directEntry) return undefined;
  if (prerequisiteId) {
    const candidate = programById.get(prerequisiteId);
    return candidate && candidate.level !== 'equivalency' && meetsProgramPrerequisite(program, candidate.level, candidate.id) ? candidate : undefined;
  }
  const remembered = inferredPrerequisites.get(program);
  if (remembered !== undefined) return remembered ?? undefined;
  const country = institutionById.get(program.institutionId)?.countryId;
  const candidates = npcProgramsIn(country, program.superseded).filter((candidate) => candidate.level === program.requires);
  const choice = candidates.reduce<Program | undefined>((best, candidate) => {
    if (candidate.level === 'equivalency' || !meetsProgramPrerequisite(program, candidate.level, candidate.id)) return best;
    if (!best) return candidate;
    const years = programYears(candidate) - programYears(best);
    return years < 0 || (years === 0 && candidate.institutionId === program.institutionId && !!program.baseProgramId) ? candidate : best;
  }, undefined);
  inferredPrerequisites.set(program, choice ?? null);
  return choice;
}

export function programYears(program: Program, prerequisiteId?: string): number {
  if (program.level !== 'postgraduate' || program.directEntry) return program.duration;
  const prerequisite = programPrerequisite(program, prerequisiteId);
  return prerequisite ? program.duration + programYears(prerequisite) : Infinity;
}

export function validNpcProgram(id: unknown, education: NpcProfile['education'], age: number, prerequisiteId?: string, legacy = false) {
  const program = typeof id === 'string' ? programById.get(id) : undefined;
  return !!program && program.level !== 'equivalency' && programEducation[program.level] === education &&
    age >= programAdmissionAge(program) + (legacy && !program.policyVersion ? legacyProgramYears(program) : programYears(program, prerequisiteId));
}

function npcCredentials(profile: NpcProfile) {
  const credentials = [...(profile.educationHistory ?? [])];
  if (profile.educationProgram && !credentials.some(({ program }) => program === profile.educationProgram)) {
    credentials.push({ program: profile.educationProgram });
  }
  return credentials;
}

export function npcJobSkill(profile: NpcProfile, skill: SkillId) {
  return npcCredentials(profile).reduce((best, { program: id, grades }) => {
    const program = programById.get(id);
    if (!program || !programCompetencies(id).includes(skill)) return best;
    return Math.max(best, Math.min(55, program.duration * 5 + (program.level === 'postgraduate' ? 12 : 0) + Math.round((grades ?? 55) / 10)));
  }, profile.jobSkills?.[skill] ?? 0);
}

export function npcSpecialtyCredentials(age: number, profile: NpcProfile) {
  return npcCredentials(profile).flatMap(({ program: id, prerequisite }) => {
    const program = programById.get(id);
    return program && program.level !== 'equivalency' &&
      validNpcProgram(id, programEducation[program.level], age, prerequisite, prerequisite === undefined) ? [program] : [];
  });
}

export function qualifiedNpc(lifeAge: number, profile: NpcProfile, job: Job, legacyBackground = false) {
  const experience = legacyBackground ? profile.experience + (profile.experienceHalf ?? 0) / 2 :
    (profile.industryExperience?.[job.industry] ?? 0) + (profile.industryExperienceHalf?.[job.industry] ?? 0) / 2;
  const profession = professionForJob(job.id);
  const unqualified = job.certified && (!profession || (profile.professionalYears?.[profession] ?? 0) < job.experience ||
    !hasProfessionalCertificate(job.id, profile.professionalTraining));
  if (lifeAge < job.age || experience < job.experience || unqualified ||
    (!legacyBackground && job.skill && npcJobSkill(profile, job.skill.id) < job.skill.minimum)) return false;
  if (!job.qualification && !job.tags.length) return true;
  const level = genericLevel[profile.education];
  if (!job.tags.length && level && meetsJobQualification(job, { level, careerEligibility: [] })) return true;
  return npcSpecialtyCredentials(lifeAge, profile).some((program) => program.level !== 'equivalency' &&
    meetsJobQualification(job, { level: program.level, careerEligibility: program.careerEligibility }));
}
