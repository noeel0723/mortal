import { caseId, medicalArchiveLimit } from './healthTypes.ts';
import type { IllnessCase } from './healthTypes.ts';
import type { Life } from './types.ts';

export function archiveMedicalCase(life: Life, condition: IllnessCase) {
  life.medical ??= {};
  const entry = { id: caseId(condition), year: life.year, case: { ...condition } };
  life.medical.resolved = [...(life.medical.resolved ?? []), entry].slice(-medicalArchiveLimit);
  life.illnesses = life.illnesses.filter((item) => item !== condition);
}

export function archivePatientCases(life: Life, patient: string) {
  for (const condition of life.illnesses.filter((item) => item.patient === patient)) {
    const plan = condition.clinical?.plan;
    if (plan && (plan.status === 'active' || plan.status === 'paused')) plan.status = 'discontinued';
    const hospital = condition.clinical?.hospital;
    if (hospital && hospital.stage !== 'discharged') {
      hospital.stage = 'closed';
      hospital.last = life.year;
    }
    archiveMedicalCase(life, condition);
  }
  const coverage = life.medical?.advanced?.coverage;
  if (patient === 'self' && coverage?.status === 'active') {
    coverage.status = 'cancelled';
    coverage.auto = false;
  }
}
