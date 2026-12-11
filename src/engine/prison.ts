import { countryOf, residenceLocation } from '../data/geography.ts';
import { prisonActivities, prisonActivityLimit, prisonCurrentInmates, prisonJobs, prisonName, prisonPolicy, prisonPrograms,
  prisonRosterLimit, prisonVisitLimit } from '../data/prisonPolicies.ts';
import { money } from '../i18n/en.ts';
import { interruptForIncarceration } from './academics.ts';
import { endEmployment } from './career.ts';
import type { Incident } from './crimeTypes.ts';
import { recordNotice } from './eventNotices.ts';
import { dependentChildren, householdMembers } from './household.ts';
import { clamp, postTransaction, record } from './journal.ts';
import { allContacts, ensureNpc, isFamily, makeNpc, npcProfile, npcRandom, remember } from './npcs.ts';
import { progressNpcAppearanceAtBoundary } from './npcAppearance.ts';
import { activeNpcCustody } from './legalStatus.ts';
import { retainReleasedCare } from './npcJustice.ts';
import { isExoticSpecies } from '../data/petBreeds.ts';
import { ownedPets, petCaregivers, petCity, replacePet } from './petOwnership.ts';
import { localExpense } from './pricing.ts';
import { inmateInteractions, prisonActivityGroup, visitMethods } from './prisonTypes.ts';
import type { CustodialTerms, InmateInteraction, PrisonAction, PrisonActivityId, PrisonInmate, PrisonRecord, VisitMethod } from './prisonTypes.ts';
import { activePrison, custodyTerms, isCurrentInmate, yearsServed } from './prisonState.ts';
import { findContact } from './school.ts';
import { incidentalPractice } from './skills.ts';
import type { Contact, Life } from './types.ts';

export const sentenceId = (caseId: string) => `sentence-${caseId}`;
export const inmateId = (sentence: string, index: number) => `${sentence}-inmate-${index + 1}`;
export const facilityId = (city: Incident['city'], security: PrisonRecord['facility']['security']) =>
  `prison-${city.toLowerCase().replaceAll(' ', '-')}-${security.toLowerCase()}`;

function newInmate(life: Life, entry: PrisonRecord, index: number): PrisonInmate {
  const id = inmateId(entry.sentence, index);
  const random = npcRandom(life, id, life.year);
  const age = random.integer(20, 68);
  return { person: makeNpc(life, id, age, 'Acquaintance', undefined, { city: entry.facility.city }),
    born: life.year - age, admitted: life.year, release: life.year + random.integer(1, 7), conflict: false,
    disposition: random.pick(['reserved', 'social', 'methodical'] as const), background: random.pick(['property', 'public-order'] as const) };
}

function savePrison(life: Life, entry: PrisonRecord) {
  life.prison = { records: (life.prison?.records ?? []).map((record) => record.sentence === entry.sentence ? entry : record) };
}

function localAdult(life: Life, person: Contact | undefined, city = life.character.city): person is Contact {
  return !!person?.alive && person.age >= 18 && person.city === city && !activeNpcCustody(life, person.id);
}

export function reconcilePrisonCare(life: Life, initial = false) {
  const entry = activePrison(life);
  if (!entry) return;
  const household = householdMembers(life).map(({ person }) => person);
  const localFamily = [...household, ...petCaregivers(life), ...allContacts(life).filter(({ id }) => isFamily(life, id))]
    .filter((person) => localAdult(life, person));
  const children: PrisonRecord['childCare'] = {};
  for (const child of dependentChildren(life)) {
    const parents = life.social.parents[child.id] ?? [];
    const candidate = findContact(life, parents.find((id) => id !== 'self'));
    const other = candidate?.alive && candidate.age >= 18 && countryOf(candidate.city) === countryOf(child.city) &&
      !activeNpcCustody(life, candidate.id) ? candidate : undefined;
    const previous = findContact(life, entry.childCare[child.id]);
    const guardian = other ?? (localAdult(life, previous, child.city) ? previous : localFamily.find(({ city }) => city === child.city));
    children[child.id] = guardian?.id ?? 'family-services';
    if (other) {
      const custody = life.social.custody ??= {};
      if (custody[child.id]?.other !== other.id || custody[child.id]?.residence !== 'other') {
        custody[child.id] = { other: other.id, since: life.year, residence: 'other' };
      }
      if (child.city !== other.city) {
        ensureNpc(life, child).movedFrom = child.city;
        Object.assign(child, residenceLocation(other.city));
      }
    }
    if (children[child.id] !== entry.childCare[child.id]) record(life, 'family', guardian ?
      `${guardian.name} will care for ${child.name} while I’m in prison.` :
      `Family services arranged a temporary placement for ${child.name} while I’m in prison.`);
  }
  const pets: PrisonRecord['petCare'] = {};
  for (const pet of ownedPets(life)) {
    if (isExoticSpecies(pet.species)) {
      replacePet(life, { ...pet, status: 'rehomed', ending: { year: life.year, age: life.year - pet.birthYear, reason: 'Care ended' } });
      record(life, 'family', `The wildlife sanctuary ended my sponsorship of ${pet.name} following my incarceration.`);
      continue;
    }
    const previous = findContact(life, entry.petCare[pet.id]);
    const city = petCity(pet);
    const caregiver = localAdult(life, previous, city) ? previous :
      localFamily.find((person) => person.city === city && person.bond.trust >= 42);
    pets[pet.id] = caregiver?.id ?? 'boarding';
    if (pets[pet.id] !== entry.petCare[pet.id]) record(life, 'family', caregiver ?
      `${caregiver.name} agreed to look after ${pet.name} while I’m away. I kept ownership and responsibility for care costs.` :
      `Temporary boarding took in ${pet.name}. I kept ownership and responsibility for care costs.`);
  }
  if (initial || Object.keys(children).length !== Object.keys(entry.childCare).length ||
    Object.keys(pets).length !== Object.keys(entry.petCare).length ||
    Object.entries(children).some(([id, carer]) => entry.childCare[id] !== carer) ||
    Object.entries(pets).some(([id, carer]) => entry.petCare[id] !== carer)) savePrison(life, { ...entry, childCare: children, petCare: pets });
}

export function admitToPrison(life: Life, caseId: string, incident: Incident, terms: CustodialTerms) {
  const random = npcRandom(life, `prison:facility:${incident.city}`);
  const policy = prisonPolicy(incident.country);
  const security = terms.years >= 7 ? 'Enhanced' : 'Standard';
  const programs: PrisonRecord['facility']['programs'] = policy.programs === 3 ?
    ['literacy', 'general', 'development'] : ['literacy', 'development'];
  if (security === 'Standard') programs.push('vocational');
  const entry: PrisonRecord = {
    sentence: terms.id, caseId, admitted: life.year, processed: life.year,
    facility: { id: facilityId(incident.city, security), name: prisonName(incident.city), city: incident.city, country: incident.country,
      security, conditions: random.integer(45, 76), programs,
      jobs: security === 'Standard' ? ['library', 'kitchen', 'laundry', 'workshop'] : ['library', 'laundry'] },
    conduct: 65, rehabilitation: 0, adjustment: 30, inmates: [], activities: [], reviews: [], visits: [], discipline: [],
    work: [], courses: [], childCare: {}, petCare: {},
  };
  entry.inmates = Array.from({ length: prisonCurrentInmates }, (_, index) => newInmate(life, entry, index));
  life.prison = { records: [...(life.prison?.records ?? []), entry] };
  if (life.career.current) {
    endEmployment(life, 'incarcerated');
    record(life, 'career', 'My employment ended when I entered prison.');
  }
  life.career.seeking = false;
  delete life.career.recruitment;
  for (const application of life.career.applications) {
    if (application.result === 'offered' || application.result === 'interview') application.result = 'expired';
  }
  interruptForIncarceration(life);
  if (life.lifestyle?.gym?.status === 'active') life.lifestyle.gym.status = 'cancelled';
  recordNotice(life, 'life', 'Prison Admission', `I began serving my sentence at ${entry.facility.name}.`, { stress: 10, happiness: -8 });
  reconcilePrisonCare(life, true);
}

function exitPrison(life: Life, entry: PrisonRecord, reason: NonNullable<PrisonRecord['exit']>['reason']) {
  savePrison(life, { ...entry, exit: { year: life.year, reason } });
  if (reason === 'death') {
    record(life, 'life', `My incarceration at ${entry.facility.name} ended with my death.`);
    return;
  }
  retainReleasedCare(life, entry.childCare);
  recordNotice(life, 'life', reason === 'parole' ? 'Released on Parole' : 'Sentence Completed', reason === 'parole' ?
    'I left prison on parole and will remain under supervision for the rest of my original sentence.' :
    'I finished serving my sentence and returned to life outside prison.', { stress: -9, happiness: 7 });
}

export function closePrisonBoundary(life: Life) {
  const entry = activePrison(life);
  if (!entry) return;
  if (life.character.causeOfDeath) exitPrison(life, entry, 'death');
  else if (yearsServed(entry) >= (custodyTerms(life, entry)?.years ?? Infinity)) exitPrison(life, entry, 'completed');
}

export function settlePrisonYear(life: Life) {
  const entry = activePrison(life);
  if (!entry || entry.processed >= life.year) return;
  const next: PrisonRecord = { ...entry, processed: life.year, inmates: [...entry.inmates] };
  const random = npcRandom(life, `prison:year:${entry.sentence}`, life.year);
  const elapsed = life.year - 1;
  const activities = entry.activities.filter(({ year }) => year === elapsed).length;
  next.adjustment = clamp(entry.adjustment + (activities ? 4 : 1) + (entry.facility.conditions >= 62 ? 1 : 0));
  next.conduct = clamp(entry.conduct + (activities ? 3 : 1));
  next.rehabilitation = clamp(entry.rehabilitation + (entry.conduct >= 55 ? 2 : 1));
  if (entry.job && entry.job.since <= elapsed) {
    const { id, pay } = entry.job;
    const amount = postTransaction(life, `Prison work · ${prisonJobs[id].title}`, pay, 'prison-work',
      { kind: 'prison-work', sentence: entry.sentence, assignment: id, elapsed });
    next.work = [...entry.work, { year: life.year, id, amount }];
    next.rehabilitation = clamp(next.rehabilitation + 2);
    if (amount > 0 && entry.work.at(-1)?.id !== id) record(life, 'career',
      `I earned ${money(amount)} working as a ${prisonJobs[id].title.toLowerCase()} in prison.`);
  }
  next.inmates = entry.inmates.map((inmate) => {
    if (!isCurrentInmate(inmate, elapsed)) return inmate;
    const person = { ...inmate.person, age: life.year - inmate.born,
      health: clamp(inmate.person.health + (inmate.person.age > 65 ? -1 : random.integer(-2, 2))) };
    progressNpcAppearanceAtBoundary(life.seed, person, person.age - 1);
    if (person.health === 0) return { ...inmate, person: { ...person, alive: false }, deceased: life.year };
    if (inmate.release === life.year && person.friend) record(life, 'community', `${person.name} finished serving their sentence and left the facility.`);
    return { ...inmate, person };
  });
  const terms = custodyTerms(life, entry)!;
  const finalYear = yearsServed(next) >= terms.years;
  const vacancies = prisonCurrentInmates - next.inmates.filter((inmate) => isCurrentInmate(inmate, life.year)).length;
  const replacements = finalYear ? 0 : Math.min(2, vacancies, prisonRosterLimit - next.inmates.length);
  for (let index = 0; index < replacements; index++) {
    next.inmates.push(newInmate(life, next, next.inmates.length));
  }
  const tension = next.inmates.find((inmate) => isCurrentInmate(inmate, life.year) && inmate.conflict);
  if (yearsServed(next) === 1) {
    record(life, 'life', activities ? 'A regular routine helped me adjust to my first year in prison.' :
      'It took time to get used to my first year in prison.', { stress: activities ? 1 : 4, happiness: -2 });
  } else if (!finalYear && tension && random.integer(1, 100) <= 32) {
    next.discipline = [...entry.discipline, { year: life.year, reason: 'disagreement' }];
    next.conduct = clamp(next.conduct - 8);
    record(life, 'community', `A disagreement with ${tension.person.name} led to a temporary restriction on in-person visits.`, { stress: 4 });
  } else if (!finalYear && activities >= 3 && entry.conduct >= 65 && random.integer(1, 100) <= 25) {
    next.rehabilitation = clamp(next.rehabilitation + 3);
    record(life, 'life', 'The facility recognized the effort I put into my rehabilitation program.', { happiness: 2 });
  } else {
    life.character.attributes.stress = clamp(life.character.attributes.stress + (next.adjustment < 50 ? 3 : 1));
    life.character.attributes.happiness = clamp(life.character.attributes.happiness - 1);
  }
  savePrison(life, next);
}

const introduced = (entry: PrisonRecord, person: string) => entry.activities.some((item) => item.person === person);

export function eligiblePrisonContacts(life: Life) {
  return [...new Map(allContacts(life).map((person) => [person.id, person])).values()].filter((person) =>
    person.alive && person.age >= 16 && (isFamily(life, person.id) || life.social.romances.some(({ person: id, ended }) =>
      id === person.id && ended === null) || ('friend' in person && person.friend && person.bond.trust >= 55)));
}

export function prisonVisitIssue(life: Life, entry: PrisonRecord, person: Contact, method: VisitMethod) {
  const thisYear = entry.visits.filter(({ year }) => year === life.year);
  if (thisYear.length >= prisonVisitLimit || thisYear.some((item) => item.person === person.id && item.method === method)) return 'This year’s contact allowance has been used.';
  if (method === 'visit' && countryOf(person.city) !== entry.facility.country) return 'In-person visits are available to contacts in this country.';
  if (method === 'visit' && entry.discipline.some(({ year }) => year === life.year)) return 'In-person visits are suspended this year.';
}

export function paroleIssue(life: Life, entry: PrisonRecord) {
  const terms = custodyTerms(life, entry);
  if (entry.exit || !terms) return 'This sentence is no longer eligible for a review.';
  if (yearsServed(entry) < terms.paroleAfter) return `A review is available after ${terms.paroleAfter} years served.`;
  if (entry.reviews.some(({ year }) => year === life.year)) return 'A parole review already took place this year.';
  if (entry.reviews.at(-1)?.outcome === 'deferred' && entry.reviews.at(-1)!.year + 2 > life.year) return 'The panel deferred the next review.';
  if (entry.discipline.some(({ year }) => year === life.year)) return 'A current disciplinary restriction must end before review.';
}

export function prisonActivityIssue(life: Life, entry: PrisonRecord, activity: PrisonActivityId | InmateInteraction) {
  const annual = entry.activities.filter(({ year }) => year === life.year);
  const group = prisonActivityGroup(activity);
  if (annual.length >= prisonActivityLimit) return 'You have used this year’s prison activity allowance.';
  if (annual.filter(({ kind }) => prisonActivityGroup(kind) === group).length >= 2) return 'You have used both sessions for this activity this year.';
  if (group === 'exercise' && life.character.attributes.health < 32) return 'Your health is too low for exercise.';
  if (group === 'study' && !entry.course) return 'Enroll in a prison course before studying.';
}

function interactInPrison(life: Life, entry: PrisonRecord, activity: PrisonActivityId | InmateInteraction, id?: string) {
  const issue = prisonActivityIssue(life, entry, activity);
  if (issue) return issue;
  const inmate = id && entry.inmates.find(({ person }) => person.id === id);
  if (id && (!inmate || !isCurrentInmate(inmate, life.year))) return 'This inmate is no longer available.';
  if (activity === 'socialize' && !inmate) return 'Choose an inmate to spend time with.';
  if (activity === 'resolve' && (!inmate || !inmate.conflict)) return 'There is no disagreement to resolve.';
  if (activity === 'befriend' && (!inmate || inmate.person.friend || inmate.person.bond.trust < 47 || inmate.person.bond.familiarity < 31)) {
    return 'Spend more time getting to know this inmate first.';
  }
  const group = prisonActivityGroup(activity);
  const count = entry.activities.filter((item) => item.year === life.year && prisonActivityGroup(item.kind) === group).length;
  const gain = count ? 1 : 2;
  const session: PrisonRecord['activities'][number] = { year: life.year, kind: activity, ...(id && { person: id }) };
  const next: PrisonRecord = { ...entry, activities: [...entry.activities, session],
    trackedActivitiesFrom: entry.trackedActivitiesFrom ?? entry.activities.length };
  let productive = true;
  if (inmate) {
    const { person } = inmate;
    const first = !introduced(entry, person.id);
    const bond = { ...person.bond };
    const roll = npcRandom(life, `prison:social:${entry.sentence}:${person.id}:${entry.activities.length}`, life.year).integer(1, 100);
    const disagreement = activity !== 'resolve' && activity !== 'distance' && activity !== 'befriend' &&
      roll <= (inmate.disposition === 'reserved' ? 12 : 7) + (inmate.conflict ? 13 : 0);
    const restored = activity === 'resolve' && roll <= 55 + bond.trust / 3;
    productive = !disagreement;
    bond.familiarity = clamp(bond.familiarity + (activity === 'distance' ? 0 : gain + 3));
    bond.trust = clamp(bond.trust + (disagreement ? -4 : restored ? 5 : activity === 'distance' ? 0 : gain + 1));
    bond.affection = clamp(bond.affection + (disagreement ? -3 : activity === 'distance' ? 0 : gain));
    bond.respect = clamp(bond.respect + (restored || activity === 'study-together' ? 2 : 0));
    bond.resentment = clamp(bond.resentment + (disagreement ? 6 : restored || activity === 'distance' ? -4 : 0));
    next.inmates = entry.inmates.map((item) => item === inmate ? { ...item, conflict: restored || activity === 'distance' ? false :
      disagreement || item.conflict, person: { ...person, bond, friend: activity === 'befriend' || person.friend } } : item);
    next.adjustment = clamp(next.adjustment + (disagreement ? -2 : gain));
    const story = disagreement ? `My conversation with ${person.name} ended in a disagreement.` :
      activity === 'resolve' ? restored ? `${person.name} and I talked through our disagreement.` : `${person.name} needed more time before we could talk things through.` :
      activity === 'befriend' ? `${person.name} and I became friends in prison.` :
      activity === 'distance' ? `I gave ${person.name} some space.` :
      activity === 'exercise-together' ? `I exercised with ${person.name}.` : activity === 'study-together' ? `I studied with ${person.name}.` :
      first ? `I met ${person.name} at the facility.` : `I spent time talking with ${person.name}.`;
    record(life, 'community', story, { happiness: disagreement ? -1 : 1, stress: disagreement ? 3 : -1 });
  }
  if (!productive) {
    savePrison(life, next);
    return;
  }
  const constructive = group === 'exercise' || group === 'study' || group === 'read';
  if (constructive && !count) next.rehabilitation = clamp(next.rehabilitation + 1);
  if (group === 'exercise') {
    if (!count) incidentalPractice(life, 'fitness', 1, 60);
    record(life, 'health', inmate ? 'I finished the supervised exercise session.' : 'I exercised at the facility.', { athleticism: gain, health: Number(!count), stress: -gain });
  } else if (activity === 'read') {
    record(life, 'life', 'I spent some time reading a book from the prison library.', { smarts: gain, stress: -1 });
  } else if (activity === 'meditate') {
    record(life, 'health', 'I took time to meditate and settle my thoughts.', { stress: -gain * 2 });
  } else if (activity === 'counseling') {
    next.rehabilitation = clamp(next.rehabilitation + gain);
    record(life, 'health', 'I spoke with a counselor about adjusting to prison and preparing for release.', { stress: -gain * 2 });
  } else if (group === 'study') {
    if (entry.course) {
      session.course = entry.course.id;
      if (!count) incidentalPractice(life, entry.course.id === 'literacy' ? 'writing' : 'mathematics', 1, 60);
      const course = { ...entry.course, units: entry.course.units + 1, legacyUnits: entry.course.legacyUnits ?? entry.course.units };
      if (course.units >= prisonPrograms[course.id].units) {
        next.courses = [...entry.courses, { id: course.id, since: course.since, completed: life.year, legacyUnits: course.legacyUnits }];
        delete next.course;
        next.rehabilitation = clamp(next.rehabilitation + 7);
        record(life, 'school', `I completed ${prisonPrograms[course.id].title} at the facility.`, { smarts: gain, happiness: 2 });
      } else {
        next.course = course;
        record(life, 'school', `I made progress in ${prisonPrograms[course.id].title}.`, { smarts: gain });
      }
    }
  }
  savePrison(life, next);
}

export function performPrisonAction(life: Life, action: PrisonAction) {
  const entry = activePrison(life);
  if (!entry || entry.sentence !== action.sentence || life.character.causeOfDeath || life.pending) return 'This prison activity is unavailable.';
  switch (action.type) {
    case 'prison-activity':
      return Object.hasOwn(prisonActivities, action.activity) && (action.activity === 'socialize' || action.person === undefined) ?
        interactInPrison(life, entry, action.activity, action.person) : 'Choose an available prison activity.';
    case 'prison-inmate':
      return inmateInteractions.includes(action.interaction) && entry.inmates.some(({ person }) => person.id === action.person) ?
        interactInPrison(life, entry, action.interaction, action.person) : 'Choose a current inmate and interaction.';
    case 'prison-job': {
      if (action.job === 'leave') {
        if (!entry.job) return 'You do not have a prison assignment.';
        const next = { ...entry, lastAssignment: entry.lastAssignment ?? entry.job.since };
        delete next.job;
        savePrison(life, next);
        record(life, 'career', 'I stepped down from my prison work assignment.');
        return;
      }
      if (!entry.facility.jobs.includes(action.job) || entry.job) return 'Leave your current assignment before choosing another.';
      if (entry.lastAssignment === life.year) return 'Choose another assignment next year.';
      const job = prisonJobs[action.job];
      if (life.character.attributes.health < job.health || entry.conduct < 38) return 'Your current health or conduct does not meet this assignment’s requirements.';
      savePrison(life, { ...entry, lastAssignment: life.year,
        job: { id: action.job, since: life.year, pay: localExpense(life.world, entry.facility.city, job.pay) } });
      record(life, 'career', `I took a prison assignment as ${job.title.toLowerCase()}.`);
      return;
    }
    case 'prison-course': {
      const id = action.program;
      if (!entry.facility.programs.includes(id) || entry.course || entry.courses.some((course) => course.id === id)) return 'Choose an available course you have not completed.';
      savePrison(life, { ...entry, course: { id, since: life.year, units: 0, legacyUnits: 0 } });
      record(life, 'school', `I enrolled in ${prisonPrograms[id].title} at the facility.`);
      return;
    }
    case 'prison-contact': {
      const person = eligiblePrisonContacts(life).find(({ id }) => id === action.person);
      if (!person || !visitMethods.includes(action.method)) return 'Choose an available contact and a way to reach them.';
      const issue = prisonVisitIssue(life, entry, person, action.method);
      if (issue) return issue;
      const random = npcRandom(life, `prison:visit:${entry.sentence}:${person.id}:${action.method}`, life.year);
      const profile = npcProfile(life, person);
      const available = action.method !== 'visit' || person.health >= 32;
      const schedule = action.method === 'visit' && profile.status === 'employed' ? 7 : 0;
      const distance = action.method === 'visit' && person.city !== entry.facility.city ? 10 : 0;
      const roll = random.integer(1, 100);
      const outcome = !available || roll > 37 + person.bond.trust / 2 + profile.traits.empathy / 6 - schedule - distance ?
        'declined' : roll > 57 ? 'awkward' : 'supportive';
      savePrison(life, { ...entry, visits: [...entry.visits, { year: life.year, person: person.id, method: action.method, outcome }] });
      if (outcome === 'supportive') {
        person.bond.trust = clamp(person.bond.trust + 2);
        person.bond.affection = clamp(person.bond.affection + 1);
      }
      const contact = action.method === 'visit' ? 'visit' : action.method === 'call' ? 'call' : 'letter';
      const story = outcome === 'declined' ? `${person.name} wasn’t available for my ${contact}.` :
        outcome === 'awkward' ? `The ${contact} with ${person.name} was awkward, though I was glad we made contact.` :
        `The ${contact} with ${person.name} helped me feel connected to life outside.`;
      if (outcome !== 'declined') remember(life, person, story);
      record(life, 'family', story, outcome === 'supportive' ? { stress: -3, happiness: 2 } : {});
      return;
    }
    case 'prison-parole': {
      const issue = paroleIssue(life, entry);
      if (issue) return issue;
      const roll = npcRandom(life, `prison:parole:${entry.sentence}`, life.year).integer(1, 100);
      const score = 14 + entry.conduct * .33 + entry.rehabilitation * .29 + entry.adjustment * .13 -
        (entry.discipline.some(({ year }) => year >= life.year - 1) ? 12 : 0);
      const outcome = roll <= Math.min(82, score) ? 'approved' : roll <= Math.min(93, score + 13) ? 'deferred' : 'denied';
      const reason = outcome === 'approved' ? 'The panel approved supervised release after reviewing my conduct and plans.' :
        outcome === 'deferred' ? 'The panel deferred my next parole review to allow more time to assess my progress.' :
        'The parole panel declined my request. I continued serving the original sentence.';
      const updated = { ...entry, reviews: [...entry.reviews, { year: life.year, outcome, reason }] };
      savePrison(life, updated);
      record(life, 'life', reason, { stress: outcome === 'approved' ? -3 : 3 });
      if (outcome === 'approved') exitPrison(life, updated, 'parole');
      return;
    }
  }
}
