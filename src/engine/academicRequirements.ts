import { programById } from '../data/academics.ts';
import type { Program } from '../data/academics.ts';
import type { Job } from '../data/jobs.ts';
import type { Qualification, QualificationLevel } from './academicTypes.ts';

export const qualificationRank: Record<QualificationLevel, number> = { 'high-school': 0, vocational: 1, undergraduate: 2, postgraduate: 3 };

export function recognizedCredential(required: QualificationLevel, tags: readonly string[], credential: Pick<Qualification, 'level' | 'careerEligibility'>) {
  if (qualificationRank[credential.level] >= qualificationRank[required]) return true;
  return (required === 'undergraduate' && tags.includes('nursing') && credential.careerEligibility.includes('recognized-nursing-diploma')) ||
    (required === 'postgraduate' && tags.includes('legal-practice') && credential.careerEligibility.includes('recognized-law-degree'));
}

export function meetsJobQualification(job: Job, credential: Pick<Qualification, 'level' | 'careerEligibility'>) {
  return (!job.qualification || recognizedCredential(job.qualification, job.tags, credential)) &&
    (!job.tags.length || job.tags.some((tag) => credential.careerEligibility.includes(tag)));
}

export function meetsProgramPrerequisite(program: Program, level: QualificationLevel, programId: string) {
  const previous = programById.get(programId);
  const major = previous?.major ?? programId;
  const track = level === 'undergraduate' ? major : previous?.baseProgramId ?? programId;
  return program.requires === level && (!program.prerequisite || track === program.prerequisite) &&
    (!program.entry?.majors || program.entry.majors.includes(major));
}
