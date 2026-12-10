import { countryOf } from './data/geography.ts';
import { institutionById, programAdmissionAge, programById, programs, schoolCampusById } from './data/academics.ts';
import { policyForCity } from './data/nationalPolicies.ts';
import type { Program } from './data/academics.ts';
import { skills } from './data/skills.ts';
import { clubLeadershipTitle, schoolClub } from './data/schoolClubs.ts';
import { programCompetencies } from './engine/skillIntegration.ts';
import {
  academicActionIssue, academicProgramName, admissionMinimum, admissionsScore, educationStatus, entryQualifications,
  highestQualification, institutionName, isTuitionDue, latestApplication, termCost, tuitionForProgram,
} from './engine/academics.ts';
import { isSchoolStage } from './engine/school.ts';
import { hasAcademicMedicalAccommodation } from './engine/medicalFunction.ts';
import { quoteStudentLoan } from './engine/banking.ts';
import { activityIssue } from './engine/simulation.ts';
import { scholarshipKinds } from './engine/academicTypes.ts';
import { scholarshipLabels } from './engine/scholarships.ts';
import type {
  AcademicAchievement, AcademicAction, AcademicRecord, EducationPath, Enrollment, ProgramLevel, Scholarship, SchoolClubMembership,
  TuitionFunding,
} from './engine/academicTypes.ts';
import type { Action, Life } from './engine/types.ts';
import { money } from './i18n/en.ts';
import type { Emoji } from './theme/tokens.ts';

const paths: Record<EducationPath, string> = {
  undecided: 'Undecided', university: 'University', vocational: 'Vocational training',
  workforce: 'Workforce', 'gap-year': 'Gap year', 'no-higher-education': 'Continue without higher education',
};

export type EducationControl = { label: string; icon: Emoji; action: Action; issue: string | null; detail?: string };

export function educationTab(life: Life) {
  const level = life.academic.enrollment?.level;
  if (!level) return 'Career';
  if (isSchoolStage(level)) return 'School';
  if (level === 'postgraduate') return programById.get(life.academic.enrollment!.programId)?.track === 'professional' ? 'Professional School' : 'Graduate School';
  return level === 'undergraduate' ? 'University' : 'Education';
}

export function educationOverview(life: Life) {
  const { enrollment, path, gapUntil } = life.academic;
  return [
    { label: 'Current status', value: enrollment || life.character.age < policyForCity(life.character.city).education.entry ? educationStatus(life) : 'Not enrolled' },
    { label: 'Highest qualification', value: highestQualification(life)?.title ?? 'None yet' },
    ...(enrollment ? [{ label: 'Institution', value: institutionName(enrollment.institutionId) }] : []),
    { label: 'Chosen path', value: path === 'gap-year' && gapUntil === null ? 'Gap year completed' : paths[path] },
  ];
}

export function gradeLabel(enrollment: Enrollment) {
  return enrollment.performanceRecorded ? `${enrollment.performance}%` : 'Grade unavailable';
}

const schoolNames = { primary: 'Elementary School', secondary: 'Middle School', high: 'High School' } as const;
function educationLevel(level: Enrollment['level'], programId: string) {
  if (isSchoolStage(level)) return schoolNames[level];
  if (level === 'equivalency') return 'High School Equivalency';
  if (level === 'vocational') return 'Vocational';
  if (level === 'undergraduate') return 'Undergraduate';
  const track = programById.get(programId)?.track;
  return track === 'professional' ? 'Professional School' : track === 'doctorate' ? 'Doctorate' : 'Graduate School';
}

export function institutionCard(life: Life, enrollment: Enrollment) {
  if (isSchoolStage(enrollment.level)) {
    const campus = schoolCampusById.get(enrollment.institutionId);
    const name = campus && campus.countryId !== 'veyra' ? campus.name : `${life.character.city} ${schoolNames[enrollment.level]}`;
    return { name, detail: undefined, icon: 'school' as const };
  }
  return { name: institutionName(enrollment.institutionId), detail: academicProgramName(enrollment.programId), icon: 'university' as const };
}

export function academicControl(life: Life, action: AcademicAction, label: string, icon: Emoji): EducationControl {
  return { action, label, icon, issue: academicActionIssue(life, action) };
}

const scholarshipDetails = {
  academic: 'Grades, attendance, discipline and academic achievements.',
  athletic: 'Athleticism, sports skills and active sports participation.',
  'need-based': 'Actual household finances and minimum academic progress.',
};

function scholarshipControls(life: Life, programId: string): EducationControl[] {
  return scholarshipKinds.map((scholarship) => ({
    ...academicControl(life, { type: 'apply-scholarship', programId, scholarship },
      `Apply for ${scholarshipLabels[scholarship]}`, 'university'),
    detail: scholarshipDetails[scholarship],
  }));
}

function scholarshipStatusLabel(award: Scholarship, life?: Life) {
  if (award.endedYear !== undefined) return ` · Ended ${award.endedYear}`;
  if (!life) return award.warningYear !== undefined ? ' · Renewal warning' : '';
  if (life.academic.enrollment?.id === award.applicationId) {
    return award.warningYear !== undefined ? ' · Renewal warning' : ' · Active';
  }
  const ended = life.academic.history.findLast((item) => item.enrollmentId === award.applicationId)
    ?? life.academic.history.findLast((item) => item.programId === award.programId && item.endedYear >= award.awardedYear);
  if (ended) {
    if (ended.outcome === 'graduated' || ended.outcome === 'completed') return ' · Completed';
    if (ended.outcome === 'withdrawn') return ' · Ended (withdrawn)';
    if (ended.outcome === 'failed') return ' · Ended (dismissed)';
    return ' · Ended';
  }
  const app = life.academic.applications.find((item) => item.id === award.applicationId);
  if (app?.result === 'accepted' && life.year > app.year + 2) return ' · Offer expired';
  return ' · Awarded';
}

function scholarshipSummary(award: Scholarship, tuition: number, life?: Life) {
  const label = scholarshipLabels[award.kind ?? 'academic'];
  const coverage = award.annualAmount >= tuition ? 'Full' : 'Partial';
  const status = scholarshipStatusLabel(award, life);
  return `${label} · ${coverage} · ${money(award.annualAmount)}/year${status}`;
}

export function enrollmentControls(life: Life) {
  const enrollment = life.academic.enrollment;
  if (!enrollment) return [];
  const controls: EducationControl[] = [];
  if (isTuitionDue(enrollment)) {
    const cost = termCost(life, enrollment);
    controls.push(...fundingControls(life, cost, (funding) => ({ type: 'pay-tuition', funding }), 'Activate Funded Year'));
  }
  const program = programById.get(enrollment.programId);
  if (program?.scholarshipScore && !life.academic.scholarships.some((item) => item.applicationId === enrollment.id)) {
    controls.push(...scholarshipControls(life, program.id));
  }
  return controls;
}

export function enrollmentRows(life: Life) {
  const enrollment = life.academic.enrollment;
  if (!enrollment) return [{ label: 'Enrollment', value: 'Not enrolled' }];
  const award = life.academic.scholarships.find((item) => item.applicationId === enrollment.id);
  return [
    { label: 'Institution', value: institutionName(enrollment.institutionId) },
    { label: 'Education level', value: educationLevel(enrollment.level, enrollment.programId) },
    { label: 'Academic year', value: `${enrollment.yearsCompleted + 1} of ${enrollment.duration}` },
    { label: 'Attendance', value: `${enrollment.attendance}%` },
    { label: 'Study sessions', value: `${enrollment.studyEffort ?? 0}/3 this year` },
    { label: 'Academic stress', value: `${enrollment.stress}%` },
    ...(enrollment.tuition ? [{ label: 'Tuition each year', value: money(enrollment.tuition) }] : []),
    ...(award ? [{ label: 'Scholarship', value: scholarshipSummary(award, enrollment.tuition, life) }] : []),
    ...(enrollment.tuition ? [{ label: 'Your tuition after aid', value: money(termCost(life, enrollment)) }] : []),
    ...(isTuitionDue(enrollment) ? [{ label: 'Enrollment', value: 'On hold · tuition due' }] : []),
    ...(hasAcademicMedicalAccommodation(life) ? [{ label: 'Medical accommodation', value: 'Attendance protected' }] : []),
    ...(enrollment.probation ? [{ label: 'Academic standing', value: 'On probation' }] : []),
    ...(enrollment.repeatedYear ? [{ label: 'Progress note', value: 'Repeating this school year' }] : []),
  ];
}

export function academicActivities(life: Life): EducationControl[] {
  const enrollment = life.academic.enrollment;
  if (!enrollment) return [];
  const entries = [
    { activity: 'study', label: 'Study Harder', icon: 'study', detail: 'Focus on coursework to improve your Grades.' },
    { activity: 'library', label: 'Visit Library', icon: 'library', detail: 'Build Smarts and review course material calmly.' },
  ] as const;
  return entries.map(({ activity, label, icon, detail }) => ({
    label, icon, action: { type: 'activity', activity },
    issue: life.pending ? 'Resolve the pending decision first.' :
      life.character.causeOfDeath ? 'This life has already ended.' : activityIssue(life, activity),
    detail,
  }));
}

const programGroups: { level: ProgramLevel; title: string; track?: 'graduate' | 'professional' }[] = [
  { level: 'equivalency', title: 'Adult High School' }, { level: 'vocational', title: 'Vocational Programs' },
  { level: 'undergraduate', title: 'University' }, { level: 'postgraduate', title: 'Graduate School', track: 'graduate' },
  { level: 'postgraduate', title: 'Professional School', track: 'professional' },
];

export function availableProgramGroups(life: Life, institution = '') {
  if (life.character.age < Math.min(18, policyForCity(life.character.city).education.higherAge)) return [];
  const highSchool = life.academic.qualifications.some(({ level }) => level === 'high-school');
  const university = life.academic.qualifications.some(({ level }) => level === 'undergraduate');
  const groups = (life.academic.path === 'university' ? [...programGroups.slice(2), ...programGroups.slice(0, 2)] : programGroups);
  return groups.filter(({ level, track }) => level === 'postgraduate' ? university || (track === 'professional' && highSchool) : highSchool ? level !== 'equivalency' : level === 'equivalency')
    .map((group) => ({ ...group, programs: programs.filter((program) => program.level === group.level &&
      institutionById.get(program.institutionId)?.countryId === countryOf(life.character.city) &&
      (!institution || institution === program.institutionId) &&
      life.character.age >= programAdmissionAge(program) &&
      (group.track !== 'professional' || university || program.directEntry) &&
      (!group.track || (group.track === 'professional' ? program.track === 'professional' : program.track !== 'professional')) &&
      (group.track !== 'graduate' || entryQualifications(life, program).length > 0 || latestApplication(life, program.id)?.result === 'accepted') &&
      ((!program.legacy && !program.superseded) || latestApplication(life, program.id)?.result === 'accepted')) }))
    .filter((group) => group.programs.length > 0);
}

export function programRows(life: Life, program: Program) {
  const institution = institutionById.get(program.institutionId)!;
  const application = latestApplication(life, program.id);
  const currentOffer = application?.result === 'accepted' && life.year <= application.year + 2;
  const aid = application && (currentOffer || application.result === 'enrolled') && life.academic.scholarships.find((item) => item.applicationId === application.id);
  const tuition = tuitionForProgram(life, program);
  return [
    { label: 'Institution', value: `${institution.name} · ${institution.city}` },
    ...(institution.funding ? [{ label: 'Institution funding', value: institution.funding === 'public' ? 'Public' : 'Private' }] : []),
    ...(program.directEntry ? [{ label: 'Entry pathway', value: 'Direct entry from high school' }] : []),
    { label: 'Institution reputation', value: `${institution.reputation}/100` },
    { label: 'Education level', value: educationLevel(program.level, program.id) },
    { label: 'Duration', value: `${program.duration} ${program.duration === 1 ? 'year' : 'years'}` },
    { label: 'Annual tuition', value: money(tuition) },
    { label: 'Admission score', value: `${admissionsScore(life, program)} / ${admissionMinimum(program)} target` },
    { label: 'Qualification', value: program.qualification },
    ...(program.prerequisite ? [{ label: 'Required qualification', value: academicProgramName(program.prerequisite) }] : []),
    ...(program.entry?.majors ? [{ label: 'Eligible majors', value: program.entry.majors.map(academicProgramName).join(', ') }] : []),
    ...(program.entry ? [{ label: 'Minimum Grades and Smarts', value: `${program.entry.grades}% Grades · ${program.entry.smarts} Smarts` }] : []),
    { label: 'Skills', value: program.skills.join(', ') },
    { label: 'Develops', value: programCompetencies(program.id).map((id) => skills[id].name).join(', ') },
    { label: 'Career routes', value: program.careerEligibility.map((id) => id.replaceAll('-', ' ')).join(', ') },
    ...(program.scholarshipScore ? [{ label: 'Scholarship', value: aid ? scholarshipSummary(aid, application?.tuition ?? program.tuition, life) : 'Academic, athletic or need-based' }] : []),
    ...(application ? [{ label: 'Latest application', value: currentOffer ? `Accepted · valid until ${application.year + 2}` :
      application.result === 'accepted' ? 'Offer expired' : application.result === 'enrolled' ? 'Enrollment accepted' : `Declined · ${application.year}` }] : []),
  ];
}

function fundingControls(life: Life, cost: number, action: (funding: TuitionFunding) => AcademicAction, coveredLabel: string) {
  if (!cost) return [academicControl(life, action('cash'), coveredLabel, 'accept')];
  const loan = quoteStudentLoan(life, cost);
  return ([
    { id: 'cash', label: 'Pay with Cash', icon: 'bank', detail: money(cost) },
    { id: 'parents', label: 'Ask Parents to Pay', icon: 'family', detail: 'Request help with this year’s tuition.' },
    { id: 'student-loan', label: 'Student Loan', icon: 'bank', detail: `${money(cost)} · ${(loan.rate / 100).toFixed(2)}% fixed · ${money(loan.installment)}/year for ${loan.term} years after studies end.` },
  ] as const).map(({ id, label, icon, detail }) =>
    ({ ...academicControl(life, action(id), label, icon), detail }));
}

export function programControls(life: Life, program: Program) {
  const application = latestApplication(life, program.id);
  const valid = application?.result === 'accepted' && life.year <= application.year + 2;
  if (!valid) return [academicControl(life, { type: 'apply-program', programId: program.id }, 'Apply to Program', 'university')];
  const award = life.academic.scholarships.find((item) => item.applicationId === application.id);
  const controls = fundingControls(life, (application.tuition ?? program.tuition) - (award?.endedYear === undefined ? award?.annualAmount ?? 0 : 0),
    (funding) => ({ type: 'enroll-program', programId: program.id, funding }), 'Enroll in Program');
  if (program.scholarshipScore && !award) {
    controls.unshift(...scholarshipControls(life, program.id));
  }
  return controls;
}

export function academicRecordGroups(life: Life) {
  const { enrollment, history, qualifications, scholarships, achievements = [] } = life.academic;
  return [
    { title: 'Current enrollment', rows: enrollment ?
      [{ label: academicProgramName(enrollment.programId), value: institutionName(enrollment.institutionId) },
        { label: 'Grades', value: gradeLabel(enrollment) }, ...enrollmentRows(life).slice(1)] :
      [{ label: 'Enrollment', value: 'Not enrolled' }] },
    { title: 'Attendance history', rows: history.map((item, index) => ({
      key: String(index), label: `${item.startedYear}–${item.endedYear} · ${academicProgramName(item.programId)}`,
      value: `${institutionName(item.institutionId)} · ${educationLevel(item.level, item.programId)} · ${item.outcome}${item.performance === null ? '' : ` · ${item.performance}% Grades`}`,
    })) },
    { title: 'Qualifications', rows: qualifications.map((item) => ({
      key: item.programId, label: `${item.year} · ${item.title}`,
      value: `${institutionName(item.institutionId)} · ${programById.get(item.programId)?.title ?? academicProgramName(item.programId)} · ${item.performance === null ? 'Grade unavailable' : `${item.performance}% Grades`}`,
    })) },
    { title: 'Academic and Extracurricular Achievements', rows: [...achievements].reverse().map((item, index) => ({
      key: String(index), label: `${item.year} · ${item.title}`, value: `${institutionName(item.institutionId)} · ${academicProgramName(item.programId)}`,
    })) },
    { title: 'Extracurricular Membership History', rows: [...(life.academic.clubHistory ?? [])].reverse().flatMap((item, index) => {
      if (!item.ended) return [];
      const { year, reason, activeYears, leader, performance } = item.ended;
      const dates = item.startedYear === undefined ? String(year) : `${item.startedYear}–${year}`;
      return [{ key: String(index), label: `${dates} · ${schoolClub(item.club).name}`,
        value: `${institutionName(item.institutionId)} · ${reason} · ${activeYears} active ${activeYears === 1 ? 'year' : 'years'} · ${leader ? clubLeadershipTitle(item.club) : 'Member'} · ${performance}% Performance` }];
    }) },
    { title: 'Scholarships', rows: scholarships.map((item) => ({
      key: item.applicationId, label: `${item.awardedYear} · ${academicProgramName(item.programId)}`,
      value: `${scholarshipSummary(item, life.academic.applications.find(({ id }) => id === item.applicationId)?.tuition ??
        programById.get(item.programId)!.tuition, life)} · ${money(item.receivedTotal)} received`,
    })) },
  ];
}

export type AcademicStatTone = 'good' | 'mid' | 'low' | 'muted';
export type AcademicStatusTone = 'positive' | 'negative' | 'neutral';

export type AcademicCurrentView = {
  institution: string;
  level: string;
  program?: string;
  yearLabel: string;
  icon: Emoji;
  stats: {
    key: 'grades' | 'attendance' | 'stress';
    label: string;
    value: number | null;
    display: string;
    tone: AcademicStatTone;
  }[];
  notes: string[];
};

export type AcademicHistoryEntry = {
  key: string;
  institution: string;
  level: string;
  program?: string;
  period: string;
  statusLabel: string;
  statusTone: AcademicStatusTone;
  grade?: string;
};

export type AcademicQualificationEntry = {
  key: string;
  title: string;
  institution: string;
  year: number;
  grade?: string;
};

export type AcademicAchievementItem = {
  key: string;
  title: string;
  category: string;
  kind: AcademicAchievement['kind'];
  icon: Emoji;
};

export type AcademicAchievementGroup = {
  key: string;
  year: number;
  institution: string;
  level: string;
  items: AcademicAchievementItem[];
};

export type AcademicClubHistoryEntry = {
  key: string;
  club: string;
  icon: Emoji;
  institution: string;
  period: string;
  role: string;
  summary: string;
};

export type AcademicScholarshipEntry = {
  key: string;
  title: string;
  program: string;
  year: number;
  summary: string;
};

export type AcademicRecordsView = {
  current: AcademicCurrentView | null;
  history: AcademicHistoryEntry[];
  qualifications: AcademicQualificationEntry[];
  achievementGroups: AcademicAchievementGroup[];
  clubHistory: AcademicClubHistoryEntry[];
  scholarships: AcademicScholarshipEntry[];
};

function academicStatTone(value: number | null, inverted = false): AcademicStatTone {
  if (value === null) return 'muted';
  if (inverted) return value <= 35 ? 'good' : value <= 65 ? 'mid' : 'low';
  return value >= 75 ? 'good' : value >= 50 ? 'mid' : 'low';
}

const historyOutcomeLabels: Record<AcademicRecord['outcome'], { label: string; tone: AcademicStatusTone }> = {
  graduated: { label: 'Graduated', tone: 'positive' },
  completed: { label: 'Completed', tone: 'positive' },
  withdrawn: { label: 'Dropped Out', tone: 'negative' },
  failed: { label: 'Failed', tone: 'negative' },
  transferred: { label: 'Transferred', tone: 'neutral' },
};

function distinctProgramTitle(level: Enrollment['level'], programId: string) {
  if (isSchoolStage(level)) return undefined;
  const program = academicProgramName(programId);
  return program.toLowerCase() === educationLevel(level, programId).toLowerCase() ? undefined : program;
}

function formatYearRange(startedYear: number | undefined, endedYear: number) {
  return startedYear === undefined || startedYear === endedYear ? String(endedYear) : `${startedYear}–${endedYear}`;
}

function achievementLevel(life: Life, item: AcademicAchievement) {
  const program = programById.get(item.programId);
  if (program) return educationLevel(program.level, program.id);
  const stage = item.programId.slice(7);
  if (isSchoolStage(stage)) return educationLevel(stage, item.programId);
  const current = life.academic.enrollment;
  if (current?.programId === item.programId) return educationLevel(current.level, current.programId);
  const recorded = life.academic.history.find((entry) => entry.programId === item.programId && entry.institutionId === item.institutionId)
    ?? life.academic.history.find((entry) => entry.programId === item.programId);
  return recorded ? educationLevel(recorded.level, recorded.programId) : academicProgramName(item.programId);
}

function achievementCategory(item: AcademicAchievement) {
  if (item.club) {
    const clubName = schoolClub(item.club).name;
    return item.title.toLowerCase().includes(clubName.toLowerCase()) ? 'Extracurricular' : clubName;
  }
  return item.kind === 'academic' ? 'Academic' : 'Extracurricular';
}

function enrollmentIcon(level: Enrollment['level']): Emoji {
  if (isSchoolStage(level)) return 'school';
  return level === 'vocational' ? 'vocational' : 'university';
}

function achievementIcon(item: AcademicAchievement): Emoji {
  if (item.kind === 'academic') {
    return /award|competition|excellence/i.test(item.title) ? 'trophy' : 'extracurricular';
  }
  if (/president|captain|leader/i.test(item.title)) return 'trophy';
  return item.club ? schoolClub(item.club).icon : 'extracurricular';
}

export function academicRecordsView(life: Life): AcademicRecordsView {
  const { enrollment, history = [], qualifications = [], applications = [], scholarships = [], achievements = [], clubHistory = [] } = life.academic;

  let current: AcademicCurrentView | null = null;
  if (enrollment) {
    const award = scholarships.find((item) => item.applicationId === enrollment.id);
    const notes: string[] = [];
    if (isTuitionDue(enrollment)) notes.push('Enrollment on hold · tuition due');
    if (hasAcademicMedicalAccommodation(life)) notes.push('Medical accommodation · attendance protected');
    if (enrollment.probation) notes.push('On academic probation');
    if (enrollment.repeatedYear) notes.push('Repeating this school year');
    if (award) notes.push(scholarshipSummary(award, enrollment.tuition, life));
    if (enrollment.tuition > 0) {
      const net = termCost(life, enrollment);
      notes.push(award ? `Tuition after aid: ${money(net)}/year` : `Tuition: ${money(net)}/year`);
    }
    const grade = enrollment.performanceRecorded ? enrollment.performance : null;
    current = {
      institution: institutionName(enrollment.institutionId),
      level: educationLevel(enrollment.level, enrollment.programId),
      program: distinctProgramTitle(enrollment.level, enrollment.programId),
      yearLabel: `Year ${enrollment.yearsCompleted + 1} of ${enrollment.duration}`,
      icon: enrollmentIcon(enrollment.level),
      stats: [
        { key: 'grades', label: 'Grades', value: grade, display: grade === null ? '—' : `${grade}%`, tone: academicStatTone(grade) },
        { key: 'attendance', label: 'Attendance', value: enrollment.attendance, display: `${enrollment.attendance}%`, tone: academicStatTone(enrollment.attendance) },
        { key: 'stress', label: 'Academic Stress', value: enrollment.stress, display: `${enrollment.stress}%`, tone: academicStatTone(enrollment.stress, true) },
      ],
      notes,
    };
  }

  const sortedHistory: AcademicHistoryEntry[] = history
    .map((item, index) => ({ item, index }))
    .sort((a, b) => b.item.endedYear - a.item.endedYear || b.item.startedYear - a.item.startedYear || b.index - a.index)
    .map(({ item, index }) => {
      const status = historyOutcomeLabels[item.outcome];
      return {
        key: `${item.institutionId}-${item.programId}-${item.startedYear}-${item.endedYear}-${index}`,
        institution: institutionName(item.institutionId),
        level: educationLevel(item.level, item.programId),
        program: distinctProgramTitle(item.level, item.programId),
        period: formatYearRange(item.startedYear, item.endedYear),
        statusLabel: status.label,
        statusTone: status.tone,
        grade: item.performance !== null ? `${item.performance}%` : undefined,
      };
    });

  const sortedQualifications: AcademicQualificationEntry[] = qualifications
    .map((item, index) => ({ item, index }))
    .sort((a, b) => b.item.year - a.item.year || b.index - a.index)
    .map(({ item, index }) => ({
      key: `${item.programId}-${item.year}-${index}`,
      title: item.title,
      institution: institutionName(item.institutionId),
      year: item.year,
      grade: item.performance !== null ? `${item.performance}%` : undefined,
    }));

  const groupedAchievements = new Map<string, AcademicAchievementGroup>();
  achievements
    .map((item, index) => ({ item, index }))
    .sort((a, b) => b.item.year - a.item.year || b.index - a.index)
    .forEach(({ item, index }) => {
      const institution = institutionName(item.institutionId);
      const level = achievementLevel(life, item);
      const groupKey = `${item.year}::${item.institutionId}::${level}`;
      let group = groupedAchievements.get(groupKey);
      if (!group) {
        group = { key: groupKey, year: item.year, institution, level, items: [] };
        groupedAchievements.set(groupKey, group);
      }
      group.items.push({
        key: `${groupKey}-${index}`,
        title: item.title,
        category: achievementCategory(item),
        kind: item.kind,
        icon: achievementIcon(item),
      });
    });

  const sortedClubHistory: AcademicClubHistoryEntry[] = clubHistory
    .map((item, index) => ({ item, index }))
    .filter((entry): entry is { item: SchoolClubMembership & { ended: NonNullable<SchoolClubMembership['ended']> }; index: number } => Boolean(entry.item.ended))
    .sort((a, b) => b.item.ended.year - a.item.ended.year || b.index - a.index)
    .map(({ item, index }) => {
      const { year, activeYears, leader, performance } = item.ended;
      return {
        key: `${item.enrollmentId}-${item.club}-${index}`,
        club: schoolClub(item.club).name,
        icon: schoolClub(item.club).icon,
        institution: institutionName(item.institutionId),
        period: formatYearRange(item.startedYear, year),
        role: leader ? clubLeadershipTitle(item.club) : 'Member',
        summary: `${activeYears} ${activeYears === 1 ? 'yr' : 'yrs'} · ${performance}%`,
      };
    });

  const sortedScholarships: AcademicScholarshipEntry[] = scholarships
    .map((item, index) => ({ item, index }))
    .sort((a, b) => b.item.awardedYear - a.item.awardedYear || b.index - a.index)
    .map(({ item, index }) => {
      const tuition = applications.find(({ id }) => id === item.applicationId)?.tuition
        ?? programById.get(item.programId)?.tuition ?? item.annualAmount;
      const coverage = item.annualAmount >= tuition ? 'Full' : 'Partial';
      const status = scholarshipStatusLabel(item, life);
      return {
        key: `${item.applicationId}-${index}`,
        title: scholarshipLabels[item.kind ?? 'academic'],
        program: academicProgramName(item.programId),
        year: item.awardedYear,
        summary: `${coverage} · ${money(item.annualAmount)}/yr · ${money(item.receivedTotal)} received${status}`,
      };
    });

  return {
    current,
    history: sortedHistory,
    qualifications: sortedQualifications,
    achievementGroups: [...groupedAchievements.values()],
    clubHistory: sortedClubHistory,
    scholarships: sortedScholarships,
  };
}
