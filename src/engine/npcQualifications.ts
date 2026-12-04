import { npcAcademicPrograms, programById } from '../data/academics.ts';
import type { Program } from '../data/academics.ts';
import type { Job } from '../data/jobs.ts';
import type { SkillId } from '../data/skills.ts';
import type { NpcProfile } from './socialTypes.ts';
import type { QualificationLevel } from './academicTypes.ts';
import { meetsJobQualification, meetsProgramPrerequisite } from './academicRequirements.ts';
import { programCompetencies } from './skillIntegration.ts';

export const educationRank = { 'Early childhood': 0, School: 1, 'High school': 2, Vocational: 3, Undergraduate: 4, Postgraduate: 5 };
const programEducation = { vocational: 'Vocational', undergraduate: 'Undergraduate', postgraduate: 'Postgraduate' } as const;
const genericLevel: Partial<Record<NpcProfile['education'], QualificationLevel>> = {
  'High school': 'high-school', Vocational: 'vocational', Undergraduate: 'undergraduate', Postgraduate: 'postgraduate',
};

export function legacyProgramYears(program: Program): number {
  const prerequisite = program.prerequisite ? programById.get(program.prerequisite) : undefined;
  return program.duration + (program.level === 'postgraduate' ? prerequisite ? legacyProgramYears(prerequisite) : 3 : 0);
}

export function programPrerequisite(program: Program, prerequisiteId?: string): Program | undefined {
  if (program.level !== 'postgraduate') return undefined;
  const candidates = prerequisiteId ? [programById.get(prerequisiteId)] : npcAcademicPrograms;
  return candidates.reduce<Program | undefined>((best, candidate) => {
    if (!candidate || candidate.level === 'equivalency' || !meetsProgramPrerequisite(program, candidate.level, candidate.id)) return best;
    return !best || programYears(candidate) < programYears(best) ? candidate : best;
  }, undefined);
}

export function programYears(program: Program, prerequisiteId?: string): number {
  if (program.level !== 'postgraduate') return program.duration;
  const prerequisite = programPrerequisite(program, prerequisiteId);
  return prerequisite ? program.duration + programYears(prerequisite) : Infinity;
}

export function validNpcProgram(id: unknown, education: NpcProfile['education'], age: number, prerequisiteId?: string, legacy = false) {
  const program = typeof id === 'string' ? programById.get(id) : undefined;
  return !!program && program.level !== 'equivalency' && programEducation[program.level] === education &&
    age >= 18 + (legacy ? legacyProgramYears(program) : programYears(program, prerequisiteId));
}

function npcCredentials(profile: NpcProfile) {
  const credentials = [...(profile.educationHistory ?? [])];
  if (profile.educationProgram && !credentials.some(({ program }) => program === profile.educationProgram)) {
    credentials.push({ program: profile.educationProgram });
  }
  return credentials;
}

function npcJobSkill(profile: NpcProfile, skill: SkillId) {
  return npcCredentials(profile).reduce((best, { program: id, grades }) => {
    const program = programById.get(id);
    if (!program || !programCompetencies(id).includes(skill)) return best;
    return Math.max(best, Math.min(55, program.duration * 5 + (program.level === 'postgraduate' ? 12 : 0) + Math.round((grades ?? 55) / 10)));
  }, profile.jobSkills?.[skill] ?? 0);
}

export function qualifiedNpc(lifeAge: number, profile: NpcProfile, job: Job, legacyBackground = false) {
  const experience = legacyBackground ? profile.experience : profile.industryExperience?.[job.industry] ?? 0;
  if (lifeAge < job.age || experience < job.experience ||
    (!legacyBackground && job.skill && npcJobSkill(profile, job.skill.id) < job.skill.minimum)) return false;
  if (!job.qualification && !job.tags.length) return true;
  const level = genericLevel[profile.education];
  if (!job.tags.length && level && meetsJobQualification(job, { level, careerEligibility: [] })) return true;
  return npcCredentials(profile).some(({ program: id, prerequisite }) => {
    const program = programById.get(id);
    return !!program && program.level !== 'equivalency' &&
      validNpcProgram(id, programEducation[program.level], lifeAge, prerequisite, prerequisite === undefined) &&
      meetsJobQualification(job, { level: program.level, careerEligibility: program.careerEligibility });
  });
}
