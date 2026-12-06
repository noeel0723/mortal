import { crimes, custodialRange, justicePolicy, offenseFor } from '../data/crimes.ts';
import { countryOf, residenceLocation } from '../data/geography.ts';
import { prisonName, prisonPolicy } from '../data/prisonPolicies.ts';
import { recordFirstMeeting, hasMetPlayer } from './introductions.ts';
import { clamp, record } from './journal.ts';
import { activeNpcCustody, caregiverAvailable, emptyLivingLaw } from './legalStatus.ts';
import type { NpcLegalCase } from './livingLawTypes.ts';
import { allContacts, ensureNpc, hasPeopleRoom, isFamily, npcProfile, npcRandom, npcTiers, remember } from './npcs.ts';
import { progressNpcAppearanceAtBoundary } from './npcAppearance.ts';
import { worldForCity } from './internationalWorld.ts';
import { activePrison } from './prisonState.ts';
import { visitMethods } from './prisonTypes.ts';
import type { VisitMethod } from './prisonTypes.ts';
import { medicalMobilityIssue } from './medicalFunction.ts';
import { petCity, petOwner, petRecords } from './petOwnership.ts';
import { localExpense } from './pricing.ts';
import { findContact } from './school.ts';
import { interruptNpcWork } from './workplace.ts';
import type { Contact, Life } from './types.ts';
import { communicationEnded, takingSpace } from './relationships.ts';

export const livingLawState = (life: Life) => life.livingLaw ??= emptyLivingLaw();
const partner = (life: Life, id: string) => life.social.romances.some((relationship) => relationship.person === id && relationship.ended === null);
const close = (life: Life, person: Contact) => isFamily(life, person.id) || partner(life, person.id) || ('friend' in person && person.friend);

function reveal(life: Life, entry: NpcLegalCase, person: Contact, text: string) {
  if (!hasMetPlayer(life, person.id) || !close(life, person) && !(entry.custody && person.bond.familiarity >= 35)) return entry;
  if (!life.character.causeOfDeath) record(life, isFamily(life, person.id) ? 'family' : 'community', text);
  return { ...entry, known: entry.known ?? life.year };
}

function finishNpcCase(life: Life, entry: NpcLegalCase, person: Contact) {
  const offense = offenseFor(entry.offense)!;
  const roll = npcRandom(life, `npc-justice:verdict:${entry.id}`, entry.year).integer(1, 100);
  const verdict = roll <= 18 ? 'dismissed' : roll <= 41 ? 'acquitted' : 'convicted';
  let result: NpcLegalCase = { ...entry, stage: 'resolved', verdict, resolved: life.year };
  if (verdict !== 'convicted') return entry.known !== undefined ?
    reveal(life, result, person, `I heard that the charge against ${person.name} ended with ${verdict === 'acquitted' ? 'an acquittal' : 'a dismissal'}.`) : result;
  const profile = ensureNpc(life, person);
  const factor = justicePolicy(entry.country).fineFactor;
  const base = Math.round((offense.fine[0] + offense.fine[1]) * factor / 2);
  const due = Math.max(1, Math.min(Math.round(base * 1.8), localExpense(worldForCity(life, entry.city), entry.city, base)));
  const paid = Math.min(due, profile.savings);
  profile.savings -= paid;
  result.fine = { due, paid };
  const range = custodialRange(offense);
  if (range && roll >= 57 && entry.age >= justicePolicy(entry.country).adulthood) {
    const duration = Math.max(2, Math.round(range[0] * prisonPolicy(entry.country).durationFactor));
    const facility = prisonName(entry.city);
    result.custody = { admitted: life.year, duration, facility, previousOccupation: person.occupation,
      ...(profile.familyStudies && { interruptedStudy: { ...profile.familyStudies } }) };
    delete profile.familyStudies;
    delete profile.educationOffer;
    if (profile.status === 'student') profile.status = 'seeking';
    interruptNpcWork(life, person);
    if (profile.status === 'employed') {
      profile.status = 'seeking';
      profile.job = null;
      profile.income = 0;
      delete profile.currentEmployerId;
      delete profile.professionalSpecialty;
    }
    result = reveal(life, result, person, `${person.name} was convicted and began serving a sentence of ${duration} years at ${facility}.`);
    person.occupation = result.known === undefined ? 'Away' : 'In custody';
  } else result = reveal(life, result, person, `${person.name} was convicted and ordered to pay a fine.`);
  return result;
}

function progressNpcCase(life: Life, entry: NpcLegalCase, person: Contact | undefined): NpcLegalCase {
  if (entry.fine && entry.fine.paid < entry.fine.due && person?.alive) {
    const profile = ensureNpc(life, person);
    const payment = Math.min(profile.savings, entry.fine.due - entry.fine.paid);
    if (payment > 0) {
      profile.savings -= payment;
      entry = { ...entry, fine: { ...entry.fine, paid: entry.fine.paid + payment } };
    }
  }
  const custody = entry.custody;
  if (custody && !custody.exit) {
    if (!person?.alive || life.year >= custody.admitted + custody.duration) {
      const reason = !person ? 'unavailable' : person.alive ? 'completed' : 'death';
      const year = Math.min(life.year, custody.admitted + custody.duration);
      const next: NpcLegalCase = { ...entry, custody: { ...custody, exit: { year, reason } } };
      if (person && reason === 'completed') {
        const profile = ensureNpc(life, person);
        person.occupation = profile.status === 'retired' ? 'Retired' : profile.status === 'student' ? 'Student' : 'Job seeker';
      }
      return person && reason === 'completed' && entry.known !== undefined ?
        reveal(life, next, person, `${person.name} completed their sentence and was released.`) : next;
    }
    if (entry.known === undefined && person && close(life, person) && hasMetPlayer(life, person.id)) {
      person.occupation = 'In custody';
      return reveal(life, entry, person, `I learned that ${person.name} is serving a sentence at ${custody.facility}.`);
    }
    return entry;
  }
  if (entry.stage === 'resolved') return entry;
  if (!person?.alive) return { ...entry, stage: 'resolved', verdict: 'terminated', resolved: life.year };
  if (entry.stage === 'charged') return finishNpcCase(life, entry, person);
  const roll = npcRandom(life, `npc-justice:police:${entry.id}`, entry.year).integer(1, 100);
  const age = justicePolicy(entry.country);
  if (entry.age < age.adulthood || roll < 35) return { ...entry, stage: 'resolved', resolved: life.year,
    verdict: entry.age >= age.responsibility && entry.age < age.adulthood && roll >= 35 ? 'diversion' : 'warning' };
  return reveal(life, { ...entry, stage: 'charged' }, person, `I learned that ${person.name} was facing a criminal charge.`);
}

export function advanceNpcJustice(life: Life, generate: boolean, progress = true) {
  const law = livingLawState(life);
  const existing = allContacts(life);
  if (progress && law.npcProgressYear !== life.year) {
    const contacts = new Map<string, Contact>();
    for (const person of existing) if (!contacts.has(person.id)) contacts.set(person.id, person);
    law.npcCases = law.npcCases.map((entry) => progressNpcCase(life, entry, contacts.get(entry.person)));
    law.npcProgressYear = life.year;
  }
  if (!generate || life.character.causeOfDeath || law.npcCases.some(({ year }) => year === life.year)) return undefined;
  const unavailable = new Set(law.npcCases.filter(({ stage, custody }) =>
    stage !== 'resolved' || custody && (!custody.exit || life.year - custody.exit.year <= 2)).map(({ person }) => person));
  const candidates = npcTiers(life, existing).filter(({ person, tier }) => tier <= 2 && person.alive && person.age >= 15 &&
    hasMetPlayer(life, person.id) && !unavailable.has(person.id)).map(({ person, tier }) => ({
      person, rank: npcRandom(life, `npc-justice:sample:${person.id}`, life.year).next() + tier * .12,
    })).sort((a, b) => a.rank - b.rank).slice(0, 8);
  const selected = candidates.flatMap(({ person }) => {
    const traits = npcProfile(life, person).traits;
    const rng = npcRandom(life, `npc-justice:annual:${person.id}`, life.year);
    return rng.next() < .012 + (traits.riskTolerance - traits.discipline + 100) / 13000 ? [{ person, order: rng.next() }] : [];
  }).sort((a, b) => a.order - b.order)[0]?.person;
  if (!selected) return undefined;
  const random = npcRandom(life, `npc-justice:incident:${selected.id}`, life.year);
  const country = countryOf(selected.city);
  const serious = selected.age >= justicePolicy(country).adulthood && random.next() < .13;
  const highestSeverity = serious && random.next() < .08;
  const catalog = crimes.filter((item) => selected.age >= item.minAge && !!custodialRange(item) === serious &&
    (item.severity !== 5 || highestSeverity));
  const offense = catalog[random.integer(0, catalog.length - 1)]!;
  const roll = random.integer(1, 100);
  const verdict = roll < 21 ? 'unsuccessful' : roll < 39 ? 'no-proceedings' : undefined;
  let entry: NpcLegalCase = { id: `npc-law-${life.year}`, person: selected.id, age: selected.age, offense: offense.id,
    year: life.year, city: selected.city, country, stage: verdict ? 'resolved' : 'encounter', ...(verdict && { verdict, resolved: life.year }) };
  if (!verdict && close(life, selected) && random.next() < .58) {
    entry = reveal(life, entry, selected, `${selected.name} told me the police had contacted them about an incident.`);
  }
  law.npcCases = [...law.npcCases, entry];
  return entry;
}

export function reassessLegalCare(life: Life) {
  const law = livingLawState(life);
  const inCustody = activePrison(life);
  const placements = { ...law.childPlacement };
  for (const [id, guardian] of Object.entries(placements)) {
    const child = findContact(life, id);
    if (!child?.alive || child.age >= 18) {
      delete placements[id];
      continue;
    }
    const carer = findContact(life, guardian);
    if (caregiverAvailable(life, carer) && carer.city === child.city) continue;
    const other = (life.social.parents[id] ?? []).map((parent) => findContact(life, parent)).find((person) =>
      caregiverAvailable(life, person) && person.city === child.city);
    if (other) placements[id] = other.id;
    else if (!inCustody && !life.character.causeOfDeath && countryOf(child.city) === countryOf(life.character.city)) {
      delete placements[id];
      const custody = life.social.custody?.[id];
      if (custody) life.social.custody![id] = { ...custody, since: life.year, residence: 'player' };
      if (child.city !== life.character.city) {
        ensureNpc(life, child).movedFrom = child.city;
        Object.assign(child, residenceLocation(life.character.city));
      }
      record(life, 'family', `${child.name} returned to my care after their temporary placement ended.`);
    } else placements[id] = 'family-services';
  }
  if (!inCustody) {
    for (const child of life.social.people) if (child.alive && child.age < 18 && life.social.children[child.id]) {
      const custody = life.social.custody?.[child.id];
      const coParent = custody?.other ?? life.social.parents[child.id]?.find((id) => id !== 'self');
      if (placements[child.id] || !coParent || !activeNpcCustody(life, coParent) ||
        custody?.residence !== 'other' && child.city === life.character.city) continue;
      if (countryOf(child.city) === countryOf(life.character.city)) {
        (life.social.custody ??= {})[child.id] = { other: coParent, since: life.year, residence: 'player' };
        if (child.city !== life.character.city) {
          ensureNpc(life, child).movedFrom = child.city;
          Object.assign(child, residenceLocation(life.character.city));
        }
        record(life, 'family', `${child.name} moved into my care while their other parent was in custody.`);
      } else {
        placements[child.id] = 'family-services';
        record(life, 'family', `Family services arranged care for ${child.name} in ${child.city} while their other parent was in custody.`);
      }
    }
  }
  law.childPlacement = placements;
  const parents = (life.social.parents.self ?? []).map((id) => findContact(life, id)).filter((person): person is Contact => !!person);
  if (life.character.age < 18 && parents.some((person) => activeNpcCustody(life, person.id))) {
    const other = parents.find((person) => caregiverAvailable(life, person) && person.city === life.character.city);
    const previous = findContact(life, law.minorCare);
    const family = caregiverAvailable(life, previous) && previous.city === life.character.city ? previous :
      allContacts(life).find((person) => caregiverAvailable(life, person) && person.city === life.character.city && isFamily(life, person.id));
    const guardian = other ?? family;
    if (law.minorCare !== (guardian?.id ?? 'family-services')) record(life, 'family', guardian ?
      `${guardian.name} took responsibility for my day-to-day care during my parent’s sentence.` :
      'Family services arranged temporary care while my parent was in custody.');
    law.minorCare = guardian?.id ?? 'family-services';
  } else delete law.minorCare;
}

export function reconcileNpcPetCare(life: Life) {
  const law = life.livingLaw;
  if (!law?.npcCases.some(({ custody }) => custody && !custody.exit)) return;
  const contacts = allContacts(life);
  const pets = petRecords(life).filter(({ status }) => status === 'owned');
  law.npcCases = law.npcCases.map((entry) => {
    if (!entry.custody || entry.custody.exit) return entry;
    const petCare: Record<string, string> = {};
    for (const pet of pets.filter((animal) => petOwner(animal) === entry.person)) {
      const city = petCity(pet);
      const eligible = (person: Contact | undefined): person is Contact => !!person?.alive && person.age >= 18 &&
        person.city === city && person.id !== entry.person && !activeNpcCustody(life, person.id);
      const previous = findContact(life, entry.custody.petCare?.[pet.id]);
      const guardian = eligible(previous) ? previous : contacts.find((person) => eligible(person) &&
        (life.social.parents[entry.person]?.includes(person.id) || life.social.parents[person.id]?.includes(entry.person) ||
          life.social.unions?.some((union) => !union.ended && union.people.includes(person.id) && union.people.includes(entry.person))));
      petCare[pet.id] = guardian?.id ?? 'boarding';
      if (entry.known !== undefined && pet.ownership.known && petCare[pet.id] !== entry.custody.petCare?.[pet.id]) {
        record(life, 'family', guardian ? `${guardian.name} arranged temporary care for ${pet.name}.` :
          `${pet.name} moved into temporary boarding while their owner serves the sentence.`);
      }
    }
    return { ...entry, custody: { ...entry.custody, petCare } };
  });
}

export function retainReleasedCare(life: Life, arrangements: Record<string, string>) {
  const law = livingLawState(life);
  const placement = { ...law.childPlacement };
  for (const [id, caregiver] of Object.entries(arrangements)) {
    const child = findContact(life, id);
    const carer = findContact(life, caregiver);
    if (child?.alive && child.age < 18 && caregiverAvailable(life, carer) && carer.city === child.city) placement[id] = caregiver;
  }
  law.childPlacement = placement;
}

export function introduceReleasedInmates(life: Life) {
  const state = life.prison;
  if (!state || life.character.causeOfDeath) return;
  let slots = 2;
  const records = state.records.map((entry) => {
    const inmates = entry.inmates.map((inmate) => {
      if (!slots || inmate.reintegrated !== undefined || inmate.deceased || inmate.release > life.year ||
        !entry.activities.some(({ person }) => person === inmate.person.id) ||
        !inmate.person.friend && inmate.person.bond.familiarity < 39) return inmate;
      const age = life.year - inmate.born;
      if (age > 114) return inmate;
      const existing = findContact(life, inmate.person.id);
      const profile = life.social.profiles[inmate.person.id];
      if (existing || profile) {
        if (profile?.born !== inmate.born) return inmate;
        slots--;
        return { ...inmate, reintegrated: life.year };
      }
      if (!hasPeopleRoom(life)) return inmate;
      const person = { ...inmate.person, age, occupation: 'Job seeker', bond: { ...inmate.person.bond } };
      progressNpcAppearanceAtBoundary(life.seed, person, inmate.person.age);
      life.social.people.push(person);
      recordFirstMeeting(life, person, 'At a correctional facility');
      const introducedProfile = ensureNpc(life, person);
      const meeting = entry.activities.find((activity) => activity.person === person.id)!;
      introducedProfile.met = meeting.year;
      introducedProfile.firstMeeting = { year: meeting.year, source: 'At a correctional facility' };
      if (person.friend) introducedProfile.friendsSince = entry.activities.find((activity) =>
        activity.person === person.id && activity.kind === 'befriend')?.year ?? meeting.year;
      remember(life, person, 'We became acquainted during incarceration.');
      slots--;
      return { ...inmate, reintegrated: life.year };
    });
    return { ...entry, inmates };
  });
  if (slots < 2) life.prison = { ...state, records };
}

export function npcLegalContactIssue(life: Life, entry: NpcLegalCase, method: VisitMethod) {
  const person = findContact(life, entry.person);
  if (!person?.alive || entry.known === undefined || entry.custody?.exit || !entry.custody || !visitMethods.includes(method)) {
    return 'This contact is no longer available.';
  }
  if (communicationEnded(life, person.id) || takingSpace(life, person.id)) return 'This person has asked for space.';
  if (method === 'visit' && (activePrison(life) || countryOf(life.character.city) !== entry.country ||
    life.travel?.active || medicalMobilityIssue(life, 8))) return 'An in-person visit is unavailable from your current location or circumstances.';
  if ((life.livingLaw?.contact ?? []).some((item) => item.year === life.year && item.caseId === entry.id && item.method === method) ||
    (life.livingLaw?.contact ?? []).filter(({ year }) => year === life.year).length >= 3) return 'Your facility contact allowance is used for this year.';
}

export function contactIncarceratedNpc(life: Life, id: string, method: VisitMethod) {
  const law = livingLawState(life);
  const entry = law.npcCases.find((candidate) => candidate.id === id);
  if (!entry) return 'This facility record is unavailable.';
  const issue = npcLegalContactIssue(life, entry, method);
  if (issue) return issue;
  const person = findContact(life, entry.person)!;
  const random = npcRandom(life, `npc-justice:contact:${id}:${method}`, life.year);
  const accepted = random.integer(0, 99) < 39 + person.bond.trust / 2;
  law.contact = [...law.contact, { year: life.year, caseId: id, method, accepted }];
  const label = method === 'visit' ? 'visit' : method === 'call' ? 'call' : 'letter';
  if (accepted) {
    person.bond.trust = clamp(person.bond.trust + 2);
    person.bond.affection = clamp(person.bond.affection + 1);
    remember(life, person, `We stayed in touch through a ${label} during the sentence.`);
  }
  record(life, 'family', accepted ? `I stayed in touch with ${person.name} through a ${label} at the facility.` :
    `My ${label} with ${person.name} could not go ahead this time.`, accepted ? { happiness: 1 } : {});
}
