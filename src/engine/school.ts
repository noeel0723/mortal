import { institutionById, programAdmissionAge, programById, schoolCampusById } from '../data/academics.ts';
import { birthLocation, residenceLocation } from '../data/geography.ts';
import type { SchoolClubId } from '../data/schoolClubs.ts';
import { educationLabels } from '../data/veyra.ts';
import { seededRandom } from './random.ts';
import { generateNpcAppearanceV2 } from './npcAppearance.ts';
import { activeGender, generateAppearance } from './appearance.ts';
import { founderGenetics } from './geneticInheritance.ts';
import { npcNamePicker } from './npcNames.ts';
import { programYears } from './npcQualifications.ts';
import { policyForCity, policyForCountry, schoolGraduationAge, schoolStartAges } from '../data/nationalPolicies.ts';
import type { Policy } from '../data/nationalPolicies.ts';
import { activeNpcCustody } from './legalStatus.ts';
import type { NpcProfile } from './socialTypes.ts';
import type { Education, Life, SchoolContact, SchoolStage } from './types.ts';
import type { Enrollment } from './academicTypes.ts';

export function isSchoolStage(value: unknown): value is SchoolStage {
  return value === 'primary' || value === 'secondary' || value === 'high';
}

export function educationAt(age: number, policy = policyForCountry('veyra').education): Education {
  const entryAges = schoolStartAges(policy);
  if (age < entryAges.primary) return 'early';
  if (age < entryAges.secondary) return 'primary';
  if (age < entryAges.high) return 'secondary';
  return age < entryAges.high + policy.years[2] ? 'high' : 'completed';
}

export function createSchoolClass(life: Life, stage: SchoolStage, legacyAppearance = false, cohortId?: string): SchoolContact[] {
  const { character } = life;
  const policy: Policy['education'] = life.academic.enrollment?.policyVersion ? policyForCity(character.city).education : policyForCountry('veyra').education;
  const entryAges = schoolStartAges(policy);
  const stageSeed = life.seed ^ Math.imul(entryAges[stage], 0x9e3779b9);
  const seed = cohortId ? [...cohortId].reduce((state, letter) => Math.imul(state ^ letter.charCodeAt(0), 16777619), stageSeed) : stageSeed;
  const random = seededRandom(seed);
  const pickName = npcNamePicker(life, true);
  const yearsEnrolled = Math.max(0, character.age - entryAges[stage]);
  return Array.from({ length: 7 }, (_, index) => {
    const teacher = index === 0;
    const id = `${cohortId ?? `school-${stage}`}-${index}`;
    const identity = pickName(seededRandom(random.integer(0, 0xffffffff)));
    const gender = legacyAppearance ? identity.gender : activeGender(life.seed, id, identity.gender);
    const role = teacher ? 'Teacher' : 'Classmate';
    const age = teacher ? random.integer(27, 48) + yearsEnrolled : character.age;
    const appearance = legacyAppearance ? generateAppearance(life.seed, id) : generateNpcAppearanceV2(life.seed, id, { age, gender });
    return {
      id, role, ...identity, gender, age, appearance, ...(!legacyAppearance && { genetics: founderGenetics(appearance) }),
      occupation: teacher ? `${educationLabels[stage]} teacher` : 'Student',
      ...residenceLocation(character.city), ...birthLocation(character.city),
      health: random.integer(70, 98),
      alive: true,
      stage, ...(cohortId && { cohortId }),
      friend: false,
      bond: {
        affection: random.integer(24, 60), trust: random.integer(20, 50),
        respect: random.integer(32, 65), compatibility: random.integer(24, 76),
        resentment: random.integer(0, 8), familiarity: random.integer(10, 24),
      },
    };
  });
}

export function createProgramClass(life: Life, enrollment: Enrollment): SchoolContact[] {
  const seed = Array.from(enrollment.id).reduce((state, letter) => Math.imul(state ^ letter.charCodeAt(0), 16777619), life.seed);
  const random = seededRandom(seed);
  const city = institutionById.get(enrollment.institutionId)?.city ?? life.character.city;
  const pickName = npcNamePicker(life, false, city);
  const program = programById.get(enrollment.programId);
  const minimum = program ? programAdmissionAge(program) : 18;
  const entryAge = program?.level === 'postgraduate' ? minimum + programYears(program) - program.duration : minimum;
  return Array.from({ length: 7 }, (_, index) => {
    const professor = index === 0;
    const age = professor ? random.integer(31, 58) : random.integer(enrollment.level === 'postgraduate' && !program?.directEntry ? Math.max(22, entryAge) : minimum, 32);
    const id = `class-${enrollment.id}-${index}`;
    const identity = pickName(seededRandom(random.integer(0, 0xffffffff)));
    const role = professor ? 'Professor' : 'Student';
    const appearance = generateNpcAppearanceV2(life.seed, id, { age, gender: identity.gender });
    return {
      id, role, ...identity, appearance, genetics: founderGenetics(appearance), cohortId: enrollment.id, stage: enrollment.level,
      occupation: role,
      age, ...(professor ? {} : { graduationAge: age + enrollment.duration }), friend: false,
      ...residenceLocation(city), ...birthLocation(city), health: random.integer(70, 98), alive: true,
      bond: {
        affection: random.integer(24, 60), trust: random.integer(20, 50), respect: random.integer(32, 65),
        compatibility: random.integer(24, 76), resentment: random.integer(0, 8), familiarity: random.integer(10, 24),
      },
    };
  });
}

export function isCurrentClassContact(life: Life, person: SchoolContact) {
  const active = life.academic.enrollment;
  return !!active && person.alive && !activeNpcCustody(life, person.id) &&
    (person.cohortId ?? `school-${person.stage}`) === active.id &&
    (!person.clubAdviser || activeClubMembership(life, active)?.adviser === person.id);
}

export function currentClass(life: Life) {
  return life.schoolContacts.filter((person) => !person.clubAdviser && isCurrentClassContact(life, person));
}

export function schoolClubMemberIds(enrollment: Enrollment, club: SchoolClubId) {
  const first = `npc-school-club-${enrollment.id}-${club}`;
  return [first, `${first}-2`, `${first}-3`];
}

export function enrollmentCity(life: Life, enrollment: Enrollment) {
  return institutionById.get(enrollment.institutionId)?.city ?? schoolCampusById.get(enrollment.institutionId)?.city ?? life.character.city;
}

export function activeClubMembership(life: Life, enrollment: Enrollment) {
  return life.academic.clubHistory?.findLast(({ ended, enrollmentId, institutionId, club }) =>
    !ended && enrollmentId === enrollment.id && institutionId === enrollment.institutionId && club === enrollment.extracurricular);
}

export function isPeer(person: SchoolContact) {
  return person.role === 'Classmate' || person.role === 'Student';
}

export function advanceContactOccupation(person: SchoolContact, profile?: NpcProfile, year?: number) {
  if (!isPeer(person)) return;
  if (profile?.familyStudies && (year === undefined || profile.familyStudies.graduation > year)) {
    person.occupation = 'Student';
    return;
  }
  const latestGradYear = profile?.educationHistory?.reduce<number | undefined>((latest, entry) =>
    entry.graduated !== undefined && (latest === undefined || entry.graduated > latest) ? entry.graduated : latest, undefined);
  if (latestGradYear !== undefined && year !== undefined) {
    if (year >= latestGradYear + 2) person.occupation = 'Employed';
    else if (year >= latestGradYear + 1) person.occupation = 'Job Seeker';
    else person.occupation = 'Graduate';
    return;
  }
  const graduationAge = person.graduationAge ?? (schoolGraduationAge(policyForCity(person.city).education) + (profile?.schoolDelay ?? 0));
  if (person.age >= graduationAge + 2) person.occupation = 'Employed';
  else if (person.age >= graduationAge + 1) person.occupation = 'Job Seeker';
  else if (person.age >= graduationAge) person.occupation = 'Graduate';
}

export function findContact(life: Life, id: string | undefined) {
  return life.family.find((person) => person.id === id) ?? life.schoolContacts.find((person) => person.id === id) ??
    life.career.contacts.find((person) => person.id === id) ?? life.communityFriends.find((person) => person.id === id) ??
    life.social?.people.find((person) => person.id === id);
}
