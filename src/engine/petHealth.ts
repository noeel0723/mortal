import { petBreedFor } from '../data/petBreeds.ts';
import { petConditionHistoryLimit, petConditionIds, petConditions } from '../data/petConditions.ts';
import type { PetCondition } from '../data/petConditions.ts';
import { clamp, record } from './journal.ts';
import { npcRandom } from './npcs.ts';
import { activePetConditions, petAge, petLifeStage, preventiveUntil } from './petCare.ts';
import { petLocal } from './petOwnership.ts';
import type { Pet } from './petTypes.ts';
import type { Life } from './types.ts';

export function progressPetHealth(life: Life, pet: Pet, funded: number) {
  const random = npcRandom(life, `pet-health:${pet.id}`, life.year);
  const { nutrition, cleanliness, stimulation } = pet.care.needs;
  const breed = petBreedFor(pet.breedId)!;
  const senior = petLifeStage(life, pet) === 'Senior';
  const age = petAge(life, pet);
  const existing = activePetConditions(pet)[0];
  const vulnerable = (breed.tendencies.vulnerability - 40) / 800;
  const shortfall = Math.min(.10, pet.care.shortfallYears * .025);
  const oldAge = Math.max(0, age - pet.care.lifespan + 2);
  const risk = .033 + vulnerable + shortfall + (senior ? .035 : 0) +
    Math.max(0, 55 - nutrition) / 440 + Math.max(0, 50 - cleanliness) / 550 + Math.max(0, 55 - pet.health) / 650;
  let conditionDamage = 0;
  const tell = pet.ownership.known && (petLocal(life, pet) || pet.relationship >= 45);

  if (existing) {
    const condition = petConditions[existing.id];
    const support = (nutrition + cleanliness + pet.health) / 3;
    const progress = Math.max(-8, Math.round(condition.recovery + (support - 62) * .78 + 10 * funded - existing.severity * 7));
    const recovery = clamp(existing.recovery + progress);
    const severity = recovery >= 72 && existing.severity === 3 ? 2 : existing.severity;
    const updated: PetCondition = recovery === 100 ?
      { ...existing, status: 'recovered', severity, recovery, resolvedYear: life.year } : { ...existing, severity, recovery };
    pet.care.conditions = pet.care.conditions.map((item) => item === existing ? updated : item);
    if (updated.status === 'recovered') {
      if (tell) record(life, 'family', `${pet.name} recovered from ${condition.label.toLowerCase()} over the year.`);
    } else {
      conditionDamage = Math.max(1, condition.damage * updated.severity - Math.floor(recovery / 18));
    }
  } else if (random.next() < risk) {
    const candidates = petConditionIds.filter((id) =>
      petConditions[id].species.includes(pet.species) && (petConditions[id].risk !== 'senior' || senior));
    const weights = candidates.map((id) => {
      switch (petConditions[id].risk) {
        case 'nutrition': return 2 + Math.max(0, 68 - nutrition) / 7;
        case 'hygiene': return 2 + Math.max(0, 65 - cleanliness) / 8 + (id === 'skin-irritation' ? breed.tendencies.grooming / 70 : 0);
        case 'age': return 2 + (senior ? 3 : 0);
        case 'exercise': return 2 + Math.max(0, stimulation - 65) / 20;
        case 'senior': return 2 + oldAge;
      }
    });
    let choice = random.next() * weights.reduce((total, weight) => total + weight, 0);
    const selected = candidates.find((_, index) => (choice -= weights[index]!) < 0) ?? candidates[0]!;
    const prevented = selected === 'digestive-upset' && (preventiveUntil(pet) ?? 0) > life.year - 1 && random.next() < .55;
    if (!prevented) {
      const roll = random.next();
      const severity = roll < (pet.health < 42 || oldAge > 3 ? .15 : .025) ? 3 : roll < .29 ? 2 : 1;
      pet.care.conditions = [...pet.care.conditions, {
        id: selected, onsetYear: life.year, severity, recovery: 0, status: 'active' as const,
      }].slice(-petConditionHistoryLimit);
      conditionDamage = petConditions[selected].damage * severity;
      if (tell) record(life, 'family', `${pet.name} developed ${petConditions[selected].label.toLowerCase()}. ` +
        (severity === 3 ? 'Gentle care and rest were needed.' : 'The condition needed some time and attention.'));
    }
  }

  const careBenefit = Math.round((nutrition + cleanliness - 112) / 12);
  const ageLoss = senior ? 1 + Math.round(oldAge * 1.45) : 0;
  pet.health = clamp(pet.health + careBenefit - conditionDamage - ageLoss - Math.min(7, pet.care.shortfallYears * 2));
}
