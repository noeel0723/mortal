import { institutionById, npcAcademicPrograms, programById } from '../data/academics.ts';
import type { Program } from '../data/academics.ts';
import { clamp } from './journal.ts';
import { npcProfile, npcRandom, remember } from './npcs.ts';
import { validNpcProgram } from './npcQualifications.ts';
import type { NpcProfile } from './socialTypes.ts';
import type { Contact, Life } from './types.ts';

const educationFor = { vocational: 'Vocational', undergraduate: 'Undergraduate', postgraduate: 'Postgraduate' } as const;

function completeProgram(life: Life, person: Contact, profile: NpcProfile, program: Program, study?: NpcProfile['familyStudies']) {
  if (program.level === 'equivalency') return;
  const history = profile.educationHistory ?? [];
  const previous = profile.educationProgram;
  const earlier = previous && previous !== program.id && !history.some((item) => item.program === previous) ? [{ program: previous }] : [];
  if (!history.some((item) => item.program === program.id)) {
    profile.educationHistory = [...history, ...earlier, { program: program.id, graduated: life.year,
      ...(study ? { started: study.started, grades: study.grades } : {}) }];
  }
  profile.education = educationFor[program.level];
  profile.educationProgram = program.id;
  remember(life, person, `Graduated from ${program.title}.`);
}

function fitsInterests(program: Program, profile: NpcProfile) {
  const academic = profile.interests.some((id) => ['reading', 'chess', 'mathematics', 'programming', 'writing'].includes(id));
  const creative = profile.interests.some((id) => ['music', 'sketching', 'photography', 'cooking', 'singing', 'painting'].includes(id));
  return (program.aptitude === 'academic' && academic) || (program.aptitude === 'creative' && creative) ||
    (program.aptitude === 'social' && (profile.traits.sociability >= 61 || profile.traits.empathy >= 68));
}

function chooseProgram(life: Life, person: Contact, profile: NpcProfile, educationReport?: Program) {
  const { age, id } = person;
  if (age < 18 || age > 33 || profile.status === 'retired') return undefined;
  const employerActive = 'employerId' in person && life.career.current?.employerId === person.employerId;
  if (employerActive) return undefined;
  const previous = profile.educationProgram ? programById.get(profile.educationProgram) : undefined;
  const advanced = previous?.level === 'undergraduate' || previous?.track === 'masters';
  if (!advanced && (age > 24 || !['High school', 'Vocational'].includes(profile.education))) return undefined;
  if (advanced && !educationReport && age > 30) return undefined;
  const random = npcRandom(life, `education:${id}`, life.year);
  const { ambition, discipline, confidence } = profile.traits;
  const learning = life.social.children[id]?.learning ?? clamp(44 + (discipline + confidence - 100) * .35 + random.integer(-13, 15));
  const grades = (previous && profile.educationHistory?.find((item) => item.program === previous.id)?.grades) ??
    clamp(Math.round(learning * .62 + discipline * .38));
  const resources = (life.social.parents[id] ?? []).reduce((support, parentId) => {
    if (parentId === 'self') return support + Math.min(6000, Math.max(0, life.character.bank + life.wealth.savings - 10000) * .10);
    const parent = life.family.find((member) => member.id === parentId && member.alive) ??
      life.social.people.find((member) => member.id === parentId && member.alive);
    const means = parent && npcProfile(life, parent);
    return support + (means ? Math.min(6000, Math.max(0, means.savings - means.commitments) * .16) : 0);
  }, 0);
  const readiness = grades * .55 + ambition * .25 + discipline * .20;
  const interest = clamp(ambition * .55 + discipline * .22 + learning * .23);
  if (random.integer(0, 99) >= (advanced ? (interest - 34) * .68 : (interest - 32) * .92)) return undefined;
  const offers = npcAcademicPrograms.flatMap((program) => {
    if (!advanced) {
      if (program.level !== 'undergraduate' && (program.level !== 'vocational' || !!previous)) return [];
    } else {
      if (program.level !== 'postgraduate' || !previous || !program.entry) return [];
      const major = previous.major ?? previous.id;
      if (program.track === 'doctorate' ? previous.id !== program.prerequisite : previous.level !== 'undergraduate' ||
        (program.prerequisite && program.prerequisite !== major) || (program.entry.majors && !program.entry.majors.includes(major))) return [];
      if (grades < program.entry.grades || learning < program.entry.smarts) return [];
    }
    if (profile.educationHistory?.some((entry) => entry.program === program.id)) return [];
    const institution = institutionById.get(program.institutionId)!;
    if (readiness + (fitsInterests(program, profile) ? 6 : 0) < Math.max(program.minimumScore, institution.admissionScore)) return [];
    const away = institution.city !== person.city;
    const financiallyLimited = resources + profile.savings < 9000;
    const aid = financiallyLimited && readiness >= 80 ? 1 : readiness >= (program.scholarshipScore ?? 100) ? .6 :
      financiallyLimited && readiness >= 52 ? .35 : 0;
    const annual = Math.round(program.tuition * (1 - aid)) + (away ? 1500 : 0);
    const tuition = Math.max(0, annual - Math.floor(resources)) * program.duration;
    const available = Math.max(0, profile.savings - profile.commitments);
    if (tuition > available || (away && annual > available + resources)) return [];
    const score = readiness + (fitsInterests(program, profile) ? 10 : 0) + (away ? 0 : 9) - annual / 1500 + random.integer(-9, 9);
    return [{ program, score, grades: clamp(Math.round(readiness + random.integer(-7, 14))), tuition }];
  });
  return offers.sort((a, b) => b.score - a.score)[0];
}

export function advanceNpcEducation(life: Life, person: Contact, profile: NpcProfile, graduationAge: number) {
  let graduated: Program | undefined;
  const study = profile.familyStudies;
  if (study) {
    if (study.graduation > life.year) {
      person.occupation = 'Student';
      return { studying: true };
    }
    delete profile.familyStudies;
    graduated = programById.get(study.program);
    if (graduated) completeProgram(life, person, profile, graduated, study);
  } else if ('stage' in person && person.role === 'Student' && person.age >= graduationAge && !profile.educationProgram) {
    const cohortProgram = life.academic.applications.find((application) => application.id === person.cohortId)?.programId;
    const program = cohortProgram ? programById.get(cohortProgram) : undefined;
    if (program && !program.legacy && program.level !== 'equivalency' && validNpcProgram(program.id, educationFor[program.level], person.age)) {
      completeProgram(life, person, profile, program);
      graduated = program;
    }
  }
  const offer = chooseProgram(life, person, profile, graduated);
  if (!offer) return { studying: false, graduated };
  const { program, grades, tuition } = offer;
  profile.familyStudies = { program: program.id, started: life.year, graduation: life.year + program.duration, grades };
  profile.savings -= tuition;
  profile.status = 'student';
  profile.job = null;
  profile.income = 0;
  person.occupation = 'Student';
  remember(life, person, `Enrolled in ${program.title} at ${institutionById.get(program.institutionId)!.name}.`);
  return { studying: true, graduated };
}
