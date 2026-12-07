import { isExoticSpecies, petBreedFor, petSpecies } from '../data/petBreeds.ts';
import type { PetSpecies } from '../data/petBreeds.ts';
import { petConditionHistoryLimit, petConditionIds, petConditions } from '../data/petConditions.ts';
import { clamp, record } from './journal.ts';
import { npcRandom } from './npcs.ts';
import { petAge, petCareBalance, petConditionProgress, petConditionSeverity, petLifeStage, preventiveUntil, primaryPetCondition } from './petCare.ts';
import { petLocal } from './petOwnership.ts';
import type { Pet } from './petTypes.ts';
import type { Life } from './types.ts';

export function progressPetHealth(life: Life, pet: Pet, funded: number) {
  if (pet.health === 0) return;
  const random = npcRandom(life, `pet-health:${pet.id}`, life.year);
  const { nutrition, cleanliness, stimulation } = pet.care.needs;
  const breed = petBreedFor(pet.breedId)!;
  const senior = petLifeStage(life, pet) === 'Senior';
  const age = petAge(life, pet);
  const existing = primaryPetCondition(pet);
  const vulnerable = (breed.tendencies.vulnerability - 40) / 800;
  const neglectYears = Math.max(0, pet.care.shortfallYears - petCareBalance.persistentShortfall + 1);
  const shortfall = Math.min(.11, neglectYears * .025);
  const oldAge = Math.max(0, age - pet.care.lifespan + 2);
  const lowCare = Math.max(0, 57 - nutrition, 52 - cleanliness) / 450;
  const exoticManaged = isExoticSpecies(pet.species) && funded >= petCareBalance.shortfallThreshold;
  const risk = (.035 + vulnerable + (senior ? .032 : 0) + Math.max(shortfall, lowCare) + Math.max(0, 55 - pet.health) / 840) *
    (exoticManaged ? .55 : 1);
  let conditionDamage = 0;
  const tell = pet.ownership.known && (petLocal(life, pet) || pet.relationship >= 45);

  if (existing) {
    const condition = petConditions[existing.id];
    const support = (nutrition + cleanliness + pet.health) / 3;
    const progress = Math.round(condition.recovery + (support - 68) * .70 + 8 * funded - petConditionSeverity(existing) * 9 + (exoticManaged ? 28 : 0));
    const updated = petConditionProgress(life, pet, existing, progress);
    pet.care.conditions = pet.care.conditions.map((item) => item === existing ? updated : item);
    if (updated.status === 'recovered') {
      if (tell) record(life, 'family', `${pet.name} recovered from ${condition.label.toLowerCase()} over the year.`);
    } else {
      conditionDamage = Math.max(0, Math.round(condition.damage * updated.severity * (1 - updated.recovery / 112)));
    }
  } else if (random.next() < risk) {
    const candidates = petConditionIds.filter((id) =>
      (petConditions[id].species as readonly PetSpecies[]).includes(pet.species) && (petConditions[id].risk !== 'senior' || senior));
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
    const prevented = petSpecies[pet.species].preventiveEligible && selected === 'digestive-upset' &&
      (preventiveUntil(pet) ?? 0) > life.year - 1 && random.next() < .55;
    if (!prevented) {
      const roll = random.next();
      const severity = roll < (pet.health < 42 || oldAge > 3 ? .12 : .014) ? 3 : roll < .26 ? 2 : 1;
      pet.care.conditions = [...pet.care.conditions, {
        id: selected, onsetYear: life.year, severity, recovery: 0, status: 'active' as const,
      }].slice(-petConditionHistoryLimit);
      conditionDamage = Math.round(petConditions[selected].damage * severity * .8);
      if (tell) record(life, 'family', `${pet.name} developed ${petConditions[selected].label.toLowerCase()}. ` +
        (severity === 3 ? 'Gentle care and rest were needed.' : 'The condition needed some time and attention.'));
    }
  }

  const careBenefit = Math.round((nutrition + cleanliness - 118) / 13);
  const ageLoss = senior ? 1 + Math.round(oldAge * 1.22) : 0;
  pet.health = clamp(pet.health + Math.max(-16, careBenefit - conditionDamage - ageLoss));
}
