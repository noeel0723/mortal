import { countryOf, isCity } from '../data/geography.ts';
import { prisonActivities, prisonActivityLimit, prisonCurrentInmates, prisonJobs, prisonPrograms, prisonRosterLimit, prisonVisitLimit } from '../data/prisonPolicies.ts';
import { facilityId, inmateId } from '../engine/prison.ts';
import { isCurrentInmate } from '../engine/prisonState.ts';
import { inmateInteractions, prisonActivityGroup, visitMethods } from '../engine/prisonTypes.ts';
import type { CustodialTerms, PrisonRecord } from '../engine/prisonTypes.ts';
import type { Life } from '../engine/types.ts';

const object = (value: unknown) => !!value && typeof value === 'object' && !Array.isArray(value);
const integer = (value: unknown, min: number, max: number): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;
const unique = (list: readonly unknown[]) => new Set(list).size === list.length;
type PrisonReceipt = { year: number; id: string; amount: number };
type SavedPerson = (person: unknown, withAppearance: boolean) => boolean;

function validProgress(life: Life, entry: PrisonRecord, terms: CustodialTerms) {
  const { admitted, processed, exit } = entry;
  if (!integer(processed, admitted, Math.min(life.year, admitted + terms.years)) ||
    ![entry.conduct, entry.rehabilitation, entry.adjustment].every((value) => integer(value, 0, 100))) return false;
  if (!exit) return exit === undefined && !life.character.causeOfDeath && processed === life.year && processed < admitted + terms.years &&
    !life.travel?.active && !life.academic.enrollment && !life.career.current && entry.facility.city === life.character.city;
  if (!object(exit) || exit.year !== processed) return false;
  if (exit.reason === 'death') return !!life.character.causeOfDeath && exit.year === life.year;
  if (exit.reason === 'completed') return exit.year === admitted + terms.years;
  return exit.reason === 'parole' && integer(exit.year, admitted + terms.paroleAfter, admitted + terms.years - 1);
}

function validRoster(entry: PrisonRecord, savedPerson: SavedPerson) {
  if (!Array.isArray(entry.inmates) || !integer(entry.inmates.length, prisonCurrentInmates, prisonRosterLimit)) return false;
  let previous = entry.admitted;
  for (const [index, inmate] of entry.inmates.entries()) {
    if (!object(inmate) || !savedPerson(inmate.person, true) || inmate.person.id !== inmateId(entry.sentence, index) ||
      inmate.person.city !== entry.facility.city || inmate.person.role !== 'Acquaintance' || typeof inmate.person.friend !== 'boolean' ||
      !integer(inmate.admitted, previous, entry.processed) || (index < prisonCurrentInmates && inmate.admitted !== entry.admitted) ||
      !integer(inmate.admitted - inmate.born, 20, 68) || !integer(inmate.release, inmate.admitted + 1, inmate.admitted + 7) ||
      !['property', 'public-order'].includes(inmate.background) || !['reserved', 'social', 'methodical'].includes(inmate.disposition) ||
      typeof inmate.conflict !== 'boolean') return false;
    const last = Math.min(entry.processed, inmate.release);
    if (inmate.deceased === undefined ? !inmate.person.alive || inmate.person.age !== last - inmate.born :
      !integer(inmate.deceased, inmate.admitted + 1, last) || inmate.person.alive || inmate.person.health !== 0 ||
        inmate.person.age !== inmate.deceased - inmate.born) return false;
    previous = inmate.admitted;
  }
  return entry.inmates.filter((inmate) => isCurrentInmate(inmate, entry.processed)).length <= prisonCurrentInmates;
}

function validActions(entry: PrisonRecord, terms: CustodialTerms) {
  if (!Array.isArray(entry.activities) || !Array.isArray(entry.visits) || !Array.isArray(entry.discipline) ||
    !Array.isArray(entry.reviews)) return false;
  const maxActionYear = entry.exit?.reason === 'completed' ? entry.processed - 1 : entry.processed;
  const inmates = new Map(entry.inmates.map((inmate) => [inmate.person.id, inmate]));
  const annual = new Map<number, number>();
  const perAction = new Map<string, number>();
  const perGroup = new Map<string, number>();
  if (entry.trackedActivitiesFrom !== undefined && !integer(entry.trackedActivitiesFrom, 0, entry.activities.length - 1)) return false;
  let year = entry.admitted;
  for (const [index, action] of entry.activities.entries()) {
    if (!object(action) || typeof action.kind !== 'string' || !integer(action.year, year, maxActionYear)) return false;
    const interaction = inmateInteractions.some((id) => id === action.kind);
    if (!interaction && !Object.hasOwn(prisonActivities, action.kind)) return false;
    if (interaction || action.kind === 'socialize') {
      const inmate = action.person && inmates.get(action.person);
      if (!inmate || inmate.admitted > action.year || (inmate.deceased ?? inmate.release) <= action.year) return false;
    } else if (action.person !== undefined) return false;
    const count = (annual.get(action.year) ?? 0) + 1;
    const key = `${action.year}:${action.kind}`;
    const repetitions = (perAction.get(key) ?? 0) + 1;
    const tracked = index >= (entry.trackedActivitiesFrom ?? Infinity);
    const group = prisonActivityGroup(action.kind);
    const groupKey = `${action.year}:${group}`;
    const groupCount = (perGroup.get(groupKey) ?? 0) + 1;
    if (count > prisonActivityLimit || repetitions > 2 || tracked && groupCount > 2 ||
      action.course !== undefined && (!tracked || group !== 'study' || !entry.facility.programs.includes(action.course)) ||
      tracked && action.kind === 'study' && action.course === undefined) return false;
    annual.set(action.year, count);
    perAction.set(key, repetitions);
    perGroup.set(groupKey, groupCount);
    year = action.year;
  }
  year = entry.admitted;
  const visitCounts = new Map<number, number>();
  const visited = new Set<string>();
  for (const visit of entry.visits) {
    if (!object(visit) || !integer(visit.year, year, maxActionYear) || typeof visit.person !== 'string' || !visit.person ||
      visit.person === 'self' || inmates.has(visit.person) || !visitMethods.includes(visit.method) ||
      !['supportive', 'declined', 'awkward'].includes(visit.outcome)) return false;
    const key = `${visit.year}:${visit.person}:${visit.method}`;
    const count = (visitCounts.get(visit.year) ?? 0) + 1;
    if (visited.has(key) || count > prisonVisitLimit) return false;
    visited.add(key);
    visitCounts.set(visit.year, count);
    year = visit.year;
  }
  year = entry.admitted;
  for (const event of entry.discipline) {
    if (!object(event) || !integer(event.year, year + 1, entry.processed) ||
      !['disagreement', 'adjustment'].includes(event.reason)) return false;
    year = event.year;
  }
  let nextReview = entry.admitted + terms.paroleAfter;
  for (const [index, review] of entry.reviews.entries()) {
    if (!object(review) || !integer(review.year, nextReview, Math.min(maxActionYear, entry.admitted + terms.years - 1)) ||
      !['approved', 'denied', 'deferred'].includes(review.outcome) || typeof review.reason !== 'string' || !review.reason ||
      entry.discipline.some(({ year }) => year === review.year)) return false;
    if (review.outcome === 'approved' && (entry.exit?.reason !== 'parole' || entry.exit.year !== review.year ||
      index !== entry.reviews.length - 1)) return false;
    nextReview = review.year + (review.outcome === 'deferred' ? 2 : 1);
  }
  return entry.exit?.reason !== 'parole' || entry.reviews.at(-1)?.outcome === 'approved';
}

function validWorkAndCourses(entry: PrisonRecord, receipts: Map<string, PrisonReceipt>) {
  const { admitted, processed, facility, job, course } = entry;
  if (!Array.isArray(entry.work) || !Array.isArray(entry.courses)) return false;
  if (entry.lastAssignment !== undefined && (!integer(entry.lastAssignment, admitted, processed) ||
    job !== undefined && job.since !== entry.lastAssignment)) return false;
  if (job !== undefined && (!object(job) || !facility.jobs.includes(job.id) || !integer(job.since, admitted, processed) ||
    !integer(job.pay, 1, 10000))) return false;
  let previous = admitted;
  for (const work of entry.work) {
    if (!object(work) || !integer(work.year, previous + 1, processed) || !facility.jobs.includes(work.id) ||
      !integer(work.amount, 0, 10000)) return false;
    receipts.set(`${entry.sentence}:${work.year - 1}`, work);
    previous = work.year;
  }
  const completed = new Set<string>();
  const assigned = new Set<number>();
  const trackedFrom = entry.trackedActivitiesFrom ?? entry.activities.length;
  function validStudy(id: PrisonRecord['courses'][number]['id'], since: number, end: number, units: number, legacyUnits?: number) {
    const matching = entry.activities.flatMap((activity, index) =>
      activity.course === id && activity.year >= since && activity.year <= end ? [index] : []);
    if (legacyUnits === undefined) return !matching.length && entry.activities.slice(0, trackedFrom)
      .filter(({ year, kind }) => year >= since && year <= end && prisonActivityGroup(kind) === 'study').length >= units;
    if (!integer(legacyUnits, 0, Math.min(units, prisonPrograms[id].units - 1)) ||
      matching.length + legacyUnits !== units || matching.some((index) => assigned.has(index))) return false;
    for (const index of matching) assigned.add(index);
    return true;
  }
  previous = admitted;
  for (const program of entry.courses) {
    if (!object(program) || !facility.programs.includes(program.id) || completed.has(program.id) ||
      !integer(program.since, previous, processed) || !integer(program.completed, program.since, processed) ||
      !validStudy(program.id, program.since, program.completed, prisonPrograms[program.id].units, program.legacyUnits)) return false;
    completed.add(program.id);
    previous = program.completed;
  }
  if (course !== undefined && (!object(course) || !facility.programs.includes(course.id) || completed.has(course.id) ||
    !integer(course.since, previous, processed) || !integer(course.units, 0, prisonPrograms[course.id].units - 1) ||
    course.legacyUnits !== undefined && !validStudy(course.id, course.since, processed, course.units, course.legacyUnits))) return false;
  return entry.activities.every((activity, index) => activity.course === undefined || assigned.has(index));
}

export function validatePrison(life: Life, savedPerson: SavedPerson) {
  const prison = life.prison === undefined ? { records: [] } : life.prison;
  const cases = (life.justice?.cases ?? []).filter(({ result }) => result?.custody);
  if (!object(prison) || !Array.isArray(prison.records) || prison.records.length !== cases.length) return false;
  const receipts = new Map<string, PrisonReceipt>();
  const incidents = new Map(life.justice?.incidents.map((incident) => [incident.id, incident]));
  let previous: PrisonRecord | undefined;
  for (const [index, entry] of prison.records.entries()) {
    const legalCase = cases[index]!;
    const terms = legalCase.result!.custody!;
    const incident = incidents.get(legalCase.incident);
    if (!object(entry) || !object(entry.facility) || !incident || entry.sentence !== terms.id || entry.caseId !== legalCase.id ||
      entry.admitted !== legalCase.result!.year || (previous && (!previous.exit || entry.admitted < previous.exit.year))) return false;
    const f = entry.facility;
    if (!isCity(f.city) || f.city !== incident.city || countryOf(f.city) !== f.country || f.country !== incident.country ||
      f.security !== (terms.years >= 7 ? 'Enhanced' : 'Standard') || f.id !== facilityId(f.city, f.security) ||
      typeof f.name !== 'string' || !f.name || !integer(f.conditions, 0, 100) ||
      !Array.isArray(f.programs) || !f.programs.length || !unique(f.programs) || !f.programs.every((id) => Object.hasOwn(prisonPrograms, id)) ||
      !Array.isArray(f.jobs) || !f.jobs.length || !unique(f.jobs) || !f.jobs.every((id) => Object.hasOwn(prisonJobs, id))) return false;
    if (!validProgress(life, entry, terms) || !validRoster(entry, savedPerson) || !validActions(entry, terms) ||
      !validWorkAndCourses(entry, receipts) || !object(entry.childCare) || !object(entry.petCare) ||
      Object.entries(entry.childCare).some(([id, guardian]) => !Object.hasOwn(life.social.children, id) || typeof guardian !== 'string' || !guardian) ||
      Object.entries(entry.petCare).some(([id, carer]) => !life.pets?.records.some((pet) => pet.id === id) || typeof carer !== 'string' || !carer)) return false;
    previous = entry;
  }
  for (const transaction of life.transactions) {
    const { detail, category } = transaction;
    if (category !== 'prison-work' && detail?.kind !== 'prison-work') continue;
    if (category !== 'prison-work' || detail?.kind !== 'prison-work' || transaction.incomeSources !== undefined ||
      typeof detail.sentence !== 'string' || !integer(detail.elapsed, life.character.birthYear, life.year - 1)) return false;
    const key = `${detail.sentence}:${detail.elapsed}`;
    const receipt = receipts.get(key);
    if (!receipt || receipt.year !== transaction.year || receipt.id !== detail.assignment || receipt.amount !== transaction.amount) return false;
    receipts.delete(key);
  }
  if (receipts.size) return false;
  life.prison = prison;
  return true;
}
