import type { ProgramLevel, QualificationLevel } from '../engine/academicTypes.ts';
import type { City, SchoolStage, Talent } from '../engine/types.ts';
import { allCities, cityCatalog, cityIds, cityIdFor, cityInfo } from './geography.ts';
import type { CityId, CountryId } from './geography.ts';
import { policyForCountry } from './nationalPolicies.ts';

export type Institution = {
  id: string; name: string; city: City; cityId: CityId; countryId: CountryId; type: 'university' | 'technical'; reputation: number; admissionScore: number;
  funding?: 'public' | 'private';
};

export type Program = {
  id: string; title: string; level: ProgramLevel; category: string; institutionId: string;
  duration: number; minimumScore: number; tuition: number; scholarshipScore?: number;
  aptitude?: Talent; qualification: string; requires: QualificationLevel | null; prerequisite?: string;
  skills: readonly string[]; careerEligibility: readonly string[];
  major?: string; track?: 'masters' | 'doctorate' | 'professional';
  entry?: { majors?: readonly string[]; grades: number; smarts: number };
  baseProgramId?: string;
  legacy?: boolean;
  superseded?: true;
  policyVersion?: 1;
  directEntry?: true;
};

const legacyInstitutions: readonly Omit<Institution, 'cityId' | 'countryId' | 'type'>[] = [
  { id: 'alder-university', name: 'Alder Bay University', city: 'Alder Bay', reputation: 78, admissionScore: 49 },
  { id: 'bellmere-university', name: 'Bellmere University', city: 'Bellmere', reputation: 72, admissionScore: 46 },
  { id: 'northwick-university', name: 'Northwick University', city: 'Northwick', reputation: 83, admissionScore: 52 },
  { id: 'veyra-technical', name: 'Veyra Technical College', city: 'Bellmere', reputation: 65, admissionScore: 36 },
];

const institutionNames = {
  us: (name: string) => [`${name} University`, `${name} Technical College`],
  jp: (name: string) => [`${name} University`, `${name} Senmon College`],
  id: (name: string) => [`Universitas ${name}`, `Politeknik ${name}`],
  gb: (name: string) => [`${name} University`, `${name} College of Further Education`],
  kr: (name: string) => [`${name} University`, `${name} Polytechnic College`],
  fr: (name: string) => [`Université de ${name}`, `Institut technique ${name}`],
  de: (name: string) => [`Universität ${name}`, `Fachschule ${name}`],
  it: (name: string) => [`Università di ${name}`, `Istituto tecnico ${name}`],
  cn: (name: string) => [`${name} University`, `${name} Vocational College`],
  au: (name: string) => [`${name} University`, `${name} TAFE College`],
};
const privateUniversities: readonly CityId[] = ['los-angeles', 'osaka', 'surabaya', 'manchester', 'busan', 'lyon', 'munich', 'milan', 'shanghai', 'melbourne'];
const localInstitutions = cityIds.flatMap((cityId): Institution[] => {
  const { name: city, countryId, identity } = cityCatalog[cityId];
  if (countryId === 'veyra') return [];
  const [university, technical] = institutionNames[countryId](identity);
  return [
    { id: `${cityId}-university`, name: university!, countryId, city, cityId, type: 'university', reputation: 76, admissionScore: 49,
      funding: privateUniversities.some((id) => id === cityId) ? 'private' : 'public' },
    { id: `${cityId}-technical`, name: technical!, countryId, city, cityId, type: 'technical', reputation: 65, admissionScore: 36 },
  ];
});
export const institutions: readonly Institution[] = [
  ...legacyInstitutions.map((item): Institution => ({ ...item, cityId: cityIdFor(item.city), countryId: 'veyra',
    type: item.id.endsWith('-university') ? 'university' : 'technical' })),
  ...localInstitutions,
];

const existingPrograms: readonly Program[] = [
  { id: 'equivalency', title: 'Adult High School Equivalency', institutionId: 'veyra-technical', level: 'equivalency', category: 'General Education', duration: 1, minimumScore: 25, tuition: 0, requires: null, qualification: 'High School Equivalency', skills: ['Literacy', 'Numeracy'], careerEligibility: ['entry-level'] },
  { id: 'it-support', title: 'IT Support', institutionId: 'veyra-technical', level: 'vocational', category: 'Technology', duration: 2, minimumScore: 38, tuition: 2000, scholarshipScore: 48, aptitude: 'academic', requires: 'high-school', qualification: 'Diploma in IT Support', skills: ['Troubleshooting', 'Networks'], careerEligibility: ['it-support'] },
  { id: 'culinary', title: 'Culinary Operations', institutionId: 'veyra-technical', level: 'vocational', category: 'Hospitality', duration: 2, minimumScore: 36, tuition: 1800, scholarshipScore: 45, aptitude: 'creative', requires: 'high-school', qualification: 'Diploma in Culinary Operations', skills: ['Food preparation', 'Kitchen operations'], careerEligibility: ['food-service', 'hospitality'] },
  { id: 'computer-science', title: 'Computer Science', institutionId: 'alder-university', level: 'undergraduate', category: 'Computer Science', duration: 3, minimumScore: 52, tuition: 4500, scholarshipScore: 63, aptitude: 'academic', requires: 'high-school', qualification: 'Bachelor of Computer Science', skills: ['Programming', 'Algorithms'], careerEligibility: ['software', 'data'] },
  { id: 'business-administration', title: 'Business Administration', institutionId: 'bellmere-university', level: 'undergraduate', category: 'Business Administration', duration: 3, minimumScore: 47, tuition: 3600, scholarshipScore: 57, aptitude: 'social', requires: 'high-school', qualification: 'Bachelor of Business Administration', skills: ['Finance', 'Operations'], careerEligibility: ['administration', 'management'] },
  { id: 'engineering', title: 'Engineering', institutionId: 'northwick-university', level: 'undergraduate', category: 'Engineering', duration: 4, minimumScore: 56, tuition: 5500, scholarshipScore: 64, aptitude: 'academic', requires: 'high-school', qualification: 'Bachelor of Engineering', skills: ['Design', 'Applied mathematics'], careerEligibility: ['engineering'] },
  { id: 'medicine', title: 'Medicine', institutionId: 'northwick-university', level: 'undergraduate', category: 'Medicine', duration: 5, minimumScore: 63, tuition: 7000, scholarshipScore: 71, aptitude: 'academic', requires: 'high-school', qualification: 'Degree in Medicine', skills: ['Clinical reasoning', 'Patient care'], careerEligibility: ['healthcare'], legacy: true },
  { id: 'law', title: 'Law', institutionId: 'alder-university', level: 'undergraduate', category: 'Law', duration: 4, minimumScore: 54, tuition: 5000, scholarshipScore: 64, aptitude: 'social', requires: 'high-school', qualification: 'Bachelor of Law', skills: ['Argumentation', 'Legal research'], careerEligibility: ['legal'], legacy: true },
  { id: 'education', title: 'Education', institutionId: 'bellmere-university', level: 'undergraduate', category: 'Education', duration: 3, minimumScore: 46, tuition: 3000, scholarshipScore: 55, aptitude: 'social', requires: 'high-school', qualification: 'Bachelor of Education', skills: ['Teaching', 'Curriculum design'], careerEligibility: ['teaching'] },
  { id: 'psychology', title: 'Psychology', institutionId: 'alder-university', level: 'undergraduate', category: 'Psychology', duration: 3, minimumScore: 49, tuition: 3900, scholarshipScore: 59, aptitude: 'social', requires: 'high-school', qualification: 'Bachelor of Psychology', skills: ['Behavioral research', 'Interviewing'], careerEligibility: ['behavioral-research'] },
  { id: 'arts', title: 'Arts', institutionId: 'bellmere-university', level: 'undergraduate', category: 'Arts', duration: 3, minimumScore: 46, tuition: 2900, scholarshipScore: 55, aptitude: 'creative', requires: 'high-school', qualification: 'Bachelor of Arts', skills: ['Composition', 'Visual communication'], careerEligibility: ['design', 'media'] },
  { id: 'economics', title: 'Economics', institutionId: 'northwick-university', level: 'undergraduate', category: 'Economics', duration: 3, minimumScore: 52, tuition: 4200, scholarshipScore: 61, aptitude: 'academic', requires: 'high-school', qualification: 'Bachelor of Economics', skills: ['Statistics', 'Economic analysis'], careerEligibility: ['finance', 'policy'] },
  { id: 'master-computing', title: 'Advanced Computing', institutionId: 'alder-university', level: 'postgraduate', category: 'Computer Science', duration: 2, minimumScore: 57, tuition: 5500, scholarshipScore: 66, aptitude: 'academic', requires: 'undergraduate', prerequisite: 'computer-science', qualification: 'Master of Advanced Computing', skills: ['Systems research', 'Scientific computing'], careerEligibility: ['advanced-software', 'computing-research'] },
  { id: 'master-education', title: 'Educational Leadership', institutionId: 'bellmere-university', level: 'postgraduate', category: 'Education', duration: 2, minimumScore: 54, tuition: 4300, scholarshipScore: 62, aptitude: 'social', requires: 'undergraduate', prerequisite: 'education', qualification: 'Master of Educational Leadership', skills: ['Leadership', 'Education policy'], careerEligibility: ['education-leadership'] },
  { id: 'master-economics', title: 'Applied Economics', institutionId: 'northwick-university', level: 'postgraduate', category: 'Economics', duration: 2, minimumScore: 57, tuition: 5100, scholarshipScore: 66, aptitude: 'academic', requires: 'undergraduate', prerequisite: 'economics', qualification: 'Master of Applied Economics', skills: ['Econometrics', 'Policy research'], careerEligibility: ['economic-research', 'policy'] },
];
type Major = Pick<Program, 'id' | 'title' | 'duration' | 'minimumScore' | 'tuition' | 'aptitude' | 'skills' | 'careerEligibility'>;
const majors: readonly Major[] = [
  { id: 'biology', title: 'Biology', duration: 4, minimumScore: 55, tuition: 4800, aptitude: 'academic', skills: ['Clinical reasoning', 'Statistics'], careerEligibility: ['life-sciences'] },
  { id: 'chemistry', title: 'Chemistry', duration: 4, minimumScore: 57, tuition: 5100, aptitude: 'academic', skills: ['Applied mathematics', 'Clinical reasoning'], careerEligibility: ['laboratory'] },
  { id: 'physics', title: 'Physics', duration: 4, minimumScore: 59, tuition: 5200, aptitude: 'academic', skills: ['Applied mathematics', 'Scientific computing'], careerEligibility: ['physical-sciences', 'data'] },
  { id: 'mathematics', title: 'Mathematics', duration: 3, minimumScore: 55, tuition: 4100, aptitude: 'academic', skills: ['Applied mathematics', 'Statistics'], careerEligibility: ['data', 'finance'] },
  { id: 'information-technology', title: 'Information Technology', duration: 3, minimumScore: 48, tuition: 3900, aptitude: 'academic', skills: ['Networks', 'Troubleshooting'], careerEligibility: ['it-support', 'software'] },
  { id: 'finance', title: 'Finance', duration: 3, minimumScore: 52, tuition: 4200, aptitude: 'academic', skills: ['Finance', 'Statistics'], careerEligibility: ['finance', 'management'] },
  { id: 'accounting', title: 'Accounting', duration: 4, minimumScore: 50, tuition: 4000, aptitude: 'academic', skills: ['Finance', 'Operations'], careerEligibility: ['accounting', 'finance'] },
  { id: 'marketing', title: 'Marketing', duration: 3, minimumScore: 48, tuition: 3700, aptitude: 'social', skills: ['Visual communication', 'Operations'], careerEligibility: ['marketing', 'administration'] },
  { id: 'political-science', title: 'Political Science', duration: 3, minimumScore: 50, tuition: 3800, aptitude: 'social', skills: ['Policy research', 'Argumentation'], careerEligibility: ['policy', 'legal'] },
  { id: 'history', title: 'History', duration: 3, minimumScore: 46, tuition: 3300, aptitude: 'academic', skills: ['Policy research', 'Literacy'], careerEligibility: ['archives', 'policy'] },
  { id: 'english', title: 'English', duration: 3, minimumScore: 47, tuition: 3400, aptitude: 'creative', skills: ['Literacy', 'Argumentation'], careerEligibility: ['publishing', 'media', 'legal'] },
  { id: 'communications', title: 'Communications', duration: 3, minimumScore: 46, tuition: 3500, aptitude: 'social', skills: ['Interviewing', 'Visual communication'], careerEligibility: ['media', 'marketing'] },
  { id: 'nursing', title: 'Nursing', duration: 4, minimumScore: 55, tuition: 4700, aptitude: 'social', skills: ['Patient care', 'Clinical reasoning'], careerEligibility: ['nursing', 'healthcare'] },
  { id: 'music', title: 'Music', duration: 3, minimumScore: 45, tuition: 3600, aptitude: 'creative', skills: ['Performance', 'Music theory'], careerEligibility: ['music', 'media'] },
];

const universities = institutions.filter(({ type, countryId }) => type === 'university' && countryId === 'veyra');
const undergraduate = [
  ...existingPrograms.filter(({ level, legacy }) => level === 'undergraduate' && !legacy),
  ...majors.map((major, index): Program => ({ ...major, level: 'undergraduate', category: major.title,
    institutionId: universities[index % universities.length]!.id, requires: 'high-school',
    scholarshipScore: major.minimumScore + 10, qualification: `Bachelor of ${major.title}` })),
].map((program): Program => ({ ...program, major: program.id, ...(program.id === 'arts' && { title: 'Fine Arts' }) }));

const campusOfferings = undergraduate.flatMap((program) => universities.map(({ id }) => id === program.institutionId ? program :
  { ...program, id: `${program.id}-at-${id}`, institutionId: id }));
const legacyMasters = existingPrograms.filter(({ level }) => level === 'postgraduate');
const masters = undergraduate.map((major): Program => {
  const existing = legacyMasters.find(({ prerequisite }) => prerequisite === major.id);
  return {
    ...(existing ?? { ...major, id: `master-${major.id}`, title: `Master's in ${major.title}`, duration: 2,
      minimumScore: major.minimumScore + 5, tuition: major.tuition + 600, scholarshipScore: major.minimumScore + 14,
      qualification: `Master's in ${major.title}` }),
    level: 'postgraduate', requires: 'undergraduate', major: major.id, track: 'masters', prerequisite: major.id,
    entry: { grades: 53, smarts: 48 }, careerEligibility: [...(existing?.careerEligibility ?? major.careerEligibility), 'academic-teaching'],
  };
});
const doctorates = masters.map((master): Program => ({
  ...master, id: `doctorate-${master.major}`, title: `Doctorate in ${master.category}`, qualification: `Doctorate in ${master.category}`,
  track: 'doctorate', duration: 3, requires: 'postgraduate', prerequisite: master.id, minimumScore: master.minimumScore + 7,
  tuition: master.tuition + 1200, scholarshipScore: master.minimumScore + 12, entry: { grades: 66, smarts: 60 },
  careerEligibility: [...master.careerEligibility, 'academic-research'],
}));

type Professional = Major & { institutionId: string; majors: readonly string[]; grades: number; smarts: number; qualification: string };
const professional: readonly Professional[] = [
  { id: 'business-school', title: 'Business School', institutionId: 'bellmere-university', duration: 2, minimumScore: 57, tuition: 6500, aptitude: 'social',
    majors: ['finance', 'economics', 'accounting', 'english', 'computer-science', 'engineering', 'business-administration', 'marketing', 'information-technology'],
    grades: 55, smarts: 48, qualification: 'Master of Business Administration', skills: ['Leadership', 'Finance', 'Operations'], careerEligibility: ['management', 'administration', 'executive'] },
  { id: 'law-school', title: 'Law School', institutionId: 'alder-university', duration: 3, minimumScore: 62, tuition: 7200, aptitude: 'social',
    majors: ['finance', 'economics', 'accounting', 'english', 'political-science', 'history', 'law'],
    grades: 62, smarts: 55, qualification: 'Professional Degree in Law', skills: ['Argumentation', 'Legal research'], careerEligibility: ['legal', 'legal-practice'] },
  { id: 'medical-school', title: 'Medical School', institutionId: 'northwick-university', duration: 4, minimumScore: 69, tuition: 9300, aptitude: 'academic',
    majors: ['biology', 'chemistry', 'physics', 'psychology', 'medicine'], grades: 68, smarts: 63,
    qualification: 'Doctor of Medicine', skills: ['Clinical reasoning', 'Patient care', 'Statistics'], careerEligibility: ['medical-practice', 'healthcare'] },
  { id: 'dental-school', title: 'Dental School', institutionId: 'northwick-university', duration: 4, minimumScore: 65, tuition: 8800, aptitude: 'academic',
    majors: ['biology', 'chemistry'], grades: 64, smarts: 58,
    qualification: 'Doctor of Dental Medicine', skills: ['Clinical reasoning', 'Patient care', 'Design'], careerEligibility: ['dentistry'] },
  { id: 'pharmacy-school', title: 'Pharmacy School', institutionId: 'bellmere-university', duration: 3, minimumScore: 63, tuition: 7400, aptitude: 'academic',
    majors: ['chemistry'], grades: 62, smarts: 57,
    qualification: 'Professional Degree in Pharmacy', skills: ['Clinical reasoning', 'Applied mathematics'], careerEligibility: ['pharmacy'] },
  { id: 'veterinary-school', title: 'Veterinary School', institutionId: 'northwick-university', duration: 4, minimumScore: 66, tuition: 8100, aptitude: 'academic',
    majors: ['biology', 'chemistry'], grades: 66, smarts: 59,
    qualification: 'Doctor of Veterinary Medicine', skills: ['Clinical reasoning', 'Statistics', 'Patient care'], careerEligibility: ['veterinary'] },
];

const professionalPrograms = professional.map(({ majors: acceptedMajors, grades, smarts, ...program }): Program => ({
  ...program, level: 'postgraduate', category: program.title, track: 'professional', requires: 'undergraduate',
  scholarshipScore: program.minimumScore + 10, entry: { majors: acceptedMajors, grades, smarts },
}));
const technicalPrograms = existingPrograms.filter(({ level }) => level === 'equivalency' || level === 'vocational');
const directDurations: Partial<Record<string, number>> = {
  'medical-school': 6, 'law-school': 4, 'dental-school': 5, 'pharmacy-school': 5, 'veterinary-school': 6,
};
const engineering = undergraduate.find(({ id }) => id === 'engineering')!;
const nursing = undergraduate.find(({ id }) => id === 'nursing')!;
const localPrograms = localInstitutions.flatMap(({ id, type, countryId }): Program[] => {
  const policy = policyForCountry(countryId).education;
  const list = type === 'technical' ? technicalPrograms : [...undergraduate, ...masters, ...doctorates, ...professionalPrograms];
  const currentCatalog = list.flatMap((program): Program[] => {
    const previous = { ...program, id: `${program.id}-at-${id}`, baseProgramId: program.id, institutionId: id };
    if (program.level === 'equivalency') return [previous];
    const duration = program.level === 'undergraduate' ? policy.durations[0] : program.track === 'masters' ? policy.durations[1] :
      program.track === 'doctorate' ? policy.durations[2] : program.level === 'vocational' ? policy.durations[3] : program.duration;
    const current: Program = { ...previous, id: `${previous.id}-p1`, duration, policyVersion: 1 };
    const directLength = directDurations[program.id];
    const undergraduateLaw = program.id === 'law-school' && policy.direct.includes('undergraduate-law');
    const direct: Program[] = directLength && (undergraduateLaw || policy.direct.includes(program.id)) ? [{
      ...current, id: `${previous.id}-direct-p1`, title: `${program.title} (Direct Entry)`, duration: directLength,
      directEntry: true, requires: 'high-school', entry: program.entry && { grades: program.entry.grades, smarts: program.entry.smarts },
      ...(undergraduateLaw && { level: 'undergraduate' as const, title: 'Law (Undergraduate Entry)', major: 'law', qualification: 'Bachelor of Laws',
        careerEligibility: [...program.careerEligibility, 'recognized-law-degree'] }),
    }] : [];
    return [{ ...previous, superseded: true }, current, ...direct];
  });
  if (type === 'university' && policy.direct.includes('integrated-engineering')) {
    currentCatalog.push({
      ...engineering, id: `integrated-engineering-at-${id}-p1`, title: 'Integrated Engineering', qualification: 'Integrated Master of Engineering',
      institutionId: id, baseProgramId: engineering.id, level: 'postgraduate', track: 'professional', duration: policy.durations[0] + 1,
      directEntry: true, policyVersion: 1, entry: { grades: 62, smarts: 56 },
    });
  }
  if (type === 'technical' && policy.direct.includes('vocational-nursing')) {
    currentCatalog.push({
      ...nursing, id: `vocational-nursing-at-${id}-p1`, title: 'Vocational Nursing', qualification: 'Registered Nursing Diploma',
      institutionId: id, baseProgramId: nursing.id, level: 'vocational', duration: policy.durations[3],
      policyVersion: 1, directEntry: true, tuition: Math.round(nursing.tuition * .75),
      careerEligibility: [...nursing.careerEligibility, 'recognized-nursing-diploma'],
    });
  }
  return currentCatalog;
});

export const programs: readonly Program[] = [
  ...existingPrograms.filter(({ level, legacy }) => legacy || level === 'equivalency' || level === 'vocational'),
  ...campusOfferings, ...masters, ...doctorates,
  ...professionalPrograms, ...localPrograms,
];

export const programById: ReadonlyMap<string, Program> = new Map(programs.map((program) => [program.id, program]));
export const npcAcademicPrograms = programs.filter((program) => !program.legacy && !program.superseded && program.level !== 'equivalency');
export const legacyDatingPrograms = existingPrograms;
export const institutionById = new Map(institutions.map((institution) => [institution.id, institution]));
export const programAdmissionAge = (program: Program) => program.policyVersion
  ? policyForCountry(institutionById.get(program.institutionId)!.countryId).education.higherAge : 18;

function indexNpcPrograms(catalog: readonly Program[]) {
  const byCountry = new Map<CountryId, Program[]>();
  for (const program of catalog) {
    const { countryId } = institutionById.get(program.institutionId)!;
    const local = byCountry.get(countryId);
    if (local) local.push(program);
    else byCountry.set(countryId, [program]);
  }
  return byCountry;
}
const npcProgramsByCountry = indexNpcPrograms(npcAcademicPrograms);
const historicalNpcPrograms = indexNpcPrograms(programs.filter((program) => !program.legacy && !program.policyVersion && program.level !== 'equivalency'));
export const npcProgramsIn = (countryId?: CountryId, historical = false): readonly Program[] =>
  countryId ? (historical ? historicalNpcPrograms : npcProgramsByCountry).get(countryId) ?? [] : [];

const schoolStages = ['primary', 'secondary', 'high'] as const;
const schoolNames = {
  us: { primary: 'Elementary School', secondary: 'Middle School', high: 'High School' },
  jp: { primary: 'Shōgakkō', secondary: 'Chūgakkō', high: 'Kōtō Gakkō' },
  id: { primary: 'SD', secondary: 'SMP', high: 'SMA' },
  gb: { primary: 'Primary School', secondary: 'Secondary School', high: 'Sixth Form College' },
  kr: { primary: 'Elementary School', secondary: 'Middle School', high: 'High School' },
  fr: { primary: 'École élémentaire', secondary: 'Collège', high: 'Lycée' },
  de: { primary: 'Grundschule', secondary: 'Realschule', high: 'Gymnasium' },
  it: { primary: 'Scuola primaria', secondary: 'Scuola secondaria', high: 'Liceo' },
  cn: { primary: 'Primary School', secondary: 'Junior Middle School', high: 'Senior High School' },
  au: { primary: 'Primary School', secondary: 'Secondary School', high: 'Senior College' },
};
const schoolNaming: Partial<Record<Exclude<CountryId, 'veyra'>, (identity: string, level: string) => readonly [string, string]>> = {
  id: (name, level) => [`${level} Negeri ${name}`, `${level} Harapan ${name}`],
  jp: (name, level) => [`${name} ${level}`, `Midorino ${name} ${level}`],
  kr: (name, level) => [`${name} ${level}`, `Saebom ${name} ${level}`],
  fr: (name, level) => [`${level} ${name}`, `${level} des Jardins de ${name}`],
  de: (name, level) => [`${name} ${level}`, `${name}-West ${level}`],
  it: (name, level) => [`${level} ${name}`, `${level} Nuova ${name}`],
  cn: (name, level) => [`${name} ${level}`, `${name} Mingde ${level}`],
  au: (name, level) => [`${name} ${level}`, `South ${name} ${level}`],
};
type SchoolCampus = { id: string; name: string; code: string; city: City; cityId: CityId; countryId: CountryId; type: 'school'; stage?: SchoolStage; public: boolean };
export function schoolCampuses(city: City, stage: SchoolStage = 'primary'): readonly [SchoolCampus, SchoolCampus] {
  const slug = cityIdFor(city);
  const { countryId, identity } = cityInfo(city);
  const options = { city, cityId: slug, countryId, type: 'school' } as const;
  if (countryId === 'veyra') return [
    { ...options, id: `public-${city}`, name: `${city} Public Schools`, code: `${slug}-public`, public: true },
    { ...options, id: `community-school-${city}`, name: `${city} Community School`, code: `${slug}-community`, public: false },
  ];
  const level = schoolNames[countryId][stage];
  const [name, alternate] = schoolNaming[countryId]?.(identity, level) ??
    [`${identity} ${level}`, `West ${identity} ${level}`];
  return [
    { ...options, id: `public-${slug}-${stage}`, code: `${slug}-public-${stage}`, name, stage, public: true },
    { ...options, id: `community-school-${slug}-${stage}`, code: `${slug}-community-${stage}`, name: alternate, stage, public: false },
  ];
}

export const schoolCampusById = new Map(allCities.flatMap((city) => schoolStages.flatMap((stage) => schoolCampuses(city, stage))).map((campus) => [campus.id, campus]));
export const schoolCohortId = (stage: SchoolStage, code: string) => `school-${stage}-campus-${code}`;
export const isSchoolCampusCohort = (stage: SchoolStage, id: unknown) =>
  [...schoolCampusById.values()].some((campus) => (!campus.stage || campus.stage === stage) && id === schoolCohortId(stage, campus.code));
