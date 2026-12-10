import { institutionById, programById, schoolCampusById, schoolCohortId } from '../data/academics.ts';
import { clubValidForStage, isSchoolClubId } from '../data/schoolClubs.ts';
import { academicDecisionIds, academicLevels, educationPaths, scholarshipKinds, tuitionFunding } from '../engine/academicTypes.ts';
import { currentClass, findContact, isPeer, isSchoolStage } from '../engine/school.ts';
import { isParent } from '../engine/npcs.ts';
import { programTuitionBase, validQuotedCost } from '../engine/pricing.ts';
import { policyForCity } from '../data/nationalPolicies.ts';
import type { Life } from '../engine/types.ts';

const qualifications = ['high-school', 'vocational', 'undergraduate', 'postgraduate'];
const outcomes = ['completed', 'graduated', 'withdrawn', 'failed', 'transferred'];
const results = ['accepted', 'rejected', 'enrolled'];
const schoolStages = ['primary', 'secondary', 'high'];
const schoolProgram = (id: unknown) => schoolStages.some((stage) => id === `school-${stage}`);
const record = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const int = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;
const stat = (value: unknown) => int(value, 0, 100);
const knownInstitution = (id: unknown): id is string => typeof id === 'string' &&
  (institutionById.has(id) || schoolCampusById.has(id));
const knownProgram = (id: unknown) => typeof id === 'string' && (programById.has(id) || schoolProgram(id));
const validLevel = (value: unknown) => academicLevels.some((level) => level === value);
const nullableGrade = (value: unknown) => value === null || stat(value);
function schoolEnrollmentId(id: unknown, level: typeof academicLevels[number], institutionId: string) {
  const campus = schoolCampusById.get(institutionId);
  return !!campus && isSchoolStage(level) && (!campus.stage || campus.stage === level) && ((id === `school-${level}` && campus.public) ||
    id === schoolCohortId(level, campus.code));
}

export function validAcademicState(value: unknown, birthYear: number, year: number) {
  if (!record(value) || typeof value.leftSchool !== 'boolean' || !educationPaths.some((path) => path === value.path) ||
    (value.gapUntil !== null && (value.path !== 'gap-year' || value.gapUntil !== year + 1)) ||
    !Array.isArray(value.history) || !Array.isArray(value.qualifications) ||
    !Array.isArray(value.applications) || !Array.isArray(value.scholarships)) return false;

  const dated = (item: unknown) => int(item, birthYear, year);
  if (value.clubHistory !== undefined && (!Array.isArray(value.clubHistory) || !value.clubHistory.every((entry: unknown) =>
    record(entry) && isSchoolClubId(entry.club) && typeof entry.enrollmentId === 'string' && entry.enrollmentId.length > 0 &&
    knownInstitution(entry.institutionId) && (entry.startedYear === undefined || dated(entry.startedYear)) &&
    Array.isArray(entry.members) && entry.members.every((id) => typeof id === 'string' && id.length > 0) &&
    new Set(entry.members).size === entry.members.length && (entry.adviser === undefined ||
      (typeof entry.adviser === 'string' && entry.adviser.length > 0 && !entry.members.includes(entry.adviser))) &&
    (entry.ended === undefined || (record(entry.ended) && int(entry.ended.year, Number(entry.startedYear ?? birthYear), year) &&
      (entry.ended.reason === 'left' || outcomes.includes(String(entry.ended.reason))) && stat(entry.ended.performance) &&
      int(entry.ended.activeYears, 0, 115) && (entry.ended.leader === undefined || (entry.ended.leader === true && entry.ended.activeYears >= 2))))))) return false;
  if (value.achievements !== undefined && (!Array.isArray(value.achievements) || !value.achievements.every((entry: unknown) =>
    record(entry) && dated(entry.year) && knownInstitution(entry.institutionId) && knownProgram(entry.programId) &&
    typeof entry.title === 'string' && entry.title.length > 0 &&
    (entry.kind === 'academic' ? entry.club === undefined : entry.kind === 'extracurricular' && isSchoolClubId(entry.club))))) return false;
  const applications = value.applications;
  if (!applications.every((app: unknown) => {
    const program = record(app) && typeof app.programId === 'string' ? programById.get(app.programId) : undefined;
    return !!program && record(app) && dated(app.year) && app.id === `${program.id}-${app.year}` && stat(app.score) &&
      results.some((result) => result === app.result) &&
      (app.tuition === undefined || (app.result !== 'rejected' && validQuotedCost(app.tuition, programTuitionBase(program))));
  })) return false;
  if (new Set(applications.map((app) => app.id)).size !== applications.length) return false;

  const awards = value.scholarships;
  if (!awards.every((award: unknown) => {
    if (!record(award) || typeof award.programId !== 'string') return false;
    const program = programById.get(award.programId);
    const application = applications.find((entry) => entry.id === award.applicationId);
    const tuition = application?.tuition ?? program?.tuition ?? 0;
    return !!program?.scholarshipScore && !!application && application.result !== 'rejected' &&
      application.programId === award.programId && int(award.awardedYear, application.year, year) &&
      int(award.annualAmount, 1, tuition) &&
      (award.kind === undefined ? award.annualAmount === tuition : scholarshipKinds.some((kind) => kind === award.kind)) &&
      int(award.receivedTotal, 0, program.duration * award.annualAmount) && award.receivedTotal % award.annualAmount === 0 &&
      (award.warningYear === undefined || int(award.warningYear, award.awardedYear, year)) &&
      (award.endedYear === undefined || (int(award.warningYear, award.awardedYear, year - 1) &&
        int(award.endedYear, award.warningYear + 1, year)));
  }) || new Set(awards.map((award) => award.applicationId)).size !== awards.length) return false;

  if (!value.history.every((entry: unknown) => record(entry) && knownInstitution(entry.institutionId) &&
    knownProgram(entry.programId) && validLevel(entry.level) && dated(entry.startedYear) &&
    int(entry.endedYear, Number(entry.startedYear), year) && nullableGrade(entry.performance) &&
    (entry.enrollmentId === undefined || (isSchoolStage(entry.level) ?
      schoolEnrollmentId(entry.enrollmentId, entry.level, entry.institutionId) :
      applications.some((app) => app.id === entry.enrollmentId && app.programId === entry.programId && app.year <= Number(entry.startedYear)))) &&
    outcomes.some((outcome) => outcome === entry.outcome))) return false;

  if (!value.qualifications.every((entry: unknown) => record(entry) && knownInstitution(entry.institutionId) &&
    knownProgram(entry.programId) && typeof entry.title === 'string' && int(entry.year, birthYear + 18, year) &&
    nullableGrade(entry.performance) && qualifications.some((level) => level === entry.level) &&
    Array.isArray(entry.careerEligibility) && entry.careerEligibility.every((job: unknown) => typeof job === 'string')) ||
    new Set(value.qualifications.map((entry) => entry.programId)).size !== value.qualifications.length) return false;

  const enrollment = value.enrollment;
  if (enrollment === null) return true;
  if (!record(enrollment) || typeof enrollment.id !== 'string' || typeof enrollment.programId !== 'string' ||
    !knownInstitution(enrollment.institutionId) || !validLevel(enrollment.level) || !dated(enrollment.startedYear) ||
    (enrollment.policyVersion !== undefined && (enrollment.policyVersion !== 1 || !isSchoolStage(enrollment.level))) ||
    !int(enrollment.duration, 1, 10) || !int(enrollment.yearsCompleted, 0, enrollment.duration - 1) ||
    !int(enrollment.yearsFunded, enrollment.yearsCompleted, enrollment.yearsCompleted + 1) ||
    !stat(enrollment.performance) || typeof enrollment.performanceRecorded !== 'boolean' ||
    !stat(enrollment.attendance) || !stat(enrollment.stress) ||
    (enrollment.studyEffort !== undefined && !int(enrollment.studyEffort, 1, 3)) ||
    (enrollment.funding !== undefined && !tuitionFunding.some((method) => method === enrollment.funding)) ||
    (enrollment.repeatedYear !== undefined && (enrollment.repeatedYear !== true || !isSchoolStage(enrollment.level))) ||
    (enrollment.probation !== undefined && enrollment.probation !== true) ||
    (enrollment.improvementPlan !== undefined && enrollment.improvementPlan !== true) ||
    (enrollment.clubPerformance !== undefined && (!enrollment.extracurricular || !stat(enrollment.clubPerformance))) ||
    (enrollment.extracurricular !== undefined &&
      (!isSchoolClubId(enrollment.extracurricular) || !clubValidForStage(enrollment.level as typeof academicLevels[number], enrollment.extracurricular))) ||
    (enrollment.clubYears !== undefined && (!enrollment.extracurricular || !int(enrollment.clubYears, 1, 115))) ||
    (enrollment.clubLeader !== undefined && (enrollment.clubLeader !== true || !int(enrollment.clubYears, 2, 115)))) return false;
  if (isSchoolStage(enrollment.level)) {
    const campus = schoolCampusById.get(String(enrollment.institutionId));
    const privateTuition = enrollment.policyVersion && campus && !campus.public &&
      validQuotedCost(enrollment.tuition, policyForCity(campus.city).education.privateSchoolFee);
    return enrollment.programId === `school-${enrollment.level}` && schoolEnrollmentId(enrollment.id, enrollment.level, enrollment.institutionId) &&
      (privateTuition || (enrollment.tuition === 0 && enrollment.yearsFunded === enrollment.yearsCompleted + 1));
  }
  const program = programById.get(enrollment.programId);
  return !!program && program.level === enrollment.level && program.institutionId === enrollment.institutionId &&
    program.duration === enrollment.duration &&
    applications.some((item) => item.id === enrollment.id && item.programId === program.id &&
      item.result === 'enrolled' && item.year <= Number(enrollment.startedYear) && enrollment.tuition === (item.tuition ?? program.tuition));
}

export function validAcademicDecision(life: Life) {
  const event = life.academic.decision;
  if (!academicDecisionIds.some((id) => id === life.pending)) return event === undefined;
  if (!record(event) || life.character.causeOfDeath || life.academic.enrollment?.id !== event.enrollmentId ||
    event.id !== life.pending || typeof event.teacher !== 'string') return false;
  const roster = currentClass(life);
  if (!roster.some((person) => person.alive && !isPeer(person) && person.id === event.teacher)) return false;
  if (event.id !== 'academic-bullying') return event.peer === undefined && event.parent === undefined;
  return roster.some((person) => person.alive && isPeer(person) && person.id === event.peer) &&
    (event.parent === undefined || (typeof event.parent === 'string' &&
      life.family.some((person) => person.id === event.parent && person.alive && isParent(life, person.id))));
}

export function validSchoolClubHistory(life: Life) {
  const history = life.academic.clubHistory ?? [];
  const enrollment = life.academic.enrollment;
  if (history.filter(({ ended }) => !ended).length > 1) return false;
  return history.every((entry) => {
    if (entry.members.some((id) => !findContact(life, id))) return false;
    if (entry.adviser) {
      const adviser = findContact(life, entry.adviser);
      if (!adviser || !('stage' in adviser) || isPeer(adviser) || (adviser.clubAdviser && adviser.clubAdviser !== entry.club)) return false;
    }
    return !!entry.ended || (!!enrollment && entry.enrollmentId === enrollment.id &&
      entry.institutionId === enrollment.institutionId && entry.club === enrollment.extracurricular);
  });
}
