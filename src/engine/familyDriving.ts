import { countries, countryOf } from '../data/geography.ts';
import { assetById } from '../data/shops.ts';
import { recordNotice } from './eventNotices.ts';
import { clamp } from './journal.ts';
import { activeNpcCustody } from './legalStatus.ts';
import { isHospitalized, medicalMobilityIssue } from './medicalFunction.ts';
import { remember } from './npcs.ts';
import { activePrison } from './prisonState.ts';
import { independentDrivingAge, ownedAssets } from './property.ts';
import { findContact } from './school.ts';
import { pickStory } from './stories.ts';
import type { Action, Life } from './types.ts';

type DrivingAction = Extract<Action, { type: 'family-driving' }>;

function drivingContext(life: Life, action: DrivingAction) {
  const asset = ownedAssets(life).find(({ ownershipId }) => ownershipId === action.asset);
  const listing = asset && assetById.get(asset.id);
  const child = findContact(life, action.person);
  return { asset, listing, child, record: life.social.children[action.person] };
}

export function drivingIssue(life: Life, action: DrivingAction, fromNotice = false) {
  if (life.character.causeOfDeath) return 'This life has already ended.';
  if (life.pending) return 'Resolve the current life event first.';
  if (activePrison(life)) return 'Unavailable during incarceration.';
  if (isHospitalized(life)) return 'Unavailable while hospitalized.';
  if (life.travel?.active) return 'Your vehicle is not with you while traveling.';
  const { asset, listing, child, record } = drivingContext(life, action);
  if (!child?.alive || !record || child.age < 15) return 'Available to your children from age 15.';
  if (activeNpcCustody(life, child.id)) return 'They are currently unavailable.';
  if (!asset || !listing || listing.kind === 'houses') return 'Choose an owned vehicle.';
  if (listing.trackOnly) return 'Track-only vehicles cannot be used for everyday lessons or lending.';
  if (asset.city !== life.character.city || child.city !== life.character.city) return 'You, your child, and the vehicle need to be in the same city.';
  if (asset.needsRepair) return 'Repair the vehicle first.';
  if (asset.condition < 35 || (asset.reliability ?? 0) < 35) return 'Service or repair the vehicle first.';
  const motorcycle = listing.kind === 'motorcycles';
  const trained = record.driving?.includes(listing.kind);
  const childMedical = medicalMobilityIssue(life, motorcycle ? 8 : 6, child.id);
  if (action.mode === 'teach') {
    if (trained) return motorcycle ? 'They already learned to ride a motorcycle.' : 'They already learned to drive this type of vehicle.';
    if (life.character.attributes.health < 20) return 'You are not well enough to supervise a lesson right now.';
    if (medicalMobilityIssue(life, motorcycle ? 6 : 4)) return 'Your current medical condition prevents you from supervising a lesson right now.';
    if (childMedical) return `${child.name} cannot take a ${motorcycle ? 'riding' : 'driving'} lesson due to their current medical condition.`;
    if (!fromNotice && life.notices.some(({ details }) => details?.kind === 'driving-lesson' && details.person === action.person)) {
      return motorcycle ? 'A riding lesson is already waiting for your answer.' : 'A driving lesson is already waiting for your answer.';
    }
  } else {
    if (!trained) return motorcycle ? 'Teach them to ride a motorcycle first.' : 'Teach them to drive this type of vehicle first.';
    if (childMedical) return `${child.name} cannot ${motorcycle ? 'ride' : 'drive'} safely due to their current medical condition.`;
    const minAge = independentDrivingAge(life, listing.kind);
    if (child.age < minAge) {
      const country = countries[countryOf(life.character.city)].name;
      return motorcycle
        ? `Independent motorcycle riding is available from age ${minAge} in ${country}.`
        : `Independent driving is available from age ${minAge} in ${country}.`;
    }
  }
  return null;
}

function offerLesson(life: Life, action: DrivingAction) {
  const child = findContact(life, action.person)!;
  const { listing } = drivingContext(life, action);
  const motorcycle = listing?.kind === 'motorcycles';
  const notice = recordNotice(
    life,
    'family',
    motorcycle ? 'Riding Lesson' : 'Driving Lesson',
    motorcycle
      ? `${child.name} asked if I could teach them how to ride my ${listing!.name}.`
      : `${child.name} asked if I could teach them how to drive my ${listing!.name}.`,
  );
  notice.details = { kind: 'driving-lesson', person: action.person, asset: action.asset };
}

export function offerFirstDrivingLessons(life: Life) {
  const vehicles = ownedAssets(life).filter(({ id, reliability }) => reliability !== null && !assetById.get(id)?.trackOnly);
  for (const child of life.social.people) {
    if (child.age !== 15 || !child.alive || !life.social.children[child.id]) continue;
    const action = vehicles.map(({ ownershipId }) => ({ type: 'family-driving', mode: 'teach', person: child.id, asset: ownershipId }) as const)
      .find((item) => !drivingIssue(life, item));
    if (action) offerLesson(life, action);
  }
}

export function applyFamilyDriving(life: Life, action: DrivingAction, fromNotice = false) {
  const issue = drivingIssue(life, action, fromNotice);
  if (issue) return issue;
  const { asset, listing, child, record } = drivingContext(life, action);
  if (!asset || !listing || listing.kind === 'houses' || !child || !record) return 'This vehicle or driver is unavailable.';
  const motorcycle = listing.kind === 'motorcycles';
  if (action.mode === 'teach' && !fromNotice) {
    offerLesson(life, action);
    return null;
  }
  if (action.mode === 'teach') {
    record.driving = [...(record.driving ?? []), listing.kind];
    child.bond.trust = clamp(child.bond.trust + 4);
    const story = motorcycle
      ? `I took ${child.name} to a quiet practice area on my ${listing.name}. By the end of the lesson, they felt confident riding it.`
      : `I took ${child.name} to a practice area in my ${listing.name}. By the end of the lesson, they felt confident driving it.`;
    remember(life, child, story);
    recordNotice(life, 'family', 'Lesson Complete', story);
  } else {
    const condition = clamp(asset.condition - 2);
    const history = [...asset.history, { year: life.year, action: 'borrow' as const, amount: 0, condition }].slice(-40);
    life.property.owned = life.property.owned.map((item) => item === asset ? { ...item, condition,
      reliability: clamp((asset.reliability ?? 0) - 1), history } : item);
    const story = motorcycle
      ? pickStory(life, `borrow:${child.id}`, [
        `${child.name} borrowed my ${listing.name} for an afternoon ride to visit a friend and brought it back before dinner.`,
        `I lent ${child.name} my ${listing.name} for a short ride across town. They returned it safely that evening.`,
        `${child.name} rode my ${listing.name} to run a few errands and handed me the keys when they got home.`,
      ])
      : pickStory(life, `borrow:${child.id}`, [
        `${child.name} borrowed my ${listing.name} to visit a friend and brought it back before dinner.`,
        `I lent ${child.name} my ${listing.name} for an afternoon outing. They returned it that evening.`,
        `${child.name} took my ${listing.name} to pick up a few things and handed me the keys when they got home.`,
      ]);
    remember(life, child, story);
    recordNotice(life, 'family', motorcycle ? 'Motorcycle Returned' : 'Vehicle Returned', story);
  }
  return null;
}
