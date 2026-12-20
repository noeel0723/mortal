import type { QualificationLevel } from '../engine/academicTypes.ts';
import type { EmploymentType, Industry, WorkplaceRole } from '../engine/careerTypes.ts';
import type { Stat } from '../engine/types.ts';
import type { SkillId } from './skills.ts';

export type Job = {
  id: string; title: string; industry: Industry; age: number; type: EmploymentType;
  qualification: QualificationLevel | null; tags: readonly string[]; experience: number;
  attributes: readonly [Stat, Stat]; salary: readonly [number, number]; hours: number; stress: number; promotions: readonly string[];
  skill?: { id: SkillId; minimum: number };
  leadership?: Exclude<WorkplaceRole, 'Co-worker'>;
  legacyPromotions?: readonly string[];
  certified?: true;
  physical?: true;
};

export const legacyRecruitmentJobs: readonly Job[] = [
  { id: 'retail-assistant', title: 'Retail Assistant', industry: 'Retail', age: 18, type: 'part-time', qualification: null, tags: [], experience: 0, attributes: ['charisma', 'discipline'], salary: [33000, 47000], hours: 20, stress: 24, promotions: [] },
  { id: 'cashier', title: 'Cashier', industry: 'Retail', age: 18, type: 'full-time', qualification: null, tags: [], experience: 0, attributes: ['discipline', 'charisma'], salary: [48000, 66000], hours: 40, stress: 34, promotions: ['retail-supervisor'] },
  { id: 'retail-supervisor', title: 'Retail Supervisor', industry: 'Retail', age: 20, type: 'full-time', qualification: null, tags: [], experience: 2, attributes: ['discipline', 'charisma'], salary: [68000, 92000], hours: 40, stress: 45, promotions: [] },
  { id: 'barista', title: 'Barista', industry: 'Hospitality', age: 18, type: 'part-time', qualification: null, tags: [], experience: 0, attributes: ['charisma', 'creativity'], salary: [33000, 47000], hours: 20, stress: 27, promotions: [] },
  { id: 'restaurant-crew', title: 'Restaurant Crew', industry: 'Hospitality', age: 18, type: 'full-time', qualification: null, tags: [], experience: 0, attributes: ['discipline', 'health'], salary: [48000, 67000], hours: 40, stress: 37, promotions: ['restaurant-supervisor'], physical: true },
  { id: 'cook', title: 'Line Cook', industry: 'Hospitality', age: 18, type: 'full-time', qualification: 'vocational', tags: ['food-service'], experience: 0, attributes: ['creativity', 'discipline'], salary: [57000, 80000], hours: 40, stress: 43, promotions: ['restaurant-supervisor'], physical: true },
  { id: 'restaurant-supervisor', title: 'Restaurant Supervisor', industry: 'Hospitality', age: 20, type: 'full-time', qualification: null, tags: [], experience: 2, attributes: ['discipline', 'charisma'], salary: [76000, 101000], hours: 42, stress: 48, promotions: [] },
  { id: 'office-assistant', title: 'Office Assistant', industry: 'Administration', age: 18, type: 'full-time', qualification: null, tags: [], experience: 0, attributes: ['discipline', 'smarts'], salary: [49000, 67000], hours: 38, stress: 28, promotions: ['office-coordinator'] },
  { id: 'records-clerk', title: 'Records Clerk', industry: 'Administration', age: 18, type: 'part-time', qualification: 'high-school', tags: [], experience: 0, attributes: ['discipline', 'smarts'], salary: [35500, 50000], hours: 20, stress: 19, promotions: [] },
  { id: 'office-coordinator', title: 'Office Coordinator', industry: 'Administration', age: 20, type: 'full-time', qualification: 'high-school', tags: [], experience: 2, attributes: ['discipline', 'charisma'], salary: [68000, 89000], hours: 38, stress: 34, promotions: ['administrator'] },
  { id: 'administrator', title: 'Administrator', industry: 'Administration', age: 21, type: 'full-time', qualification: 'undergraduate', tags: ['administration', 'management'], experience: 1, attributes: ['discipline', 'charisma'], salary: [85000, 114000], hours: 40, stress: 39, promotions: ['operations-manager'] },
  { id: 'operations-manager', title: 'Operations Manager', industry: 'Administration', age: 23, type: 'full-time', qualification: 'undergraduate', tags: ['management'], experience: 4, attributes: ['discipline', 'charisma'], salary: [115000, 151000], hours: 42, stress: 53, promotions: [] },
  { id: 'it-support', title: 'IT Support Technician', industry: 'Technology', age: 18, type: 'full-time', qualification: 'vocational', tags: ['it-support'], experience: 0, attributes: ['smarts', 'discipline'], salary: [64000, 86000], hours: 38, stress: 34, promotions: ['support-lead'] },
  { id: 'support-lead', title: 'IT Support Lead', industry: 'Technology', age: 21, type: 'full-time', qualification: 'vocational', tags: ['it-support'], experience: 3, attributes: ['smarts', 'charisma'], salary: [86500, 116000], hours: 40, stress: 44, promotions: [] },
  { id: 'junior-developer', title: 'Junior Software Developer', industry: 'Technology', age: 18, type: 'full-time', qualification: 'undergraduate', tags: ['software', 'advanced-software'], experience: 0, attributes: ['smarts', 'creativity'], salary: [80000, 105000], hours: 38, stress: 37, promotions: ['software-engineer'] },
  { id: 'software-engineer', title: 'Software Engineer', industry: 'Technology', age: 20, type: 'full-time', qualification: 'undergraduate', tags: ['software', 'advanced-software'], experience: 2, attributes: ['smarts', 'discipline'], salary: [106000, 139000], hours: 40, stress: 45, promotions: ['senior-software'] },
  { id: 'senior-software', title: 'Senior Software Engineer', industry: 'Technology', age: 22, type: 'full-time', qualification: 'undergraduate', tags: ['software', 'advanced-software'], experience: 4, attributes: ['smarts', 'discipline'], salary: [140000, 179000], hours: 40, stress: 49, promotions: ['engineering-manager'] },
  { id: 'engineering-manager', title: 'Software Engineering Manager', industry: 'Technology', age: 25, type: 'full-time', qualification: 'undergraduate', tags: ['software', 'advanced-software'], experience: 7, attributes: ['discipline', 'charisma'], salary: [180000, 222000], hours: 42, stress: 57, promotions: [] },
  { id: 'data-assistant', title: 'Data Assistant', industry: 'Technology', age: 18, type: 'part-time', qualification: 'undergraduate', tags: ['data', 'computing-research'], experience: 0, attributes: ['smarts', 'discipline'], salary: [48000, 65000], hours: 20, stress: 27, promotions: [] },
  { id: 'medical-assistant', title: 'Medical Assistant', industry: 'Healthcare', age: 20, type: 'full-time', qualification: 'undergraduate', tags: ['healthcare'], experience: 0, attributes: ['smarts', 'health'], salary: [81000, 110000], hours: 40, stress: 46, promotions: ['clinic-lead'], physical: true },
  { id: 'clinic-lead', title: 'Clinic Team Lead', industry: 'Healthcare', age: 23, type: 'full-time', qualification: 'undergraduate', tags: ['healthcare'], experience: 4, attributes: ['discipline', 'charisma'], salary: [116000, 157000], hours: 42, stress: 54, promotions: [] },
  { id: 'accounts-assistant', title: 'Junior Accounts Assistant', industry: 'Finance', age: 18, type: 'part-time', qualification: 'high-school', tags: [], experience: 0, attributes: ['smarts', 'discipline'], salary: [38000, 51000], hours: 20, stress: 24, promotions: [] },
  { id: 'financial-analyst', title: 'Financial Analyst', industry: 'Finance', age: 20, type: 'full-time', qualification: 'undergraduate', tags: ['finance', 'economic-research'], experience: 0, attributes: ['smarts', 'discipline'], salary: [82000, 111000], hours: 40, stress: 43, promotions: ['senior-analyst'] },
  { id: 'senior-analyst', title: 'Senior Financial Analyst', industry: 'Finance', age: 23, type: 'full-time', qualification: 'undergraduate', tags: ['finance', 'economic-research'], experience: 3, attributes: ['smarts', 'charisma'], salary: [112000, 149000], hours: 40, stress: 51, promotions: [] },
  { id: 'teaching-assistant', title: 'Teaching Assistant', industry: 'Education', age: 18, type: 'part-time', qualification: 'undergraduate', tags: ['teaching', 'education-leadership'], experience: 0, attributes: ['charisma', 'discipline'], salary: [42000, 59000], hours: 20, stress: 29, promotions: [] },
  { id: 'teacher', title: 'Teacher', industry: 'Education', age: 20, type: 'full-time', qualification: 'undergraduate', tags: ['teaching', 'education-leadership'], experience: 0, attributes: ['charisma', 'discipline'], salary: [73000, 101000], hours: 38, stress: 43, promotions: ['department-head'] },
  { id: 'department-head', title: 'School Department Head', industry: 'Education', age: 24, type: 'full-time', qualification: 'postgraduate', tags: ['education-leadership'], experience: 4, attributes: ['discipline', 'charisma'], salary: [108000, 149000], hours: 42, stress: 53, promotions: [] },
  { id: 'junior-engineer', title: 'Junior Engineer', industry: 'Engineering', age: 20, type: 'full-time', qualification: 'undergraduate', tags: ['engineering'], experience: 0, attributes: ['smarts', 'discipline'], salary: [81000, 111000], hours: 40, stress: 40, promotions: ['senior-engineer'] },
  { id: 'senior-engineer', title: 'Senior Engineer', industry: 'Engineering', age: 23, type: 'full-time', qualification: 'undergraduate', tags: ['engineering'], experience: 3, attributes: ['smarts', 'creativity'], salary: [118000, 158000], hours: 42, stress: 50, promotions: [] },
  { id: 'legal-assistant', title: 'Legal Assistant', industry: 'Legal', age: 20, type: 'full-time', qualification: 'undergraduate', tags: ['legal'], experience: 0, attributes: ['smarts', 'discipline'], salary: [71000, 97000], hours: 38, stress: 36, promotions: ['legal-coordinator'] },
  { id: 'legal-coordinator', title: 'Legal Coordinator', industry: 'Legal', age: 23, type: 'full-time', qualification: 'undergraduate', tags: ['legal'], experience: 3, attributes: ['smarts', 'charisma'], salary: [97000, 132000], hours: 40, stress: 46, promotions: [] },
  { id: 'graphic-designer', title: 'Graphic Designer', industry: 'Creative & Media', age: 18, type: 'full-time', qualification: 'undergraduate', tags: ['design'], experience: 0, attributes: ['creativity', 'discipline'], salary: [70000, 97000], hours: 38, stress: 34, promotions: ['design-lead'] },
  { id: 'media-assistant', title: 'Media Production Assistant', industry: 'Creative & Media', age: 18, type: 'part-time', qualification: 'high-school', tags: [], experience: 0, attributes: ['creativity', 'charisma'], salary: [36000, 52000], hours: 20, stress: 24, promotions: [] },
  { id: 'design-lead', title: 'Design Lead', industry: 'Creative & Media', age: 22, type: 'full-time', qualification: 'undergraduate', tags: ['design'], experience: 3, attributes: ['creativity', 'charisma'], salary: [102000, 145000], hours: 40, stress: 45, promotions: [] },
  { id: 'research-technician', title: 'Research Technician', industry: 'Engineering', age: 21, type: 'full-time', qualification: 'undergraduate', tags: ['life-sciences', 'laboratory', 'physical-sciences'], experience: 0, attributes: ['smarts', 'discipline'], salary: [74000, 102000], hours: 38, stress: 40, promotions: [] },
  { id: 'policy-assistant', title: 'Policy Assistant', industry: 'Administration', age: 21, type: 'full-time', qualification: 'undergraduate', tags: ['policy', 'archives', 'publishing'], experience: 0, attributes: ['smarts', 'charisma'], salary: [66000, 90000], hours: 38, stress: 34, promotions: [] },
  { id: 'communications-specialist', title: 'Communications Specialist', industry: 'Creative & Media', age: 21, type: 'full-time', qualification: 'undergraduate', tags: ['marketing', 'media', 'music'], experience: 0, attributes: ['charisma', 'creativity'], salary: [69000, 97000], hours: 38, stress: 41, promotions: [] },
  { id: 'accountant', title: 'Accountant', industry: 'Finance', age: 21, type: 'full-time', qualification: 'undergraduate', tags: ['accounting'], experience: 0, attributes: ['smarts', 'discipline'], salary: [88000, 124000], hours: 40, stress: 44, promotions: [] },
  { id: 'registered-nurse', title: 'Registered Nurse', industry: 'Healthcare', age: 21, type: 'full-time', qualification: 'undergraduate', tags: ['nursing'], experience: 0, attributes: ['discipline', 'charisma'], salary: [90000, 124000], hours: 40, stress: 50, promotions: [], physical: true },
  { id: 'doctor', title: 'Doctor', industry: 'Healthcare', age: 25, type: 'full-time', qualification: 'postgraduate', tags: ['medical-practice'], experience: 0, attributes: ['smarts', 'discipline'], salary: [138000, 192000], hours: 46, stress: 60, promotions: [] },
  { id: 'lawyer', title: 'Lawyer', industry: 'Legal', age: 23, type: 'full-time', qualification: 'postgraduate', tags: ['legal-practice'], experience: 0, attributes: ['smarts', 'charisma'], salary: [116000, 158000], hours: 44, stress: 57, promotions: [] },
  { id: 'dentist', title: 'Dentist', industry: 'Healthcare', age: 25, type: 'full-time', qualification: 'postgraduate', tags: ['dentistry'], experience: 0, attributes: ['discipline', 'smarts'], salary: [125000, 179000], hours: 39, stress: 50, promotions: [] },
  { id: 'pharmacist', title: 'Pharmacist', industry: 'Healthcare', age: 24, type: 'full-time', qualification: 'postgraduate', tags: ['pharmacy'], experience: 0, attributes: ['smarts', 'discipline'], salary: [110000, 149000], hours: 40, stress: 46, promotions: [] },
  { id: 'veterinarian', title: 'Veterinarian', industry: 'Healthcare', age: 25, type: 'full-time', qualification: 'postgraduate', tags: ['veterinary'], experience: 0, attributes: ['smarts', 'discipline'], salary: [115000, 156000], hours: 44, stress: 54, promotions: [], physical: true },
  { id: 'lecturer', title: 'University Lecturer', industry: 'Education', age: 23, type: 'full-time', qualification: 'postgraduate', tags: ['academic-teaching'], experience: 0, attributes: ['smarts', 'charisma'], salary: [82000, 114000], hours: 38, stress: 42, promotions: ['professor'] },
  { id: 'professor', title: 'Professor', industry: 'Education', age: 26, type: 'full-time', qualification: 'postgraduate', tags: ['academic-research'], experience: 2, skill: { id: 'writing', minimum: 12 }, attributes: ['smarts', 'charisma'], salary: [107000, 156000], hours: 42, stress: 51, promotions: [] },
  { id: 'business-executive', title: 'Business Executive', industry: 'Administration', age: 26, type: 'full-time', qualification: 'undergraduate', tags: ['management', 'executive'], experience: 6, skill: { id: 'business-management', minimum: 20 }, attributes: ['discipline', 'charisma'], salary: [144000, 198000], hours: 46, stress: 61, promotions: [] },
];

const progression: Readonly<Partial<Record<string, Partial<Pick<Job, 'leadership' | 'promotions' | 'legacyPromotions'>>>>> = {
  'retail-assistant': { promotions: ['cashier'] },
  'retail-supervisor': { leadership: 'Supervisor', promotions: ['store-manager'] },
  'barista': { promotions: ['restaurant-crew'] },
  'restaurant-supervisor': { leadership: 'Supervisor' },
  'office-coordinator': { leadership: 'Supervisor' },
  administrator: { leadership: 'Supervisor' },
  'operations-manager': { leadership: 'Manager' },
  'business-executive': { leadership: 'Manager' },
  'support-lead': { leadership: 'Supervisor' },
  'senior-software': { leadership: 'Supervisor' },
  'engineering-manager': { leadership: 'Manager' },
  'clinic-lead': { leadership: 'Supervisor' },
  'senior-analyst': { leadership: 'Supervisor', promotions: ['finance-manager'] },
  'teaching-assistant': { promotions: ['teacher'] },
  doctor: { promotions: ['senior-doctor'] },
  lawyer: { promotions: ['senior-lawyer'] },
  dentist: { promotions: ['senior-dentist'] },
  pharmacist: { promotions: ['senior-pharmacist'] },
  veterinarian: { promotions: ['senior-veterinarian'] },
  'registered-nurse': { promotions: ['senior-nurse'] },
  accountant: { promotions: ['senior-accountant'] },
  teacher: { promotions: ['senior-teacher'], legacyPromotions: ['department-head'] },
  lecturer: { promotions: ['senior-lecturer'], legacyPromotions: ['professor'] },
  'department-head': { leadership: 'Supervisor' },
  'senior-engineer': { leadership: 'Supervisor', promotions: ['engineering-department-manager'] },
  'legal-coordinator': { leadership: 'Supervisor' },
  'graphic-designer': { promotions: ['senior-designer'], legacyPromotions: ['design-lead'] },
  'design-lead': { leadership: 'Supervisor' },
};

function professionalPosition(base: string, id: string, title: string, age: number, experience: number,
  salary: Job['salary'], stress: number, promotions: readonly string[] = [], leadership?: Job['leadership']): Job {
  return { ...legacyRecruitmentJobs.find((job) => job.id === base)!, id, title, age, experience, salary, stress,
    certified: true, promotions, ...(leadership && { leadership }) };
}

const rawJobs: readonly Job[] = [
  ...legacyRecruitmentJobs.map((job) => ({ ...job, ...(job.id === 'retail-assistant' || job.id === 'barista' ? { age: 16 } : {}), ...progression[job.id] })),
  professionalPosition('doctor', 'senior-doctor', 'Senior Physician', 30, 4, [169000, 226000], 65, ['medical-director']),
  professionalPosition('doctor', 'medical-director', 'Medical Director', 35, 8, [198000, 264000], 69, [], 'Manager'),
  professionalPosition('lawyer', 'senior-lawyer', 'Senior Lawyer', 28, 4, [146000, 194000], 61, ['lead-counsel']),
  professionalPosition('lawyer', 'lead-counsel', 'Lead Counsel', 33, 7, [177000, 229000], 65, [], 'Manager'),
  professionalPosition('dentist', 'senior-dentist', 'Senior Dentist', 30, 4, [156000, 213000], 55),
  professionalPosition('pharmacist', 'senior-pharmacist', 'Senior Pharmacist', 29, 4, [137000, 184000], 51),
  professionalPosition('veterinarian', 'senior-veterinarian', 'Senior Veterinarian', 30, 4, [143000, 195000], 59),
  professionalPosition('registered-nurse', 'senior-nurse', 'Senior Nurse', 25, 3, [110000, 144000], 55, ['charge-nurse']),
  professionalPosition('registered-nurse', 'charge-nurse', 'Charge Nurse', 28, 5, [132000, 174000], 61, [], 'Supervisor'),
  professionalPosition('accountant', 'senior-accountant', 'Senior Accountant', 25, 3, [110000, 146000], 48, ['accounting-manager']),
  professionalPosition('accountant', 'accounting-manager', 'Accounting Manager', 29, 6, [135000, 173000], 55, [], 'Manager'),
  professionalPosition('teacher', 'senior-teacher', 'Senior Teacher', 25, 4, [92000, 124000], 48, ['department-head']),
  professionalPosition('lecturer', 'senior-lecturer', 'Senior Lecturer', 28, 4, [99000, 134000], 46, ['professor']),
  { id: 'store-manager', title: 'Store Manager', industry: 'Retail', age: 23, type: 'full-time', qualification: null, tags: [], experience: 5,
    attributes: ['discipline', 'charisma'], salary: [86000, 119000], hours: 42, stress: 52, promotions: [], leadership: 'Manager' },
  { id: 'finance-manager', title: 'Finance Manager', industry: 'Finance', age: 26, type: 'full-time', qualification: 'undergraduate',
    tags: ['finance', 'economic-research'], experience: 6, attributes: ['smarts', 'discipline'], salary: [138000, 183000],
    hours: 42, stress: 57, promotions: [], leadership: 'Manager' },
  { id: 'engineering-department-manager', title: 'Engineering Manager', industry: 'Engineering', age: 26, type: 'full-time',
    qualification: 'undergraduate', tags: ['engineering'], experience: 6, attributes: ['discipline', 'charisma'], salary: [149000, 201000],
    hours: 42, stress: 56, promotions: [], leadership: 'Manager' },
  { id: 'senior-designer', title: 'Senior Designer', industry: 'Creative & Media', age: 21, type: 'full-time',
    qualification: 'undergraduate', tags: ['design'], experience: 2, attributes: ['creativity', 'discipline'], salary: [88000, 123000],
    hours: 39, stress: 40, promotions: ['design-lead'] },
  { id: 'weekend-cashier', title: 'Weekend Cashier', industry: 'Retail', age: 16, type: 'part-time', qualification: null, tags: [], experience: 0, attributes: ['discipline', 'charisma'], salary: [27000, 39000], hours: 12, stress: 25, promotions: [] },
  { id: 'weekend-restaurant-crew', title: 'Weekend Restaurant Crew', industry: 'Hospitality', age: 16, type: 'part-time', qualification: null, tags: [], experience: 0, attributes: ['discipline', 'health'], salary: [29000, 41000], hours: 16, stress: 29, promotions: [], physical: true },
  { id: 'library-assistant', title: 'Library Assistant', industry: 'Education', age: 16, type: 'part-time', qualification: null, tags: [], experience: 0, attributes: ['smarts', 'discipline'], salary: [24000, 36500], hours: 12, stress: 17, promotions: [] },
  { id: 'part-time-office-assistant', title: 'Office Assistant (Part-Time)', industry: 'Administration', age: 16, type: 'part-time', qualification: null, tags: [], experience: 0, attributes: ['discipline', 'smarts'], salary: [27000, 41000], hours: 16, stress: 22, promotions: [] },
  { id: 'peer-tutor', title: 'Peer Tutor', industry: 'Education', age: 16, type: 'part-time', qualification: null, tags: [], experience: 0, skill: { id: 'mathematics', minimum: 10 }, attributes: ['smarts', 'charisma'], salary: [26000, 43000], hours: 10, stress: 24, promotions: [] },
  { id: 'freelance-assistant', title: 'Freelance Assistant', industry: 'Creative & Media', age: 16, type: 'part-time', qualification: null, tags: [], experience: 0, attributes: ['creativity', 'discipline'], salary: [26000, 39500], hours: 14, stress: 25, promotions: [] },
  { id: 'behavioral-research-assistant', title: 'Behavioral Research Assistant', industry: 'Education', age: 21, type: 'full-time', qualification: 'undergraduate', tags: ['behavioral-research'], experience: 0, attributes: ['smarts', 'discipline'], salary: [68000, 94000], hours: 38, stress: 32, promotions: [] },
];

export const legacyJobSalaryBands: ReadonlyMap<string, readonly [number, number]> = new Map(
  rawJobs.map((job) => [job.id, job.salary]),
);

function scaledJobSalary(job: Job): readonly [number, number] {
  const scale = job.type === 'part-time' ? 55 : job.qualification === null && job.experience === 0 ? 65 : 100;
  return [
    Math.round((job.salary[0] * scale) / 100) * 100,
    Math.round((job.salary[1] * scale) / 100) * 100,
  ] as const;
}

export const jobs: readonly Job[] = rawJobs.map((job) => ({
  ...job,
  salary: scaledJobSalary(job),
}));

export const jobById = new Map(jobs.map((job) => [job.id, job]));
