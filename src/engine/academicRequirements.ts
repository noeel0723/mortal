import { programById } from '../data/academics.ts';
import type { Program } from '../data/academics.ts';
import type { Job } from '../data/jobs.ts';
import type { Qualification, QualificationLevel } from './academicTypes.ts';

export const qualificationRank: Record<QualificationLevel, number> = { 'high-school': 0, vocational: 1, undergraduate: 2, postgraduate: 3 };

export function meetsJobQualification(job: Job, credential: Pick<Qualification, 'level' | 'careerEligibility'>) {
  return (!job.qualification || qualificationRank[credential.level] >= qualificationRank[job.qualification]) &&
    (!job.tags.length || job.tags.some((tag) => credential.careerEligibility.includes(tag)));
}

export function meetsProgramPrerequisite(program: Program, level: QualificationLevel, programId: string) {
  const major = programById.get(programId)?.major ?? programId;
  return program.requires === level && (!program.prerequisite || (level === 'undergraduate' ? major : programId) === program.prerequisite) &&
    (!program.entry?.majors || program.entry.majors.includes(major));
}
