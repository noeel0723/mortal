import { currentSportsContract } from './sportsTypes.ts';
import { countryOf, isCity, residenceLocation } from '../data/geography.ts';
import { recordNotice } from './eventNotices.ts';
import { moveHousehold } from './household.ts';
import { localExpense } from './pricing.ts';
import { familyPets, ownedDomesticPets, petOwner, petSpaceIssue } from './petOwnership.ts';
import { recordPetsStaying } from './petRelocation.ts';
import { isHouse } from './property.ts';
import { findContact } from './school.ts';
import { record } from './journal.ts';
import { activeCaseIssue } from './justice.ts';
import type { City, Life } from './types.ts';

export const relocationQuote = (life: Life, city: City) => localExpense(life.world, city, 6200, true);

export function relocationIssue(life: Life, city: City, releasingContract?: number) {
  if (!isCity(city) || countryOf(city) !== countryOf(life.character.city)) return 'Choose a city in your current country.';
  if (life.character.causeOfDeath) return 'This life has ended.';
  if (life.pending) return 'Resolve the pending decision first.';
  const legalIssue = activeCaseIssue(life);
  if (legalIssue) return legalIssue;
  if (life.character.age < 18) return 'Relocation opens at age 18.';
  if (life.character.city === city) return 'You already live here.';
  if (life.academic.enrollment) return 'Finish or withdraw from your current program before moving.';
  if (life.career.current) return 'Resign from your current job before moving.';
  const sports = currentSportsContract(life);
  if (sports && sports.start !== releasingContract) return 'End your professional sports contract before moving.';
  if (life.usedActions.includes('relocate')) return 'You already relocated this year.';
  if (life.character.bank < relocationQuote(life, city)) return 'Your balance does not cover relocation.';
  return null;
}
export function relocate(life: Life, city: City) {
  const issue = relocationIssue(life, city);
  if (issue) return issue;
  const from = life.character.city;
  const petsAtHome = familyPets(life);
  const price = relocationQuote(life, city);
  const movedTogether = moveHousehold(life, city);
  life.property.owned = life.property.owned.map((asset) =>
    !asset.sale && !isHouse(asset) && asset.city === from ? { ...asset, city } : asset);
  Object.assign(life.character, residenceLocation(city));
  const movingPets = petsAtHome.filter((pet) => findContact(life, petOwner(pet))?.city === city);
  recordPetsStaying(life, petsAtHome, movingPets.map((pet) => petOwner(pet)), from);
  if (petSpaceIssue(life, [...ownedDomesticPets(life), ...movingPets], 'rent')) {
    record(life, 'family', 'Our pets came with us, but the rented home has no space for any more animals.');
  }
  if (life.lifestyle?.gym?.status === 'active') life.lifestyle.gym.status = 'suspended';
  life.property.residence = 'rent';
  life.usedActions.push('relocate');
  recordNotice(life, 'life', 'A New City', `I moved from ${from} to a rented home in ${city}.${movedTogether ? ' My family moved with me.' : ''}`,
    { bank: -price, happiness: 2, stress: 2 }, 'housing');
  return null;
}
