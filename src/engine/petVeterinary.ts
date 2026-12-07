import { cityIdFor, countryOf } from '../data/geography.ts';
import type { City, CountryId } from '../data/geography.ts';
import { isExoticSpecies, petBreedFor, petSpecies } from '../data/petBreeds.ts';
import { petConditions } from '../data/petConditions.ts';
import { petProcedures, petTreatmentAdjustment, veterinaryCatalog } from '../data/veterinaryServices.ts';
import { worldForCity } from './internationalWorld.ts';
import { activePrison, prisonPetCare } from './prisonState.ts';
import { clamp, record } from './journal.ts';
import { activeNpcCustody } from './legalStatus.ts';
import { ensureNpc, npcProfile, npcRandom } from './npcs.ts';
import { petConditionChronic, petConditionProgress, petConditionSeverity, petHealthStatus, petLifeStage, petSeverityLabels, preventiveUntil, primaryPetCondition } from './petCare.ts';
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
  if (isExoticSpecies(pet.species)) return undefined;
  if (pet.status !== 'owned' || !pet.ownership.known || !petLocal(life, pet) || life.character.age < 10 ||
    life.character.causeOfDeath || life.pending) return undefined;
  const owner = petOwner(pet);
  if (activePrison(life)) return owner === 'self' && prisonPetCare(life, pet.id) ? 'self' : undefined;
  if (owner === 'self') return life.character.age >= 18 ? 'self' : undefined;
  const adult = findContact(life, owner);
  if (!adult?.alive || activeNpcCustody(life, owner) || !householdOwnerIds(life).has(owner)) return undefined;
  const profile = npcProfile(life, adult);
  return adult.bond.trust >= 42 || profile.traits.empathy >= 62 ? adult.id : undefined;
}

export function veterinaryQuote(life: Life, pet: Pet, providerId: string, service: VeterinaryService) {
  return quoteVisit(life, pet, providerId, service, veterinaryPayer(life, pet));
}

function quoteVisit(life: Life, pet: Pet, providerId: string, service: VeterinaryService, payer: string | undefined) {
  const city = petCity(pet);
  const provider = veterinaryProviders(life, city).find(({ id }) => id === providerId);
  const condition = primaryPetCondition(pet);
  const procedure = condition && petProcedures[condition.id];
  const procedureEligible = !!procedure && procedure.species.includes(pet.species);
  const preventiveEligible = petSpecies[pet.species].preventiveEligible;
  const medical = pet.ownership.medical;
  const sameCase = (visit: VeterinaryRecord) => condition && visit.condition?.id === condition.id && visit.condition.onsetYear === condition.onsetYear;
  const basic = veterinaryCatalog[service];
  const base = service === 'procedure' && procedureEligible ? procedure.price : basic.price;
  const size = petBreedFor(pet.breedId)!.size;
  const severity = condition ? petConditionSeverity(condition) : 1;
  const caseSurcharge = service === 'procedure' || service === 'treatment' ? 1 + (severity - 1) * .13 : 1;
  const price = provider ? Math.max(1, localExpense(worldForCity(life, city), city,
    Math.round(base * provider.pricing / 100 * (size === 'Large' ? 1.14 : 1) * caseSurcharge))) : 0;
  const person = payer === 'self' ? undefined : findContact(life, payer);
  const funds = payer === 'self' ? life.character.bank : person ? npcProfile(life, person).savings : 0;
  const validThrough = preventiveUntil(pet);
  const status = petHealthStatus(pet);
  const issue = isExoticSpecies(pet.species) ? 'Medical care for this animal is managed automatically by the wildlife sanctuary.' :
    !provider ? 'Choose a clinic in the pet’s city.' : !payer ? 'You need permission from an adult owner in this household.' :
    pet.status !== 'owned' || status === 'Deceased' ? 'This pet is no longer available for treatment.' :
    service === 'procedure' && life.character.age < 18 ? 'Only adults can approve a procedure.' :
    service === 'checkup' && medical.some((visit) => visit.year === life.year && visit.service === service) ? 'This pet had a checkup this year.' :
    service === 'preventive' && !preventiveEligible ? 'Vaccination is not offered for this species.' :
    service === 'preventive' && validThrough !== undefined && validThrough > life.year ? `Preventive care is valid until ${validThrough}.` :
    service === 'preventive' && (status === 'Critical' || status === 'Serious') ? 'Treat the current health problem before scheduling vaccination.' :
    service === 'treatment' && (!condition || medical.filter((visit) => visit.year === life.year && visit.service === service && sameCase(visit)).length >= 2) ?
      (condition ? 'This condition has already had two treatments this year.' : 'There is no active condition to treat.') :
    service === 'procedure' && status === 'Critical' ? 'Stabilize this pet with treatment before considering a procedure.' :
    service === 'procedure' && (!condition || !procedureEligible || severity < 2 || medical.some((visit) => visit.service === service && sameCase(visit))) ?
      'No procedure is indicated for this condition.' :
    funds < price ? (person ? `${person.name} cannot cover this fee.` : 'Your balance does not cover this fee.') : null;
  const procedureRisk = provider && service === 'procedure' ?
    .07 + (100 - provider.quality) / 480 + (petLifeStage(life, pet) === 'Senior' ? .045 : 0) : 0;
  return { price, payer, issue, provider, condition, procedure: procedureEligible ? procedure : undefined, severity, procedureRisk,
    title: service === 'procedure' && procedureEligible ? procedure.label : basic.label };
}

export function veterinaryRecommendation(life: Life, pet: Pet) {
  const condition = primaryPetCondition(pet);
  const severity = condition ? petConditionSeverity(condition) : 0;
  const chronic = condition ? petConditionChronic(life, pet, condition) : false;
  const procedure = condition ? petProcedures[condition.id] : undefined;
  const procedureAvailable = !!condition && !!procedure && procedure.species.includes(pet.species) && severity >= 2 && life.character.age >= 18;
  const preventive = preventiveUntil(pet);
  const preventiveDue = petSpecies[pet.species].preventiveEligible && (preventive === undefined || preventive <= life.year);
  const status = petHealthStatus(pet);

  if (!condition) {
    const recommended: VeterinaryService = preventiveDue && status !== 'Critical' && status !== 'Serious' ? 'preventive' : 'checkup';
    const alternative: VeterinaryService | undefined = recommended === 'preventive' ? 'checkup' : undefined;
    return {
      diagnosis: status === 'Healthy' ? 'Healthy — no active illness' : `${status} — no specific illness diagnosed`,
      summary: recommended === 'preventive' ?
        `${pet.name} has no active illness. Preventive vaccination is recommended for ongoing protection.` :
        `${pet.name} appears stable with no active illness. A routine checkup is available if you want an exam.`,
      recommended,
      alternative,
      condition: undefined,
      severity: 0 as const,
      chronic: false,
    };
  }

  const label = petConditions[condition.id].label;
  const severityText = petSeverityLabels[severity as 1 | 2 | 3];
  const diagnosis = `${label} (${severityText}${chronic ? ', chronic' : ''})`;
  if (severity === 1 && !chronic) {
    return {
      diagnosis,
      summary: `This is a mild case of ${label.toLowerCase()}. Simple outpatient treatment can help ${pet.name} recover faster, and routine recovery continues automatically each year.`,
      recommended: 'treatment' as VeterinaryService,
      alternative: undefined,
      condition,
      severity: severity as 1 | 2 | 3,
      chronic,
    };
  }
  const summary = procedureAvailable ?
    `${pet.name} has ${severityText.toLowerCase()} ${label.toLowerCase()}. Ongoing treatment is recommended, or you can consider ${petProcedures[condition.id]!.label.toLowerCase()} for stronger recovery.` :
    chronic ?
      `${pet.name} has a chronic case of ${label.toLowerCase()}. Ongoing veterinary management helps keep symptoms under control alongside routine care.` :
      `${pet.name} has ${severityText.toLowerCase()} ${label.toLowerCase()}. Veterinary treatment is recommended, and routine recovery continues automatically over time.`;
  return {
    diagnosis,
    summary,
    recommended: 'treatment' as VeterinaryService,
    alternative: procedureAvailable ? ('procedure' as VeterinaryService) : undefined,
    condition,
    severity: severity as 1 | 2 | 3,
    chronic,
  };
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
  replacePet(life, completeVisit(life, pet, quote, action.service));
  return null;
}

function completeVisit(life: Life, pet: Pet, quote: ReturnType<typeof quoteVisit>, service: VeterinaryService,
  automatic = false, announce = true): Pet {
  const clinic = quote.provider!;
  const payer = quote.payer!;
  const condition = quote.condition;
  const visit: VeterinaryRecord = {
    id: `vet-visit-${pet.ownership.medical.length + 1}`, year: life.year, city: clinic.city, provider: clinic.id, service,
    payer, price: quote.price, healthChange: 0, recoveryChange: 0, result: 'Healthy',
    ...(automatic ? { initiatedBy: 'npc' } : {}),
  };
  const updated: Pet = { ...pet, care: { ...pet.care }, ownership: { ...pet.ownership, medical: [...pet.ownership.medical, visit] } };
  let text = `${pet.name} had a checkup at ${clinic.name}. The vet found no active condition.`;
  if (service === 'checkup' && petHealthStatus(pet) !== 'Healthy') {
    visit.result = 'Care recommended';
    if (condition) visit.condition = { id: condition.id, onsetYear: condition.onsetYear };
    text = condition ? `The vet at ${clinic.name} recommended care for ${pet.name}’s ${petConditions[condition.id].label.toLowerCase()}.` :
      `The vet at ${clinic.name} recommended gentle care and monitoring for ${pet.name}.`;
  }
  if (service === 'preventive') {
    visit.result = 'Vaccinated';
    text = `${pet.name} received preventive care at ${clinic.name}.`;
  }
  if ((service === 'treatment' || service === 'procedure') && condition) {
    const random = npcRandom(life, `pet-vet:${pet.id}:${visit.id}:${clinic.id}`, life.year);
    const vulnerability = petBreedFor(pet.breedId)!.tendencies.vulnerability;
    const senior = petLifeStage(life, pet) === 'Senior';
    const procedure = service === 'procedure';
    const complication = procedure && random.next() < quote.procedureRisk;
    const mildBoost = quote.severity === 1 && !procedure && !petConditionChronic(life, pet, condition) ? 10 : 0;
    const improvement = Math.round(15 + clinic.quality * .36 + pet.health / 9 - quote.severity * 7 - vulnerability / 15 -
      (senior ? 7 : 0) + petTreatmentAdjustment[condition.id] + mildBoost + (procedure ? 23 : 0) + random.integer(-9, 13));
    const next = petConditionProgress(life, pet, condition, complication ? 0 : Math.max(5, improvement));
    visit.condition = { id: condition.id, onsetYear: condition.onsetYear };
    visit.recoveryChange = next.recovery - condition.recovery;
    const healthGain = Math.min(senior ? 6 : 12, Math.ceil(visit.recoveryChange / 5));
    updated.health = Math.max(1, clamp(pet.health + (complication ? -5 : healthGain)));
    visit.healthChange = updated.health - pet.health;
    visit.result = next.status === 'recovered' ? 'Recovered' : complication ? 'Complication' : visit.recoveryChange >= 18 ? 'Improving' : 'Limited progress';
    updated.care.conditions = pet.care.conditions.map((item) => item === condition ? next : item);
    const label = petConditions[condition.id].label.toLowerCase();
    text = next.status === 'recovered' ? `${pet.name} recovered from ${label} following treatment at ${clinic.name}.` :
      complication ? `${pet.name} had a complication during treatment for ${label}. The vet recommended rest and follow-up care.` :
      `The vet treated ${pet.name} for ${label}. ${visit.result === 'Improving' ? 'Recovery improved.' : 'Progress was limited and ongoing care is still needed.'}`;
  }
  if (payer === 'self') {
    const care = prisonPetCare(life, pet.id);
    const caregiver = care && findContact(life, care);
    const update = care ? `${caregiver ? caregiver.name : 'The boarding service'} arranged the visit. ${text}` : text;
    record(life, 'family', update, { bank: -visit.price }, 'pets', undefined,
      { kind: 'pet', ref: pet.id, purpose: 'veterinary', service: visit.service, visit: visit.id });
  } else {
    const owner = findContact(life, payer)!;
    ensureNpc(life, owner).savings -= visit.price;
    if (announce) record(life, 'family', automatic ? `${owner.name} arranged and paid for veterinary care. ${text}` :
      `${text} ${owner.name} paid the clinic.`);
  }
  return updated;
}

export function autonomousPetCare(life: Life, pet: Pet, shared: boolean): Pet {
  const owner = findContact(life, petOwner(pet));
  const condition = primaryPetCondition(pet);
  if (pet.status !== 'owned' || !owner?.alive || owner.age < 18 || owner.health < 25 || owner.city !== petCity(pet) || pet.health === 0 ||
    !condition || condition.recovery >= 90 || pet.ownership.medical.some((visit) => visit.year === life.year)) return pet;
  const severity = petConditionSeverity(condition);
  const status = petHealthStatus(pet);
  const profile = npcProfile(life, owner);
  if (severity === 1 && status !== 'Serious' && status !== 'Critical') return pet;
  const recent = pet.ownership.medical.at(-1);
  if (recent?.condition?.onsetYear === condition.onsetYear && recent.condition.id === condition.id &&
    recent.year === life.year - 1 && status !== 'Critical') return pet;
  const reserve = Math.max(1800, Math.round(profile.commitments / 3));
  const clinics = veterinaryProviders(life, owner.city).map(({ id }) => quoteVisit(life, pet, id, 'treatment', owner.id))
    .filter((quote) => !quote.issue && quote.price + reserve <= profile.savings)
    .sort((a, b) => a.price - b.price);
  const preferred = clinics.length > 1 && profile.savings > clinics[1]!.price * 4 && profile.traits.empathy > 68 ? clinics[1] : clinics[0];
  if (!preferred) return pet;
  const chance = (status === 'Critical' ? .68 : severity === 3 ? .48 : .28) + profile.traits.empathy / 250;
  return npcRandom(life, `npc-pet-vet:${pet.id}:${owner.id}`, life.year).next() < chance ?
    completeVisit(life, pet, preferred, 'treatment', true, shared && pet.ownership.known) : pet;
}
