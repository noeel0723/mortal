import { npcGivenNames, npcSurnames } from '../data/npcNames.ts';
import { adoptionBackgrounds } from '../data/adoption.ts';
import { genders } from '../data/veyra.ts';
import { birthLocation, cityIdFor, countryCities, countryOf, residenceLocation } from '../data/geography.ts';
import { policyForCity } from '../data/nationalPolicies.ts';
import { culturalIdentity } from './npcNames.ts';
import { adoptionCost, registerChild, roomForChild } from './familyLife.ts';
import { recordNotice } from './eventNotices.ts';
import { familyPlanningWillingness } from './household.ts';
import { ensureNpc, makeNpc, npcRandom, remember } from './npcs.ts';
import { progressNpcAppearanceAtBoundary } from './npcAppearance.ts';
import { isHouse, ownedAssets } from './property.ts';
import { findContact } from './school.ts';
import type { City, Life } from './types.ts';

export const adoptionApplicationFee = 500;
const legacyCandidateId = (year: number, slot: number) => `npc-adoption-${year}-${slot}`;
const candidateId = (year: number, city: City, slot: number) => `npc-adoption-${year}-${cityIdFor(city)}-${slot}`;

export function validAdoptionCandidateId(id: string, year: number, city: City) {
  const slot = Number(id.at(-1));
  return slot >= 1 && slot <= 5 && (id === candidateId(year, city, slot) || id === legacyCandidateId(year, slot));
}

export function adoptionCandidates(life: Life, year = life.year, city: City = life.character.city) {
  return candidatesAt(life, year, city);
}

function candidatesAt(life: Life, year: number, city: City, mode: 'catalog' | 'application' | 'review' = 'catalog', pendingId?: string) {
  const random = npcRandom(life, `adoption:${city}`, year);
  const catalogRandom = npcRandom(life, `adoption-catalog:${city}`, year);
  const backgrounds = [...adoptionBackgrounds];
  const olderAges = [catalogRandom.integer(4, 11), catalogRandom.integer(12, 16)];
  const surnames = [...npcSurnames];
  const region = countryOf(city);
  const locations = countryCities(region);
  return Array.from({ length: 5 }, (_, index) => {
    const slot = index + 1;
    const legacyId = legacyCandidateId(year, slot);
    const id = pendingId === legacyId ? legacyId : candidateId(year, city, slot);
    const gender = random.pick(genders);
    const legacyGiven = random.pick(npcGivenNames[gender]);
    const legacySurname = surnames.splice(random.integer(0, surnames.length - 1), 1)[0]!;
    const originalAge = index < 3 ? index + 1 : random.integer(1, 3);
    const age = mode === 'catalog' ? olderAges[index - 3] ?? originalAge : originalAge;
    const birthplace = locations[random.integer(0, locations.length - 1)]!;
    const { name, lastName, nameOrder } = region === 'veyra' ? { name: `${legacyGiven} ${legacySurname}`, lastName: legacySurname, nameOrder: undefined } :
      culturalIdentity(region, gender, npcRandom(life, `adoption-name:${id}`, year));
    const person = { ...makeNpc(life, id, age, 'Child', name, { city, ...(region !== 'veyra' && { gender }), legacyAppearance: mode === 'review' }),
      ...birthLocation(birthplace), lastName, ...(nameOrder && { nameOrder }), ...(lastName && { birthSurname: lastName }) };
    const background = backgrounds.splice(catalogRandom.integer(0, backgrounds.length - 1), 1)[0]!;
    const placed = Object.hasOwn(life.social.children, legacyId) ? findContact(life, legacyId) : undefined;
    return { excluded: Object.hasOwn(life.social.children, id) || (placed?.name === person.name && placed.birthCity === birthplace),
      candidate: { person, birthplace, background, smarts: random.integer(35, 88), looks: random.integer(35, 88), behavior: random.integer(40, 95) } };
  }).flatMap(({ excluded, candidate }) => excluded ? [] : [candidate]);
}

export const adoptionResidenceRequirement = 'Have a job or live in a home you rent or own.';
export const adoptionFeeFor = (city: City) => policyForCity(city).family.adoptionFee;
export const adoptionHousingRequirement = (life: Life) => policyForCity(life.character.city).family.adoptionHousing === 'home'
  ? 'Live in a home you rent or own.' : adoptionResidenceRequirement;

export function adoptionResidenceEligible(life: Life) {
  const { residence } = life.property;
  return (policyForCity(life.character.city).family.adoptionHousing === 'job-or-home' && !!life.career.current) || residence === 'rent' ||
    ownedAssets(life).some((asset) => asset.ownershipId === residence && asset.city === life.character.city && isHouse(asset));
}

const stableForPlacement = (life: Life) => life.character.attributes.health >= 40 && life.character.attributes.stress < 90;
const hasAdoptionRoom = (life: Life) => roomForChild(life) &&
  Object.keys(life.social.children).filter((id) => {
    const child = findContact(life, id);
    return child?.alive && child.age < 18;
  }).length < policyForCity(life.character.city).family.adoptionCapacity;

function adoptionPartner(life: Life, willingPartner?: string) {
  const marriage = life.social.romances.find(({ status }) => status === 'married');
  const spouse = findContact(life, marriage?.person);
  return spouse?.alive && spouse.city === life.character.city && life.social.household?.living !== 'separate' &&
    (willingPartner === spouse.id || familyPlanningWillingness(life, spouse) >= 52) ? spouse : undefined;
}

export function adoptionIssue(life: Life, immediate = false, willingPartner?: string) {
  if (life.character.causeOfDeath || life.pending) return 'Resolve the current life event first.';
  const rules = policyForCity(life.character.city).family;
  if (life.character.age < rules.adoptionAge) return `Adoption opens at age ${rules.adoptionAge}.`;
  if (!adoptionResidenceEligible(life)) return adoptionHousingRequirement(life);
  if (!rules.singleAdoption && !adoptionPartner(life, willingPartner)) return 'A consenting spouse in your household must join the application.';
  if (!hasAdoptionRoom(life)) return 'Your household is full.';
  if (life.social.adoption) return 'Your adoption application is already being reviewed.';
  if (life.usedActions.includes('family-planning')) return 'Family planning is available again next year.';
  if (immediate && !stableForPlacement(life)) return 'Your current health or stress level needs attention before placement.';
  if (life.character.bank - (immediate ? rules.adoptionFee : adoptionApplicationFee) < rules.adoptionSavings) {
    return immediate ? 'Your balance does not cover the adoption fee.' : 'Your balance does not cover the application fee.';
  }
  return null;
}

export function adoptChild(life: Life, id: string, willingPartner?: string, immediate = false) {
  const issue = adoptionIssue(life, immediate, willingPartner);
  if (issue) return issue;
  const selected = candidatesAt(life, life.year, life.character.city, immediate ? 'catalog' : 'application').find(({ person }) => person.id === id);
  if (!selected) return 'This child profile is no longer available.';
  const partner = adoptionPartner(life, willingPartner);
  const totalFee = adoptionFeeFor(life.character.city);
  if (immediate) {
    completePlacement(life, selected, partner, totalFee);
    return null;
  }
  life.social.adoption = { candidate: id, city: life.character.city, applied: life.year, due: life.year + 1,
    fee: adoptionApplicationFee, totalFee, appearance: selected.person.appearance, genetics: selected.person.genetics, ...(partner ? { partner: partner.id } : {}) };
  recordNotice(life, 'family', 'Application Submitted', `I applied to adopt ${selected.person.name}. The agency will review the application next year.`,
    { bank: -adoptionApplicationFee }, 'personal');
  return null;
}

export function advanceAdoption(life: Life) {
  const application = life.social.adoption;
  if (!application || application.due > life.year) return;
  delete life.social.adoption;
  if (life.character.causeOfDeath) return;
  const selected = candidatesAt(life, application.applied, application.city, 'review', application.candidate)
    .find(({ person }) => person.id === application.candidate);
  const partner = findContact(life, application.partner);
  const stillTogether = !application.partner || (partner?.alive && partner.city === life.character.city && life.social.household?.living !== 'separate' &&
    life.social.romances.some(({ person, status }) => person === partner.id && status === 'married'));
  const fee = (application.totalFee ?? adoptionCost) - application.fee;
  const minSavings = application.totalFee === undefined ? 0 : policyForCity(application.city).family.adoptionSavings;
  const affordable = life.character.bank >= fee + minSavings;
  const home = application.totalFee === undefined || adoptionResidenceEligible(life);
  const room = application.totalFee === undefined ? roomForChild(life) : hasAdoptionRoom(life);
  if (!selected || !room || !home || !stillTogether || !affordable || !stableForPlacement(life)) {
    recordNotice(life, 'family', 'Adoption Application Closed', 'The agency closed the application after reviewing our current finances, health, and household. I can submit a new application when my circumstances allow.');
    return;
  }
  const previousAge = selected.person.age;
  selected.person.age += life.year - application.applied;
  if (application.appearance) {
    selected.person.appearance = application.appearance;
    if (application.genetics) selected.person.genetics = application.genetics;
    progressNpcAppearanceAtBoundary(life.seed, selected.person, previousAge);
  }
  completePlacement(life, selected, partner, fee);
}

function completePlacement(life: Life, selected: ReturnType<typeof candidatesAt>[number], partner: ReturnType<typeof findContact>, fee: number) {
  Object.assign(selected.person, residenceLocation(life.character.city));
  registerChild(life, selected.person, partner, true, selected.smarts, fee);
  ensureNpc(life, selected.person).traits.discipline = selected.behavior;
  remember(life, selected.person, selected.background);
}
