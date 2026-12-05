import { cityIdFor, countryOf } from '../data/geography.ts';
import type { City, CountryId } from '../data/geography.ts';
import { petBreedFor } from '../data/petBreeds.ts';
import { petConditions } from '../data/petConditions.ts';
import { petProcedures, petTreatmentAdjustment, veterinaryCatalog } from '../data/veterinaryServices.ts';
import { worldForCity } from './internationalWorld.ts';
import { clamp, record } from './journal.ts';
import { ensureNpc, npcProfile, npcRandom } from './npcs.ts';
import { activePetConditions, petLifeStage, preventiveUntil } from './petCare.ts';
import { householdOwnerIds, petCity, petForId, petLocal, petOwner, replacePet } from './petOwnership.ts';
import { veterinaryServices } from './petTypes.ts';
import type { Pet, PetAction, VeterinaryRecord, VeterinaryService } from './petTypes.ts';
import { localExpense } from './pricing.ts';
import { findContact } from './school.ts';
import type { Life } from './types.ts';

const clinicNames: Record<CountryId, readonly [string, string]> = {
  veyra: ['Companion Veterinary Clinic', 'Neighborhood Animal Care'],
  us: ['Companion Animal Hospital', 'Community Veterinary Clinic'],
  jp: ['ひだまり動物病院', 'さくら動物クリニック'],
  id: ['Klinik Hewan Sahabat', 'Klinik Hewan Sehat'],
  gb: ['Companion Vets', "Neighbourhood Vet Surgery"],
  kr: ['해봄동물병원', '우리동물의료센터'],
  fr: ['Clinique vétérinaire des Lilas', 'Cabinet vétérinaire du Parc'],
  de: ['Tierarztpraxis am Park', 'Kleintierpraxis Lindenhof'],
  it: ['Clinica Veterinaria del Parco', 'Ambulatorio Veterinario Aurora'],
  cn: ['向阳宠物医院', '邻里动物诊所'],
  au: ['Companion Vet Centre', 'Neighbourhood Animal Clinic'],
};

export function veterinaryProviders(life: Pick<Life, 'seed'>, city: City) {
  const country = countryOf(city);
  return clinicNames[country].map((name, index) => {
    const id = `vet-${cityIdFor(city)}-${index + 1}`;
    const random = npcRandom(life, id);
    const quality = index === 0 ? random.integer(70, 96) : random.integer(51, 74);
    return { id, name, city, country, quality, pricing: 79 + Math.round(quality / 2) };
  });
}

export function veterinaryPayer(life: Life, pet: Pet) {
  if (pet.status !== 'owned' || !pet.ownership.known || !petLocal(life, pet) || life.character.age < 10 ||
    life.character.causeOfDeath || life.pending) return undefined;
  const owner = petOwner(pet);
  if (owner === 'self') return life.character.age >= 18 ? 'self' : undefined;
  const adult = findContact(life, owner);
  if (!adult?.alive || !householdOwnerIds(life).has(owner)) return undefined;
  const profile = npcProfile(life, adult);
  return adult.bond.trust >= 42 || profile.traits.empathy >= 62 ? adult.id : undefined;
}

export function veterinaryQuote(life: Life, pet: Pet, providerId: string, service: VeterinaryService) {
  const city = petCity(pet);
  const payer = veterinaryPayer(life, pet);
  const provider = veterinaryProviders(life, city).find(({ id }) => id === providerId);
  const condition = activePetConditions(pet)[0];
  const procedure = condition && petProcedures[condition.id];
  const medical = pet.ownership.medical;
  const sameCase = (visit: VeterinaryRecord) => condition && visit.condition?.id === condition.id && visit.condition.onsetYear === condition.onsetYear;
  const basic = veterinaryCatalog[service];
  const base = service === 'procedure' && procedure ? procedure.price : basic.price;
  const size = petBreedFor(pet.breedId)!.size;
  const severity = (service === 'procedure' || service === 'treatment') && condition ? condition.severity : 1;
  const price = provider ? Math.max(1, localExpense(worldForCity(life, city), city, Math.round(base * provider.pricing / 100 *
    (size === 'Large' ? 1.14 : 1) * (1 + (severity - 1) * .13)))) : 0;
  const person = payer === 'self' ? undefined : findContact(life, payer);
  const funds = payer === 'self' ? life.character.bank : person ? npcProfile(life, person).savings : 0;
  const validThrough = preventiveUntil(pet);
  const issue = !provider ? 'Choose a clinic in the pet’s city.' : !payer ? 'You need permission from an adult owner in this household.' :
    service === 'procedure' && life.character.age < 18 ? 'Only adults can approve a procedure.' :
    service === 'checkup' && medical.some((visit) => visit.year === life.year && visit.service === service) ? 'This pet had a checkup this year.' :
    service === 'preventive' && validThrough !== undefined && validThrough > life.year ? `Preventive care is valid until ${validThrough}.` :
    service === 'treatment' && (!condition || medical.filter((visit) => visit.year === life.year && visit.service === service && sameCase(visit)).length >= 2) ?
      (condition ? 'This condition has already had two treatments this year.' : 'There is no active condition to treat.') :
    service === 'procedure' && (!condition || !procedure || condition.severity < 2 || medical.some((visit) => visit.service === service && sameCase(visit))) ?
      'No procedure is indicated for this condition.' :
    funds < price ? (person ? `${person.name} cannot cover this fee.` : 'Your balance does not cover this fee.') : null;
  return { price, payer, issue, provider, condition, procedure, title: service === 'procedure' && procedure ? procedure.label : basic.label };
}

export function performPetVeterinary(life: Life, action: Extract<PetAction, { type: 'pet-vet' }>) {
  const pet = petForId(life, action.pet);
  if (!pet || !veterinaryServices.includes(action.service) || action.confirmed !== true) return 'Choose a valid veterinary visit and confirm it.';
  const quote = veterinaryQuote(life, pet, action.provider, action.service);
  if (quote.issue) return quote.issue;
  if (action.price !== quote.price) return 'This clinic’s price has changed.';
  const applies = action.service === 'treatment' || action.service === 'procedure';
  const condition = quote.condition;
  if (applies ? !condition || action.condition?.id !== condition.id || action.condition?.onsetYear !== condition.onsetYear :
    action.condition !== undefined) return 'Choose the current condition before continuing.';
  const clinic = quote.provider!;
  const payer = quote.payer!;
  const visit: VeterinaryRecord = {
    id: `vet-visit-${pet.ownership.medical.length + 1}`, year: life.year, city: clinic.city, provider: clinic.id, service: action.service,
    payer, price: quote.price, healthChange: 0, recoveryChange: 0, result: 'Healthy',
  };
  const updated: Pet = { ...pet, care: { ...pet.care }, ownership: { ...pet.ownership, medical: [...pet.ownership.medical, visit] } };
  let text = `${pet.name} had a checkup at ${clinic.name}. The vet found no active condition.`;
  if (action.service === 'checkup' && (condition || pet.health < 60)) {
    visit.result = 'Care recommended';
    if (condition) visit.condition = { id: condition.id, onsetYear: condition.onsetYear };
    text = condition ? `The vet at ${clinic.name} recommended care for ${pet.name}’s ${petConditions[condition.id].label.toLowerCase()}.` :
      `The vet at ${clinic.name} recommended gentle care and monitoring for ${pet.name}.`;
  }
  if (action.service === 'preventive') {
    visit.result = 'Vaccinated';
    text = `${pet.name} received preventive care at ${clinic.name}.`;
  }
  if (applies && condition) {
    const random = npcRandom(life, `pet-vet:${pet.id}:${visit.id}:${clinic.id}`, life.year);
    const vulnerability = petBreedFor(pet.breedId)!.tendencies.vulnerability;
    const senior = petLifeStage(life, pet) === 'Senior';
    const procedure = action.service === 'procedure';
    const complication = procedure && random.next() < .07 + (100 - clinic.quality) / 480 + (senior ? .045 : 0);
    const chronic = condition.id === 'age-related-decline' || condition.id === 'joint-problems' && senior;
    const improvement = Math.round(15 + clinic.quality * .36 + pet.health / 9 - condition.severity * 7 - vulnerability / 15 -
      (senior ? 7 : 0) + petTreatmentAdjustment[condition.id] + (procedure ? 23 : 0) + random.integer(-9, 13));
    const recovery = complication ? condition.recovery : Math.max(condition.recovery,
      Math.min(chronic ? 94 : 100, condition.recovery + Math.max(5, improvement)));
    visit.condition = { id: condition.id, onsetYear: condition.onsetYear };
    updated.health = clamp(pet.health + (complication ? -5 : Math.max(1, Math.min(senior ? 6 : 12, Math.round(improvement / 5)))));
    visit.healthChange = updated.health - pet.health;
    visit.recoveryChange = recovery - condition.recovery;
    visit.result = recovery === 100 ? 'Recovered' : complication ? 'Complication' : visit.recoveryChange >= 18 ? 'Improving' : 'Limited progress';
    updated.care.conditions = pet.care.conditions.map((item) => item !== condition ? item : recovery === 100 ?
      { ...item, status: 'recovered', recovery, resolvedYear: life.year } : { ...item, recovery });
    const label = petConditions[condition.id].label.toLowerCase();
    text = recovery === 100 ? `${pet.name} recovered from ${label} following treatment at ${clinic.name}.` :
      complication ? `${pet.name} had a complication during treatment for ${label}. The vet recommended rest and follow-up care.` :
      `The vet treated ${pet.name} for ${label}. ${visit.result === 'Improving' ? 'Recovery improved.' : 'Progress was limited and ongoing care is still needed.'}`;
  }
  replacePet(life, updated);
  if (payer === 'self') {
    record(life, 'family', text, { bank: -visit.price }, 'pets', undefined,
      { kind: 'pet', ref: pet.id, purpose: 'veterinary', service: visit.service, visit: visit.id });
  } else {
    ensureNpc(life, findContact(life, payer)!).savings -= visit.price;
    record(life, 'family', `${text} ${findContact(life, payer)!.name} paid the clinic.`);
  }
  return null;
}
