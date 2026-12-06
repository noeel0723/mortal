import { worldForCity } from './internationalWorld.ts';
import { institutionById, npcProgramsIn, programAdmissionAge, programById } from '../data/academics.ts';
import { countryOf } from '../data/geography.ts';
import { policyForCity } from '../data/nationalPolicies.ts';
import { admissionMinimum } from './academics.ts';
import type { Program } from '../data/academics.ts';
import { meetsProgramPrerequisite } from './academicRequirements.ts';
import { recordNotice } from './eventNotices.ts';
import { clamp, postTransaction } from './journal.ts';
import { activeNpcCustody } from './legalStatus.ts';
import { ensureNpc, npcProfile, npcRandom, remember } from './npcs.ts';
import { programPrerequisite, validNpcProgram } from './npcQualifications.ts';
import { localExpense, programTuition } from './pricing.ts';
import { findContact } from './school.ts';
import type { NpcEducationFunding, NpcProfile } from './socialTypes.ts';
import type { Contact, Life } from './types.ts';

const educationFor = { vocational: 'Vocational', undergraduate: 'Undergraduate', postgraduate: 'Postgraduate' } as const;
type Offer = NonNullable<NpcProfile['educationOffer']>;

function parentContributors(life: Life, student: Contact, program: string) {
  const parents = new Set(life.social.parents[student.id] ?? []);
  parents.delete('self');
  return [...parents].sort().flatMap((id) => {
    const parent = findContact(life, id);
    if (!parent?.alive || parent.age < 18) return [];
    const profile = npcProfile(life, parent);
    const available = Math.max(0, profile.savings - profile.commitments);
    const { empathy, loyalty, ambition, materialism } = profile.traits;
    const willingness = clamp(empathy * .45 + loyalty * .23 + ambition * .23 - materialism * .16 + Math.min(15, available / 4000));
    if (npcRandom(life, `education-support:${parent.id}:${student.id}:${program}`, life.year).integer(0, 99) >= willingness) return [];
    const limit = Math.min(6000, Math.floor(available * .16));
    return limit > 0 ? [{ person: id, limit }] : [];
  });
}

function estimateFunding(life: Life, person: Contact, profile: NpcProfile, offer: Offer) {
  const savings = Math.min(offer.cost - offer.scholarship, Math.max(0, profile.savings - profile.commitments));
  let gap = offer.cost - offer.scholarship - savings;
  const family: NpcEducationFunding['family'] = [];
  if (gap > 0) {
    for (const { person: parent, limit } of parentContributors(life, person, offer.program)) {
      const amount = Math.min(gap, limit);
      family.push({ person: parent, amount });
      gap -= amount;
      if (!gap) break;
    }
  }
  return { gap, funding: { cost: offer.cost, scholarship: offer.scholarship, savings, family, ...(offer.pricing && { pricing: offer.pricing }) } };
}

function startStudies(life: Life, person: Contact, profile: NpcProfile, offer: Offer, funding: NpcEducationFunding) {
  const program = programById.get(offer.program)!;
  profile.savings -= funding.savings;
  for (const { person: payer, amount } of funding.family) {
    if (payer === 'self') postTransaction(life, `Education contribution for ${person.name}`, -amount, 'tuition');
    else {
      const parent = findContact(life, payer)!;
      ensureNpc(life, parent).savings -= amount;
      remember(life, parent, `Contributed to ${person.name}’s studies in ${program.title}.`);
    }
  }
  delete profile.educationOffer;
  profile.familyStudies = { program: program.id, started: life.year, graduation: life.year + program.duration, grades: offer.grades,
    ...(offer.prerequisite && { prerequisite: offer.prerequisite }), funding };
  profile.status = 'student';
  profile.job = null;
  delete profile.currentEmployerId;
  delete profile.professionalSpecialty;
  profile.income = 0;
  person.occupation = 'Student';
  remember(life, person, `Enrolled in ${program.title} at ${institutionById.get(program.institutionId)!.name}.`);
}

export function childEducationSupport(life: Life, person: Contact) {
  const profile = npcProfile(life, person);
  const offer = profile.educationOffer;
  if (!person.alive || activeNpcCustody(life, person.id) || profile.familyStudies || !offer || offer.year !== life.year ||
    !life.social.parents[person.id]?.includes('self')) return undefined;
  return { offer, program: programById.get(offer.program)!, ...estimateFunding(life, person, profile, offer) };
}

export function approveChildEducation(life: Life, person: Contact) {
  const support = childEducationSupport(life, person);
  if (!support || life.character.age < 18 || life.character.bank < support.gap) return false;
  const { offer, funding, gap } = support;
  const family = gap ? [...funding.family, { person: 'self', amount: gap }] : funding.family;
  startStudies(life, person, ensureNpc(life, person), offer, { ...funding, family });
  return true;
}

function completeProgram(life: Life, person: Contact, profile: NpcProfile, program: Program,
  study?: NpcProfile['familyStudies'], prerequisite = study?.prerequisite) {
  if (program.level === 'equivalency') return;
  const history = profile.educationHistory ?? [];
  const previous = profile.educationProgram;
  const earlier = previous && previous !== program.id && !history.some((item) => item.program === previous) ? [{ program: previous }] : [];
  if (!history.some((item) => item.program === program.id)) {
    profile.educationHistory = [...history, ...earlier, { program: program.id, graduated: life.year,
      ...(study ? { started: study.started, grades: study.grades, ...(study.funding && { funding: study.funding }) } : {}),
      ...(prerequisite && { prerequisite }) }];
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
  const policy = policyForCity(person.city).education;
  if (age < Math.min(18, policy.higherAge) || age > 33 || profile.status === 'retired') return undefined;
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
  const canAskPlayer = life.social.parents[id]?.includes('self');
  const readiness = grades * .55 + ambition * .25 + discipline * .20;
  const interest = clamp(ambition * .55 + discipline * .22 + learning * .23);
  if (random.integer(0, 99) >= (advanced ? (interest - 34) * .68 : (interest - 32) * .92)) return undefined;
  const offers = npcProgramsIn(countryOf(person.city)).flatMap((program) => {
    const institution = institutionById.get(program.institutionId)!;
    if (age < programAdmissionAge(program)) return [];
    if (!advanced) {
      if (program.level !== 'undergraduate' && (program.level !== 'vocational' || !!previous) && !program.directEntry) return [];
      if (program.directEntry && program.entry && (grades < program.entry.grades || learning < program.entry.smarts)) return [];
    } else {
      if (program.level !== 'postgraduate' || !previous || previous.level === 'equivalency' || !program.entry ||
        !meetsProgramPrerequisite(program, previous.level, previous.id)) return [];
      if (grades < program.entry.grades || learning < program.entry.smarts) return [];
    }
    if (profile.educationHistory?.some((entry) => entry.program === program.id)) return [];
    if (readiness + (fitsInterests(program, profile) ? 6 : 0) < admissionMinimum(program)) return [];
    const away = institution.city !== person.city;
    const financiallyLimited = Math.max(0, profile.savings - profile.commitments) < 9000;
    const aid = !policy.scholarships ? 0 : financiallyLimited && readiness >= 80 ? 1 : readiness >= (program.scholarshipScore ?? 100) ? .6 :
      financiallyLimited && readiness >= 52 ? .35 : 0;
    const world = worldForCity(life, institution.city);
    const pricing = { tuition: programTuition(world, program), room: away ? localExpense(world, institution.city, 1500) : 0 };
    const cost = (pricing.tuition + pricing.room) * program.duration;
    const offer: Offer = { program: program.id, year: life.year, cost, pricing, scholarship: Math.round(pricing.tuition * aid * program.duration),
      grades: clamp(Math.round(readiness + random.integer(-7, 14))), ...(advanced && previous && { prerequisite: previous.id }) };
    const budget = estimateFunding(life, person, profile, offer);
    if (budget.gap && !canAskPlayer) return [];
    const score = readiness + (fitsInterests(program, profile) ? 10 : 0) + (away ? 0 : 9) - (cost - offer.scholarship) /
      (1500 * program.duration) - (budget.gap ? 8 : 0) + random.integer(-9, 9);
    return [{ offer, score, ...budget }];
  });
  return offers.sort((a, b) => b.score - a.score)[0];
}

export function advanceNpcEducation(life: Life, person: Contact, profile: NpcProfile, graduationAge: number, allowNewProgram = true) {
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
      completeProgram(life, person, profile, program, undefined, programPrerequisite(program)?.id);
      graduated = program;
    }
  }
  const selection = allowNewProgram ? chooseProgram(life, person, profile, graduated) : undefined;
  if (!selection) return { studying: false, graduated };
  const { offer, funding, gap } = selection;
  if (gap) {
    profile.educationOffer = offer;
    const title = programById.get(offer.program)!.title;
    recordNotice(life, 'family', 'Education Funding Request', `${person.name} needs help paying for ${title}. I can review the contribution under Support University in their relationship profile.`);
    return { studying: false, graduated };
  }
  startStudies(life, person, profile, offer, funding);
  return { studying: true, graduated };
}
