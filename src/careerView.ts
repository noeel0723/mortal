import { employerById } from './data/employers.ts';
import { jobById } from './data/jobs.ts';
import type { Job } from './data/jobs.ts';
import { professionForJob, professions, specialties, workplaceSupportsSpecialty } from './data/professions.ts';
import { professionalScenarios } from './data/professionalEvents.ts';
import { professionalSports, sportsOrganization } from './data/professionalSports.ts';
import { currentSportsContract } from './engine/sportsTypes.ts';
import { activeCompany } from './engine/business.ts';
import { businessById, businessStageLabels } from './data/businesses.ts';
import { activeFameTrack } from './engine/fame.ts';
import { fameTierLabel, fameTrackCatalog } from './data/fame.ts';
import { activeCombatCareer, combatRecordText } from './engine/combat.ts';
import { disciplineSpecs, promotionSpecs } from './data/combat.ts';
import { skills } from './data/skills.ts';
import { activeJobOffer, careerActionIssue, contractedWorkHours, employmentStatus, jobMinimumAge, overtimePay, roleStartedYear, timeInCurrentRole, vacancyIssue, vacancyIssues, vacancies, yearsEmployed } from './engine/career.ts';
import { policyForCity } from './data/nationalPolicies.ts';
import { meetsJobQualification } from './engine/academicRequirements.ts';
import type { CareerAction, EmploymentType, Industry, JobApplication } from './engine/careerTypes.ts';
import { financeLabels, transactionCategory } from './engine/finance.ts';
import { livingCategories } from './engine/financeTypes.ts';
import { activeSpecialty, professionalYears, specialtyAllowance } from './engine/professionalDevelopment.ts';
import { issueNames, workplaceIssueFor } from './engine/workplaceInteractions.ts';
import { national } from './engine/world.ts';
import type { City, Life } from './engine/types.ts';
import { money } from './i18n/en.ts';
import type { Emoji } from './theme/tokens.ts';
import { ratioLabel, regimeLabels } from './worldView.ts';

export const employmentLabels: Record<EmploymentType, string> = { 'part-time': 'Part-time', 'full-time': 'Full-time' };
export const outcomeLabels: Record<JobApplication['result'], string> = {
  interview: 'Interview scheduled', offered: 'Offer available', rejected: 'Application declined', ineligible: 'Ineligible', accepted: 'Accepted',
  declined: 'Offer declined', expired: 'Offer expired',
};

export type CareerControl = { label: string; icon: Emoji; action: CareerAction; issue: string | null; detail?: string };
export type JobFilters = { query: string; industry: Industry | ''; type: EmploymentType | ''; city: City | ''; eligible: boolean; minimumSalary: number };
export const defaultJobFilters: JobFilters = { query: '', industry: '', type: '', city: '', eligible: false, minimumSalary: 0 };

const industryIcons: Record<Industry, Emoji> = {
  Technology: 'laptop', Healthcare: 'medical', Finance: 'harder', Education: 'school', Engineering: 'settings',
  Administration: 'files', Hospitality: 'restaurant', Retail: 'cart', Legal: 'court', 'Creative & Media': 'art',
};
const roleIcons: Partial<Record<string, Emoji>> = {
  cashier: 'bank', 'retail-supervisor': 'work', barista: 'coffee', cook: 'cooking', 'restaurant-supervisor': 'work',
  'office-assistant': 'work', 'office-coordinator': 'work', 'operations-manager': 'career', 'it-support': 'computer',
  'support-lead': 'vocational', 'engineering-manager': 'work', 'data-assistant': 'stats', 'accounts-assistant': 'calculator',
  'teaching-assistant': 'study', 'department-head': 'university', 'junior-engineer': 'blueprint', 'media-assistant': 'camera',
};

export function jobIcon(job: Job): Emoji {
  return roleIcons[job.id] ?? industryIcons[job.industry];
}

export function careerCard(life: Life): { title: string; detail?: string; icon: Emoji } {
  const sports = currentSportsContract(life);
  if (sports) return { title: sports.sport === 'basketball' ? 'Professional Basketball Player' : 'Professional Footballer',
    detail: [sportsOrganization(sports.organization)?.name, sports.position].filter(Boolean).join(' · '),
    icon: professionalSports[sports.sport].icon };
  const current = life.career.current;
  if (current) {
    const job = jobById.get(current.jobId)!;
    return { title: job.title, detail: employerById.get(current.employerId)!.name, icon: jobIcon(job) };
  }
  const company = activeCompany(life);
  if (company) {
    const template = businessById.get(company.type);
    return {
      title: company.inheritedFrom ? `CEO · ${company.name}` : `CEO & Founder · ${company.name}`,
      detail: `${businessStageLabels[company.stage]} · ${company.employees} staff`,
      icon: template?.icon ?? 'leadership',
    };
  }
  const fameTrack = activeFameTrack(life);
  if (fameTrack && life.fame) {
    const meta = fameTrackCatalog[fameTrack];
    return {
      title: `${fameTierLabel(life.fame.fame)} · ${meta.roleTitle}`,
      detail: `${life.fame.stageName} · Fame ${life.fame.fame}%`,
      icon: meta.icon,
    };
  }
  const combat = activeCombatCareer(life);
  if (combat) {
    const disc = disciplineSpecs[combat.discipline];
    return {
      title: combat.beltHeld ? `${disc.shortName} World Champion` : `Pro ${disc.shortName} Fighter`,
      detail: `${promotionSpecs[combat.promotion].name} · ${combatRecordText(combat)}`,
      icon: disc.icon,
    };
  }
  return { title: employmentStatus(life), icon: life.career.retiredYear !== null ? 'retire' : life.career.seeking ? 'search' : 'career' };
}

export function careerControl(life: Life, action: CareerAction, label: string, icon: Emoji, detail?: string): CareerControl {
  return { action, label, icon, detail, issue: careerActionIssue(life, action) };
}

export function jobAnnualSalary(life: Life) {
  const job = life.career.current;
  return job ? job.salary + specialtyAllowance(job) + overtimePay(life, job) : 0;
}

const formatYears = (years: number) => years === 1 ? '1 year' : `${years} years`;

export function jobPrimaryRows(life: Life) {
  const job = life.career.current;
  if (!job) return [];
  const roleYears = timeInCurrentRole(life, job);
  const employed = yearsEmployed(life, job);
  return [
    { label: 'Annual salary', value: money(jobAnnualSalary(life)) },
    { label: 'Time in current role', value: formatYears(roleYears) },
    ...(roleStartedYear(job) > job.startedYear ? [{ label: 'Years employed', value: formatYears(employed) }] : []),
  ];
}

export function jobPrimaryRatings(life: Life) {
  const job = life.career.current;
  return job ? [
    { label: 'Performance', value: job.performance },
    { label: 'Satisfaction', value: job.satisfaction },
    { label: 'Job security', value: job.security },
  ] : [];
}

export function jobWarnings(life: Life): { label: string; detail: string }[] {
  const job = life.career.current;
  if (!job) return [];
  const items: { label: string; detail: string }[] = [];
  if (job.warnings === 1) items.push({ label: 'Verbal warning', detail: 'Aim for at least 53% in your next review to clear it.' });
  else if (job.warnings === 2) items.push({ label: 'Formal warning', detail: 'Aim for at least 53% in your next review to avoid an improvement plan.' });
  else if (job.warnings >= 3) items.push({ label: 'Performance improvement plan', detail: 'Reach at least 53% in your next review to keep your role.' });
  const incident = workplaceIssueFor(life);
  if (incident) {
    const subject = life.career.contacts.find(({ id }) => id === incident.person);
    items.push({
      label: incident.playerConduct ? 'Workplace conduct concern' : 'Unresolved workplace issue',
      detail: `${issueNames[incident.kind]}${subject ? ` involving ${subject.name}` : ''}. Speak with your supervisor to address it.`,
    });
  }
  return items;
}

export function canShowSpecialization(life: Life) {
  const job = life.career.current;
  const profession = job && professionForJob(job.jobId);
  if (!job || !profession) return false;
  const supported = professions[profession].specialties.filter((id) => workplaceSupportsSpecialty(specialties[id]!, job.employerId));
  if (!supported.length) return false;
  if (activeSpecialty(job)) return true;
  const training = life.career.professionalTraining ?? [];
  return supported.some((id) => training.some((course) => course.id === id && course.completedYear !== undefined));
}

export function canShowProfessionalDevelopment(life: Life) {
  const job = life.career.current;
  const profession = job && professionForJob(job.jobId);
  if (!job || !profession) return false;
  const supported = professions[profession].specialties.filter((id) => workplaceSupportsSpecialty(specialties[id]!, job.employerId));
  if (!supported.length) return false;
  const training = life.career.professionalTraining ?? [];
  return supported.some((id) => !training.some((course) => course.id === id && course.completedYear !== undefined));
}

export function careerRows(life: Life) {
  const job = life.career.current;
  const rows: { label: string; value: string | number }[] = [];
  if (job) {
    const definition = jobById.get(job.jobId)!;
    const review = job.performanceReviews?.at(-1);
    const overtime = overtimePay(life, job);
    const allowance = specialtyAllowance(job);
    rows.push(
      { label: 'Employment', value: employmentStatus(life) },
      { label: 'Industry', value: definition.industry },
      { label: 'Annual gross salary', value: money(job.salary + allowance + overtime) },
      ...(overtime ? [{ label: 'Included overtime pay', value: money(overtime) }] : []),
      { label: 'Years employed', value: formatYears(yearsEmployed(life, job)) },
      { label: 'Time in current role', value: formatYears(timeInCurrentRole(life, job)) },
      { label: 'Industry experience', value: formatYears(life.career.industryExperience[definition.industry] ?? 0) },
      { label: 'General experience', value: formatYears(life.career.experience) },
      { label: 'Working week', value: `${job.hours} hrs` },
      { label: 'Professional reputation', value: `${life.career.reputation}%` },
      { label: 'Employer stability', value: `${life.world.employers[job.employerId]!.stability} / 100` },
      { label: 'Economic regime', value: regimeLabels[national(life.world).regime] },
    );
    if (review) rows.push({ label: 'Latest review', value: review.score === undefined ? review.rating : `${review.rating} · ${review.score}%` });
    const specialty = activeSpecialty(job);
    if (specialty) rows.push({ label: 'Specialization', value: specialty.title },
      { label: 'Annual specialty allowance', value: money(allowance) });
    const profession = professionForJob(job.jobId);
    if (profession) rows.push({ label: 'Years in this profession', value: professionalYears(life, profession) });
  } else if (life.career.experience > 0) rows.push({ label: 'General experience', value: formatYears(life.career.experience) });
  if (life.career.retiredYear !== null) rows.push({ label: 'Retired in', value: life.career.retiredYear });
  return rows;
}

export function jobRatings(life: Life) {
  const job = life.career.current;
  return job ? [
    { label: 'Performance', value: job.performance }, { label: 'Satisfaction', value: job.satisfaction },
    { label: 'Job security', value: job.security }, { label: 'Work stress', value: job.stress },
  ] : [];
}

export function jobListings(life: Life, filters: JobFilters = defaultJobFilters) {
  const { industry, type, query, city, eligible, minimumSalary } = filters;
  const applications = new Map(life.career.applications.filter((item) => item.year === life.year || activeJobOffer(item, life.year))
    .map((item) => [item.id, item]));
  const search = query.trim().toLowerCase();
  return vacancies(life).filter(({ job, employer, salary }) => (!industry || job.industry === industry) && (!type || job.type === type) &&
      (!city || employer.city === city) && salary >= minimumSalary && (!search || `${job.title} ${employer.name}`.toLowerCase().includes(search)))
    .map((vacancy) => {
      const application = applications.get(vacancy.id);
      const issue = vacancyIssue(life, vacancy);
      return { ...vacancy, application, issue, status: application ? outcomeLabels[application.result] : issue ? 'Ineligible' : 'Eligible' };
    })
    .filter((listing) => !eligible || !listing.issue)
    .sort((a, b) => Number(b.application?.result === 'offered') - Number(a.application?.result === 'offered') ||
      Number(!!a.issue) - Number(!!b.issue) || a.job.title.localeCompare(b.job.title));
}

export function hiringOverview(life: Life) {
  const country = national(life.world);
  const local = life.world.cities[life.character.city];
  return [{ label: 'Local job opportunities', value: `${local.jobs} / 100` },
    { label: 'National unemployment', value: ratioLabel(country.unemployment) }];
}

export type Listing = ReturnType<typeof jobListings>[number];

const qualificationLabels: Record<NonNullable<Job['qualification']>, string> = {
  'high-school': 'High school',
  vocational: 'Vocational',
  undergraduate: 'Undergraduate',
  postgraduate: 'Postgraduate',
};

export function jobQualificationLabel(job: Job, includeFields = false) {
  const base = job.qualification ? qualificationLabels[job.qualification] : job.tags.length ? 'Relevant qualification' : 'No qualification required';
  const fields = includeFields && job.tags.length ? ` (${job.tags.map((tag) => tag.replaceAll('-', ' ')).join(', ')})` : '';
  const cert = job.certified ? ' · Certificate required' : '';
  return `${base}${fields}${cert}`;
}

export function jobEligibilityReasons(life: Life, listing: Listing) {
  return vacancyIssues(life, listing);
}

export function listingSummaryDetail(listing: Listing, includeSchedule = false) {
  const parts = [listing.employer.name, listing.employer.city];
  if (includeSchedule) parts.push(employmentLabels[listing.job.type]);
  if (listing.application) {
    parts.push(listing.application.reason ? `${outcomeLabels[listing.application.result]} · ${listing.application.reason}` : outcomeLabels[listing.application.result]);
  } else if (listing.issue) {
    parts.push(listing.issue);
  } else {
    parts.push(jobQualificationLabel(listing.job));
  }
  return parts.join(' · ');
}

export function vacancyRows(listing: Listing, life: Life) {
  const { job, employer, salary, status, issue, application } = listing;
  const adultAge = policyForCity(employer.city).legal.adulthood;
  const minAge = jobMinimumAge(job, employer.city);
  const reasons = application?.reason ? [application.reason] : issue ? jobEligibilityReasons(life, listing) : [];
  return [
    { label: 'Employer', value: employer.name },
    { label: 'Location', value: employer.city },
    ...(employer.city !== life.character.city ? [{ label: 'Commute', value: life.character.age < adultAge ? `Local jobs only under age ${adultAge}` :
      `On-site in ${employer.city} (commute from ${life.character.city} or relocate)` }] : []),
    { label: 'Industry', value: job.industry },
    { label: 'Annual salary', value: money(salary) },
    { label: 'Schedule', value: `${employmentLabels[job.type]} · ${contractedWorkHours(life, job, employer.city)} hrs/week` },
    { label: 'Qualification', value: jobQualificationLabel(job, true) },
    ...(job.experience ? [{ label: 'Experience required', value: `${job.experience} ${job.experience === 1 ? 'year' : 'years'} in ${job.industry}` }] : []),
    ...(job.skill ? [{ label: 'Required skill', value: `${skills[job.skill.id].name} · ${job.skill.minimum}%` }] : []),
    ...(life.character.age < minAge ? [{ label: 'Minimum age', value: minAge }] : []),
    { label: 'Status', value: status },
    ...(application?.validUntil !== undefined && application.result === 'offered' ? [{ label: 'Offer valid through', value: application.validUntil }] : []),
    ...(reasons.length ? [{ label: 'Why you don’t qualify', value: reasons.join(' ') }] : []),
  ];
}

export function vacancyActions(life: Life, listing: Listing) {
  const { id, application } = listing;
  if (application?.result === 'offered') return [
    careerControl(life, { type: 'accept-job', vacancy: id }, 'Accept Offer', 'accept', life.career.current ? 'Ends your current job and starts this contract.' : 'Starts the contract. Salary is paid at the next Age Up.'),
    careerControl(life, { type: 'decline-job', vacancy: id }, 'Decline Offer', 'decline'),
  ];
  if (application) return [];
  return [careerControl(life, { type: 'apply-job', vacancy: id }, 'Apply for Job', jobIcon(listing.job),
    listing.issue ? 'Submit an application and see the eligibility decision.' : undefined)];
}

export function lifetimeEarnings(life: Life) {
  return life.transactions.filter((item) => transactionCategory(item) === 'salary').reduce((total, item) => total + item.amount, 0);
}

export function careerTimeline(life: Life) {
  const jobsHeld = [
    ...(life.career.current ? [{ ...life.career.current, endedYear: null, reason: 'Current position' }] : []),
    ...[...life.career.history].reverse(),
  ];
  return jobsHeld.map((item) => ({
    title: jobById.get(item.jobId)!.title,
    rows: [
      { label: 'Employer', value: employerById.get(item.employerId)!.name },
      { label: 'Starting position', value: jobById.get(item.initialJobId)!.title },
      { label: 'Employment dates', value: `${item.startedYear}–${item.endedYear ?? 'present'}` },
      ...(item.promotions.length > 0 || (item.demotions?.length ?? 0) > 0 ? [{
        label: item.endedYear === null ? 'Time in current role' : 'Time in final role',
        value: formatYears(Math.max(0, (item.endedYear ?? life.year) - roleStartedYear(item))),
      }] : []),
      ...(item.endedYear !== null ? [{ label: 'Reason for leaving', value: item.reason === 'redundant' ? 'Layoff' : item.reason }] : []),
      { label: 'Starting salary', value: money(item.startingSalary) },
      { label: item.endedYear === null ? 'Current salary' : 'Final salary', value: money(item.salary) },
      ...('finalPay' in item && item.finalPay !== undefined ? [{ label: 'Prorated final pay', value: money(item.finalPay) }] : []),
      ...[
        ...item.promotions.map((move) => ({ year: move.year, label: 'Promotion', value: jobById.get(move.to)!.title })),
        ...(item.demotions ?? []).map((move) => ({ year: move.year, label: 'Demotion', value: jobById.get(move.to)!.title })),
        ...item.salaryHistory.map((change) => ({ year: change.year,
          label: change.reason === 'merit' ? 'Merit raise' : `Salary after ${change.reason}`, value: money(change.salary) })),
        ...(item.performanceReviews ?? []).map(({ year, rating, score, jobId }) => ({ year, label: 'Performance review',
          value: `${rating}${score === undefined ? '' : ` · ${score}%`} · ${jobById.get(jobId)!.title}` })),
        ...(item.achievements ?? []).map((award) => ({ year: award.year, label: 'Achievement', value: award.title === 'Professional Excellence' ?
          `${award.title} · ${professionalScenarios[award.scenario]!.title}` : award.title })),
        ...(item.specialties ?? []).map(({ year, id }) => ({ year, label: 'Specialization', value: specialties[id]!.title })),
      ].sort((a, b) => b.year - a.year).map(({ year, label, value }) => ({ label: `${label} · ${year}`, value })),
    ],
  }));
}

export function careerSummary(life: Life) {
  const last = life.career.current ?? life.career.history.at(-1);
  if (!last && life.career.retiredYear === null) return [];
  return [
    ...(last ? [{ label: 'Last position', value: jobById.get(last.jobId)!.title }] : []),
    { label: 'Career earnings', value: money(lifetimeEarnings(life)) },
    { label: 'General experience', value: formatYears(life.career.experience) },
    { label: 'Promotions earned', value: life.career.history.reduce((total, item) => total + item.promotions.length, life.career.current?.promotions.length ?? 0) },
    ...(life.career.retiredYear !== null ? [{ label: 'Retired in', value: life.career.retiredYear }] : []),
  ];
}

export function professionalCredentials(life: Life) {
  const careers = [...life.career.history, ...(life.career.current ? [life.career.current] : [])];
  return [
    ...life.academic.qualifications.filter((credential) => careers.some(({ jobId, initialJobId }) =>
      professionForJob(jobId) && (meetsJobQualification(jobById.get(jobId)!, credential) || meetsJobQualification(jobById.get(initialJobId)!, credential))))
      .map(({ title, year }) => ({ label: `Qualification · ${year}`, value: title })),
    ...(life.career.professionalTraining ?? []).map(({ id, startedYear, completedYear }) => ({
      label: completedYear === undefined ? 'Course in progress' : `Certificate · ${completedYear}`,
      value: completedYear === undefined ? `${specialties[id]!.title} · due ${startedYear + 1}` : specialties[id]!.title,
    })),
  ];
}

export function canShowRetirement(life: Life) {
  return life.character.age >= policyForCity(life.character.city).pension.voluntaryAge && life.career.retiredYear === null && !life.character.causeOfDeath;
}

export function financeYears(life: Life) {
  return [...new Set([life.year, ...life.transactions.map(({ year }) => year)])].sort((a, b) => b - a);
}

export function financeOverview(life: Life, year: number) {
  const totals = new Map<string, number>();
  let net = 0;
  let incomeTaxPaid = 0;
  let employeeContributions = 0;
  let investmentDistributions = 0;
  let savingsInterestCredited = 0;
  let jointSavingsTransfers = 0;
  let householdTransfers = 0;
  let petAcquisitionCosts = 0;
  let veterinaryCosts = 0;
  let petCareCosts = 0;
  let petCareDue = 0;
  const capital = new Set(['savings-transfer', 'investment-trade', 'loan-disbursement', 'loan-principal', 'asset-sale', 'shopping']);
  for (const entry of life.transactions) {
    if (entry.year !== year) continue;
    const category = transactionCategory(entry);
    const isJointSavings = category === 'relationships' && /joint savings/i.test(entry.label);
    totals.set(category, (totals.get(category) ?? 0) + entry.amount);
    if (category === 'tax') {
      if (entry.label.startsWith('Employee social contribution')) employeeContributions -= entry.amount;
      else incomeTaxPaid -= entry.amount;
    } else if (category === 'pension-contribution') {
      employeeContributions -= entry.amount;
    } else if (category === 'investment-income') {
      investmentDistributions += entry.amount;
    } else if (category === 'savings-interest' && entry.detail?.kind === 'savings') {
      savingsInterestCredited += entry.detail.delta;
    } else if (isJointSavings) {
      jointSavingsTransfers += entry.amount;
    } else if (category === 'relationships') {
      householdTransfers += entry.amount;
    }
    if (category === 'pets' && entry.detail?.kind === 'pet') {
      if (entry.detail.purpose === 'annual-care') {
        petCareCosts -= entry.amount;
        petCareDue += entry.detail.due;
      } else if (entry.detail.purpose === 'veterinary') {
        veterinaryCosts -= entry.amount;
      } else {
        petAcquisitionCosts -= entry.amount;
      }
    }
    if (!capital.has(category) && category !== 'savings-interest' && !isJointSavings) net += entry.amount;
  }
  const settled = life.finance.lastSettledYear !== null && year <= life.finance.lastSettledYear;
  const livingPaid = Math.abs(livingCategories.reduce((sum, category) => sum + (totals.get(category) ?? 0), 0));
  const upkeepPaid = Math.abs((totals.get('maintenance') ?? 0) + (totals.get('renovation') ?? 0));
  const loanInterestPaid = Math.abs(totals.get('loan-interest') ?? 0);
  const leisurePaid = Math.abs(totals.get('leisure') ?? 0);
  return [
    { label: 'Period status', value: settled ? 'Settled year (actual)' : year === life.year ? 'Current year (in progress)' : 'Historical year (actual)' },
    { label: 'Gross salary received', value: money(totals.get('salary') ?? 0) },
    ...(totals.has('employment-bonus') ? [{ label: 'Employment bonuses', value: money(totals.get('employment-bonus')!) }] : []),
    ...(totals.has('freelance-income') ? [{ label: 'Freelance income', value: money(totals.get('freelance-income')!) }] : []),
    ...(totals.has('pension-income') ? [{ label: 'Pension income', value: money(totals.get('pension-income')!) }] : []),
    ...(totals.has('rental-income') ? [{ label: 'Rental income', value: money(totals.get('rental-income')!) }] : []),
    ...(investmentDistributions ? [{ label: 'Investment distributions (Bank)', value: money(investmentDistributions) }] : []),
    ...(savingsInterestCredited ? [{ label: 'Savings interest (to Savings)', value: money(savingsInterestCredited) }] : []),
    ...(totals.has('family-support') ? [{ label: 'Public family support', value: money(totals.get('family-support')!) }] : []),
    ...(totals.has('scholarship') ? [{ label: 'Scholarships', value: money(totals.get('scholarship')!) }] : []),
    ...(totals.has('prison-work') ? [{ label: 'Prison work income', value: money(totals.get('prison-work')!) }] : []),
    ...(incomeTaxPaid ? [{ label: 'Income tax paid', value: money(incomeTaxPaid) }] : []),
    ...(employeeContributions ? [{ label: 'Employee contributions paid', value: money(employeeContributions) }] : []),
    { label: 'Living expenses paid', value: money(livingPaid) },
    ...(householdTransfers ? [{ label: 'Household & family transfers', value: money(householdTransfers) }] : []),
    ...(jointSavingsTransfers ? [{ label: 'Joint savings transfers', value: money(jointSavingsTransfers) }] : []),
    ...(totals.has('tuition') ? [{ label: 'Tuition paid', value: money(Math.abs(totals.get('tuition')!)) }] : []),
    ...(totals.has('medical') ? [{ label: 'Medical & health care', value: money(Math.abs(totals.get('medical')!)) }] : []),
    ...(loanInterestPaid ? [{ label: 'Loan interest paid', value: money(loanInterestPaid) }] : []),
    ...(upkeepPaid ? [{ label: 'Property & vehicle upkeep', value: money(upkeepPaid) }] : []),
    ...(leisurePaid ? [{ label: 'Leisure & memberships', value: money(leisurePaid) }] : []),
    ...(petCareDue ? [{ label: 'Annual pet care paid', value: `${money(petCareCosts)} of ${money(petCareDue)}` }] : []),
    ...(veterinaryCosts ? [{ label: 'Veterinary fees', value: money(veterinaryCosts) }] : []),
    ...(petAcquisitionCosts ? [{ label: 'Pet acquisitions', value: money(petAcquisitionCosts) }] : []),
    ...(totals.has('legal') ? [{ label: 'Legal expenses paid', value: money(-(totals.get('legal') ?? 0)) }] : []),
    ...(totals.has('victim-loss') ? [{ label: 'Documented victim losses', value: money(-(totals.get('victim-loss') ?? 0)) }] : []),
    ...(totals.has('victim-compensation') ? [{ label: 'Victim compensation received', value: money(totals.get('victim-compensation') ?? 0) }] : []),
    ...(totals.has('civil-legal') ? [{ label: 'Net civil payments', value: money(totals.get('civil-legal') ?? 0) }] : []),
    ...(totals.has('inheritance') ? [{ label: 'Inheritance received', value: money(totals.get('inheritance') ?? 0) }] : []),
    ...(totals.has('business-income') ? [{ label: 'Business salary & dividends', value: money(totals.get('business-income') ?? 0) }] : []),
    ...(totals.has('business-exit') ? [{ label: 'Business exit / IPO proceeds', value: money(totals.get('business-exit') ?? 0) }] : []),
    ...(totals.has('business-capital') ? [{ label: 'Business capital invested', value: money(Math.abs(totals.get('business-capital') ?? 0)) }] : []),
    ...(totals.has('fame-income') ? [{ label: 'Entertainment income', value: money(totals.get('fame-income') ?? 0) }] : []),
    ...(totals.has('fame-expense') ? [{ label: 'Entertainment production & charity', value: money(Math.abs(totals.get('fame-expense') ?? 0)) }] : []),
    ...(totals.has('adult-income') ? [{ label: '21+ creator & sugar income', value: money(totals.get('adult-income') ?? 0) }] : []),
    ...(totals.has('adult-expense') ? [{ label: '21+ nightlife & arrangements', value: money(Math.abs(totals.get('adult-expense') ?? 0)) }] : []),
    ...(totals.has('shopping') ? [{ label: 'Asset purchases', value: money(Math.abs(totals.get('shopping')!)) }] : []),
    { label: 'Actual net cash flow (Bank)', value: money(net) },
  ];
}

export function financeEntries(life: Life, year: number | null) {
  return [...life.transactions].reverse().filter((entry) => year === null || entry.year === year)
    .map((entry) => ({ ...entry, group: financeLabels[transactionCategory(entry)],
      displayAmount: entry.category === 'savings-interest' && entry.detail?.kind === 'savings' ? entry.detail.delta : entry.amount }));
}
