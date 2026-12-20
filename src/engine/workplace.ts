import { employerById, employersForJob, workplaceOffersPromotion, workplaceOffersRole, workplaceSupportsExistingRole } from '../data/employers.ts';
import { jobs, jobById } from '../data/jobs.ts';
import type { Job } from '../data/jobs.ts';
import { professionForJob, professions } from '../data/professions.ts';
import { npcProgramsIn, programAdmissionAge } from '../data/academics.ts';
import { policyForCity } from '../data/nationalPolicies.ts';
import { jobMinimumAge } from './career.ts';
import { birthLocation, countryOf, residenceLocation } from '../data/geography.ts';
import type { City } from '../data/geography.ts';
import { meetsJobQualification } from './academicRequirements.ts';
import { generateNpcAppearanceV2, progressNpcAppearanceAtBoundary } from './npcAppearance.ts';
import { founderGenetics } from './geneticInheritance.ts';
import { npcAnnualHealthDecay, recordContactDeath, shouldNpcDieNaturally } from './death.ts';
import { clamp, record } from './journal.ts';
import { introductionsList, recordFirstMeeting } from './introductions.ts';
import { npcNamePicker } from './npcNames.ts';
import { ensureNpc, npcRandom, remember } from './npcs.ts';
import { npcCanTakeJob, programPrerequisite, programYears, qualifiedNpc } from './npcQualifications.ts';
import { npcSpecialtyPay } from './professionalDevelopment.ts';
import { worldForCity } from './internationalWorld.ts';
import { activeNpcCustody } from './legalStatus.ts';
import { npcNeedsRecognition } from './qualificationRecognition.ts';
import { relationshipIdleYears } from './relationships.ts';
import { migrantResidence } from './residency.ts';
import { seededRandom } from './random.ts';
import { workRoles } from './careerTypes.ts';
import type { EndReason, Industry, NpcPosition, WorkContact } from './careerTypes.ts';
import type { Contact, Life } from './types.ts';

export const coworkerAcquaintanceThreshold = 70;
export function isWorkContact(person: Contact): person is WorkContact {
  return 'employerId' in person;
}

export function isWorkAcquaintance(person: Contact) {
  return isWorkContact(person) && person.alive && !person.friend;
}

export function canMakeFriend(person: Contact) {
  return isWorkContact(person) || person.role === 'Acquaintance' || person.role === 'Friend' ||
    ('stage' in person && (person.role === 'Classmate' || person.role === 'Student'));
}

export function activeCoworkers(life: Life) {
  const job = life.career.current && jobById.get(life.career.current.jobId);
  return life.career.contacts.filter((person) => isCurrentCoworker(life, person) && (!person.department || person.department === job?.industry));
}

export function workplaceEmployer(life: Life, person: WorkContact) {
  const profile = life.social.profiles[person.id];
  return profile?.currentEmployerId ?? (person.departure ? undefined : person.employerId);
}

export function isCurrentCoworker(life: Life, person: WorkContact) {
  const employer = life.career.current?.employerId;
  return !!employer && isWorkplaceEmployee(life, person) && workplaceEmployer(life, person) === employer;
}

export function isWorkplaceEmployee(life: Life, person: Contact): person is WorkContact {
  return isWorkContact(person) && person.alive && !activeNpcCustody(life, person.id) && !!workplaceEmployer(life, person);
}

export function interruptNpcWork(life: Life, person: Contact) {
  if (!isWorkplaceEmployee(life, person)) return;
  archivePosition(life, person, workplaceEmployer(life, person)!, 'incarcerated');
  person.departure = { year: life.year, reason: 'incarcerated' };
}

export function supervisorFor(life: Life) {
  const role = life.career.current && jobById.get(life.career.current.jobId)?.leadership;
  const team = activeCoworkers(life);
  if (role === 'Manager') return undefined;
  const manager = team.find((person) => person.role === 'Manager');
  return role === 'Supervisor' ? manager : team.find((person) => person.role === 'Supervisor') ?? manager;
}

export function leadershipAvailable(life: Life, employerId: string, job: Job, candidate?: string) {
  const role = job.leadership;
  if (!role) return true;
  const player = life.career.current?.employerId === employerId ? jobById.get(life.career.current.jobId) : undefined;
  if (candidate && player?.industry === job.industry && player.leadership === role) return false;
  return !life.career.contacts.some((person) => person.id !== candidate && person.role === role &&
    isWorkplaceEmployee(life, person) && workplaceEmployer(life, person) === employerId &&
    (!person.department || person.department === job.industry));
}

const slots = [workRoles[0], workRoles[1], workRoles[2], workRoles[2], workRoles[2]] as const;
const departments: Record<Industry, { jobs: readonly string[]; leads: readonly [string, string] }> = {
  Technology: { jobs: ['senior-software', 'engineering-manager', 'software-engineer', 'junior-developer', 'it-support'], leads: ['Senior Developer', 'Engineering Manager'] },
  Healthcare: { jobs: ['doctor', 'clinic-lead', 'doctor', 'registered-nurse', 'medical-assistant'], leads: ['Medical Supervisor', 'Clinic Manager'] },
  Education: { jobs: ['department-head', 'department-head', 'teacher', 'teacher', 'teaching-assistant'], leads: ['Department Head', 'Principal'] },
  Legal: { jobs: ['lawyer', 'legal-coordinator', 'lawyer', 'legal-assistant', 'legal-coordinator'], leads: ['Senior Lawyer', 'Legal Manager'] },
  Retail: { jobs: ['retail-supervisor', 'store-manager', 'cashier', 'retail-assistant', 'weekend-cashier'], leads: ['Shift Supervisor', 'Store Manager'] },
  Hospitality: { jobs: ['restaurant-supervisor', 'restaurant-supervisor', 'cook', 'restaurant-crew', 'barista'], leads: ['Shift Supervisor', 'Service Manager'] },
  Administration: { jobs: ['office-coordinator', 'operations-manager', 'administrator', 'office-assistant', 'records-clerk'], leads: ['Office Coordinator', 'Operations Manager'] },
  Finance: { jobs: ['senior-analyst', 'finance-manager', 'financial-analyst', 'accountant', 'accounts-assistant'], leads: ['Finance Supervisor', 'Finance Manager'] },
  Engineering: { jobs: ['senior-engineer', 'engineering-department-manager', 'junior-engineer', 'research-technician', 'junior-engineer'], leads: ['Lead Engineer', 'Engineering Manager'] },
  'Creative & Media': { jobs: ['design-lead', 'communications-specialist', 'communications-specialist', 'media-assistant', 'freelance-assistant'], leads: ['Production Supervisor', 'Studio Manager'] },
};

function roleAt(employerId: string, industry: Industry, index: number) {
  const requested = departments[industry].jobs[index];
  if (requested && workplaceOffersRole(employerId, requested)) return jobById.get(requested)!;
  const available = jobs.filter((job) => !job.certified && job.industry === industry && workplaceOffersRole(employerId, job.id));
  return (index < 2 ? [...available].sort((a, b) => b.experience - a.experience)[0] : available.find((job) => job.type === 'full-time')) ?? available[0];
}

function credentialFor(job: Job, city: City) {
  if (!job.tags.length && (!job.qualification || job.qualification === 'high-school')) return undefined;
  return npcProgramsIn(countryOf(city)).find((program) => program.level !== 'equivalency' &&
    meetsJobQualification(job, { level: program.level, careerEligibility: program.careerEligibility }) && Number.isFinite(programYears(program)));
}

function entryAge(job: Job, credential: ReturnType<typeof credentialFor>) {
  return Math.max(job.age, (credential ? programAdmissionAge(credential) + programYears(credential) : 18) + job.experience);
}

function staffTitle(industry: Industry, index: number, job?: Job) {
  if (!job) return ['Team Supervisor', 'Department Manager'][index] ?? 'Staff Associate';
  return index < 2 && job.id === departments[industry].jobs[index] ? departments[industry].leads[index]! : job.title;
}

function appoint(life: Life, person: WorkContact, job: Job, employerId: string) {
  const profile = ensureNpc(life, person);
  profile.status = 'employed';
  profile.currentEmployerId = employerId;
  profile.job = job.id;
  profile.income = npcSpecialtyPay(life, profile, job, employerId, person.city);
  person.department = job.industry;
  person.positionStartedYear = life.year;
}

function archivePosition(life: Life, person: WorkContact, employerId: string, reason: NpcPosition['reason']) {
  const profile = ensureNpc(life, person);
  const job = profile.job && jobById.get(profile.job);
  if (job && employerById.get(employerId)?.industries.includes(job.industry)) person.positions = [...(person.positions ?? []), { employerId, jobId: job.id,
    salary: profile.income, role: person.role, endedYear: life.year, reason,
    ...(profile.professionalSpecialty && { specialty: profile.professionalSpecialty }),
    ...(person.positionStartedYear !== undefined && { startedYear: person.positionStartedYear }) }];
  delete person.positionStartedYear;
}

export function closeNpcEmployment(life: Life, person: Contact, reason: NpcPosition['reason']) {
  const profile = ensureNpc(life, person);
  if (isWorkContact(person)) {
    const employer = workplaceEmployer(life, person);
    if (employer) archivePosition(life, person, employer, reason);
    if (reason !== 'promotion' && (employer || reason === 'died')) person.departure = { year: life.year, reason };
  }
  if (reason !== 'died' || profile.status === 'employed') profile.status = reason === 'retired' ? 'retired' : 'seeking';
  profile.job = null;
  delete profile.currentEmployerId;
  delete profile.professionalSpecialty;
  profile.income = 0;
  if (reason !== 'died') person.occupation = reason === 'retired' ? 'Retired' : 'Job Seeker';
}

export function resignNpcForRelocation(life: Life, person: Contact) {
  const profile = ensureNpc(life, person);
  const job = profile.job;
  const employer = profile.currentEmployerId;
  if (isWorkContact(person) && (employer || !person.departure)) {
    archivePosition(life, person, employer ?? person.employerId, 'resigned');
    person.departure = { year: life.year, reason: 'resigned' };
  } else if (job) {
    profile.relocationJobs = [...(profile.relocationJobs ?? []), { job, employer, city: person.city,
      salary: profile.income, year: life.year, ...(profile.professionalSpecialty ? { specialty: profile.professionalSpecialty } : {}) }];
  }
  remember(life, person, `Resigned from their job in ${person.city} to relocate with family.`);
  profile.status = 'seeking';
  profile.job = null;
  profile.income = 0;
  delete profile.currentEmployerId;
  delete profile.professionalSpecialty;
  person.occupation = 'Job seeker';
}

function assignStaffBackground(life: Life, person: WorkContact, job: Job, credential: ReturnType<typeof credentialFor>) {
  const profile = ensureNpc(life, person);
  if (credential) {
    profile.educationProgram = credential.id;
    profile.education = credential.level === 'vocational' ? 'Vocational' : credential.level === 'undergraduate' ? 'Undergraduate' : 'Postgraduate';
    const prerequisite = programPrerequisite(credential);
    profile.educationHistory = [{ program: credential.id, ...(prerequisite && { prerequisite: prerequisite.id }) }];
  }
  const experience = Math.max(job.experience, Math.round((person.age - entryAge(job, credential)) * .62));
  profile.experience = Math.max(profile.experience, experience);
  profile.industryExperience = { [job.industry]: experience };
  if (job.skill) profile.jobSkills = { ...profile.jobSkills, [job.skill.id]: job.skill.minimum };
  appoint(life, person, job, person.employerId);
}

export function reconcileLegacyWorkplace(life: Life) {
  for (const person of life.career.contacts) {
    if (!isWorkplaceEmployee(life, person)) continue;
    const profile = ensureNpc(life, person);
    const currentJob = profile.job ? jobById.get(profile.job) : undefined;
    if (person.department) {
      if (person.positionStartedYear === undefined && currentJob) {
        const employerId = workplaceEmployer(life, person)!;
        if (workplaceSupportsExistingRole(employerId, currentJob.id)) {
          person.department = currentJob.industry;
          if (person.departure || person.occupation === currentJob.title) {
            person.role = currentJob.leadership ?? 'Co-worker';
          }
        }
      }
      continue;
    }
    const employer = employerById.get(person.employerId)!;
    const hasLeft = profile.status !== 'employed' || profile.familyStudies || (currentJob && !workplaceSupportsExistingRole(employer.id, currentJob.id));
    if (hasLeft) {
      person.departure = { year: life.year, reason: profile.status === 'retired' ? 'retired' : currentJob ? 'changed jobs' : 'resigned' };
      continue;
    }
    const playerJob = life.career.current?.employerId === employer.id && jobById.get(life.career.current.jobId);
    const industry = currentJob?.industry || (playerJob && playerJob.industry) || employer.industries[0]!;
    person.department = industry;
    profile.currentEmployerId = employer.id;
    const index = Number(person.id.slice(`work-${employer.id}-`.length).split('-')[0]);
    const job = roleAt(employer.id, industry, index);
    if (currentJob || !job || !['Team Supervisor', 'Department Manager', 'Staff Associate'].includes(person.occupation)) continue;
    const credential = credentialFor(job, person.city);
    if (qualifiedNpc(person.age, profile, job)) appoint(life, person, job, employer.id);
    else if (!profile.educationProgram && !profile.educationHistory?.length && !profile.industryExperience &&
      (!job.tags.length || credential) && person.age >= entryAge(job, credential)) assignStaffBackground(life, person, job, credential);
    if (profile.job === job.id) person.occupation = staffTitle(industry, index, job);
  }
}

export function ensureWorkplace(life: Life, employerId: string) {
  reconcileLegacyWorkplace(life);
  const employer = employerById.get(employerId)!;
  const current = life.career.current;
  const industry = (current && jobById.get(current.jobId)?.industry) ?? employer.industries[0]!;
  const profession = current && professionForJob(current.jobId);
  const peer = profession ? professions[profession].jobs.map((id) => jobById.get(id)!).find((job) =>
    !job.certified && !job.leadership && workplaceOffersRole(employerId, job.id)) : undefined;
  const known = life.career.contacts.filter((person) => person.employerId === employerId);
  const roster = life.career.contacts.filter((person) => isWorkplaceEmployee(life, person) &&
    workplaceEmployer(life, person) === employerId && (!person.department || person.department === industry));
  const playerRole = current?.employerId === employerId ? jobById.get(current.jobId)?.leadership : undefined;
  const peers = roster.filter((person) => person.role === 'Co-worker').length;
  const pickName = npcNamePicker(life, false, employer.city);
  const team: WorkContact[] = [];
  for (const [index, role] of slots.entries()) {
    if (role === 'Co-worker' ? index < peers + 2 : playerRole === role || roster.some((person) => person.role === role)) continue;
    if (role !== 'Co-worker' && life.career.contacts.some((person) => person.positions?.some((position) =>
      position.employerId === employerId && position.endedYear === life.year && position.role === role &&
      jobById.get(position.jobId)?.industry === industry))) continue;
    const stem = `work-${employerId}-${index}`;
    const people = known.filter(({ id }) => id === stem || id.startsWith(`${stem}-`));
    const job = (index === 2 ? peer : undefined) ?? roleAt(employerId, industry, index);
    let id = stem;
    for (let generation = 2; people.some((person) => person.id === id); generation++) id = `${stem}-${generation}`;
    const random = npcRandom(life, id);
    const identity = pickName(seededRandom(random.integer(0, 0xffffffff)));
    const credential = job && credentialFor(job, employer.city);
    const minAge = Math.max(index < 2 ? 30 : 18, job ? Math.max(entryAge(job, credential), jobMinimumAge(job, employer.city)) : 18);
    const age = random.integer(minAge, Math.max(minAge, index < 2 ? 57 : 49));
    const appearance = generateNpcAppearanceV2(life.seed, id, { age, gender: identity.gender });
    const member: WorkContact = {
      id, ...identity, appearance, genetics: founderGenetics(appearance), employerId, department: industry, role, friend: false,
      age, occupation: staffTitle(industry, index, job),
      ...residenceLocation(employer.city), ...birthLocation(employer.city), health: random.integer(74, 98), alive: true,
      bond: { affection: random.integer(25, 52), trust: random.integer(25, 51), respect: random.integer(36, 62),
        compatibility: random.integer(25, 62), resentment: random.integer(0, 7), familiarity: random.integer(10, 24) },
    };
    life.career.contacts.push(member);
    team.push(member);
    recordFirstMeeting(life, member, `At work with ${employer.name}`);
    if (job) assignStaffBackground(life, member, job, credential);
  }
  if (team.length) record(life, 'career', `I met ${known.length ? 'new team members' : 'my team'} at ${employer.name}: ${introductionsList(team)}.`);
}

export function advanceWorkplaceDepartures(life: Life) {
  reconcileLegacyWorkplace(life);
  const active = life.career.current?.employerId;
  for (const person of life.career.contacts.filter((contact) => isWorkplaceEmployee(life, contact))) {
    const profile = ensureNpc(life, person);
    if (person.positionStartedYear === life.year || profile.progression?.detailed !== life.year) continue;
    const employerId = workplaceEmployer(life, person)!;
    const city = employerById.get(employerId)?.city ?? person.city;
    const world = worldForCity(life, city);
    const employer = world.employers[employerId];
    if (!employer) continue;
    const permitExpired = migrantResidence(life, person)?.status === 'Expired Residency';
    const random = npcRandom(life, `staff:${person.id}`, life.year);
    const { ambition, discipline, riskTolerance } = profile.traits;
    const stress = 100 - employer.health;
    const current = profile.job ? jobById.get(profile.job) : undefined;
    const vacancies = () => jobs.filter((job) => job.industry === current?.industry &&
      npcCanTakeJob(life, person, profile, job) && !npcNeedsRecognition(life, person, profile, job))
      .flatMap((job) => employersForJob(job.id).filter((company) => company.id !== employerId && company.city === person.city &&
        leadershipAvailable(life, company.id, job, person.id) &&
        (worldForCity(life, company.city).employers[company.id]?.demand ?? 0) >= employer.demand).map((company) => ({ job, company })));
    let reason: EndReason | undefined;
    if (employer.health < (policyForCity(person.city).employment.protection === 'extended' ? 38 : 42) &&
      random.next() < (48 - employer.health) / 260) reason = 'redundant';
    else if (discipline < 35 && stress > 55 && random.next() < .035) reason = 'dismissed';
    else if (riskTolerance > 54 && employer.health < 57 && random.next() < .045) reason = 'resigned';
    const options = !reason && !permitExpired && random.next() < (ambition > 65 ? .045 : .014) ? vacancies() : [];
    const movement = options[random.integer(0, Math.max(0, options.length - 1))];
    if (movement) reason = 'changed jobs';
    if (reason) {
      const specialty = profile.professionalSpecialty;
      closeNpcEmployment(life, person, reason);
      if (movement) {
        if (specialty) profile.professionalSpecialty = specialty;
        appoint(life, person, movement.job, movement.company.id);
        person.occupation = movement.job.title;
        person.role = movement.job.leadership ?? 'Co-worker';
      }
      const text = movement ? `${person.name} left for a ${movement.job.title} position at ${movement.company.name}.` :
        `${person.name} ${reason === 'resigned' ? 'resigned' : reason === 'dismissed' ? 'was dismissed' : 'lost their role in a restructuring'}.`;
      remember(life, person, text);
      if (active === employerId || person.friend && relationshipIdleYears(life, person) <= 4) record(life, 'career', `I heard that ${text}`);
    }
  }
}

export function advanceWorkplace(life: Life) {
  const active = life.career.current?.employerId;
  for (const person of life.career.contacts.filter((contact) => isWorkplaceEmployee(life, contact))) {
    const profile = ensureNpc(life, person);
    const employerId = workplaceEmployer(life, person)!;
    const city = employerById.get(employerId)?.city ?? person.city;
    const employer = worldForCity(life, city).employers[employerId];
    if (profile.progression?.detailed !== life.year || person.positionStartedYear === life.year || !employer || employer.health < 40 || employer.demand < 31 ||
      migrantResidence(life, person)?.status === 'Expired Residency') continue;
    const current = profile.job ? jobById.get(profile.job) : undefined;
    const promotion = current && current.promotions.map((id) => jobById.get(id)!).find((job) =>
      workplaceOffersPromotion(employerId, current.id, job.id) && leadershipAvailable(life, employerId, job, person.id) &&
      npcCanTakeJob(life, person, profile, job) && !npcNeedsRecognition(life, person, profile, job));
    const { ambition, discipline } = profile.traits;
    if (promotion && npcRandom(life, `staff-promotion:${person.id}`, life.year).next() < (ambition + discipline + employer.demand) / 2100) {
      archivePosition(life, person, employerId, 'promotion');
      appoint(life, person, promotion, employerId);
      person.occupation = promotion.title;
      person.role = promotion.leadership ?? 'Co-worker';
      profile.promotionYear = life.year;
      const text = `${person.name} was promoted to ${promotion.title} at ${employerById.get(employerId)!.name}.`;
      remember(life, person, text);
      if (active === employerId || person.friend && relationshipIdleYears(life, person) <= 4) record(life, 'career', `I learned that ${text}`);
    }
  }
  if (active) ensureWorkplace(life, active);
}

export function ageWorkplace(life: Life, maxAge: number, aged = new Set<string>()) {
  for (const person of life.career.contacts) {
    if (!person.alive || aged.has(person.id)) continue;
    aged.add(person.id);
    person.age += 1;
    const decay = npcAnnualHealthDecay(person.age);
    if (decay > 0) person.health = clamp(person.health - decay);
    if (shouldNpcDieNaturally(life, person, maxAge)) {
      recordContactDeath(life, person, !person.health ? 'Declining health' : 'Natural causes', 'career');
    }
    progressNpcAppearanceAtBoundary(life.seed, person, person.age - 1);
  }
}
