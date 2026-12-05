import { petBreedFor } from '../data/petBreeds.ts';
import { money } from '../i18n/en.ts';
import { clamp, postTransaction, record } from './journal.ts';
import { npcRandom } from './npcs.ts';
import { activePetConditions, petAge, petKind, petLifeStage, petPronoun } from './petCare.ts';
import { progressPetHealth } from './petHealth.ts';
import { petAnnualCare } from './petMarket.ts';
import type { Pet } from './petTypes.ts';
import type { Life } from './types.ts';

function progressNeeds(life: Life, pet: Pet, funded: number) {
  const needs = pet.care.needs;
  const grooming = petBreedFor(pet.breedId)!.tendencies.grooming;
  const digestive = activePetConditions(pet).some(({ id }) => id === 'digestive-upset');
  const irritation = activePetConditions(pet).some(({ id }) => id === 'skin-irritation');
  // Funded routine care provides a floor. Manual sessions can leave a pet above it.
  function maintain(value: number, loss: number, floor: number) {
    return clamp(Math.round(Math.max(floor, value - loss)));
  }
  needs.nutrition = maintain(needs.nutrition, 10 + 16 * (1 - funded) + (digestive ? 5 : 0), 22 + 54 * funded - (digestive ? 4 : 0));
  needs.cleanliness = maintain(needs.cleanliness, 9 + grooming / 7 + 12 * (1 - funded) + (irritation ? 5 : 0),
    26 + 44 * funded - grooming / 10);
  needs.stimulation = maintain(needs.stimulation, 11 + (pet.energy + pet.intelligence) / 17, 34 + 23 * funded - pet.energy / 18);
  needs.attention = maintain(needs.attention, 18 - pet.independence / 12, 44 + 12 * funded + pet.independence / 22);
  const comfort = (needs.nutrition + needs.cleanliness + needs.stimulation + needs.attention) / 4;
  const ill = activePetConditions(pet).some(({ severity }) => severity >= 2);
  const senior = petLifeStage(life, pet) === 'Senior';
  pet.happiness = clamp(Math.round(pet.happiness + (comfort - 56) / 6 - (ill ? 4 : 0) - (senior && pet.health < 55 ? 2 : 0)));
  const consistent = comfort >= 59 && needs.attention >= 59;
  const neglect = comfort < 43 || needs.nutrition < 32 || pet.care.shortfallYears >= 3;
  const bondChange = neglect ? -Math.min(7, 2 + pet.care.shortfallYears) : consistent && pet.relationship < 85 ?
    (pet.personality.includes('Affectionate') && needs.attention > 76 ? 3 : 1) : 0;
  pet.relationship = clamp(pet.relationship + bondChange);
}

function applyPetMortality(life: Life, pet: Pet): Pet {
  const age = petAge(life, pet);
  const agePressure = Math.max(0, age - pet.care.lifespan + 3);
  const severelyIll = activePetConditions(pet).some(({ severity }) => severity === 3);
  const ageRisk = agePressure * agePressure / 155;
  const healthRisk = Math.max(0, 50 - pet.health) / 250 + (severelyIll ? .07 : 0) + Math.min(.12, pet.care.shortfallYears * .018);
  const random = npcRandom(life, `pet-mortality:${pet.id}`, life.year);
  if (pet.health > 0 && random.next() >= Math.min(.98, .001 + ageRisk + healthRisk)) return pet;
  const cause = severelyIll ? 'Health complications' : agePressure >= 3 ? 'Old age' :
    pet.health >= 50 ? 'Health complications' : 'Declining health';
  const pronoun = petPronoun(pet);
  const capitalized = pronoun === 'she' ? 'She' : 'He';
  const years = life.year - pet.acquisition.year;
  const memory = pet.relationship >= 70 ? (years >= 3 ?
    ` ${capitalized} had been by my side for ${years} years.` : ` I’ll miss the time we had together.`) : '';
  const ageText = age === 1 ? 'one year old' : `${age} years old`;
  const reason = cause === 'Old age' ? 'from old age' : cause === 'Health complications' ?
    'after health complications' : 'after a decline in health';
  const text = random.pick([
    `My ${petKind(pet)} ${pet.name} passed away ${reason}. ${capitalized} was ${ageText}.`,
    `I lost ${pet.name} ${reason}. ${capitalized} was ${ageText}.`,
  ]);
  record(life, 'family', text + memory, { happiness: pet.relationship >= 70 ? -4 : -2, stress: pet.relationship >= 70 ? 2 : 0 });
  return { ...pet, status: 'deceased', ending: { year: life.year, age, cause } };
}

// Settle the year just elapsed, while the current world still holds its prices.
// The normal finance pipeline has already paid taxes, essentials and loan instalments.
export function advancePets(life: Life) {
  const existing = life.pets?.records ?? [];
  const careYear = life.year - 1;
  const city = life.character.city;
  const charges = existing.filter((pet) => pet.status === 'owned' && pet.care.startedYear <= careYear && pet.care.lastYear < careYear)
    .map((pet) => ({ pet, due: petAnnualCare(life, petBreedFor(pet.breedId)!), paid: 0, remainder: 0n }));
  if (!charges.length) return;
  const total = charges.reduce((sum, { due }) => sum + BigInt(due), 0n);
  const budget = total < BigInt(life.character.bank) ? total : BigInt(life.character.bank);

  let remainder = Number(budget);
  for (const charge of charges) {
    const share = BigInt(charge.due) * budget;
    charge.paid = Number(share / total);
    charge.remainder = share % total;
    remainder -= charge.paid;
  }
  // Largest-remainder allocation keeps costs proportional, including the last few cents.
  charges.sort((a, b) => a.remainder === b.remainder ? (a.pet.id < b.pet.id ? -1 : 1) : a.remainder > b.remainder ? -1 : 1);
  for (const charge of charges.slice(0, remainder)) charge.paid += 1;

  const updated = new Map<string, Pet>();
  let charged = 0;
  for (const { pet, due, paid } of charges) {
    const debit = -postTransaction(life, `${pet.name} · pet care for ${careYear}`, -paid, 'pets',
      { kind: 'pet', ref: pet.id, purpose: 'annual-care', careYear, due, city });
    charged += debit;
    const funded = debit / due;
    const current: Pet = { ...pet, care: { ...pet.care, needs: { ...pet.care.needs }, sessions: {}, lastYear: careYear,
      shortfallYears: funded < .75 ? pet.care.shortfallYears + 1 : Math.max(0, pet.care.shortfallYears - 1) } };
    progressNeeds(life, current, funded);
    progressPetHealth(life, current, funded);
    updated.set(pet.id, applyPetMortality(life, current));
  }
  life.pets = { records: existing.map((pet) => updated.get(pet.id) ?? pet) };
  if (BigInt(charged) * 100n < total * 85n) {
    record(life, 'finance', `I could afford only ${money(charged)} of ${money(Number(total))} for pet care last year.`);
  }
}
