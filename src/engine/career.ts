import { currentSportsContract } from './sportsTypes.ts';
import { contextualStyle } from './personalStyle.ts';
import { meetsJobQualification } from './academicRequirements.ts';
import { needsRecognition } from './qualificationRecognition.ts';
import { employerById, employersForJob, workplaceOffersPromotion } from '../data/employers.ts';
import { jobById, jobs } from '../data/jobs.ts';
import { hasProfessionalCertificate, professionForJob } from '../data/professions.ts';
import type { Job } from '../data/jobs.ts';
import { policyForCity, policyForCountry } from '../data/nationalPolicies.ts';
import { countryOf } from '../data/geography.ts';
import type { City } from '../data/geography.ts';
import { schoolClub } from '../data/schoolClubs.ts';
import { skills } from '../data/skills.ts';
import { jobCompetencies } from '../data/skillLinks.ts';
import { recordNotice, resultMeter } from './eventNotices.ts';
import { interviewQuestion } from './interview.ts';
import { clamp, record } from './journal.ts';
import { careerLegalIssue, hiringRecordPenalty, reintegrationCredit } from './legalStatus.ts';
import { adultStigmaHiringPenalty } from './adultLife.ts';
import { lifestyleReadiness } from './lifestyleState.ts';
import { hasAcademicMedicalAccommodation, medicalWorkIssue, onMedicalLeave } from './medicalFunction.ts';
import { npcRandom } from './npcs.ts';
import { marketSalaryFactor, salaryBand } from './pricing.ts';
import { seededRandom } from './random.ts';
import { currentResidency } from './residency.ts';
import { developJobSkills, jobSkillStrength } from './skillIntegration.ts';
import { activeCoworkers, ensureWorkplace, leadershipAvailable, supervisorFor } from './workplace.ts';
import { performWorkplaceInteraction, showWorkplaceOutcome, workplaceInteractionIssue, workplaceReception } from './workplaceInteractions.ts';
import { national } from './world.ts';
import { activeSpecialty, professionalYears, specialtyAllowance, specialtyIssue, takeSpecialtyAction } from './professionalDevelopment.ts';
import { professionalActivityIssue, startProfessionalActivity } from './professionalDecisions.ts';
import { indexBase } from './worldTypes.ts';
import { interviewEvent, jobOfferEvent } from './careerTypes.ts';
import type { CareerAction, CareerEffect, CareerState, CurrentJob, EndReason, Industry, JobApplication, JobRecord, PerformanceRating, SalaryChange } from './careerTypes.ts';
import {
  annualReviewStory, demotionStory, dismissalStory, firstDayStory, layoffStory,
  promotionStory, raiseStory, rejectionStory, resignationStory, retirementStory, workHarderStory,
} from './careerNarratives.ts';
import type { Life } from './types.ts';

export const workAge = policyForCountry('veyra').employment.fullTimeAge;
export const partTimeWorkAge = policyForCountry('veyra').employment.partTimeAge;
export const retirementAge = policyForCountry('veyra').pension.voluntaryAge;
const yearRound = new Set(['retail-assistant', 'cashier', 'barista', 'office-assistant', 'records-clerk', 'junior-developer', 'it-support', 'teacher']);
const extraEffortCount = (life: Life) => life.usedActions.filter((key) => key === 'work-harder').length;

export function initialCareer(): CareerState {
  return { current: null, seeking: false, retiredYear: null, experience: 0, industryExperience: {}, reputation: 0, history: [], applications: [], contacts: [] };
}

export function employmentStatus(life: Life) {
  const career = life.career;
  if (life.character.age < policyForCity(life.character.city).employment.partTimeAge) return 'Not eligible';
  if (career.retiredYear !== null) return 'Retired';
  if (currentSportsContract(life)) return 'Professional athlete';
  if (career.current) return jobById.get(career.current.jobId)?.type === 'part-time' ? 'Part-time employee' : 'Full-time employee';
  if (career.seeking) return 'Job seeker';
  return 'Unemployed';
}

export const activeJobOffer = (application: JobApplication | undefined, year: number) =>
  application?.result === 'offered' && application.year <= year && (application.validUntil ?? application.year) >= year;

export function vacancies(life: Life) {
  const world = life.world;
  const economy = national(world);
  const availableJobs = jobs.flatMap((job) => employersForJob(job.id).flatMap((employer) => {
    if (!Object.hasOwn(world.employers, employer.id) || !leadershipAvailable(life, employer.id, job)) return [];
    const id = `${life.year}-${job.id}-${employer.id}`;
    const random = npcRandom(life, `vacancy:${id}`, life.year);
    const company = world.employers[employer.id]!;
    const sector = world.industries[job.industry];
    const market = world.cities[employer.city];
    const demand = market.industryDemand?.[job.industry] ?? sector.demand;
    const factor = marketSalaryFactor(world, job, employer.id);
    const [minimum, maximum] = salaryBand(job, factor);
    const seniority = Math.min(.34, (life.career.industryExperience[job.industry] ?? 0) * .035);
    const salary = random.integer(minimum + Math.floor((maximum - minimum) * seniority), minimum + Math.floor((maximum - minimum) * (.62 + seniority)));
    const pressure = (economy.unemployment - 560) / 135 + (53 - demand) / 14;
    const competition = random.integer(34, 66) + Math.min(9, job.experience * 2) + Math.round(Math.max(-8, Math.min(13, pressure)));
    const distressed = company.health < 32 || company.demand < 22;
    const yearRoundBoost = yearRound.has(job.id) && company.health >= 38 && company.demand >= 26 ? .19 : 0;
    const hiring = .47 + (economy.labor - 55) / 125 + (demand - 54) / 135 + (company.demand - 55) / 110 +
      (company.health - 60) / 165 + (market.jobs - 53) / 180 + yearRoundBoost - job.experience * .024 - (distressed ? .22 : 0);
    return random.next() < Math.min(.94, Math.max(distressed ? .01 : .05, hiring)) ? [{ id, job, employer, salary, factor, competition }] : [];
  }));
  const offers = new Map(availableJobs.map((vacancy) => [vacancy.id, vacancy]));
  for (const application of life.career.applications) {
    if (application.year !== life.year && !activeJobOffer(application, life.year)) continue;
    const job = jobById.get(application.jobId)!;
    const employer = employerById.get(application.employerId)!;
    if (!Object.hasOwn(world.employers, employer.id)) continue;
    const listing = offers.get(application.id);
    if (application.year < life.year) offers.delete(`${life.year}-${job.id}-${employer.id}`);
    offers.set(application.id, { id: application.id, job, employer, salary: application.salary,
      factor: application.factor ?? indexBase, competition: application.competition ?? listing?.competition ?? 50 });
  }
  return [...offers.values()];
}
export type Vacancy = ReturnType<typeof vacancies>[number];

export function matchingQualifications(life: Life, job: Job) {
  return life.academic.qualifications.filter((credential) => meetsJobQualification(job, credential));
}

export function jobMinimumAge(job: Job, city: City) {
  const rules = policyForCity(city).employment;
  return Math.max(job.age, job.type === 'part-time' ? rules.partTimeAge : rules.fullTimeAge);
}

const qualificationNames: Record<NonNullable<Job['qualification']>, string> = {
  'high-school': 'high school',
  vocational: 'vocational',
  undergraduate: 'undergraduate',
  postgraduate: 'postgraduate',
};

export function jobRequirementIssues(life: Life, job: Job, immigrationProspect = false) {
  const reasons: string[] = [];
  const legal = careerLegalIssue(life, job);
  if (legal) reasons.push(legal);
  const age = jobMinimumAge(job, life.character.city);
  if (life.character.age < age) reasons.push(`Available from age ${age}.`);
  if (life.career.retiredYear !== null) reasons.push('You have retired.');
  if (!immigrationProspect && currentResidency(life).type === 'Expired Residency') {
    reasons.push('Renew your residence permit before taking up a new role.');
  }
  if (!immigrationProspect && currentSportsContract(life)) reasons.push('End your professional sports contract before taking another job.');
  if (job.type === 'full-time' && life.academic.enrollment) reasons.push('Only part-time work fits your current enrollment.');
  if ((job.qualification || job.tags.length) && !matchingQualifications(life, job).length) {
    const label = job.qualification ? `a ${qualificationNames[job.qualification]} qualification` : 'a relevant qualification';
    const fields = job.tags.length ? ` in ${job.tags.map((tag) => tag.replaceAll('-', ' ')).join(' or ')}` : '';
    reasons.push(`Requires ${label}${fields}.`);
  } else if (!immigrationProspect && needsRecognition(life, job.id)) {
    reasons.push('Request recognition of your foreign qualification under Emigrate → Residency.');
  }
  if ((life.career.industryExperience[job.industry] ?? 0) < job.experience) {
    reasons.push(`Requires ${job.experience} years of ${job.industry} experience.`);
  }
  const profession = professionForJob(job.id);
  if (job.certified && profession && professionalYears(life, profession) < job.experience) {
    reasons.push(`Requires ${job.experience} years working in this profession.`);
  }
  if (job.certified && !hasProfessionalCertificate(job.id, life.career.professionalTraining)) {
    reasons.push('Requires a professional certificate in this field.');
  }
  if (job.skill && (life.skills.entries[job.skill.id]?.proficiency ?? 0) < job.skill.minimum) {
    reasons.push(`Requires ${job.skill.minimum}% ${skills[job.skill.id].name} proficiency.`);
  }
  if (!immigrationProspect) {
    const medical = medicalWorkIssue(life, !!job.physical);
    if (medical) reasons.push(medical);
  }
  return reasons;
}

export function jobRequirementsIssue(life: Life, job: Job, immigrationProspect = false) {
  return jobRequirementIssues(life, job, immigrationProspect)[0] ?? null;
}

export function vacancyIssues(life: Life, vacancy: Vacancy, immigrationProspect = false) {
  if (life.career.current?.jobId === vacancy.job.id && life.career.current.employerId === vacancy.employer.id) {
    return ['You already hold this job.'];
  }
  const reasons = jobRequirementIssues(life, vacancy.job, immigrationProspect);
  if (!leadershipAvailable(life, vacancy.employer.id, vacancy.job)) reasons.push('That leadership position is filled.');
  const adultAge = policyForCity(vacancy.employer.city).legal.adulthood;
  if (life.character.age < adultAge && vacancy.employer.city !== life.character.city) {
    reasons.push(`Workers under ${adultAge} must work in their home city.`);
  }
  return reasons;
}

export function vacancyIssue(life: Life, vacancy: Vacancy, immigrationProspect = false) {
  return vacancyIssues(life, vacancy, immigrationProspect)[0] ?? null;
}

export function roleStartedYear(job: Pick<JobRecord, 'startedYear' | 'promotions' | 'demotions'>) {
  return Math.max(job.startedYear, job.promotions.at(-1)?.year ?? 0, job.demotions?.at(-1)?.year ?? 0);
}

export function yearsEmployed(life: Life, job: Pick<JobRecord, 'startedYear'>) {
  return Math.max(0, life.year - job.startedYear);
}

export function timeInCurrentRole(life: Life, job: Pick<JobRecord, 'startedYear' | 'promotions' | 'demotions'>) {
  return Math.max(0, life.year - roleStartedYear(job));
}

export function currentPositionReviews(current: Pick<JobRecord, 'jobId' | 'startedYear' | 'promotions' | 'demotions' | 'performanceReviews'>) {
  const since = roleStartedYear(current);
  return (current.performanceReviews ?? []).filter((review) => review.year > since && review.jobId === current.jobId);
}

export function employmentPeriod(life: Life, settlementYear = life.year) {
  const job = life.career.current;
  const active = job && job.startedYear < settlementYear ? job : undefined;
  const departure = life.career.history.findLast(({ endedYear, finalPay }) =>
    endedYear === settlementYear - 1 && finalPay !== undefined);
  const departureHalves = departure ? 1 : 0;
  const activeHalves = active ? (departure ? 1 : 2) : 0;
  return { departure, departureHalves, active, activeHalves, totalHalves: departureHalves + activeHalves };
}

export function workHours(job: Job) {
  return job.type === 'part-time' ? [Math.max(6, job.hours - 6), job.hours, job.hours + 4] :
    [Math.max(35, job.hours - 5), job.hours, Math.min(50, job.hours + 6)];
}

export function workHourLimit(job: Job, city: City, age: number, student: boolean) {
  const { employment, legal } = policyForCity(city);
  return Math.min(job.type === 'part-time' && student ? employment.schoolHours : Infinity,
    age < legal.adulthood ? employment.minorHours : employment.standardHours + employment.overtime);
}

export function availableWorkHours(life: Life, job: Job, city = life.character.city) {
  const limit = workHourLimit(job, city, life.character.age, !!life.academic.enrollment);
  const [low, , high] = workHours(job);
  return [...new Set([Math.min(low!, limit), contractedWorkHours(life, job, city), Math.min(high!, limit)])].sort((a, b) => a - b);
}

export function contractedWorkHours(life: Life, job: Job, city = life.character.city, age = life.character.age) {
  const standard = job.type === 'full-time' && countryOf(city) !== 'veyra' ? policyForCity(city).employment.standardHours : job.hours;
  return Math.min(standard, job.hours, workHourLimit(job, city, age, !!life.academic.enrollment));
}

export function overtimePay(life: Life, contract: CurrentJob, age = life.character.age) {
  const employer = employerById.get(contract.employerId)!;
  const policy = policyForCity(employer.city).employment;
  const job = jobById.get(contract.jobId)!;
  const ordinary = contractedWorkHours(life, job, employer.city, age);
  const hours = Math.min(contract.hours, workHourLimit(job, employer.city, age, !!life.academic.enrollment));
  const extra = Math.max(0, hours - ordinary);
  return Math.round(contract.salary * extra / ordinary * (job.type === 'full-time' && hours > policy.standardHours ? 1.25 : 1));
}

export function careerActionIssue(life: Life, action: CareerAction) {
  if (action.type === 'professional-activity') return professionalActivityIssue(life);
  if ('specialty' in action) return specialtyIssue(life, action.specialty, action.type === 'professional-training');
  const { career, character } = life;
  const current = career.current;
  if (character.causeOfDeath) return 'This life has already ended.';
  if (life.pending) return 'Resolve the pending decision first.';
  const policies = policyForCity(character.city);
  if (character.age < policies.employment.partTimeAge) return `Part-time work becomes available at age ${policies.employment.partTimeAge}.`;
  if (career.retiredYear !== null) return 'You have retired.';
  if (currentSportsContract(life) && (action.type === 'seek-work' || action.type === 'apply-job' || action.type === 'accept-job' || action.type === 'retire')) {
    return 'End your professional sports contract first.';
  }
  if (currentResidency(life).type === 'Expired Residency' &&
    (action.type === 'seek-work' || action.type === 'apply-job' || action.type === 'accept-job' || action.type === 'request-promotion')) {
    return 'Renew your residence permit before taking up new employment or applying for promotion.';
  }
  if (action.type === 'retire') return character.age < policies.pension.voluntaryAge ? `Retirement opens at age ${policies.pension.voluntaryAge}.` : null;
  if (action.type === 'seek-work') return career.seeking || current ? 'You can already browse listings.' : null;
  if (action.type === 'workplace-interact') {
    const person = career.contacts.find(({ id }) => id === action.person);
    return person ? workplaceInteractionIssue(life, person, action.activity) : 'This workplace contact is unavailable.';
  }
  if ('vacancy' in action) {
    const previous = career.applications.find(({ id }) => id === action.vacancy);
    if (action.type === 'apply-job' && previous) return 'You already applied to this vacancy.';
    if (action.type !== 'apply-job' && !activeJobOffer(previous, life.year)) return 'This offer is no longer available.';
    const vacancy = vacancies(life).find(({ id }) => id === action.vacancy);
    if (!vacancy) return 'This vacancy is no longer available.';
    return action.type === 'accept-job' ? vacancyIssue(life, vacancy) : null;
  }
  if (!current) return 'You are not currently employed.';
  if (action.type === 'work-harder') {
    if (onMedicalLeave(life)) return 'Extra duties are unavailable while on medical leave.';
    if (current.stress >= 88 || character.attributes.health < 30) return 'Rest before taking on extra duties.';
    return extraEffortCount(life) >= 1 ? 'You already put in extra effort at work this year.' : null;
  }
  if (action.type === 'resign') return null;
  if (action.type === 'request-promotion') {
    if (!promotionPositions(current).length) return 'There is no next position on this career path at this employer.';
    if (onMedicalLeave(life)) return 'Promotion meetings resume after medical leave.';
    if (life.usedActions.includes(action.type)) return 'You already requested a promotion this year.';
    return null;
  }
  if (action.type === 'work-hours') {
    if (!availableWorkHours(life, jobById.get(current.jobId)!, employerById.get(current.employerId)!.city).includes(action.hours)) {
      return 'Choose work hours within the local limit for your age and enrollment.';
    }
    return current.hours === action.hours ? 'These are already your hours.' : null;
  }
  if (life.usedActions.includes(action.type)) return 'Already done this year.';
  return null;
}

// All profession profiles are calibrated to the same 1.16 total coefficient sum as the baseline
// formula so recruitment score ranges remain aligned with vacancy competition across industries.
function roleWeights(job: Job) {
  if (job.leadership) return { smarts: .10, discipline: .16, charisma: .16, health: .06, role: .30, skill: .15, grade: .06, rep: .17 };
  if (job.industry === 'Technology' || job.industry === 'Engineering') {
    return { smarts: .14, discipline: .16, charisma: .06, health: .07, role: .35, skill: .18, grade: .08, rep: .12 };
  }
  if (job.industry === 'Creative & Media') {
    return { smarts: .09, discipline: .13, charisma: .11, health: .07, role: .38, skill: .20, grade: .06, rep: .12 };
  }
  if (job.industry === 'Retail' || job.industry === 'Hospitality') {
    return { smarts: .09, discipline: .19, charisma: .19, health: .12, role: .32, skill: .10, grade: .04, rep: .11 };
  }
  return { smarts: .13, discipline: .18, charisma: .11, health: .07, role: .32, skill: .15, grade: .08, rep: .12 };
}

function applicationScore(life: Life, vacancy: Vacancy) {
  const { attributes } = life.character;
  const { job } = vacancy;
  const weights = roleWeights(job);
  const matched = matchingQualifications(life, job);
  const grade = matched.reduce((best, item) => Math.max(best, item.performance ?? 0), 0);
  const attributesForRole = (attributes[job.attributes[0]] + attributes[job.attributes[1]]) / 2;
  const relevant = life.career.industryExperience[job.industry] ?? 0;
  const generalHalves = life.career.experience * 2 + (life.career.experienceHalf ?? 0);
  const relevantHalves = relevant * 2 + (life.career.industryExperienceHalf?.[job.industry] ?? 0);
  const transferableYears = Math.floor(Math.max(0, generalHalves - relevantHalves) / 2);
  const transferable = Math.min(4, transferableYears);
  const competencies = jobCompetencies(job);
  const academicMerit = (life.academic.achievements ?? []).filter(({ kind }) => kind === 'academic').length;
  const clubMerit = (life.academic.achievements ?? []).filter(({ club }) => club && competencies.includes(schoolClub(club).skill)).length;
  return attributes.smarts * weights.smarts + attributes.discipline * weights.discipline +
    attributes.charisma * weights.charisma + attributes.health * weights.health +
    attributesForRole * weights.role + grade * weights.grade + life.career.reputation * weights.rep +
    Math.min(12, relevant * 3) + transferable +
    (matched.length ? 5 : 0) + (!job.qualification ? 5 : 0) + jobSkillStrength(life, job) * weights.skill +
    Math.min(6, clubMerit * 2) + Math.min(5, academicMerit) + contextualStyle(life, 'interview') -
    recentDismissalPenalty(life, job) - hiringRecordPenalty(life, job) - adultStigmaHiringPenalty(life, job.industry) + reintegrationCredit(life);
}

function rejectionHint(life: Life, vacancy: Vacancy, stage: 'shortlist' | 'interview', interviewScore?: number) {
  const { job } = vacancy;
  if (stage === 'interview' && interviewScore !== undefined && interviewScore <= 0) return 'interview' as const;
  if (hiringRecordPenalty(life, job) >= 6) return 'record' as const;
  if (recentDismissalPenalty(life, job) >= 4) return 'dismissal' as const;
  if (job.experience > 0 && (life.career.industryExperience[job.industry] ?? 0) <= job.experience) return 'experience' as const;
  if (jobSkillStrength(life, job) < 35 &&
    (job.skill || job.industry === 'Technology' || job.industry === 'Creative & Media' || job.industry === 'Engineering')) {
    return 'skills' as const;
  }
  if (vacancy.competition >= 62) return 'competition' as const;
  return 'general' as const;
}

function shortlisted(life: Life, vacancy: Vacancy) {
  return applicationScore(life, vacancy) + npcRandom(life, `job-shortlist:${vacancy.id}`, life.year).integer(-9, 10) >= vacancy.competition - 17;
}

function interviewAccepted(life: Life, vacancy: Vacancy, score: number) {
  return applicationScore(life, vacancy) + score + npcRandom(life, `hiring-result:${vacancy.id}`, life.year).integer(-12, 11) >= vacancy.competition;
}

export function conditionalHiringDecision(life: Life, vacancy: Vacancy, choice: string) {
  const response = interviewQuestion(life, vacancy.id, vacancy.job, vacancy.employer).options.find(({ id }) => id === choice);
  if (!response) return;
  return { response, offered: !vacancyIssue(life, vacancy, true) && shortlisted(life, vacancy) && interviewAccepted(life, vacancy, response.score) };
}

function recentDismissalPenalty(life: Life, job: Job) {
  const record = [...life.career.history].reverse().find(({ reason, jobId }) =>
    reason === 'dismissed' && jobById.get(jobId)?.industry === job.industry);
  return record ? Math.max(0, 10 - (life.year - record.endedYear) * 3) : 0;
}

function queueRecruitment(life: Life, vacancyId: string, event: typeof interviewEvent | typeof jobOfferEvent) {
  life.career.recruitment = vacancyId;
  life.pending = event;
  if (!life.seen.includes(event)) life.seen.push(event);
}

export function currentRecruitment(life: Life) {
  const id = life.career.recruitment;
  if (!id) return undefined;
  const application = life.career.applications.find((item) => item.id === id && item.year === life.year);
  const vacancy = application && vacancies(life).find((item) => item.id === id);
  return application && vacancy ? { application, vacancy } : undefined;
}

export function answerRecruitment(life: Life, event: string, choice: string) {
  const pending = currentRecruitment(life);
  if (!pending) return 'This recruitment decision is no longer available.';
  const { application, vacancy } = pending;
  if (event === jobOfferEvent && application.result === 'offered' && (choice === 'accept' || choice === 'decline')) {
    const issue = performCareerAction(life, { type: choice === 'accept' ? 'accept-job' : 'decline-job', vacancy: vacancy.id });
    if (!issue) delete life.career.recruitment;
    return issue;
  }
  if (event !== interviewEvent || application.result !== 'interview') return 'This interview is no longer available.';
  const response = interviewQuestion(life, vacancy.id, vacancy.job, vacancy.employer).options.find(({ id }) => id === choice);
  if (!response) return 'Choose an interview response.';
  application.interviewResponse = response.id;
  const { job, employer } = vacancy;
  const issue = vacancyIssue(life, vacancy);
  record(life, 'career', `At my interview with ${employer.name}, I answered: “${response.label}”`);
  if (!issue && interviewAccepted(life, vacancy, response.score)) {
    application.result = 'offered';
    record(life, 'career', `I received an offer for ${job.title} at ${employer.name}.`);
    queueRecruitment(life, vacancy.id, jobOfferEvent);
  } else {
    application.result = issue ? 'ineligible' : 'rejected';
    if (issue) application.reason = issue;
    delete life.career.recruitment;
    recordNotice(life, 'career', 'Job Rejection', issue ? `I no longer met the requirements. ${issue}` :
      rejectionStory(life, job, employer.name, 'interview', rejectionHint(life, vacancy, 'interview', response.score)));
  }
  return null;
}

export function endEmployment(life: Life, reason: EndReason, atAnnualReview = false) {
  const job = life.career.current;
  if (!job) return;
  const { jobId, initialJobId, employerId, startedYear, startingSalary, startingFactor, salary, salaryHistory,
    promotions, demotions, performanceReviews, achievements, specialties } = job;
  // A departure during play closes half of the current annual period for an established job (at most once per year).
  const alreadySettledDeparture = life.career.history.some((entry) => entry.endedYear === life.year && entry.finalPay !== undefined);
  const finalPay = !atAnnualReview && !alreadySettledDeparture && reason !== 'died' && startedYear < life.year ?
    Math.round((salary + specialtyAllowance(job) + overtimePay(life, job)) / 2) : undefined;
  life.career.history.push({ jobId, initialJobId, employerId, startedYear, startingSalary, salary, salaryHistory, promotions,
    ...(startingFactor !== undefined ? { startingFactor } : {}),
    ...(demotions && { demotions }), ...(performanceReviews && { performanceReviews }), ...(achievements && { achievements }),
    ...(specialties && { specialties }),
    endedYear: life.year, reason, ...(finalPay !== undefined && { finalPay }) });
  life.career.current = null;
  life.career.seeking = reason === 'dismissed' || reason === 'redundant';
}

function startEmployment(life: Life, vacancy: Vacancy) {
  const { job, employer, salary, factor } = vacancy;
  if (life.career.current) endEmployment(life, 'changed jobs');
  life.career.current = {
    jobId: job.id, initialJobId: job.id, employerId: employer.id, startedYear: life.year, startingSalary: salary, startingFactor: factor, salary,
    salaryHistory: [], promotions: [], hours: contractedWorkHours(life, job, employer.city), performance: 50, satisfaction: employer.culture,
    security: employer.stability, stress: job.stress, warnings: 0, review: 'new',
  };
  life.career.seeking = false;
  ensureWorkplace(life, employer.id);
  recordNotice(life, 'career', 'New Job', firstDayStory(life, job, employer.name));
}

function salaryChange(current: CurrentJob, year: number, salary: number, reason: SalaryChange['reason'], factor: number) {
  current.salary = salary;
  current.salaryHistory.push({ year, salary, reason, factor });
}

function requestRaise(life: Life, current: CurrentJob) {
  const job = jobById.get(current.jobId)!;
  const employer = employerById.get(current.employerId)!;
  const factor = marketSalaryFactor(life.world, job, employer.id);
  const [minimum, maximum] = salaryBand(job, factor);
  const company = life.world.employers[employer.id]!;
  const sector = life.world.industries[job.industry];
  const roleTenure = timeInCurrentRole(life, current);
  const employedYears = yearsEmployed(life, current);
  const recent = currentPositionReviews(current).at(-1);
  const evaluation = recent?.score ?? current.performance;
  const chance = clamp(evaluation * .49 + company.flexibility * .19 + Math.min(12, roleTenure * 3 + Math.min(4, employedYears)) +
    (sector.demand - 50) * .18 + (national(life.world).labor - 55) * .18 + (life.character.attributes.charisma - 50) * .14 - 19);
  const drawback = roleTenure < 1 ? 'I needed a full year in the role before salary negotiations.' :
    current.salaryHistory.at(-1)?.year === life.year ? 'My salary had already changed this year.' :
    current.salary >= maximum ? 'I was at the top of the current salary band.' :
    current.warnings > 0 || evaluation < 55 ? 'My employer wanted to see a stronger performance review first.' :
    company.health < 36 || company.flexibility < 25 ? 'The company had frozen discretionary pay increases.' :
    npcRandom(life, `raise:${job.id}:${employer.id}`, life.year).next() * 100 >= chance ?
      'The company decided it could not justify a pay increase in this review cycle.' : null;
  if (!drawback) salaryChange(current, life.year, Math.min(maximum, Math.max(minimum, Math.round(current.salary * 1.055))), 'raise', factor);
  recordNotice(life, 'career', 'Raise Request', raiseStory(life, employer.name, job, !drawback, 'request', drawback ?? undefined),
    { happiness: drawback ? -1 : 3 });
}

export function promotionPositions(current: CurrentJob) {
  return jobById.get(current.jobId)!.promotions.flatMap((id) => {
    const role = jobById.get(id);
    return role && workplaceOffersPromotion(current.employerId, current.jobId, role.id) ? [role] : [];
  });
}

function recentConduct(life: Life, current: CurrentJob) {
  return (life.career.workplaceIssues ?? []).filter((issue) => issue.employerId === current.employerId && issue.playerConduct &&
    issue.resolvedYear === undefined && issue.year >= Math.max(current.startedYear, life.year - 2) && issue.severity >= 60).length;
}

function internalOpening(life: Life, current: CurrentJob, job: Job) {
  if (!leadershipAvailable(life, current.employerId, job)) return false;
  if (job.leadership) return true;
  const company = life.world.employers[current.employerId]!;
  const demand = life.world.industries[job.industry].demand;
  const labor = national(life.world).labor;
  return npcRandom(life, `internal-opening:${current.employerId}:${job.id}`, life.year).next() <
    Math.max(.18, Math.min(.9, .5 + (company.demand - 50) / 160 + (demand - 50) / 200 + (labor - 50) / 240));
}

function tryPromotion(life: Life, current: CurrentJob, requested: boolean) {
  const teamLead = supervisorFor(life);
  const company = life.world.employers[current.employerId]!;
  const employerName = employerById.get(current.employerId)!.name;
  const mover = jobById.get(current.jobId)!;
  const options = promotionPositions(current);
  const viable = options.filter((job) => !jobRequirementsIssue(life, job));
  const roleTenure = timeInCurrentRole(life, current);
  const conduct = recentConduct(life, current);
  const response = teamLead ? workplaceReception(life, teamLead, 'promotion', (current.performance - 65) * .15) : 'neutral';
  const economy = national(life.world);
  const position = viable.find((job) => internalOpening(life, current, job));
  const salaryFactor = position && marketSalaryFactor(life.world, position, current.employerId);
  const range = position && salaryBand(position, salaryFactor);
  const positionReviews = currentPositionReviews(current);
  const latest = positionReviews.at(-1);
  const annualScore = latest?.score ?? current.performance;
  const reason = !options.length ? 'There was no next position on this career path at my employer.' :
    !viable.length ? jobRequirementsIssue(life, options[0]!) :
    roleTenure < 1 ? 'I needed more time in my present role before another move.' :
    conduct || current.warnings ? 'My employer wanted me to resolve the outstanding conduct or performance concerns first.' :
    company.health < 41 || company.demand < 33 ? 'The company had paused promotions while reviewing its staffing budget.' :
    !position ? 'The next position was filled or there was no opening this year.' :
    !range || range[1] <= current.salary ? 'The pay band for the opening did not support a higher salary this year.' :
    current.performance < 66 || annualScore < 60 || current.security < 43 ? 'My employer wanted more consistent results before increasing my responsibilities.' : null;
  const support = response === 'supportive' ? 8 : response === 'negative' ? -10 : 0;
  const professionalMerit = activeSpecialty(current) ? 4 + Math.min(4,
    (current.achievements ?? []).filter((entry) => entry.title === 'Professional Excellence').length * 2) : 0;
  let consecutiveStrong = 0;
  for (let i = positionReviews.length - 1; i >= 0; i--) {
    const review = positionReviews[i]!;
    if (review.rating === 'Medical Leave') continue;
    if (review.rating === 'Excellent' || review.rating === 'Good') consecutiveStrong++;
    else break;
  }
  const consistencyBonus = Math.min(8, Math.max(0, consecutiveStrong - 1) * 4);
  const chance = position ? Math.min(80, Math.max(4, 16 + (annualScore - 67) * .8 + (current.performance - 65) * .45 +
    Math.min(14, (life.career.industryExperience[mover.industry] ?? 0) * 2) + jobSkillStrength(life, position) * .24 +
    life.career.reputation * .22 + support + professionalMerit + consistencyBonus +
    (company.health - 55) * .18 + (economy.labor - 50) * .25 + (requested ? 7 : 0))) : 0;
  if (!reason && position && range && salaryFactor !== undefined &&
    npcRandom(life, `promotion:${current.employerId}:${position.id}`, life.year).next() * 100 < chance) {
    moveRole(life, current, position, 'promotion', salaryFactor, Math.min(range[1], Math.max(range[0], Math.round(current.salary * 1.10))));
    const text = promotionStory(life, position, employerName, requested);
    const bonds = teamLead ? [{ person: teamLead, changes: { respect: 2 } }] : undefined;
    showWorkplaceOutcome(life, 'Promotion', { text, effects: { happiness: 6 }, career: { reputation: 4, security: 8 }, bonds });
    if (requested) ensureWorkplace(life, current.employerId);
    return true;
  }
  if (requested) {
    const message = reason ?? (response === 'negative' ? 'The review panel did not see enough evidence that I was ready for the opening.' :
      'My work was considered, and the decision was deferred until the next staffing review.');
    const text = teamLead ? response === 'supportive' ? `${teamLead.name} backed my request. ${message}` :
      response === 'negative' ? `${teamLead.name} declined to recommend my promotion. ${message}` :
        `${teamLead.name} reviewed my request. ${message}` : `${employerName} reviewed my request. ${message}`;
    showWorkplaceOutcome(life, 'Promotion Request', { text, bonds: teamLead ? [{ person: teamLead, changes: {} }] : undefined });
  }
  return false;
}

function moveRole(life: Life, current: CurrentJob, job: Job, reason: 'promotion' | 'demotion', factor: number, salary: number) {
  const change = { year: life.year, from: current.jobId, to: job.id };
  if (reason === 'promotion') current.promotions.push(change);
  else current.demotions = [...(current.demotions ?? []), change];
  current.jobId = job.id;
  current.hours = contractedWorkHours(life, job, employerById.get(current.employerId)!.city);
  current.review = reason === 'promotion' ? 'promoted' : 'warning';
  salaryChange(current, life.year, salary, reason, factor);
}

export function performCareerAction(life: Life, action: CareerAction) {
  if (action.type === 'professional-activity') return startProfessionalActivity(life);
  if ('specialty' in action) return takeSpecialtyAction(life, action.specialty, action.type === 'professional-training');
  if (action.type === 'workplace-interact') return performWorkplaceInteraction(life, action.person, action.activity);
  const issue = careerActionIssue(life, action);
  if (issue) return issue;
  const career = life.career;
  if (action.type === 'seek-work') { career.seeking = true; return null; }
  if (action.type === 'resign') {
    const current = career.current!;
    const job = jobById.get(current.jobId)!;
    const employerName = employerById.get(current.employerId)!.name;
    endEmployment(life, 'resigned');
    recordNotice(life, 'career', 'Resigned', resignationStory(life, job, employerName));
  } else if (action.type === 'retire') {
    const previous = career.current;
    const lastJob = previous ? jobById.get(previous.jobId) : undefined;
    const employerName = previous ? employerById.get(previous.employerId)?.name : undefined;
    endEmployment(life, 'retired');
    career.retiredYear = life.year;
    career.seeking = false;
    for (const application of career.applications) if (application.result === 'offered') application.result = 'expired';
    recordNotice(life, 'career', 'Retired', retirementStory(life, lastJob, employerName));
  } else if ('vacancy' in action) {
    const vacancy = vacancies(life).find(({ id }) => id === action.vacancy)!;
    if (action.type === 'apply-job') {
      const reason = vacancyIssue(life, vacancy);
      const invited = !reason && shortlisted(life, vacancy);
      if (!career.current) career.seeking = true;
      career.applications.push({ id: vacancy.id, jobId: vacancy.job.id, employerId: vacancy.employer.id,
        salary: vacancy.salary, factor: vacancy.factor, competition: vacancy.competition, year: life.year,
        result: reason ? 'ineligible' : invited ? 'interview' : 'rejected', ...(reason ? { reason } : {}) });
      if (invited) {
        record(life, 'career', `${vacancy.employer.name} invited me to interview for ${vacancy.job.title}.`);
        queueRecruitment(life, vacancy.id, interviewEvent);
      } else recordNotice(life, 'career', 'Job Rejection', reason ? `I was ineligible for ${vacancy.job.title}. ${reason}` :
        rejectionStory(life, vacancy.job, vacancy.employer.name, 'shortlist', rejectionHint(life, vacancy, 'shortlist')));
    } else {
      const offer = career.applications.find(({ id }) => id === vacancy.id)!;
      if (action.type === 'decline-job') {
        offer.result = 'declined';
        record(life, 'career', `I declined the ${vacancy.job.title} offer from ${vacancy.employer.name}.`);
      } else {
        offer.result = 'accepted';
        startEmployment(life, vacancy);
      }
    }
  } else if (action.type === 'work-hours') {
    const current = career.current!;
    const job = jobById.get(current.jobId)!;
    const employer = employerById.get(current.employerId)!;
    const contracted = contractedWorkHours(life, job, employer.city);
    current.hours = action.hours;
    const detail = action.hours > contracted
      ? 'The extra hours increase my pay and output, though they also add workload stress.'
      : action.hours < contracted
        ? 'The lighter schedule eases workplace stress while keeping a steadier pace.'
        : `That brings my schedule back to the standard ${contracted}-hour work week.`;
    recordNotice(life, 'career', 'Working Hours', `I switched to working ${action.hours} hours a week as ${job.title} at ${employer.name}. ${detail}`);
  } else if (action.type === 'request-promotion') {
    life.usedActions.push(action.type);
    tryPromotion(life, career.current!, true);
  } else if (action.type === 'work-harder' || action.type === 'request-raise') {
    life.usedActions.push(action.type);
    if (action.type === 'request-raise') requestRaise(life, career.current!);
    else {
      const current = career.current!;
      const job = jobById.get(current.jobId)!;
      const before = current.performance;
      const skillBonus = current.performance < 85 && jobSkillStrength(life, job) >= 50 ? 1 : 0;
      const gain = (current.performance < 75 ? 5 : current.performance < 90 ? 3 : 1) + skillBonus;
      applyCareerEffect(life, { performance: gain, stress: 4 });
      developJobSkills(life, job, 1);
      const employerName = employerById.get(current.employerId)?.name ?? 'work';
      const colleagues = activeCoworkers(life);
      const colleague = colleagues.length
        ? colleagues[npcRandom(life, `work-harder-peer:${current.employerId}`, life.year).integer(0, colleagues.length - 1)]
        : undefined;
      const notice = recordNotice(life, 'career', 'Work Harder', workHarderStory(life, job, employerName, colleague?.name), { stress: 3, energy: -5 });
      if (current.performance !== before) notice.meter = resultMeter('Performance', before, current.performance);
    }
  }
  return null;
}

export function applyCareerEffect(life: Life, effect: CareerEffect) {
  life.career.reputation = clamp(life.career.reputation + (effect.reputation ?? 0));
  const current = life.career.current;
  if (!current) return;
  for (const key of ['performance', 'satisfaction', 'security', 'stress'] as const) current[key] = clamp(current[key] + (effect[key] ?? 0));
}

function ratingFor(score: number): Exclude<PerformanceRating, 'Medical Leave'> {
  return score >= 83 ? 'Excellent' : score >= 69 ? 'Good' : score >= 53 ? 'Satisfactory' :
    score >= 39 ? 'Needs Improvement' : 'Poor';
}

function respondToPerformance(life: Life, current: CurrentJob, score: number, conduct: number) {
  const employer = employerById.get(current.employerId)!;
  if (score >= 53 && !conduct) {
    if (current.warnings > 0) {
      current.warnings = 0;
      record(life, 'career', `My work at ${employer.name} met expectations again, and the performance warning was closed.`);
    }
    return false;
  }
  if (score >= 48 && !conduct && current.warnings === 0) return false;
  current.review = 'warning';
  const step = current.warnings + 1;
  const focus = conduct ? 'Resolve the workplace conduct issue and meet the review target.' : 'Bring the next performance review to at least 53%.';
  const supervisor = supervisorFor(life);
  const bonds = supervisor ? [{ person: supervisor, changes: {} }] : undefined;
  if (step <= 3) {
    current.warnings = step;
    applyCareerEffect(life, { security: -step * 3, reputation: -Math.max(0, step - 1), stress: step });
    if (step === 1) record(life, 'career', `I received a verbal warning at ${employer.name}. ${focus}`);
    else showWorkplaceOutcome(life, step === 2 ? 'Formal Warning' : 'Performance Improvement Plan', {
      text: `${supervisor?.name ?? employer.name} ${step === 2 ? 'issued a formal warning' : 'put me on an improvement plan for the next full review cycle'}. ${focus}`,
      effects: { happiness: -step, stress: step + 1 }, bonds,
    });
    return true;
  }

  const job = jobById.get(current.jobId)!;
  const history = [...current.promotions, ...(current.demotions ?? [])].sort((a, b) => b.year - a.year);
  const prior = history.find((entry) => entry.to === job.id)?.from;
  const lower = jobs.filter((candidate) => (candidate.promotions.includes(job.id) || candidate.legacyPromotions?.includes(job.id)) &&
    workplaceOffersPromotion(employer.id, current.jobId, candidate.id) && !jobRequirementsIssue(life, candidate) && internalOpening(life, current, candidate));
  const openings = lower.sort((a, b) => Number(b.id === prior) - Number(a.id === prior) || b.salary[0] - a.salary[0]);
  for (const next of openings) {
    const factor = marketSalaryFactor(life.world, next, employer.id);
    const [minimum, maximum] = salaryBand(next, factor);
    if (minimum >= current.salary) continue;
    moveRole(life, current, next, 'demotion', factor,
      Math.min(maximum, current.salary - 1, Math.max(minimum, Math.round(current.salary * .86))));
    current.warnings = 1;
    applyCareerEffect(life, { performance: Math.max(0, 46 - current.performance), reputation: -7, security: 14, stress: -5 });
    showWorkplaceOutcome(life, 'Demotion', {
      text: demotionStory(life, next, employer.name, supervisor?.name),
      effects: { happiness: -6, stress: 4 }, bonds,
    });
    return true;
  }
  applyCareerEffect(life, { reputation: conduct ? -13 : -9 });
  endEmployment(life, 'dismissed', true);
  recordNotice(life, 'career', 'Dismissal', dismissalStory(life, job, employer.name, conduct > 0), { happiness: -9, stress: 9 });
  return true;
}

function annualPayReview(life: Life, current: CurrentJob, job: Job, score: number) {
  const company = life.world.employers[current.employerId]!;
  if (score < 68 || company.health < 40 || company.flexibility < 32 || current.warnings ||
    current.salaryHistory.at(-1)?.year === life.year) return;
  const economy = national(life.world);
  const demand = life.world.industries[job.industry].demand;
  const factor = marketSalaryFactor(life.world, job, current.employerId);
  const [minimum, maximum] = salaryBand(job, factor);
  if (maximum <= current.salary) return;
  const chance = Math.min(76, 18 + (score - 68) * 1.25 + (company.health - 50) * .42 +
    (company.flexibility - 50) * .3 + (demand - 50) * .28 + Math.min(12, yearsEmployed(life, current) * 2));
  if (npcRandom(life, `merit-pay:${current.employerId}:${job.id}`, life.year).next() * 100 >= chance) return;
  const increase = Math.max(.015, Math.min(.08, .017 + (score - 68) / 1500 +
    Math.min(.03, Math.max(0, economy.inflation / 10000)) + (demand - 50) / 3000));
  salaryChange(current, life.year, Math.min(maximum, Math.max(minimum, Math.round(current.salary * (1 + increase)))), 'merit', factor);
  record(life, 'career', raiseStory(life, employerById.get(current.employerId)!.name, job, true, 'merit'));
}

export function advanceCareer(life: Life, random: ReturnType<typeof seededRandom>, medicalLeave = false) {
  const career = life.career;
  const current = career.current;
  if (!current || current.startedYear >= life.year) return;
  const protectedReview = medicalLeave || onMedicalLeave(life);
  const job = jobById.get(current.jobId)!;
  const employer = employerById.get(current.employerId)!;
  const company = life.world.employers[employer.id]!;
  const economy = national(life.world);
  const economicPressure = economy.regime === 'recession' || economy.regime === 'crisis';
  const redundancyRisk = economicPressure ? Math.max(0, (45 - company.demand) / 215 + (66 - company.health) / 330) : 0;
  if (protectedReview) {
    current.performanceReviews = [...(current.performanceReviews ?? []), { year: life.year, jobId: job.id, rating: 'Medical Leave' }];
    record(life, 'career', `${employer.name} recorded my medical leave and deferred the performance rating and any active improvement plan.`);
    return;
  }
  const protection = policyForCity(employer.city).employment.protection;
  const laidOff = redundancyRisk > 0 &&
    seededRandom(life.seed ^ life.world.random ^ Math.imul(life.year, 0x82f27c03)).next() <
    Math.min(.36, redundancyRisk * (protection === 'extended' ? .78 : 1));
  const attributes = life.character.attributes;
  const limit = workHourLimit(job, employer.city, life.character.age, !!life.academic.enrollment);
  if (current.hours > limit) {
    current.hours = limit;
    record(life, 'career', `My work week was adjusted to ${limit} hours under local employment rules.`);
  }
  const overtime = current.hours - contractedWorkHours(life, job, employer.city);
  const capacity = (attributes[job.attributes[0]] + attributes[job.attributes[1]]) / 2;
  const skillStrength = jobSkillStrength(life, job);
  const workloadStress = Math.round((job.stress + (activeSpecialty(current)?.pressure ?? 0) - current.stress) * .18 + overtime * 1.1);
  const roster = activeCoworkers(life);
  const supervisor = supervisorFor(life);
  const peers = roster.filter(({ role }) => role === 'Co-worker');
  const cooperation = peers.length ? peers.reduce((total, { bond }) => total + (bond.trust - bond.resentment * .5), 0) / peers.length : 40;
  const supervisorTrust = supervisor ? supervisor.bond.trust - supervisor.bond.resentment * .55 : 40;
  const trouble = recentConduct(life, current);
  const stressDrag = Math.max(0, current.stress - 55) / 14 + Math.max(0, attributes.stress - 45) / 25;
  const roleTenure = timeInCurrentRole(life, current);
  const adaptation = roleTenure <= 1 ? 1.2 : Math.min(2.4, (career.industryExperience[job.industry] ?? 0) * .35);
  const ceilingDrag = current.performance > 84 ? (current.performance - 84) * .22 : 0;
  const employerDrag = company.health < 40 ? (40 - company.health) / 14 : 0;
  const rawPerformance = (capacity - current.performance) * .11 + (attributes.discipline - 45) / 15 +
    (attributes.smarts - 50) / 35 + (attributes.health - 75) / 23 + (cooperation - 40) / 22 +
    Math.min(3, overtime / 2) - Math.max(0, overtime - 6) * .6 - stressDrag - ceilingDrag - employerDrag +
    adaptation + random.integer(-3, 3) + skillStrength * .05 + lifestyleReadiness(life) * .35 +
    (supervisorTrust - 40) / 40 + (career.reputation - 35) / 42;
  const performance = Math.max(-12, Math.min(10, Math.round(rawPerformance)));
  applyCareerEffect(life, {
    performance, stress: workloadStress,
    security: (current.performance >= 58 ? 3 + Math.max(0, Math.min(2, Math.round((supervisorTrust - 45) / 20))) : current.performance < 38 ? -12 : 0) +
      Math.round(life.career.reputation / 40) - Math.min(9, trouble * 4) - (economicPressure ? Math.max(0, Math.round((47 - company.demand) / 5)) : 0),
    satisfaction: Math.round((employer.culture - current.satisfaction) * .12 - overtime * .55 - Math.max(0, current.stress - 40) / 22 + (cooperation - 40) / 24),
    reputation: current.performance >= 65 ? 3 : current.performance < 38 ? -2 : 0,
  });
  attributes.health = clamp(attributes.health - (overtime > 2 && current.stress >= 65 ? 2 : 0));
  const score = clamp(Math.round(current.performance * .78 + skillStrength * .09 + attributes.discipline * .09 + attributes.health * .04 +
    (supervisorTrust - 40) / 15 + (cooperation - 40) / 15 - Math.max(0, overtime - 4) * .45 -
    Math.max(0, current.stress - 55) * .16 - Math.min(16, trouble * 7)));
  const rating = ratingFor(score);
  current.performanceReviews = [...(current.performanceReviews ?? []), { year: life.year, jobId: job.id, rating, score }];
  current.review = rating === 'Excellent' || rating === 'Good' ? 'strong' : 'steady';
  record(life, 'career', annualReviewStory(life, job, employer.name, rating, score));
  if (laidOff) {
    endEmployment(life, 'redundant', true);
    recordNotice(life, 'career', 'Layoff', layoffStory(life, job, employer.name), { happiness: -5, stress: 6 });
    return;
  }
  if (respondToPerformance(life, current, score, trouble)) return;
  if (current.performance >= 45) developJobSkills(life, job, current.performance >= 70 ? 2 : 1);
  const promoted = tryPromotion(life, current, false);
  if (rating === 'Excellent' && !current.achievements?.some((entry) => entry.jobId === job.id && entry.title === 'Outstanding Performance')) {
    current.achievements = [...(current.achievements ?? []), { year: life.year, jobId: job.id, title: 'Outstanding Performance' }];
    if (promoted) record(life, 'career', `My review also earned Outstanding Performance recognition as ${job.title}.`);
    else recordNotice(life, 'career', 'Outstanding Performance', `${employer.name} recognized my excellent annual review as ${job.title}.`, { happiness: 4 });
  }
  if (!promoted) annualPayReview(life, current, job, score);
}

export function creditExperienceHalves(career: Pick<CareerState, 'experience' | 'experienceHalf' | 'industryExperienceHalf'> &
  Partial<Pick<CareerState, 'industryExperience'>>, industry: Industry, halves: number) {
  if (halves <= 0) return;
  const generalTotal = (career.experienceHalf ?? 0) + halves;
  const generalYears = Math.floor(generalTotal / 2);
  const generalRemainder = generalTotal % 2;
  if (generalYears > 0) career.experience += generalYears;
  if (generalRemainder > 0) career.experienceHalf = 1;
  else delete career.experienceHalf;

  const halvesMap = { ...career.industryExperienceHalf };
  const industryTotal = (halvesMap[industry] ?? 0) + halves;
  const industryYears = Math.floor(industryTotal / 2);
  const industryRemainder = industryTotal % 2;
  if (industryYears > 0) {
    career.industryExperience = { ...career.industryExperience, [industry]: (career.industryExperience?.[industry] ?? 0) + industryYears };
  }
  if (industryRemainder > 0) halvesMap[industry] = 1;
  else delete halvesMap[industry];
  if (Object.keys(halvesMap).length) career.industryExperienceHalf = halvesMap;
  else delete career.industryExperienceHalf;
}

export function closeCareerYear(life: Life) {
  const career = life.career;
  for (const application of career.applications) {
    if (application.result === 'offered' && !activeJobOffer(application, life.year)) application.result = 'expired';
  }
  if (career.lastExperienceYear === life.year) return;
  const { departure, departureHalves, active, activeHalves } = employmentPeriod(life, life.year);
  if (!departureHalves && !activeHalves) return;
  career.lastExperienceYear = life.year;
  if (departure && departureHalves) creditExperienceHalves(career, jobById.get(departure.jobId)!.industry, departureHalves);
  if (active && activeHalves) creditExperienceHalves(career, jobById.get(active.jobId)!.industry, activeHalves);
}

export function studyWorkload(life: Life) {
  const current = life.career.current;
  const enrollment = life.academic.enrollment;
  if (!current || !enrollment || enrollment.yearsFunded <= enrollment.yearsCompleted || hasAcademicMedicalAccommodation(life, true)) return;
  const hoursOver = Math.max(0, current.hours - policyForCity(life.character.city).employment.schoolHours + 4);
  const effort = enrollment.studyEffort ?? 0;
  enrollment.attendance = clamp(enrollment.attendance - Math.max(0, Math.ceil(hoursOver / 2) - effort));
  enrollment.stress = clamp(enrollment.stress + Math.ceil(hoursOver / 2) + (hoursOver > 0 && current.stress >= 60 ? 3 : 0));
}
