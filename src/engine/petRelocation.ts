import { countryOf } from '../data/geography.ts';
import type { City } from '../data/geography.ts';
import { petImportPolicy } from '../data/nationalPolicies.ts';
import { isDomesticSpecies, petBreedFor, petSpecies } from '../data/petBreeds.ts';
import { record } from './journal.ts';
import { petHealthLimits, petHealthStatus, preventiveUntil } from './petCare.ts';
import { familyPets, householdOwnerIds, movePet, petCity, petOwner, petRecords, petSpaceIssue, replacePet } from './petOwnership.ts';
import { localExpense } from './pricing.ts';
import type { Life } from './types.ts';
import type { WorldState } from './worldTypes.ts';

export function emigrationPetQuote(life: Life, city: City, world: WorldState, residence: string, members: string[], imports?: string[], road = false) {
  const household = householdOwnerIds(life);
  const movingOwners = new Set(['self', ...members]);
  const candidates = petRecords(life).filter((pet) => pet.status === 'owned' && isDomesticSpecies(pet.species) &&
    petCity(pet) === life.character.city && movingOwners.has(petOwner(pet)));
  const policy = petImportPolicy(countryOf(city));
  const items = candidates.map((pet) => {
    const breed = petBreedFor(pet.breedId)!;
    const transport = Math.max(1, localExpense(world, city, (road ? 1900 : 4300) + (breed.size === 'Large' ? 1500 : 0)));
    const documents = Math.max(1, localExpense(world, city, policy.documentation));
    const localCare = household.has(petOwner(pet));
    const cleared = pet.ownership.medical.some((visit) => visit.service === 'checkup' && visit.year >= life.year - 1 && visit.city === petCity(pet));
    const issue = pet.health < petHealthLimits.travel || petHealthStatus(pet) === 'Serious' ?
      `${pet.name} needs to recover before traveling internationally.` : localCare && !cleared ? `Get a recent checkup for ${pet.name} before moving.` :
        localCare && petSpecies[pet.species].preventiveEligible && policy.preventive && (preventiveUntil(pet) ?? 0) <= life.year ?
          `${pet.name} needs current preventive care for this destination.` : null;
    return { pet, owner: petOwner(pet), transport, documents, cost: transport + documents, issue };
  });
  const selection = imports ?? items.map(({ pet }) => pet.id);
  const selected = items.filter(({ pet }) => selection.includes(pet.id));
  const incoming = petRecords(life).filter((pet) => pet.status === 'owned' && petCity(pet) === city && movingOwners.has(petOwner(pet)));
  const housing = petSpaceIssue(life, [...selected.map(({ pet }) => pet), ...incoming], residence);
  const issue = selected.length !== selection.length ? 'A selected pet cannot move on this application.' :
    selected.length !== items.length ? 'Bring each pet whose owner is moving, or arrange a transfer or rehoming first.' :
      selected.find((item) => item.issue)?.issue ?? (housing ?
        `${housing} For an international move, use suitable housing or arrange care with an eligible owner before moving.` : null);
  return { items, selected, issue, total: selected.reduce((cost, item) => cost + item.cost, 0) };
}

export function movePetsInternationally(life: Life, quote: ReturnType<typeof emigrationPetQuote>, city: City, application: string) {
  for (const { pet } of quote.selected) replacePet(life, movePet(life, pet, city, application));
  if (quote.selected.length) record(life, 'family', `${quote.selected.map(({ pet }) => pet.name).join(', ')} moved with our household to ${city}.`);
}

export function recordPetsStaying(life: Life, before: ReturnType<typeof familyPets>, movedOwners: readonly string[], origin: City) {
  const staying = before.filter((pet) => !movedOwners.includes(petOwner(pet)));
  if (staying.length) record(life, 'family', `${staying.map(({ name }) => name).join(', ')} stayed in ${origin} with their owner.`);
}
