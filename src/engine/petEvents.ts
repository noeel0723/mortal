import { isDomesticSpecies } from '../data/petBreeds.ts';
import { clamp, record } from './journal.ts';
import { npcRandom } from './npcs.ts';
import { petHealthStatus, petLifeStage } from './petCare.ts';
import { householdPets, introducePet, petCanMeet, petOwner, petOwnerName, petRecords, replacePet } from './petOwnership.ts';
import { petInteractionAllowed } from './petTypes.ts';
import type { Pet } from './petTypes.ts';
import type { Life } from './types.ts';

const petEvents = [
  { id: 'comfort', test: (life: Life, pet: Pet) => pet.relationship >= 45 && life.character.attributes.stress >= 35,
    story: (pet: Pet) => `${pet.name} stayed beside me after a difficult day. I felt a little calmer.`, effects: { stress: -2 }, bond: 2 },
  { id: 'routine', test: (_: Life, pet: Pet) => pet.health >= 55 && pet.happiness >= 65,
    story: (pet: Pet) => `${pet.name} started waiting for me in the same spot each morning.`, effects: { happiness: 1 }, bond: 2 },
  { id: 'extra-grooming', test: (_: Life, pet: Pet) => petInteractionAllowed(pet.species, 'groom') && pet.care.needs.cleanliness < 62 && pet.health >= 35,
    story: (pet: Pet) => `We noticed ${pet.name} needed extra grooming and spent some time on coat care.`, effects: {}, bond: 1 },
  { id: 'family-outing', test: (life: Life, pet: Pet) => life.character.age >= 6 && pet.health >= 70 && pet.species === 'dog',
    story: (pet: Pet) => `${pet.name} joined a family outing and spent most of it exploring new smells.`, effects: { happiness: 1 }, bond: 3 },
  { id: 'shared-routine', test: (life: Life, pet: Pet) => life.character.age >= 6 && petOwner(pet) !== 'self' && pet.care.needs.attention <= 68,
    story: (pet: Pet) => `We made time for ${pet.name} together. I took an extra turn keeping our pet company.`, effects: {}, bond: 2 },
  { id: 'child-returns', test: (life: Life, pet: Pet) => life.character.age >= 6 && life.character.age < 13 &&
      ['primary', 'secondary'].some((level) => level === life.academic.enrollment?.level) && pet.relationship >= 40,
    story: (pet: Pet) => `When I came home from school, ${pet.name} was waiting in our usual spot. I sat down for a while before starting my homework.`,
    effects: { happiness: 1 }, bond: 2 },
  { id: 'cat-affection', test: (_: Life, pet: Pet) => pet.species === 'cat' && pet.relationship >= 62 && pet.personality.includes('Independent'),
    story: (pet: Pet) => `${pet.name} usually keeps some space, but climbed onto the seat beside me and settled in for the evening.`, effects: { stress: -1 }, bond: 2 },
  { id: 'slow-evening', test: (life: Life, pet: Pet) => petLifeStage(life, pet) === 'Senior' && pet.relationship >= 55,
    story: (pet: Pet) => `${pet.name} took longer to settle into bed. I brought the blanket closer and stayed nearby.`, effects: {}, bond: 1 },
  { id: 'learned-cue', test: (_: Life, pet: Pet) => pet.relationship >= 48 && Object.values(pet.care.training).includes(100),
    story: (pet: Pet) => `${pet.name} remembered one of the cues we had practiced, even though we hadn’t started a training session.`, effects: { happiness: 1 }, bond: 1 },
  { id: 'child-familiarity', test: (life: Life, pet: Pet) => life.character.age <= 5 && petOwner(pet) !== 'self',
    story: (pet: Pet) => `My family told me that ${pet.name} often rested nearby while they looked after me.`, effects: {}, bond: 2 },
] as const;

export function offerPetEvent(life: Life) {
  if (life.character.causeOfDeath || life.pending || life.travel?.active || (life.year + life.seed) % 2 !== 0) return;
  const random = npcRandom(life, 'pet-world-event', life.year);
  if (random.next() >= .30) return;
  const introductions = petRecords(life).filter((pet) => petCanMeet(life, pet));
  const local = householdPets(life).filter((pet) => isDomesticSpecies(pet.species) && pet.ownership.known && !['Critical', 'Serious'].includes(petHealthStatus(pet)));
  if (introductions.length && (!local.length || random.next() < .35)) {
    const pet = introductions[random.integer(0, introductions.length - 1)]!;
    replacePet(life, introducePet(life, pet, 20));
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
