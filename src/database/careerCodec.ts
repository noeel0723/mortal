import { employerById } from '../data/employers.ts';
import { jobById } from '../data/jobs.ts';
import { professionForJob, professionHasSpecialty, specialties, workplaceSupportsSpecialty } from '../data/professions.ts';
import { professionalScenarios } from '../data/professionalEvents.ts';
import { partTimeWorkAge, retirementAge, workHours } from '../engine/career.ts';
import { policyForCountry } from '../data/nationalPolicies.ts';
import { countryIds } from '../data/geography.ts';
import type { City } from '../data/geography.ts';
import { industries, interviewChoices, interviewEvent, jobOfferEvent, performanceRatings, professionalEvent, workRoles, workplaceIssues } from '../engine/careerTypes.ts';
import { livingCategories } from '../engine/financeTypes.ts';
import type { Transaction } from '../engine/financeTypes.ts';
import { freelanceMinimumAge } from '../data/freelanceGigs.ts';
import { legacySalaryBand, salaryBand, salaryFactorBounds } from '../engine/pricing.ts';
import { isWorkplaceEvent, workplaceDecisionPeople } from '../engine/workplaceEvents.ts';
import { workplaceEmployer } from '../engine/workplace.ts';
import { professionalDecisionContext } from '../engine/professionalDecisions.ts';
import type { Job } from '../data/jobs.ts';
import type { Life } from '../engine/types.ts';

const reasons = ['resigned', 'changed jobs', 'dismissed', 'redundant', 'retired', 'died'];
const reviews = ['new', 'steady', 'strong', 'warning', 'promoted'];
const outcomes = ['interview', 'offered', 'rejected', 'ineligible', 'accepted', 'declined', 'expired'];
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const int = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;
const stat = (value: unknown) => int(value, 0, 100);
const earliestRetirementAge = Math.min(retirementAge, ...countryIds.map((id) => policyForCountry(id).pension.voluntaryAge));
const salaryWithin = (salary: unknown, job: Job, factor: unknown) =>
  (factor === undefined || int(factor, ...salaryFactorBounds)) &&
  (int(salary, ...salaryBand(job, factor)) || int(salary, ...legacySalaryBand(job, factor)));

export function migrateLegacyCareerExperience(value: unknown, year: number, birthYear: number) {
  const earliest = birthYear + partTimeWorkAge;
  if (!object(value) || value.experienceHalf !== undefined || !int(value.experience, 0, Math.max(0, year - earliest)) ||
    !object(value.industryExperience) || !object(value.industryExperienceHalf) || !Array.isArray(value.history)) return;
  const years = value.industryExperience;
  const halves = value.industryExperienceHalf;
  const remainders = Object.entries(halves);
  if (!remainders.length || !remainders.every(([industry, half]) => industries.some((id) => id === industry) && half === 1) ||
    !Object.entries(years).every(([industry, count]) => industries.some((id) => id === industry) && int(count, 0, 115)) ||
    Object.values(years).reduce<number>((total, count) => total + Number(count), 0) !== value.experience) return;

  // Legacy saves incremented general experience only when an individual industry's remainder reached a full year.
  const total = value.experience * 2 + remainders.length;
  if (total > (year - earliest) * 2) return;
  const activeByYear = new Map<number, Job['industry']>();
  const departures = new Map<number, Job['industry']>();
  for (const [index, entry] of [...value.history, ...(value.current === null ? [] : [value.current])].entries()) {
    const current = index === value.history.length;
    if (!object(entry) || !int(entry.startedYear, earliest, year) || typeof entry.jobId !== 'string') return;
    const job = jobById.get(entry.jobId);
    if (!job) return;
    const end = current ? year : entry.endedYear;
    if (!int(end, entry.startedYear, year)) return;
    for (let settled = entry.startedYear + 1; settled <= end; settled++) {
      if (activeByYear.has(settled)) return;
      activeByYear.set(settled, job.industry);
    }
    if (!current && end < year && entry.finalPay !== undefined) {
      if (!int(entry.finalPay, 1, Number.MAX_SAFE_INTEGER) || departures.has(end + 1)) return;
      departures.set(end + 1, job.industry);
    }
  }
  const capacity = new Map<Job['industry'], number>();
  for (let settled = earliest + 1; settled <= year; settled++) {
    const active = activeByYear.get(settled);
    const departure = departures.get(settled);
    if (departure) capacity.set(departure, (capacity.get(departure) ?? 0) + 1);
    if (active) capacity.set(active, (capacity.get(active) ?? 0) + (departure ? 1 : 2));
  }
  if (industries.some((id) => Number(years[id] ?? 0) * 2 + Number(halves[id] ?? 0) > (capacity.get(id) ?? 0))) return;
  value.experience = Math.floor(total / 2);
  if (total % 2) value.experienceHalf = 1;
}

function workContactId(id: string, employerId: string) {
  return [0, 1, 2, 3, 4].some((slot) => {
    const stem = `work-${employerId}-${slot}`;
    if (id === stem) return true;
    if (!id.startsWith(`${stem}-`)) return false;
    const suffix = id.slice(stem.length + 1);
    const generation = Number(suffix);
    return int(generation, 2, Number.MAX_SAFE_INTEGER) && String(generation) === suffix;
  });
}

export function validProfessionalTraining(value: unknown, birthYear: number, year: number) {
  if (value === undefined) return true;
  if (!Array.isArray(value)) return false;
  const ids = new Set<string>();
  let previous = birthYear + 17;
  let underway = false;
  for (const item of value) {
    if (underway || !object(item) || typeof item.id !== 'string' || !Object.hasOwn(specialties, item.id) ||
      ids.has(item.id) || !int(item.startedYear, previous + 1, year) ||
      (item.completedYear !== undefined && !int(item.completedYear, item.startedYear + 1, year))) return false;
    ids.add(item.id);
    underway = item.completedYear === undefined;
    previous = item.startedYear;
  }
  return true;
}

export function validateCareer(value: unknown, year: number, birthYear: number, enrolled: boolean, dead: boolean, savedPerson: (person: unknown) => person is Record<string, unknown>, _city?: City) {
  const minYear = birthYear + partTimeWorkAge;
  const dated = (date: unknown) => int(date, minYear, year);
  if (!object(value) || typeof value.seeking !== 'boolean' || !int(value.experience, 0, Math.max(0, year - minYear)) ||
    (value.experienceHalf !== undefined && value.experienceHalf !== 1) ||
    (value.recruitment !== undefined && typeof value.recruitment !== 'string') ||
    !stat(value.reputation) || !object(value.industryExperience) ||
    !Object.entries(value.industryExperience).every(([key, years]) => industries.some((industry) => industry === key) && int(years, 0, 115)) ||
    (value.industryExperienceHalf !== undefined && (!object(value.industryExperienceHalf) ||
      !Object.entries(value.industryExperienceHalf).every(([key, half]) => industries.some((industry) => industry === key) && half === 1))) ||
    (value.lastExperienceYear !== undefined && !dated(value.lastExperienceYear)) ||
    (value.retiredYear !== null && (!int(value.retiredYear, birthYear + earliestRetirementAge, year) || value.seeking)) ||
    !Array.isArray(value.history) || !Array.isArray(value.contacts) || !Array.isArray(value.applications) ||
    !validProfessionalTraining(value.professionalTraining, birthYear, year) ||
    (value.professionalEventYear !== undefined && !int(value.professionalEventYear, birthYear + 18, year))) return false;
  const generalHalves = value.experience * 2 + (value.experienceHalf === 1 ? 1 : 0);
  const industryHalves = Object.values(value.industryExperience).reduce<number>((total, years) => total + Number(years) * 2, 0) +
    (object(value.industryExperienceHalf) ? Object.values(value.industryExperienceHalf).reduce<number>((total, half) => total + Number(half), 0) : 0);
  if (generalHalves > Math.max(0, year - minYear) * 2 || industryHalves !== generalHalves) return false;
  const training = Array.isArray(value.professionalTraining) ? value.professionalTraining : [];

  function jobRecord(item: unknown): item is Record<string, unknown> {
    if (!object(item) || typeof item.jobId !== 'string' || typeof item.initialJobId !== 'string' || typeof item.employerId !== 'string') return false;
    const job = jobById.get(item.jobId);
    const first = jobById.get(item.initialJobId);
    const employer = employerById.get(item.employerId);
    if (!job || !first || first.industry !== job.industry || !employer?.industries.includes(job.industry) ||
      !int(item.startedYear, birthYear + first.age, year) || !salaryWithin(item.startingSalary, first, item.startingFactor) ||
      !Array.isArray(item.promotions) || !Array.isArray(item.salaryHistory)) return false;
    const start = item.startedYear;
    const end = typeof item.endedYear === 'number' ? item.endedYear : year;
    if (item.demotions !== undefined && !Array.isArray(item.demotions)) return false;
    const changesOfRole: { year: number; from: string; job: Job; kind: 'promotion' | 'demotion' }[] = [];
    for (const kind of ['promotion', 'demotion'] as const) {
      const entries = kind === 'promotion' ? item.promotions : item.demotions ?? [];
      let previous = start;
      for (const change of entries) {
        if (!object(change) || typeof change.from !== 'string' || typeof change.to !== 'string' || !int(change.year, previous + 1, end)) return false;
        const next = jobById.get(change.to);
        if (!next || next.industry !== first.industry) return false;
        changesOfRole.push({ year: change.year, from: change.from, job: next, kind });
        previous = change.year;
      }
    }
    changesOfRole.sort((a, b) => a.year - b.year);
    let previousJob = first;
    let previousYear = start;
    for (const change of changesOfRole) {
      const [lower, higher] = change.kind === 'promotion' ? [previousJob, change.job] : [change.job, previousJob];
      if (change.from !== previousJob.id || change.year <= previousYear ||
        (!lower.promotions.includes(higher.id) && !lower.legacyPromotions?.includes(higher.id))) return false;
      previousJob = change.job;
      previousYear = change.year;
    }
    if (previousJob.id !== job.id) return false;
    let lastSalary = Number(item.startingSalary);
    let lastYear = start;
    let paidRole = first;
    let moves = 0;
    for (const change of item.salaryHistory) {
      if (!object(change) || !int(change.year, lastYear, end)) return false;
      const move = changesOfRole[moves];
      if (change.reason === 'promotion' || change.reason === 'demotion') {
        if (!move || move.year !== change.year || move.kind !== change.reason) return false;
        paidRole = move.job;
        moves++;
      } else if ((change.reason !== 'raise' && change.reason !== 'merit') || (move && move.year < change.year)) return false;
      if (!salaryWithin(change.salary, paidRole, change.factor) ||
        (change.reason === 'demotion' ? Number(change.salary) >= lastSalary : Number(change.salary) <= lastSalary)) return false;
      lastSalary = Number(change.salary);
      lastYear = change.year;
    }
    if (lastSalary !== item.salary || moves !== changesOfRole.length) return false;
    if (item.performanceReviews !== undefined && !Array.isArray(item.performanceReviews)) return false;
    const reviewed = new Map<number, Record<string, unknown>>();
    previousYear = start;
    for (const review of item.performanceReviews ?? []) {
      if (!object(review) || !int(review.year, previousYear + 1, end) || !performanceRatings.some((rating) => rating === review.rating) ||
        (review.rating === 'Medical Leave' ? review.score !== undefined : !stat(review.score))) return false;
      const assessed = changesOfRole.findLast(({ year: changeYear }) => changeYear < Number(review.year))?.job ?? first;
      if (review.jobId !== assessed.id) return false;
      reviewed.set(review.year, review);
      previousYear = review.year;
    }
    if (item.achievements !== undefined && !Array.isArray(item.achievements)) return false;
    const awarded = new Set<string>();
    const roleInYear = (jobId: string, yearOfAction: number) => {
      const active = changesOfRole.findLast(({ year: moved }) => moved <= yearOfAction);
      if (!active) return jobId === first.id;
      return jobId === active.job.id || (active.year === yearOfAction && jobId === active.from);
    };
    for (const award of item.achievements ?? []) {
      if (!object(award) || typeof award.jobId !== 'string') return false;
      if (award.title === 'Outstanding Performance') {
        if (!int(award.year, start + 1, end) || awarded.has(award.jobId)) return false;
        const review = reviewed.get(award.year);
        if (review?.rating !== 'Excellent' || review.jobId !== award.jobId) return false;
        awarded.add(award.jobId);
      } else {
        if (award.title !== 'Professional Excellence' || !int(award.year, start, end) || !roleInYear(award.jobId, award.year) ||
          typeof award.scenario !== 'string' || !Object.hasOwn(professionalScenarios, award.scenario)) return false;
        const profession = professionForJob(award.jobId);
        if (!profession || !professionalScenarios[award.scenario]?.professions.includes(profession) || awarded.has(award.scenario)) return false;
        awarded.add(award.scenario);
      }
    }
    if (item.specialties !== undefined && !Array.isArray(item.specialties)) return false;
    previousYear = start - 1;
    for (const assignment of item.specialties ?? []) {
      if (!object(assignment) || !int(assignment.year, previousYear + 1, end) || typeof assignment.jobId !== 'string' ||
        typeof assignment.id !== 'string' || !roleInYear(assignment.jobId, assignment.year)) return false;
      const profession = professionForJob(assignment.jobId);
      const specialty = specialties[assignment.id];
      if (!profession || !specialty || !professionHasSpecialty(profession, assignment.id) ||
        !workplaceSupportsSpecialty(specialty, employer.id) ||
        !training.some((course) => course.id === assignment.id && typeof course.completedYear === 'number' &&
          course.completedYear <= Number(assignment.year))) return false;
      previousYear = assignment.year;
    }
    return true;
  }

  let previousEnd = minYear;
  for (const job of value.history) {
    if (!jobRecord(job) || !int(job.endedYear, Number(job.startedYear), year) || Number(job.startedYear) < previousEnd ||
      (job.finalPay !== undefined && (Number(job.endedYear) <= Number(job.startedYear) || !int(job.finalPay, 1, Number.MAX_SAFE_INTEGER))) ||
      (job.reason !== 'incarcerated' && !reasons.some((reason) => reason === job.reason))) return false;
    previousEnd = job.endedYear;
  }
  if (value.current !== null) {
    const current = value.current;
    if (dead || value.seeking || value.retiredYear !== null || !jobRecord(current) || Number(current.startedYear) < previousEnd ||
      ![current.performance, current.satisfaction, current.security, current.stress].every(stat) ||
      !int(current.warnings, 0, 3) || !reviews.some((review) => review === current.review)) return false;
    const job = jobById.get(String(current.jobId))!;
    if (!int(current.hours, 6, Math.max(...workHours(job))) || (enrolled && job.type === 'full-time')) return false;
  }
  const ids = new Set<unknown>();
  for (const application of value.applications) {
    if (!object(application) || !dated(application.year) || typeof application.jobId !== 'string' || typeof application.employerId !== 'string' ||
      application.id !== `${application.year}-${application.jobId}-${application.employerId}` || ids.has(application.id) ||
      !outcomes.some((outcome) => outcome === application.result) || ((application.result === 'offered' || application.result === 'interview') &&
        (Number(application.validUntil ?? application.year) < year || value.retiredYear !== null)) ||
      (application.validUntil !== undefined && (!int(application.validUntil, application.year, application.year + 1) ||
        application.result === 'interview' || application.interviewResponse === undefined)) ||
      (application.competition !== undefined && !stat(application.competition)) ||
      (application.interviewResponse !== undefined && !interviewChoices.some((choice) => choice === application.interviewResponse)) ||
      (application.reason !== undefined && typeof application.reason !== 'string')) return false;
    const job = jobById.get(application.jobId);
    if (!job || !employerById.get(application.employerId)?.industries.includes(job.industry) || !salaryWithin(application.salary, job, application.factor)) return false;
    ids.add(application.id);
  }
  const contacts = new Map<string, string>();
  for (const person of value.contacts) {
    const departure = object(person) ? person.departure : undefined;
    if (!savedPerson(person) || typeof person.id !== 'string' || typeof person.employerId !== 'string' ||
      !employerById.has(person.employerId) || !workRoles.some((role) => role === person.role) ||
      !workContactId(person.id, person.employerId) ||
      (person.department !== undefined && !industries.some((industry) => industry === person.department)) ||
      (person.positionStartedYear !== undefined && !dated(person.positionStartedYear)) ||
      (departure !== undefined && (!object(departure) || !dated(departure.year) ||
        (departure.reason !== 'incarcerated' && !reasons.some((reason) => reason === departure.reason)) ||
        (departure.reason === 'died' && person.alive))) ||
      contacts.has(person.id) || typeof person.friend !== 'boolean') return false;
    if (person.positions !== undefined) {
      if (!Array.isArray(person.positions)) return false;
      let previous = minYear;
      for (const position of person.positions) {
        if (!object(position) || typeof position.jobId !== 'string' || typeof position.employerId !== 'string' ||
          !int(position.endedYear, previous, year) ||
          (position.startedYear !== undefined && !int(position.startedYear, previous, position.endedYear)) ||
          !int(position.salary, 0, Number.MAX_SAFE_INTEGER) || !workRoles.some((role) => role === position.role) ||
          !(position.reason === 'promotion' || position.reason === 'incarcerated' || reasons.some((reason) => reason === position.reason))) return false;
        const job = jobById.get(position.jobId);
        if (!job || !employerById.get(position.employerId)?.industries.includes(job.industry)) return false;
        if (position.specialty !== undefined) {
          const profession = professionForJob(job.id);
          if (typeof position.specialty !== 'string' || !profession || !professionHasSpecialty(profession, position.specialty)) return false;
        }
        previous = position.endedYear;
      }
      if (typeof person.positionStartedYear === 'number' && person.positionStartedYear < previous) return false;
    }
    contacts.set(person.id, person.employerId);
  }
  if (value.workplaceEventYear !== undefined && !dated(value.workplaceEventYear)) return false;
  if (value.workplaceIssues !== undefined) {
    if (!Array.isArray(value.workplaceIssues)) return false;
    const open = new Set<string>();
    for (const issue of value.workplaceIssues) {
      if (!object(issue) || typeof issue.person !== 'string' || typeof issue.employerId !== 'string' ||
        !contacts.has(issue.person) || !employerById.has(issue.employerId) || !workplaceIssues.some((kind) => kind === issue.kind) ||
        !dated(issue.year) || !stat(issue.severity) || (issue.resolvedYear !== undefined && !int(issue.resolvedYear, issue.year, year)) ||
        (issue.playerConduct !== undefined && issue.playerConduct !== true)) return false;
      const key = `${issue.employerId}:${issue.person}:${issue.kind}`;
      if (issue.resolvedYear === undefined && open.has(key)) return false;
      if (issue.resolvedYear === undefined) open.add(key);
    }
  }
  return true;
}

export function validateWorkplaceEmployment(life: Life) {
  const contacts = new Map(life.career.contacts.map((person) => [person.id, person]));
  for (const contact of contacts.values()) {
    const company = workplaceEmployer(life, contact);
    if (company && contact.department && contact.positionStartedYear !== undefined &&
      !employerById.get(company)?.industries.includes(contact.department)) return false;
  }
  return (life.career.workplaceIssues ?? []).every((issue) => {
    const person = contacts.get(issue.person);
    return person && (person.employerId === issue.employerId || workplaceEmployer(life, person) === issue.employerId ||
      person.positions?.some((position) => position.employerId === issue.employerId));
  });
}

export function validateProfessionalDecision(life: Life) {
  const decision = life.career.professionalDecision;
  if (life.pending !== professionalEvent) return decision === undefined;
  if (!object(decision) || typeof decision.scenario !== 'string' || !Object.hasOwn(professionalScenarios, decision.scenario) ||
    (decision.colleague !== undefined && typeof decision.colleague !== 'string') || life.character.causeOfDeath) return false;
  const context = professionalDecisionContext(life);
  return !!context && (context.scenario.activity ? life.usedActions.includes('profession:activity') :
    life.career.professionalEventYear === life.year);
}

export function validateWorkplaceDecision(life: Life) {
  const { pending, career } = life;
  const decision = career.workplaceDecision;
  if (!isWorkplaceEvent(pending)) return decision === undefined;
  if (!object(decision) || decision.id !== pending || decision.year !== life.year || career.workplaceEventYear !== life.year ||
    typeof decision.person !== 'string' || (decision.supportingPerson !== undefined &&
      (typeof decision.supportingPerson !== 'string' || decision.supportingPerson === decision.person))) return false;
  const context = workplaceDecisionPeople(life);
  if (!context) return false;
  const incident = pending === 'workplace-bullying' ? 'bullying' : pending === 'workplace-conflict' ? 'conflict' :
    pending === 'workplace-unfair' ? 'unfair' : undefined;
  if (incident) return !!context.supportingPerson && context.supportingPerson.role !== 'Co-worker' &&
    !!career.workplaceIssues?.some((issue) => issue.employerId === decision.employerId && issue.person === decision.person &&
      issue.kind === incident && issue.resolvedYear === undefined);
  return pending !== 'workplace-recognition' || !!context.supportingPerson;
}

export function validateRecruitment(life: Life) {
  const { recruitment, applications } = life.career;
  const { pending } = life;
  const interviews = applications.filter(({ result }) => result === 'interview');
  if (pending !== interviewEvent && pending !== jobOfferEvent) return recruitment === undefined && interviews.length === 0;
  if (!recruitment || life.character.age < partTimeWorkAge || life.character.causeOfDeath || life.career.retiredYear !== null) return false;
  const application = applications.find(({ id }) => id === recruitment);
  return !!application && application.year === life.year && application.competition !== undefined && (pending === interviewEvent ?
    interviews.length === 1 && application.result === 'interview' && application.interviewResponse === undefined :
    interviews.length === 0 && application.result === 'offered' && application.interviewResponse !== undefined);
}

export function validateFinance(value: unknown, year: number, birthYear: number, transactions: readonly Transaction[] = []) {
  if (!object(value) || !object(value.arrears)) return false;
  const arrears = value.arrears;
  const settled = value.lastSettledYear;
  return (settled === null || int(settled, birthYear + freelanceMinimumAge + 1, year) &&
    (settled >= birthYear + partTimeWorkAge + 1 ||
      transactions.some((item) => item.year === settled - 1 && item.category === 'freelance-income' && item.detail?.kind === 'freelance'))) &&
    livingCategories.every((key) => int(arrears[key], 0, Number.MAX_SAFE_INTEGER)) &&
    (value.taxArrears === undefined || int(value.taxArrears, 0, Number.MAX_SAFE_INTEGER)) &&
    (value.supportArrears === undefined || int(value.supportArrears, 0, Number.MAX_SAFE_INTEGER));
}
