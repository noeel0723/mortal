import { clamp, record } from './journal.ts';
import { npcRandom } from './npcs.ts';
import { householdPets, petCanMeet, petOwner, petOwnerName, petRecords, replacePet } from './petOwnership.ts';
import type { Pet } from './petTypes.ts';
import type { Life } from './types.ts';

const petEvents = [
  { id: 'comfort', test: (life: Life, pet: Pet) => pet.relationship >= 45 && life.character.attributes.stress >= 35,
    story: (pet: Pet) => `${pet.name} stayed beside me after a difficult day. I felt a little calmer.`, effects: { stress: -2 }, bond: 2 },
  { id: 'routine', test: (_: Life, pet: Pet) => pet.health >= 55 && pet.happiness >= 65,
    story: (pet: Pet) => `${pet.name} started waiting for me in the same spot each morning.`, effects: { happiness: 1 }, bond: 2 },
  { id: 'extra-grooming', test: (_: Life, pet: Pet) => pet.care.needs.cleanliness < 62 && pet.health >= 35,
    story: (pet: Pet) => `We noticed ${pet.name} needed extra grooming and spent some time on coat care.`, effects: {}, bond: 1 },
  { id: 'family-outing', test: (life: Life, pet: Pet) => life.character.age >= 6 && pet.health >= 70 && pet.species === 'dog',
    story: (pet: Pet) => `${pet.name} joined a family outing and spent most of it exploring new smells.`, effects: { happiness: 1 }, bond: 3 },
  { id: 'shared-routine', test: (life: Life, pet: Pet) => life.character.age >= 6 && petOwner(pet) !== 'self' && pet.care.needs.attention <= 68,
    story: (pet: Pet) => `We made time for ${pet.name} together. I took an extra turn keeping our pet company.`, effects: {}, bond: 2 },
] as const;

export function offerPetEvent(life: Life) {
  if (life.character.causeOfDeath || life.pending || life.travel?.active || (life.year + life.seed) % 2 !== 0) return;
  const random = npcRandom(life, 'pet-world-event', life.year);
  if (random.next() >= .30) return;
  const introductions = petRecords(life).filter((pet) => petCanMeet(life, pet));
  const local = householdPets(life).filter((pet) => pet.ownership.known);
  if (introductions.length && (!local.length || random.next() < .35)) {
    const pet = introductions[random.integer(0, introductions.length - 1)]!;
    replacePet(life, { ...pet, relationship: 20, ownership: { ...pet.ownership, known: true } });
    record(life, 'family', `${petOwnerName(life, pet)} introduced me to ${pet.name}.`);
    return;
  }
  if (!local.length) return;
  const pet = local[random.integer(0, local.length - 1)]!;
  const eligible = petEvents.filter((event) => event.test(life, pet));
  if (!eligible.length) return;
  const event = eligible[random.integer(0, eligible.length - 1)]!;
  const need = event.id === 'extra-grooming' ? 'cleanliness' : event.id === 'shared-routine' ? 'attention' : undefined;
  const care = need ? { ...pet.care, needs: { ...pet.care.needs, [need]: clamp(pet.care.needs[need] + 7) } } : pet.care;
  replacePet(life, { ...pet, care, relationship: clamp(pet.relationship + event.bond) });
  record(life, 'family', event.story(pet), event.effects);
}
