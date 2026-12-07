import { isExoticSpecies, petBreedFor, petSpecies } from '../data/petBreeds.ts';
import { countryIdFor, countryOf } from '../data/geography.ts';
import type { CountryId } from '../data/geography.ts';
import { money } from '../i18n/en.ts';
import { clamp, postTransaction, record } from './journal.ts';
import { npcRandom } from './npcs.ts';
import { activePetConditions, petAge, petCareBalance, petConditionSeverity, petHealthLimits, petHealthStatus, petKind, petLifeStage, petPronoun } from './petCare.ts';
import { progressPetHealth } from './petHealth.ts';
import { petAnnualCare } from './petMarket.ts';
import { householdOwnerIds, petCity, petLocal, petOwner, petOwnerName, petRecords } from './petOwnership.ts';
import { activePrison } from './prisonState.ts';
import { autonomousPetCare } from './petVeterinary.ts';
import { regionalSnapshot } from './internationalWorld.ts';
import { caregiverAvailable } from './legalStatus.ts';
import { findContact } from './school.ts';
import type { Pet } from './petTypes.ts';
import type { Life } from './types.ts';
import type { WorldState } from './worldTypes.ts';

function progressNeeds(
  life: Life, pet: Pet, funded: number, shared: boolean, sameSpeciesCount: number, temporaryCare?: 'family' | 'boarding',
) {
  const needs = pet.care.needs;
  const spec = petSpecies[pet.species];
  const exotic = isExoticSpecies(pet.species);
  const grooming = petBreedFor(pet.breedId)!.tendencies.grooming;
  const digestive = activePetConditions(pet).some(({ id }) => id === 'digestive-upset');
  const irritation = activePetConditions(pet).some(({ id }) => id === 'skin-irritation');
  const { fundedFloor, persistentShortfall } = petCareBalance;
  const difficultYears = Math.max(0, pet.care.shortfallYears - persistentShortfall + 1);
  const uncovered = (1 - funded) * (difficultYears > 0 ? 1 : .55);
  // Funded annual care automatically sustains baseline needs; manual sessions give extra bonding and polish.
  function maintain(value: number, loss: number, floor: number) {
    return clamp(Math.round(Math.max(floor, value - loss)));
  }
  if (exotic) {
    const facilityFunded = funded >= petCareBalance.shortfallThreshold;
    needs.nutrition = maintain(needs.nutrition, facilityFunded ? 4 : 16, facilityFunded ? 84 : 45);
    needs.cleanliness = maintain(needs.cleanliness, facilityFunded ? 4 : 16, facilityFunded ? 84 : 45);
    needs.stimulation = maintain(needs.stimulation, facilityFunded ? 5 : 14, facilityFunded ? 78 : 48);
    needs.attention = maintain(needs.attention, facilityFunded ? 5 : 12, facilityFunded ? 76 : 48);
  } else {
    const socialBonus = spec.socialNeed === 'social' ? (sameSpeciesCount > 1 ? 4 : -3) :
      spec.socialNeed === 'solitary' && pet.breedId === 'syrian-hamster' ? 6 : 0;
    needs.nutrition = maintain(needs.nutrition, 8 + 15 * uncovered + (digestive ? 5 : 0), fundedFloor.nutrition - 52 * uncovered - (digestive ? 4 : 0));
    needs.cleanliness = maintain(needs.cleanliness, 7 + grooming / 9 + 12 * uncovered + (irritation ? 5 : 0),
      fundedFloor.cleanliness - 44 * uncovered - grooming / 14);
    const routine = temporaryCare === 'family' ? 7 : temporaryCare === 'boarding' ? -6 : 0;
    needs.stimulation = maintain(needs.stimulation, 8 + (pet.energy + pet.intelligence) / 24,
      fundedFloor.stimulation - 22 * uncovered - pet.energy / 30 + routine + (spec.socialNeed === 'social' && sameSpeciesCount > 1 ? 4 : 0));
    needs.attention = maintain(needs.attention, 10 - pet.independence / 16,
      fundedFloor.attention - 14 * uncovered + pet.independence / 30 + routine + socialBonus);
    if (temporaryCare === 'boarding') {
      needs.nutrition = Math.max(needs.nutrition, Math.round(35 + funded * 23));
      needs.cleanliness = Math.max(needs.cleanliness, Math.round(34 + funded * 21));
    }
  }
  const comfort = (needs.nutrition + needs.cleanliness + needs.stimulation + needs.attention) / 4;
  const ill = activePetConditions(pet).some((condition) => petConditionSeverity(condition) >= 2);
  const senior = petLifeStage(life, pet) === 'Senior';
  const target = 35 + comfort * .55;
  pet.happiness = clamp(Math.round(pet.happiness + (target - pet.happiness) / 7 - (ill ? 3 : 0) - (senior && pet.health < 55 ? 1 : 0)));
  if (!pet.ownership.known) return;
  if (!shared) {
    if ((life.year + pet.birthYear) % 3 === 0 && pet.relationship > 22 && !Object.values(pet.care.sessions).some(Boolean)) {
      pet.relationship -= 1;
    }
    return;
  }
  const neglect = difficultYears > 0 && (comfort < 49 || needs.nutrition < 46);
  const consistent = comfort >= 59 && needs.attention >= 59;
  const bondChange = neglect ? -Math.min(4, 1 + difficultYears) :
    life.character.age <= 5 && pet.relationship < 55 ? 2 :
      consistent && pet.relationship < 86 ? (pet.personality.includes('Affectionate') && needs.attention > 76 ? 2 : 1) : 0;
  pet.relationship = clamp(pet.relationship + bondChange);
}

function applyPetMortality(life: Life, pet: Pet, shared: boolean): Pet {
  const age = petAge(life, pet);
  const agePressure = Math.max(0, age - pet.care.lifespan + 2);
  const severelyIll = activePetConditions(pet).some((condition) => petConditionSeverity(condition) === 3);
  const ageRisk = agePressure * agePressure / 185;
  const healthRisk = Math.max(Math.max(0, petHealthLimits.serious - pet.health) / 165, severelyIll ? .036 : 0);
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
  if (pet.ownership.known && (shared || pet.relationship >= 40)) {
    const owner = petOwner(pet) === 'self' ? 'My' : `${petOwnerName(life, pet)}’s`;
    const text = random.pick([
      `${owner} ${petKind(pet)} ${pet.name} passed away ${reason}. ${capitalized} was ${ageText}.`,
      `I learned that ${pet.name} passed away ${reason}. ${capitalized} was ${ageText}.`,
    ]);
    record(life, 'family', text + memory, { happiness: pet.relationship >= 70 ? -4 : -2, stress: pet.relationship >= 70 ? 2 : 0 });
  }
  return { ...pet, health: 0, status: 'deceased', ending: { year: life.year, age, cause } };
}

// Settle the elapsed year using its economic snapshot, after both player and NPC finances.
export function advancePets(life: Life, world: WorldState, archived: Partial<Record<CountryId, WorldState>>) {
  const existing = petRecords(life);
  const careYear = life.year - 1;
  const members = householdOwnerIds(life);
  const groups = new Map<string, PetCharge[]>();
  for (const pet of existing) {
    if (pet.status !== 'owned' || pet.care.startedYear > careYear || pet.care.lastYear >= careYear) continue;
    const owner = petOwner(pet, careYear);
    const city = petCity(pet, careYear);
    const country = countryOf(city);
    const local = countryIdFor(world.country) === country ? world : archived[country] ?? regionalSnapshot(life.seed, country, careYear);
    const charges = groups.get(owner) ?? [];
    charges.push({ pet, city, due: petAnnualCare(life, petBreedFor(pet.breedId)!, city, local), paid: 0, remainder: 0n });
    groups.set(owner, charges);
  }
  if (!groups.size) return;
  const updated = new Map<string, Pet>();
  for (const [owner, charges] of groups) {
    const profile = life.social.profiles[owner];
    const budget = owner === 'self' ? life.character.bank : profile?.savings ?? 0;
    const total = allocateCare(charges, budget);
    let charged = 0;
    // Reserve routine upkeep for every pet before this payer can book treatment.
    for (const { pet, city, due, paid } of charges) {
      if (owner === 'self') postTransaction(life, `${pet.name} · pet care for ${careYear}`, -paid, 'pets',
        { kind: 'pet', ref: pet.id, purpose: 'annual-care', careYear, due, city });
      else if (profile) profile.savings -= paid;
      charged += paid;
    }
    const speciesCounts = new Map<string, number>();
    for (const { pet, city } of charges) {
      const key = `${pet.species}:${city}`;
      speciesCounts.set(key, (speciesCounts.get(key) ?? 0) + 1);
    }
    const caredFor = charges.map(({ pet, city, due, paid }) => {
      const funded = paid / due;
      const exotic = isExoticSpecies(pet.species);
      const current: Pet = { ...pet, care: { ...pet.care, needs: { ...pet.care.needs }, lastYear: careYear,
        shortfallYears: funded < petCareBalance.shortfallThreshold ? pet.care.shortfallYears + 1 : Math.max(0, pet.care.shortfallYears - 1) },
      ownership: owner === 'self' ? pet.ownership : { ...pet.ownership,
        npcCare: [...pet.ownership.npcCare, { year: careYear, owner, city, due, paid }] } };
      const playerCustody = owner === 'self' && life.prison?.records.find(({ admitted, exit }) =>
        admitted <= careYear && (!exit || exit.year > careYear));
      const npcCustody = owner !== 'self' && life.livingLaw?.npcCases.findLast(({ person, custody }) =>
        person === owner && custody && custody.admitted <= careYear && (!custody.exit || custody.exit.year > careYear))?.custody;
      const arrangement = playerCustody || npcCustody;
      const caregiver = arrangement ? findContact(life, arrangement.petCare?.[pet.id]) : undefined;
      const temporaryCare = arrangement && !exotic ? (caregiverAvailable(life, caregiver) && caregiver.city === city ? 'family' : 'boarding') : undefined;
      const shared = members.has(owner) && petLocal(life, pet) && !temporaryCare;
      const sameSpeciesCount = speciesCounts.get(`${pet.species}:${city}`) ?? 1;
      // Bonding reads last year's sessions. The new year starts with a fresh allowance.
      progressNeeds(life, current, funded, shared, sameSpeciesCount, temporaryCare);
      current.care.sessions = {};
      progressPetHealth(life, current, funded);
      return { pet: current, shared, funded };
    });
    if (owner !== 'self') caredFor.sort((a, b) => carePriority(b.pet) - carePriority(a.pet));
    for (const { pet, shared, funded } of caredFor) {
      let next = applyPetMortality(life, owner === 'self' ? pet : autonomousPetCare(life, pet, shared), shared);
      if (next.status === 'owned' && isExoticSpecies(next.species) &&
        (funded < petCareBalance.shortfallThreshold || (owner === 'self' && activePrison(life)))) {
        next = { ...next, status: 'rehomed', ending: { year: life.year, age: petAge(life, next), reason: 'Care ended' } };
        record(life, 'family', activePrison(life)
          ? `The wildlife sanctuary ended my sponsorship of ${next.name} due to my incarceration.`
          : `I could no longer cover the annual sanctuary care for ${next.name}. The wildlife sanctuary assumed full responsibility and ended my sponsorship.`);
      }
      updated.set(pet.id, next);
    }
    if (members.has(owner) && BigInt(charged) * 100n < total * 85n) {
      const payer = owner === 'self' ? 'I could afford' : `${petOwnerName(life, charges[0]!.pet)} could afford`;
      record(life, 'finance', `${payer} only ${money(charged)} of ${money(Number(total))} for pet care last year.`);
    }
  }
  life.pets = { records: existing.map((pet) => updated.get(pet.id) ?? pet) };
}

type PetCharge = { pet: Pet; city: ReturnType<typeof petCity>; due: number; paid: number; remainder: bigint };

function carePriority(pet: Pet) {
  const status = petHealthStatus(pet);
  return (status === 'Critical' ? 200 : status === 'Serious' ? 100 : 0) - pet.health;
}

function allocateCare(charges: PetCharge[], available: number) {
  const total = charges.reduce((sum, { due }) => sum + BigInt(due), 0n);
  const cash = BigInt(Math.max(0, Math.floor(available)));
  const budget = total < cash ? total : cash;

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

  return total;
}
