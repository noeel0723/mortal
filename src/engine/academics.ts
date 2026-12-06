import { institutionById, programAdmissionAge, programById, schoolCampusById, schoolCampuses, schoolCohortId } from '../data/academics.ts';
import { countryOf } from '../data/geography.ts';
import { policyForCity, policyForCountry, schoolStartAges } from '../data/nationalPolicies.ts';
import { localExpense, programTuition } from './pricing.ts';
import { currentResidency } from './residency.ts';
import { worldForCity } from './internationalWorld.ts';
import { schoolClub } from '../data/schoolClubs.ts';
import { offerAcademicDecision } from './academicDecisions.ts';
import { meetsProgramPrerequisite, qualificationRank } from './academicRequirements.ts';
import { jobById } from '../data/jobs.ts';
import type { Program } from '../data/academics.ts';
import { educationLabels } from '../data/veyra.ts';
import { introductionsList, recordFirstMeeting } from './introductions.ts';
import { academicLegalIssue, caregiverAvailable, legalCaregivers } from './legalStatus.ts';
import { clamp, record } from './journal.ts';
import { lifestyleReadiness } from './lifestyleState.ts';
import { medicalFocusPenalty, onMedicalLeave } from './medicalFunction.ts';
import { continueStudentLoanDeferral, endStudentLoanDeferral, issueStudentLoan, studentLoanIssue } from './banking.ts';
import { ensureNpc, npcProfile, npcRandom } from './npcs.ts';
import { seededRandom } from './random.ts';
import { recordNotice } from './eventNotices.ts';
import { createProgramClass, createSchoolClass, educationAt, findContact, isSchoolStage } from './school.ts';
import { closeSchoolClubMembership, performSchoolClubAction, schoolClubIssue, settleSchoolClub } from './schoolActivities.ts';
import { developAcademicSkills, programCompetencies } from './skillIntegration.ts';
import { applyForScholarship, reviewScholarship, scholarshipFor, scholarshipRequestIssue } from './scholarships.ts';
import { tuitionFunding } from './academicTypes.ts';
import type { AcademicAction, AcademicRecord, AcademicState, Enrollment, GraduationPath, Qualification, TuitionFunding } from './academicTypes.ts';
import type { Character, Life, SchoolContact, SchoolStage } from './types.ts';

function meetClass(life: Life, roster: SchoolContact[], setting: string, college = false) {
  const [teacher, ...classmates] = roster;
  if (!teacher) return;
  life.schoolContacts.push(...roster);
  const enrollment = life.academic.enrollment;
  for (const person of roster) recordFirstMeeting(life, person, `At ${setting}`, undefined, enrollment ? {
    kind: 'academic', institutionId: enrollment.institutionId, enrollmentId: enrollment.id,
  } : undefined);
  record(life, 'school', `At ${setting}, I met my ${college ? 'instructor' : 'teacher'}, ${teacher.name}, and my classmates: ${introductionsList(classmates)}.`);
}

export function academicStateAtBirth(): AcademicState {
  return { enrollment: null, path: 'undecided', gapUntil: null, leftSchool: false, history: [], qualifications: [], applications: [], scholarships: [] };
}

function startingPerformance(character: Character) {
  return Math.round((character.attributes.smarts + character.attributes.discipline) / 2);
}

function schoolEnrollment(character: Character, stage: SchoolStage, entryYear?: number): Enrollment {
  const policy = entryYear === undefined ? policyForCountry('veyra').education : policyForCity(character.city).education;
  const age = schoolStartAges(policy)[stage];
  const duration = policy.years[stage === 'primary' ? 0 : stage === 'secondary' ? 1 : 2];
  const startedYear = entryYear ?? character.birthYear + age;
  const yearsCompleted = entryYear === undefined ? Math.min(duration - 1, Math.max(0, character.age - age)) : 0;
  return {
    id: `school-${stage}`, institutionId: schoolCampuses(character.city, stage)[0].id, programId: `school-${stage}`,
    level: stage, startedYear, duration, yearsCompleted, yearsFunded: yearsCompleted + 1, ...(entryYear !== undefined && { policyVersion: 1 as const }),
    tuition: 0, performance: startingPerformance(character), performanceRecorded: true, attendance: 86, stress: 10,
  };
}

export function institutionName(id: string) {
  return institutionById.get(id)?.name ?? schoolCampusById.get(id)?.name ?? id;
}

export function schoolTuition(life: Life, campusId: string) {
  const campus = schoolCampusById.get(campusId);
  return campus && !campus.public ? localExpense(worldForCity(life, campus.city), campus.city, policyForCity(campus.city).education.privateSchoolFee) : 0;
}

export function academicProgramName(id: string) {
  const stage = id.slice(7);
  return programById.get(id)?.title ?? (isSchoolStage(stage) ? educationLabels[stage] : id);
}

export function migrateAcademics(life: Life) {
  const { character } = life;
  const stage = character.education;
  if (isSchoolStage(stage)) life.academic.enrollment = { ...schoolEnrollment(character, stage), performanceRecorded: false };
  if (stage === 'completed' && character.age >= 18) {
    const year = character.birthYear + 18;
    life.academic.qualifications.push({
      level: 'high-school', title: 'High School Diploma', institutionId: schoolCampuses(character.city, 'high')[0].id,
      programId: 'school-high', year, performance: null, careerEligibility: ['entry-level'],
    });
  }
}

export function highestQualification(life: Life) {
  return life.academic.qualifications.reduce<AcademicState['qualifications'][number] | undefined>((best, item) =>
    !best || qualificationRank[item.level] >= qualificationRank[best.level] ? item : best, undefined);
}

export function educationStatus(life: Life) {
  const enrollment = life.academic.enrollment;
  if (enrollment) {
    const school = schoolCampusById.get(enrollment.institutionId);
    return school && school.countryId !== 'veyra' ? school.name : academicProgramName(enrollment.programId);
  }
  if (life.character.age < policyForCity(life.character.city).education.entry) return educationLabels.early;
  return highestQualification(life)?.title ?? 'Not enrolled';
}

export function chooseEducationPath(life: Life, path: GraduationPath) {
  life.academic.path = path;
  life.academic.gapUntil = path === 'gap-year' ? life.year + 1 : null;
}

export function isTuitionDue(enrollment: Enrollment) {
  return enrollment.yearsFunded === enrollment.yearsCompleted;
}

const majorOf = (id: string) => programById.get(id)?.major ?? id;

export function entryQualifications(life: Life, program: Program): Qualification[] {
  return life.academic.qualifications.filter(({ level, programId }) => meetsProgramPrerequisite(program, level, programId));
}

export function academicMerit(life: Life) {
  const achievements = life.academic.achievements ?? [];
  const academic = achievements.filter(({ kind }) => kind === 'academic').length;
  const clubs = achievements.length - academic;
  return Math.min(8, academic * 2) + Math.min(8, clubs * 2);
}

function admissionGrades(life: Life, program: Program) {
  const previous = entryQualifications(life, program).reduce<number | null>((best, { performance }) =>
    performance !== null && (best === null || performance > best) ? performance : best, null);
  return previous ?? life.academic.history.at(-1)?.performance ?? startingPerformance(life.character);
}

export function admissionsScore(life: Life, program: Program) {
  const { attributes, talent } = life.character;
  const competencies = programCompetencies(program.id);
  const relevantAwards = (life.academic.achievements ?? []).filter(({ club }) => club && competencies.includes(schoolClub(club).skill)).length;
  return clamp(Math.round(admissionGrades(life, program) * .56 + attributes.smarts * .26 + attributes.discipline * .18 +
    (program.aptitude && program.aptitude === talent ? 7 : 0) + academicMerit(life) + Math.min(4, relevantAwards * 2)));
}

export function admissionMinimum(program: Program) {
  return program.level === 'equivalency' ? program.minimumScore :
    Math.max(program.minimumScore, institutionById.get(program.institutionId)?.admissionScore ?? 0) +
      (program.policyVersion ? policyForCountry(institutionById.get(program.institutionId)!.countryId).education.admission : 0);
}

export function latestApplication(life: Life, programId: string) {
  return life.academic.applications.findLast((item) => item.programId === programId);
}

function issueForApplication(life: Life, program: Program, existingOffer: boolean) {
  const legal = academicLegalIssue(life, program);
  if (legal) return legal;
  const minimumAge = programAdmissionAge(program);
  if (life.character.age < minimumAge) return `Applications open at age ${minimumAge}.`;
  if (life.academic.enrollment) return 'Finish or leave your current program first.';
  if (life.academic.gapUntil !== null && life.year < life.academic.gapUntil) return 'Your gap year is still in progress.';
  if (life.academic.qualifications.some((item) => item.programId === program.id ||
    (program.track === 'professional' && !!program.baseProgramId &&
      programById.get(item.programId)?.baseProgramId === program.baseProgramId) ||
    (program.level === 'undergraduate' && item.level === 'undergraduate' && majorOf(item.programId) === majorOf(program.id)) ||
    (program.level === 'equivalency' && item.level === 'high-school'))) return 'You already hold this qualification.';
  if (life.academic.history.some((item) => item.programId === program.id && item.endedYear === life.year &&
    (item.outcome === 'withdrawn' || item.outcome === 'failed'))) {
    return 'You can reapply to this program next year.';
  }
  if (existingOffer) return null;
  if (program.legacy || program.superseded) return 'Select the current program in this institution’s catalog.';
  if (program.requires && !life.academic.qualifications.some(({ level }) => level === program.requires)) {
    return program.requires === 'high-school' ? 'A high school qualification is required.' :
      program.requires === 'postgraduate' ? 'Complete the relevant master’s degree first.' : 'An undergraduate degree is required.';
  }
  const eligible = entryQualifications(life, program);
  if (program.requires && !eligible.length) {
    return program.prerequisite ? `Requires ${academicProgramName(program.prerequisite)}.` :
      program.entry?.majors ? `Requires a degree in ${program.entry.majors.map(academicProgramName).join(', ')}.` : 'An eligible qualification is required.';
  }
  if (program.entry && (life.character.attributes.smarts < program.entry.smarts ||
    !eligible.some(({ performance }) => (performance ?? 0) >= program.entry!.grades))) {
    return `Requires ${program.entry.smarts} Smarts and ${program.entry.grades}% Grades in an eligible degree.`;
  }
  return null;
}

export function availableOffer(life: Life, programId: string) {
  const application = latestApplication(life, programId);
  return application?.result === 'accepted' && life.year <= application.year + 2 ? application : undefined;
}

export function tuitionForProgram(life: Life, program: Program) {
  const enrollment = life.academic.enrollment;
  const offer = availableOffer(life, program.id);
  if (enrollment?.programId === program.id) return enrollment.tuition;
  return offer ? offer.tuition ?? program.tuition : currentProgramTuition(life, program);
}

function currentProgramTuition(life: Life, program: Program) {
  const city = institutionById.get(program.institutionId)!.city;
  return programTuition(worldForCity(life, city), program);
}

export function termCost(life: Life, enrollment: Enrollment) {
  return enrollment.tuition - (scholarshipFor(life, enrollment.id)?.annualAmount ?? 0);
}

const parentsForTuition = (life: Life) => legalCaregivers(life).flatMap((id) => {
  const person = findContact(life, id);
  return caregiverAvailable(life, person) ? [person] : [];
});
const parentRequest = (offerId: string) => `tuition-parent:${offerId}`;

function tuitionIssue(life: Life, id: string, amount: number, funding: TuitionFunding) {
  if (!tuitionFunding.includes(funding)) return 'Choose a valid tuition payment method.';
  if (!amount) return funding === 'cash' ? null : 'Your tuition is already covered.';
  if (funding === 'cash') return life.character.bank < amount ? 'Your cash does not cover this year’s tuition.' : null;
  if (life.character.bank + amount > Number.MAX_SAFE_INTEGER) return 'This payment exceeds the account limit.';
  if (funding === 'student-loan') {
    if (!policyForCity(life.character.city).education.loans && life.academic.enrollment?.funding !== 'student-loan') {
      return 'National student loans are unavailable for new agreements.';
    }
    if (isSchoolStage(life.academic.enrollment?.level)) return 'Student loans apply to higher education.';
    return studentLoanIssue(life, amount);
  }
  if (!parentsForTuition(life).length) return 'There is no caregiver available to ask.';
  return life.usedActions.includes(parentRequest(id)) ? 'You already asked about this tuition this year.' : null;
}

function arrangeTuition(life: Life, id: string, amount: number, funding: TuitionFunding) {
  if (funding === 'cash') return true;
  if (funding === 'student-loan') {
    issueStudentLoan(life, amount, id);
    record(life, 'school', 'I took out a student loan for tuition. Repayment starts the year after my studies end.');
    return true;
  }
  life.usedActions.push(parentRequest(id));
  for (const parent of parentsForTuition(life)) {
    const profile = npcProfile(life, parent);
    if (profile.savings - profile.commitments < amount) continue;
    const willingness = clamp(18 + parent.bond.trust * .25 + parent.bond.affection * .14 +
      profile.traits.empathy * .25 + profile.traits.ambition * .15 - profile.traits.materialism * .14 -
      Math.min(23, amount / Math.max(1, profile.savings) * 40));
    if (npcRandom(life, `tuition-support:${id}:${parent.id}`, life.year).next() * 100 >= willingness) continue;
    ensureNpc(life, parent).savings -= amount;
    record(life, 'school', `${parent.name} agreed to pay this year’s tuition from their savings.`, { bank: amount }, 'relationships');
    return true;
  }
  recordNotice(life, 'school', 'Tuition Support Declined', 'My family couldn’t commit to paying this year’s tuition.');
  return false;
}

export function academicActionIssue(life: Life, action: AcademicAction, immigration = false): string | null {
  if (life.character.causeOfDeath) return 'This life has already ended.';
  if (life.pending) return 'Resolve the pending decision first.';
  if (!immigration && (action.type === 'apply-program' || action.type === 'enroll-program') &&
    currentResidency(life).type === 'Expired Residency') return 'Renew your residence permit before starting a new program.';
  const enrollment = life.academic.enrollment;
  if (action.type === 'school-club') return schoolClubIssue(life, action);
  if (action.type === 'change-school') {
    if (!enrollment || !isSchoolStage(enrollment.level)) return 'You are not enrolled in school.';
    if (!schoolCampuses(life.character.city, enrollment.level).some(({ id }) => id === action.institutionId)) return 'Choose a campus in your city.';
    if (enrollment.institutionId === action.institutionId) return 'You already attend this school.';
    return life.usedActions.includes('change-school') ? 'You can change schools again next school year.' : null;
  }
  if (action.type === 'drop-out') {
    const leaving = policyForCity(life.character.city).education.leaving;
    return !enrollment ? 'You are not enrolled.' :
      isSchoolStage(enrollment.level) && life.character.age < leaving ? `Dropping out is available from age ${leaving}.` : null;
  }
  if (action.type === 'pay-tuition') {
    if (!enrollment || !isTuitionDue(enrollment)) return 'There is no tuition due.';
    return tuitionIssue(life, enrollment.id, termCost(life, enrollment), action.funding ?? 'cash');
  }
  if (!('programId' in action)) return 'This education action is unavailable.';
  const program = programById.get(action.programId);
  if (!program || institutionById.get(program.institutionId)?.countryId !== countryOf(life.character.city)) return 'This program is unavailable.';
  const offer = availableOffer(life, program.id);
  if (action.type === 'apply-scholarship') {
    if (!policyForCity(life.character.city).education.scholarships) return 'National scholarships are unavailable for new applicants.';
    const eligibility = enrollment?.programId === program.id ? enrollment : offer;
    if (!eligibility || !program.scholarshipScore) return 'This scholarship requires an eligible offer or enrollment.';
    return scholarshipRequestIssue(life, program, eligibility.id, action.scholarship ?? 'academic',
      enrollment?.programId === program.id ? enrollment.performance : admissionGrades(life, program), tuitionForProgram(life, program));
  }
  const issue = issueForApplication(life, program, action.type === 'enroll-program' && !!offer);
  if (issue) return issue;
  if (action.type === 'apply-program') {
    if (offer) return 'You already have a valid offer.';
    if (latestApplication(life, program.id)?.year === life.year) return 'You already applied to this program this year.';
    return null;
  }
  if (!offer) return 'Apply and receive an offer before enrolling.';
  if (life.career.current && jobById.get(life.career.current.jobId)?.type === 'full-time') return 'Switch to part-time work or resign before enrolling.';
  const aid = scholarshipFor(life, offer.id)?.annualAmount ?? 0;
  return tuitionIssue(life, offer.id, (offer.tuition ?? program.tuition) - aid, action.funding ?? 'cash');
}

function fundTerm(life: Life, enrollment: Enrollment) {
  if (!isTuitionDue(enrollment) || termCost(life, enrollment) > life.character.bank) return false;
  const aid = scholarshipFor(life, enrollment.id);
  const year = enrollment.yearsCompleted + 1;
  const title = academicProgramName(enrollment.programId);
  let tuition = termCost(life, enrollment);
  if (aid && aid.annualAmount) {
    aid.receivedTotal += aid.annualAmount;
    const credited = Math.min(aid.annualAmount, Number.MAX_SAFE_INTEGER - life.character.bank);
    tuition += credited;
    record(life, 'school', `I received my ${title} scholarship for year ${year}.`, { bank: credited }, 'scholarship');
  }
  if (enrollment.tuition) record(life, 'school', `I paid ${title} tuition for year ${year}.`, { bank: -tuition }, 'tuition');
  enrollment.yearsFunded += 1;
  return true;
}

function recordCompletion(life: Life, enrollment: Enrollment, outcome: AcademicRecord['outcome']) {
  closeSchoolClubMembership(life, enrollment, outcome);
  life.academic.history.push({
    enrollmentId: enrollment.id,
    institutionId: enrollment.institutionId, programId: enrollment.programId, level: enrollment.level,
    startedYear: enrollment.startedYear, endedYear: life.year,
    performance: enrollment.performanceRecorded ? enrollment.performance : null, outcome,
  });
  endStudentLoanDeferral(life, enrollment.id);
  life.academic.enrollment = null;
}

export function interruptForIncarceration(life: Life) {
  const enrollment = life.academic.enrollment;
  if (!enrollment) return;
  if (isSchoolStage(enrollment.level)) life.academic.leftSchool = true;
  recordCompletion(life, enrollment, 'withdrawn');
  record(life, 'school', `My enrollment in ${academicProgramName(enrollment.programId)} ended when I entered prison.`);
}

export function performAcademicAction(life: Life, action: AcademicAction, immigration = false) {
  const issue = academicActionIssue(life, action, immigration);
  if (issue) return issue;
  if (action.type === 'school-club') {
    performSchoolClubAction(life, action);
  } else if (action.type === 'change-school') {
    const previous = life.academic.enrollment!;
    const stage = previous.level as SchoolStage;
    const campus = schoolCampusById.get(action.institutionId)!;
    const legacy = campus.public && life.schoolContacts.some((person) =>
      person.stage === stage && !person.cohortId && person.city === life.character.city);
    const id = legacy ? previous.programId : schoolCohortId(stage, campus.code);
    const { extracurricular, clubYears: _clubYears, clubLeader: _clubLeader, clubPerformance: _clubPerformance, ...progress } = previous;
    if (previous.institutionId !== campus.id) recordCompletion(life, previous, 'transferred');
    const tuition = schoolTuition(life, campus.id);
    life.academic.enrollment = { ...progress, id, institutionId: campus.id, startedYear: life.year, tuition,
      yearsFunded: tuition === 0 ? progress.yearsCompleted + 1 : progress.yearsFunded,
      ...(tuition > 0 && { policyVersion: 1 as const }) };
    life.usedActions.push('change-school');
    if (!legacy && !life.schoolContacts.some(({ cohortId }) => cohortId === id)) {
      meetClass(life, createSchoolClass(life, stage, false, id), campus.name);
    }
    const club = extracurricular ? ` I left ${schoolClub(extracurricular).name} at my previous school.` : '';
    recordNotice(life, 'school', 'School Changed', `I transferred to ${campus.name} and kept my school progress.${club}`);
  } else if (action.type === 'pay-tuition') {
    const enrollment = life.academic.enrollment!;
    const method = action.funding ?? 'cash';
    if (arrangeTuition(life, enrollment.id, termCost(life, enrollment), method) && fundTerm(life, enrollment)) enrollment.funding = method;
  } else if (action.type === 'drop-out') {
    const enrollment = life.academic.enrollment!;
    if (isSchoolStage(enrollment.level)) life.academic.leftSchool = true;
    recordCompletion(life, enrollment, 'withdrawn');
    record(life, 'school', `I withdrew from ${academicProgramName(enrollment.programId)}.`);
  } else if ('programId' in action) {
    const program = programById.get(action.programId)!;
    if (action.type === 'apply-program') {
      const score = admissionsScore(life, program);
      const random = seededRandom(life.random);
      const roll = random.integer(-7, 5);
      life.random = random.state;
      const accepted = score >= admissionMinimum(program) - 4 && score + roll >= admissionMinimum(program);
      life.academic.applications.push({
        id: `${program.id}-${life.year}`, programId: program.id, year: life.year, score,
        result: accepted ? 'accepted' : 'rejected', ...(accepted && { tuition: currentProgramTuition(life, program) }),
      });
      recordNotice(life, 'school', accepted ? 'Admission Offer' : 'Admission Decision',
        accepted ? `I was offered a place in ${program.title}.` : `My application for ${program.title} was declined.`);
    } else if (action.type === 'apply-scholarship') {
      const active = life.academic.enrollment?.programId === program.id ? life.academic.enrollment : undefined;
      applyForScholarship(life, program, active?.id ?? availableOffer(life, program.id)!.id, action.scholarship ?? 'academic',
        active?.performance ?? admissionGrades(life, program), tuitionForProgram(life, program));
    } else if (action.type === 'enroll-program') {
      const offer = availableOffer(life, program.id)!;
      const method = action.funding ?? 'cash';
      const tuition = offer.tuition ?? program.tuition;
      const amount = tuition - (scholarshipFor(life, offer.id)?.annualAmount ?? 0);
      if (!arrangeTuition(life, offer.id, amount, method)) return null;
      offer.result = 'enrolled';
      const enrollment: Enrollment = {
        id: offer.id, programId: program.id, level: program.level, institutionId: program.institutionId,
        startedYear: life.year, duration: program.duration, yearsCompleted: 0, yearsFunded: 0, tuition,
        performance: startingPerformance(life.character), performanceRecorded: true, attendance: 86, stress: 12, funding: method,
      };
      life.academic.enrollment = enrollment;
      if (program.level === 'postgraduate') {
        continueStudentLoanDeferral(life, enrollment.id, life.academic.qualifications
          .filter(({ level, year }) => year === life.year && (level === 'undergraduate' || level === 'postgraduate'))
          .map(({ programId }) => programId));
      }
      record(life, 'school', `I enrolled in ${program.title} at ${institutionName(program.institutionId)}.`);
      meetClass(life, createProgramClass(life, enrollment), institutionName(program.institutionId), true);
      fundTerm(life, enrollment);
    }
  }
  return null;
}

function annualPerformance(life: Life, enrollment: Enrollment, random: ReturnType<typeof seededRandom>) {
  const { attributes, talent } = life.character;
  const aptitude = programById.get(enrollment.programId)?.aptitude ?? 'academic';
  const effort = enrollment.studyEffort ?? 0;
  const effortBonus = [0, 4, 7, 9][effort] ?? 0;
  const supported = enrollment.improvementPlan && effort > 0;
  const attendance = clamp(Math.round(enrollment.attendance * .68 + (attributes.discipline * .45 + attributes.health * .55) * .32 +
    effort + (supported ? 4 : 0) + random.integer(-3, 3)));
  enrollment.attendance = onMedicalLeave(life) ? Math.max(enrollment.attendance, attendance) : attendance;
  enrollment.stress = clamp(enrollment.stress - 6);
  const grief = Math.max(0, ...Object.values(life.social.relationships).map(({ grief }) => grief?.intensity ?? 0));
  const target = attributes.smarts * .27 + attributes.discipline * .19 + enrollment.attendance * .25 +
    attributes.health * .13 + (100 - enrollment.stress) * .10 + (100 - attributes.stress) * .06 +
    (talent === aptitude ? 4 : 0) + effortBonus + (supported ? 3 : 0) + lifestyleReadiness(life) - medicalFocusPenalty(life) - grief * .08;
  enrollment.performance = clamp(Math.round(enrollment.performance * .55 + target * .45 + random.integer(-4, 3)));
  enrollment.performanceRecorded = true;
  delete enrollment.studyEffort;
  delete enrollment.improvementPlan;
}

function recordAcademicYear(life: Life, enrollment: Enrollment) {
  const { performance, attendance } = enrollment;
  if (performance >= 85 && attendance >= 75) {
    const title = performance >= 94 ? 'Academic Excellence Award' : 'Honor Roll';
    (life.academic.achievements ??= []).push({ kind: 'academic', title, year: life.year,
      institutionId: enrollment.institutionId, programId: enrollment.programId });
    recordNotice(life, 'school', title, `I finished the year with ${performance}% Grades and received academic recognition.`,
      { happiness: 4, reputation: 1 });
    return;
  }
  record(life, 'school', `My annual results were ${performance}% Grades and ${attendance}% attendance.`);
}

function graduate(life: Life, enrollment: Enrollment, program?: Program) {
  const schoolDiploma = enrollment.level === 'high';
  const level = schoolDiploma || enrollment.level === 'equivalency' ? 'high-school' :
    program?.level === 'vocational' || program?.level === 'postgraduate' ? program.level : 'undergraduate';
  const title = program?.qualification ?? 'High School Diploma';
  life.academic.qualifications.push({
    level, title, institutionId: enrollment.institutionId, programId: enrollment.programId,
    year: life.year, performance: enrollment.performance, careerEligibility: [...(program?.careerEligibility ?? ['entry-level'])],
  });
  recordCompletion(life, enrollment, 'graduated');
  const story = schoolDiploma ? 'I graduated from high school.' : `I earned my ${title}.`;
  const effects = { smarts: 2, discipline: 1 };
  recordNotice(life, 'school', 'Graduation', story, effects);
  return level === 'high-school';
}

export function advanceAcademics(life: Life, random: ReturnType<typeof seededRandom>, completedActions: readonly string[] = life.usedActions) {
  const { character, academic } = life;
  if (academic.gapUntil !== null && life.year >= academic.gapUntil) academic.gapUntil = null;
  const policy = policyForCity(character.city).education;
  const nextStage = educationAt(character.age, policy);
  character.education = nextStage;
  const enrollment = academic.enrollment;
  let graduatedHigh = false;
  let completedSchool: 'primary' | 'secondary' | undefined;
  if (enrollment && !isTuitionDue(enrollment)) {
    const wasOnProbation = enrollment.probation;
    annualPerformance(life, enrollment, random);
    recordAcademicYear(life, enrollment);
    settleSchoolClub(life, enrollment, completedActions);
    reviewScholarship(life, enrollment);
    if (enrollment.performance >= 45 && enrollment.attendance >= 45) {
      developAcademicSkills(life, enrollment.programId, enrollment.performance >= 75 ? 3 : 2);
    }
    const absenceRisk = enrollment.attendance < 42 && !onMedicalLeave(life);
    const serious = enrollment.performance < 32 || absenceRisk;
    const finalYear = enrollment.yearsCompleted + 1 >= enrollment.duration;
    const schoolRules = enrollment.policyVersion ? policy : policyForCountry('veyra').education;
    const finalHighSchoolRisk = finalYear && enrollment.level === 'high' &&
      (enrollment.performance < schoolRules.graduationGrade || (enrollment.attendance < schoolRules.graduationAttendance && !onMedicalLeave(life)));
    if (absenceRisk && enrollment.probation && enrollment.attendance < 30 && character.age >= policy.leaving) {
      if (isSchoolStage(enrollment.level)) academic.leftSchool = true;
      recordCompletion(life, enrollment, 'failed');
      recordNotice(life, 'school', 'Enrollment Terminated',
        'I lost my place after repeatedly missing classes while on academic probation.', { happiness: -6, stress: 5 });
      return false;
    }
    if (wasOnProbation && !isSchoolStage(enrollment.level) && enrollment.performance < 32 && !onMedicalLeave(life)) {
      recordCompletion(life, enrollment, 'failed');
      recordNotice(life, 'school', 'Academic Dismissal',
        'I stayed below the minimum Grades while on probation and lost my place in the program.', { happiness: -5, stress: 4 });
      return false;
    }
    if (serious || finalHighSchoolRisk || enrollment.performance < 43 || (enrollment.attendance < 52 && !onMedicalLeave(life))) {
      if (!enrollment.probation) record(life, 'school', 'I was placed on academic probation after falling behind.');
      enrollment.probation = true;
    } else delete enrollment.probation;
    if ((serious || finalHighSchoolRisk) && isSchoolStage(enrollment.level) && !enrollment.repeatedYear) {
      enrollment.repeatedYear = true;
      character.education = enrollment.level;
      recordNotice(life, 'school', 'School Year Repeated', 'I had to repeat the school year. My teachers gave me another chance to catch up.', { happiness: -4, stress: 4 });
      offerAcademicDecision(life, enrollment);
      return false;
    }
    enrollment.yearsCompleted += 1;
    const program = programById.get(enrollment.programId);
    if (enrollment.yearsCompleted >= enrollment.duration) {
      if (enrollment.level === 'primary' || enrollment.level === 'secondary') {
        completedSchool = enrollment.level;
        recordCompletion(life, enrollment, 'completed');
      } else if (enrollment.performance < (program ? 48 : schoolRules.graduationGrade) ||
        (enrollment.attendance < (program ? 45 : schoolRules.graduationAttendance) && !onMedicalLeave(life))) {
        recordCompletion(life, enrollment, 'failed');
        record(life, 'school', `I finished ${academicProgramName(enrollment.programId)} without meeting the graduation requirements.`);
      } else {
        graduatedHigh = graduate(life, enrollment, program);
      }
    } else if (((enrollment.funding === 'parents' || enrollment.funding === 'student-loan') && termCost(life, enrollment) > 0) ||
      !fundTerm(life, enrollment)) {
      record(life, 'school', `My next year of ${academicProgramName(enrollment.programId)} is on hold until I can pay tuition.`);
    }
    if (academic.enrollment?.id === enrollment.id) offerAcademicDecision(life, enrollment);
  }
  const finishedHigh = academic.history.some(({ level, outcome }) => level === 'high' && (outcome === 'graduated' || outcome === 'failed'));
  const entering = completedSchool === 'primary' ? 'secondary' : completedSchool === 'secondary' ? 'high' : finishedHigh ? 'completed' : nextStage;
  if (!academic.enrollment && !academic.leftSchool && isSchoolStage(entering)) {
    academic.enrollment = schoolEnrollment(character, entering, life.year);
    if (completedSchool && enrollment) {
      academic.enrollment.performance = Math.round(enrollment.performance * .6 + academic.enrollment.performance * .4);
    }
    const campus = schoolCampusById.get(academic.enrollment.institutionId)!;
    const schoolName = campus.countryId === 'veyra' ? educationLabels[entering].toLowerCase() : campus.name;
    record(life, 'school', `I started ${schoolName}.`, { smarts: 2, discipline: 1 });
    if (!life.schoolContacts.some((contact) => contact.stage === entering && !contact.cohortId)) {
      meetClass(life, createSchoolClass(life, entering), schoolName);
    }
  }
  if (isSchoolStage(academic.enrollment?.level)) character.education = academic.enrollment.level;
  else if (finishedHigh) character.education = 'completed';
  return graduatedHigh;
}
