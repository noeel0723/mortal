import { institutionById, programById, programs } from '../data/academics.ts';
import { employerById, employersForJob } from '../data/employers.ts';
import { countries, countryOf, residenceLocation } from '../data/geography.ts';
import type { City } from '../data/geography.ts';
import { jobById } from '../data/jobs.ts';
import { academicActionIssue, availableOffer, performAcademicAction } from './academics.ts';
import { conditionalHiringDecision, vacancies, vacancyIssue } from './career.ts';
import { recordNotice } from './eventNotices.ts';
import { destinationWorld } from './internationalWorld.ts';
import { interviewQuestion } from './interview.ts';
import { internationalLegalIssue } from './legalStatus.ts';
import type { ImmigrationApplication, MigrationAction } from './migrationTypes.ts';
import type { Life } from './types.ts';

export const requiresEvidence = (application: Pick<ImmigrationApplication, 'pathway'>) =>
  application.pathway === 'employment' || application.pathway === 'education';
export const hasMoveDecision = (application: ImmigrationApplication) =>
  application.status === 'conditional' || application.status === 'approved';

function destinationContext(life: Life, city: City, bank = life.character.bank): Life {
  const country = countryOf(city);
  return { ...life, world: destinationWorld(life, country), character: {
    ...life.character, ...residenceLocation(city), country: countries[country].name, bank,
  }, academic: { ...life.academic, enrollment: null }, career: { ...life.career, current: null } };
}

export function immigrationVacancies(life: Life, city: City) {
  const context = destinationContext(life, city);
  return vacancies(context).filter((item) => item.employer.city === city && item.job.type === 'full-time' &&
    !vacancyIssue(context, item, true)).map((item) => ({ ...item,
      interview: interviewQuestion(context, item.id, item.job, item.employer) }));
}

export function immigrationPrograms(life: Life, city: City) {
  const context = destinationContext(life, city);
  return programs.filter((program) => institutionById.get(program.institutionId)?.city === city &&
    (availableOffer(context, program.id) || !academicActionIssue(context, { type: 'apply-program', programId: program.id }, true)));
}

export function immigrationJobOffer(life: Life, application: ImmigrationApplication) {
  const context = destinationContext(life, application.city);
  return application.jobs?.findLast((item) => {
    if (item.result !== 'offered' || item.expires < life.year) return false;
    const job = jobById.get(item.jobId);
    const employer = employerById.get(item.employerId);
    return !!job && !!employer && employer.city === application.city &&
      employersForJob(job.id).some(({ id }) => id === employer.id) &&
      !vacancyIssue(context, { id: item.id, job, employer, salary: item.salary,
        factor: item.factor ?? 10000, competition: item.competition ?? 50 });
  });
}

export function immigrationEvidenceIssue(life: Life, application: ImmigrationApplication, bank = life.character.bank) {
  const legal = internationalLegalIssue(life, countryOf(application.city), application.pathway === 'returning' ? 'visit' : 'review');
  if (legal) return legal;
  if (application.pathway === 'employment') {
    return immigrationJobOffer(life, application) ? null :
      application.jobs?.some(({ result, expires }) => result === 'offered' && expires >= life.year) ?
        'The offer requires current eligibility and any applicable credential recognition.' : 'Obtain a valid conditional job offer in this city.';
  }
  if (application.pathway !== 'education') return null;
  const study = application.study;
  const admission = life.academic.applications.find(({ id }) => id === study?.admission);
  const program = admission && programById.get(admission.programId);
  if (!study || study.expires < life.year || !program || institutionById.get(program.institutionId)?.city !== application.city ||
    availableOffer(life, program.id)?.id !== study.admission) return 'Obtain a valid admission offer in this city and choose tuition funding.';
  return academicActionIssue(destinationContext(life, application.city, bank), {
    type: 'enroll-program', programId: program.id, funding: study.funding,
  }, true);
}

export function updateImmigrationEvidence(life: Life, action: Extract<MigrationAction, { type: 'immigration-interview' | 'immigration-study' }>) {
  if (life.pending || life.character.causeOfDeath) return 'Resolve the current life event first.';
  const application = life.international?.applications.find(({ id }) => id === action.id);
  if (!application || !hasMoveDecision(application) || application.origin !== countryOf(life.character.city) ||
    life.year > (application.decisionYear ?? application.year) + 2) return 'This application is unavailable.';
  const legal = internationalLegalIssue(life, countryOf(application.city), 'review');
  if (legal) return legal;
  if (action.type === 'immigration-interview' && application.pathway === 'employment') {
    const item = immigrationVacancies(life, application.city).find(({ id }) => id === action.vacancy);
    if (!item || application.jobs?.some(({ id }) => id === item.id)) return 'Choose an open vacancy you have not interviewed for this year.';
    const result = conditionalHiringDecision(destinationContext(life, application.city), item, action.response);
    if (!result) return 'Choose an interview response.';
    const { id, job, employer, salary, factor, competition } = item;
    application.jobs = [...(application.jobs ?? []), { id, jobId: job.id, employerId: employer.id, year: life.year,
      salary, factor, competition, interviewResponse: result.response.id, expires: life.year + 1, result: result.offered ? 'offered' : 'rejected' }];
    recordNotice(life, 'career', result.offered ? 'Conditional Job Offer' : 'Interview Decision',
      result.offered ? `${employer.name} offered me the ${job.title} position in ${employer.city}, subject to relocation and eligibility.` :
        `${employer.name} did not offer me the ${job.title} position in ${employer.city}.`);
  } else if (action.type === 'immigration-study' && application.pathway === 'education') {
    if (action.funding !== 'cash' && action.funding !== 'student-loan') return 'Choose cash or a student loan.';
    const program = programById.get(action.program);
    if (!program || institutionById.get(program.institutionId)?.city !== application.city) return 'Choose a program in your destination city.';
    const context = destinationContext(life, application.city);
    if (!availableOffer(context, program.id)) {
      const issue = performAcademicAction(context, { type: 'apply-program', programId: program.id }, true);
      if (issue) return issue;
      life.random = context.random;
    }
    const admission = availableOffer(context, program.id);
    if (!admission) return null;
    if (action.scholarship) {
      const issue = performAcademicAction(context, { type: 'apply-scholarship', programId: program.id, scholarship: action.scholarship });
      if (issue) {
        recordNotice(life, 'school', 'Scholarship Requirements', issue);
      }
    }
    application.study = { admission: admission.id, funding: action.funding, expires: admission.year + 2 };
  } else return 'This evidence does not match the application pathway.';
  application.evidenceRequired = true;
  application.status = immigrationEvidenceIssue(life, application) ? 'conditional' : 'approved';
  return null;
}
