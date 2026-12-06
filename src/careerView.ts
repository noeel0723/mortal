import { employerById } from './data/employers.ts';
import { jobById } from './data/jobs.ts';
import type { Job } from './data/jobs.ts';
import { professionForJob, specialties } from './data/professions.ts';
import { professionalScenarios } from './data/professionalEvents.ts';
import { jobCompetencies } from './data/skillLinks.ts';
import { skills } from './data/skills.ts';
import { activeJobOffer, careerActionIssue, contractedWorkHours, employmentStatus, jobMinimumAge, vacancyIssue, vacancies } from './engine/career.ts';
import { policyForCity } from './data/nationalPolicies.ts';
import { meetsJobQualification } from './engine/academicRequirements.ts';
import type { CareerAction, EmploymentType, Industry, JobApplication } from './engine/careerTypes.ts';
import { financeLabels, livingBudget, outstanding, transactionCategory } from './engine/finance.ts';
import { legalObligations } from './engine/justice.ts';
import { civilRemaining } from './engine/legalStatus.ts';
import { livingCategories } from './engine/financeTypes.ts';
import { indexedCents } from './engine/pricing.ts';
import { activeSpecialty, professionalYears, specialtyAllowance } from './engine/professionalDevelopment.ts';
import { national } from './engine/world.ts';
import { indexBase } from './engine/worldTypes.ts';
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
  const current = life.career.current;
  if (current) {
    const job = jobById.get(current.jobId)!;
    return { title: job.title, detail: employerById.get(current.employerId)!.name, icon: jobIcon(job) };
  }
  return { title: employmentStatus(life), icon: life.career.retiredYear !== null ? 'retire' : life.career.seeking ? 'search' : 'career' };
}

export function careerControl(life: Life, action: CareerAction, label: string, icon: Emoji, detail?: string): CareerControl {
  return { action, label, icon, detail, issue: careerActionIssue(life, action) };
}

export function careerRows(life: Life) {
  const job = life.career.current;
  const rows: { label: string; value: string | number }[] = [];
  if (job) {
    const definition = jobById.get(job.jobId)!;
    const review = job.performanceReviews?.at(-1);
    rows.push(
      { label: 'Employment', value: employmentStatus(life) },
      { label: 'Industry', value: definition.industry },
      { label: 'Annual gross salary', value: money(job.salary + specialtyAllowance(job)) },
      { label: 'Years in this job', value: life.year - job.startedYear },
      { label: 'Industry experience', value: `${life.career.industryExperience[definition.industry] ?? 0} years` },
      { label: 'Working week', value: `${job.hours} hrs` },
      { label: 'Professional reputation', value: `${life.career.reputation}%` },
      { label: 'Employer stability', value: `${life.world.employers[job.employerId]!.stability} / 100` },
      { label: 'Economic regime', value: regimeLabels[national(life.world).regime] },
    );
    if (review) rows.push({ label: 'Latest review', value: review.score === undefined ? review.rating : `${review.rating} · ${review.score}%` });
    const specialty = activeSpecialty(job);
    if (specialty) rows.push({ label: 'Specialization', value: specialty.title },
      { label: 'Annual specialty allowance', value: money(specialtyAllowance(job)) });
    const profession = professionForJob(job.jobId);
    if (profession) rows.push({ label: 'Years in this profession', value: professionalYears(life, profession) });
  } else if (life.career.experience > 0) rows.push({ label: 'Professional experience', value: `${life.career.experience} years` });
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

export function vacancyRows(listing: Listing, life: Life) {
  const { job, employer, salary, status, issue, application } = listing;
  const adultAge = policyForCity(employer.city).legal.adulthood;
  return [
    { label: 'Employer', value: employer.name }, { label: 'City', value: employer.city },
    { label: 'Industry', value: job.industry }, { label: 'Employment type', value: employmentLabels[job.type] },
    { label: 'Industry hiring demand', value: `${life.world.industries[job.industry].demand} / 100` },
    { label: 'Annual gross salary', value: money(salary) }, { label: 'Working week', value: `${contractedWorkHours(life, job, employer.city)} hrs` },
    { label: 'Typical work stress', value: `${job.stress}/100` },
    ...(employer.city !== life.character.city ? [{ label: 'Work location', value: life.character.age < adultAge ? `Local jobs only for workers under ${adultAge}` :
      `On-site in ${employer.city}. Commute from ${life.character.city} or relocate.` }] : []),
    { label: 'Minimum age', value: jobMinimumAge(job, employer.city) }, { label: 'Qualification', value: job.qualification ?? 'None required' },
    ...(job.tags.length ? [{ label: 'Relevant fields', value: job.tags.join(', ') }] : []),
    { label: 'Preferred skills', value: jobCompetencies(job).map((id) => skills[id].name).join(', ') },
    ...(job.skill ? [{ label: 'Required proficiency', value: `${skills[job.skill.id].name} · ${job.skill.minimum}%` }] : []),
    { label: 'Industry experience', value: job.experience ? `${job.experience} years` : 'None required' },
    { label: 'Application status', value: status },
    ...(application?.validUntil !== undefined && application.result === 'offered' ? [{ label: 'Offer valid through', value: application.validUntil }] : []),
    ...((application?.reason ?? issue) ? [{ label: 'Eligibility', value: (application?.reason ?? issue)! }] : []),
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
    { label: 'Professional experience', value: `${life.career.experience} years` },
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
  const country = national(life.world);
  const baselineBalance = indexedCents(life.character.bank, indexBase * indexBase / country.priceIndex);
  const projection = Object.values(livingBudget(life)).reduce((sum, cost) => sum + cost, 0);
  const legalDue = year === life.year ? legalObligations(life).reduce((amount, entry) => amount + entry.remaining, 0) +
    (life.livingLaw?.civil ?? []).reduce((amount, entry) => amount + (entry.direction === 'respondent' ? civilRemaining(entry) : 0), 0) : 0;
  let net = 0;
  let petAcquisitionCosts = 0;
  let veterinaryCosts = 0;
  let petCareCosts = 0;
  let petCareDue = 0;
  const capital = new Set(['savings-transfer', 'investment-trade', 'loan-disbursement', 'loan-principal', 'asset-sale', 'shopping']);
  for (const entry of life.transactions) {
    if (entry.year !== year) continue;
    const category = transactionCategory(entry);
    totals.set(category, (totals.get(category) ?? 0) + entry.amount);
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
    if (!capital.has(category)) net += category === 'savings-interest' && entry.detail?.kind === 'savings' ? entry.detail.delta : entry.amount;
  }
  return [
    { label: 'Balance', value: money(life.character.bank) },
    { label: 'Balance at baseline prices', value: money(baselineBalance) },
    { label: 'Current inflation', value: ratioLabel(country.inflation) },
    { label: 'Current annual essentials estimate', value: money(projection) },
    { label: 'Gross salary', value: money(totals.get('salary') ?? 0) },
    ...(totals.has('freelance-income') ? [{ label: 'Freelance income', value: money(totals.get('freelance-income')!) }] : []),
    ...(totals.has('prison-work') ? [{ label: 'Prison work income', value: money(totals.get('prison-work')!) }] : []),
    { label: 'Income tax', value: money(Math.abs(totals.get('tax') ?? 0)) },
    { label: 'Living expenses paid', value: money(Math.abs(livingCategories.reduce((sum, category) => sum + (totals.get(category) ?? 0), 0))) },
    { label: 'Tuition paid', value: money(Math.abs(totals.get('tuition') ?? 0)) },
    ...(totals.has('medical') ? [{ label: 'Doctor visits', value: money(Math.abs(totals.get('medical')!)) }] : []),
    ...(totals.has('legal') ? [{ label: 'Legal expenses paid', value: money(-(totals.get('legal') ?? 0)) }] : []),
    ...(totals.has('victim-loss') ? [{ label: 'Documented victim losses', value: money(-(totals.get('victim-loss') ?? 0)) }] : []),
    ...(totals.has('victim-compensation') ? [{ label: 'Victim compensation received', value: money(totals.get('victim-compensation') ?? 0) }] : []),
    ...(totals.has('civil-legal') ? [{ label: 'Net civil payments', value: money(totals.get('civil-legal') ?? 0) }] : []),
    ...(legalDue ? [{ label: 'Outstanding legal obligations', value: money(legalDue) }] : []),
    ...(totals.has('shopping') ? [{ label: 'Asset purchases', value: money(Math.abs(totals.get('shopping')!)) }] : []),
    ...(petAcquisitionCosts ? [{ label: 'Pet acquisitions', value: money(petAcquisitionCosts) }] : []),
    ...(veterinaryCosts ? [{ label: 'Veterinary fees', value: money(veterinaryCosts) }] : []),
    ...(petCareDue ? [{ label: 'Annual pet care paid', value: `${money(petCareCosts)} of ${money(petCareDue)}` }] : []),
    { label: 'Scholarships', value: money(totals.get('scholarship') ?? 0) },
    { label: 'Net savings', value: money(net) },
    { label: 'Outstanding living bills', value: money(outstanding(life)) },
  ];
}

export function financeEntries(life: Life, year: number | null) {
  return [...life.transactions].reverse().filter((entry) => year === null || entry.year === year)
    .map((entry) => ({ ...entry, group: financeLabels[transactionCategory(entry)],
      displayAmount: entry.category === 'savings-interest' && entry.detail?.kind === 'savings' ? entry.detail.delta : entry.amount }));
}
