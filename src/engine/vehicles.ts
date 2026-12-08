import { carRegistry } from '../data/cars.ts';
import type { CarCategory } from '../data/cars.ts';
import { countries, countryOf } from '../data/geography.ts';
import { assetById } from '../data/shops.ts';
import type { AssetListing } from '../data/shops.ts';
import { recordNotice } from './eventNotices.ts';
import { clamp, postTransaction, record } from './journal.ts';
import { activeNpcCustody } from './legalStatus.ts';
import { isHospitalized } from './medicalFunction.ts';
import { ensureNpc, isParent, npcProfile, npcRandom, remember } from './npcs.ts';
import { activeAsset, independentDrivingAge, isCar, makeOwnership, ownedAssets, propertyQuote, vehicleGiftAge } from './property.ts';
import type { OwnedAsset } from './property.ts';
import { activePrison } from './prisonState.ts';
import { findContact } from './school.ts';
import type { Contact, Effect, FamilyDetails, FamilyResponse, Life } from './types.ts';

const driveBenefitPrefix = 'drive-benefit:';
const askCarActionKey = 'ask-for-car';
const parentalGiftSeenKey = 'parental-car-gift';
const carGiftCheckedKey = 'car-gift-checked';
const deferredBirthdayGiftKey = 'deferred-car-gift:birthday';
const deferredGraduationGiftKey = 'deferred-car-gift:graduation';
const supercarIds = new Set(['ferrari-488', 'lamborghini-aventador']);

function annualDriveBenefitsUsed(life: Life) {
  return life.usedActions.filter((key) => key.startsWith(driveBenefitPrefix)).length;
}

export function ownedCars(life: Life) {
  return ownedAssets(life).filter(isCar);
}

export function driveVehicleIssue(life: Life, id: string) {
  if (life.character.causeOfDeath) return 'This life has already ended.';
  if (life.pending) return 'Resolve the pending decision first.';
  if (activePrison(life)) return 'Unavailable during incarceration.';
  if (isHospitalized(life)) return 'Unavailable while hospitalized.';
  if (life.travel?.active) return 'Your vehicle is not with you while traveling.';
  if (life.character.attributes.health < 20) return 'You are not well enough to drive right now.';
  const asset = activeAsset(life, id);
  const listing = asset ? assetById.get(asset.id) : undefined;
  if (!asset || !listing || listing.kind !== 'cars') return 'Choose an owned car to drive.';
  if (asset.sale) return 'This vehicle has already been sold.';
  if (asset.city !== life.character.city) return `This vehicle is parked in ${asset.city}.`;
  const minAge = independentDrivingAge(life, 'cars');
  if (life.character.age < minAge) {
    return `Independent driving is available from age ${minAge} in ${countries[countryOf(life.character.city)].name}.`;
  }
  if (asset.needsRepair) return 'This vehicle broke down and needs repairs before you can drive it again.';
  if (asset.condition < 30) return 'This vehicle is in critical condition and needs repairs before driving.';
  return null;
}

export function applyDriveVehicle(life: Life, id: string) {
  const issue = driveVehicleIssue(life, id);
  if (issue) return issue;
  const original = activeAsset(life, id)!;
  const listing = assetById.get(original.id)!;
  const benefitsUsed = annualDriveBenefitsUsed(life);
  const drivesThisYear = original.history.filter((entry) => entry.year === life.year && entry.action === 'drive').length;
  const random = npcRandom(life, `drive-vehicle:${original.ownershipId}:${drivesThisYear}:${life.journal.length}`, life.year);
  const condition = original.condition;
  const reliability = original.reliability ?? 80;

  // Well-maintained cars rarely experience problems; worn cars carry meaningfully higher incident odds.
  const relPenalty = Math.max(0, (70 - reliability) / 220);
  const [accidentBase, breakdownBase, warningBase] = condition >= 90 ? [.005, .004, .015] :
    condition >= 70 ? [.01, .012, .035] :
      condition >= 50 ? [.02, .035, .08] : [.04, .08, .15];
  const accidentChance = Math.min(.12, accidentBase + relPenalty * .2);
  const breakdownChance = Math.min(.18, breakdownBase + relPenalty * .35);
  const warningChance = Math.min(.25, warningBase + relPenalty * .4);

  const roll = random.next();
  const baseWear = condition >= 70 ? 1 : random.integer(1, 2);
  let nextCondition = clamp(condition - baseWear);
  let nextReliability = clamp(reliability - (drivesThisYear % 2 === 1 ? 1 : 0));
  let needsRepair = Boolean(original.needsRepair);
  let expense = 0;
  let story: string;
  let effects: Effect | undefined;

  if (roll < accidentChance) {
    const damage = random.integer(14, 21);
    nextCondition = clamp(condition - damage);
    nextReliability = clamp(reliability - 6);
    const severeDamage = damage >= 18 || nextCondition < 40;
    if (severeDamage) needsRepair = true;
    const fine = Math.min(life.character.bank, Math.max(0, Math.round(propertyQuote(life, listing, original.city).price * .03)));
    expense = fine;
    const healthDrop = Math.min(Math.max(0, life.character.attributes.health - 15), random.integer(2, 4));
    story = severeDamage
      ? (fine > 0
        ? `I was involved in a minor traffic accident in ${life.character.city} while driving my ${listing.name}. Nobody was seriously hurt, and I paid for roadside handling, but the car needs repairs before I can drive it again.`
        : `I was involved in a minor traffic accident in ${life.character.city} while driving my ${listing.name}. Nobody was seriously hurt, though the car needs repairs before I can drive it again.`)
      : (fine > 0
        ? `I had a minor fender-bender in ${life.character.city} while driving my ${listing.name}. Nobody was hurt, and I covered the roadside costs, though the car took visible wear.`
        : `I had a minor fender-bender in ${life.character.city} while driving my ${listing.name}. Nobody was hurt, though the car will need attention soon.`);
    effects = { happiness: -3, stress: 3, ...(healthDrop > 0 ? { health: -healthDrop } : {}) };
  } else if (roll < accidentChance + breakdownChance) {
    const wear = random.integer(11, 16);
    nextCondition = clamp(condition - wear);
    nextReliability = clamp(reliability - 5);
    needsRepair = true;
    const tow = Math.min(life.character.bank, Math.max(0, Math.round(propertyQuote(life, listing, original.city).price * .02)));
    expense = tow;
    story = tow > 0
      ? `My ${listing.name} broke down during a drive around ${life.character.city}. I paid for a tow, and it will need repairs before it can be driven again.`
      : `My ${listing.name} stalled and broke down during a drive around ${life.character.city}. It will need repairs before I can take it back on the road.`;
    effects = { happiness: -2, stress: 2 };
  } else if (roll < accidentChance + breakdownChance + warningChance) {
    const wear = random.integer(5, 8);
    nextCondition = clamp(condition - wear);
    nextReliability = clamp(reliability - 3);
    story = random.pick([
      `A dashboard warning light came on while driving my ${listing.name} around ${life.character.city}. I made it back safely, though it could use a service soon.`,
      `My ${listing.name} started making an unusual rattling noise on the way home. It should be serviced before the issue gets worse.`,
    ]);
    effects = { happiness: -1, stress: 1 };
  } else {
    story = random.pick([
      `I took my ${listing.name} for a relaxing drive around ${life.character.city}.`,
      `I went for a late-night drive in my ${listing.name} to clear my head.`,
      `I spent the afternoon driving my ${listing.name} around town.`,
      `I took my ${listing.name} out for a weekend trip along quieter roads outside ${life.character.city}.`,
      `I ran a few errands and enjoyed a smooth cruise in my ${listing.name}.`,
    ]);
    // Diminishing returns prevent unlimited Happiness/Stress farming without imposing a hard drive cap.
    if (benefitsUsed === 0) {
      effects = { happiness: 2, stress: -1 };
      life.usedActions.push(`${driveBenefitPrefix}1`);
    } else if (benefitsUsed === 1) {
      effects = { happiness: 1 };
      life.usedActions.push(`${driveBenefitPrefix}2`);
    }
  }

  if (expense > 0) {
    postTransaction(life, `Roadside assistance · ${listing.name}`, -expense, 'maintenance', { kind: 'asset', ref: original.ownershipId });
  }
  const updated: OwnedAsset = {
    ...original,
    condition: nextCondition,
    reliability: nextReliability,
    ...(needsRepair ? { needsRepair: true } : {}),
    history: [...original.history, { year: life.year, action: 'drive', amount: -expense, condition: nextCondition }].slice(-40),
  };
  life.property.owned = life.property.owned.map((entry) => entry.ownershipId === updated.ownershipId ? updated : entry);
  record(life, 'life', story, effects);
  return null;
}

function parentRoleLabel(person: Contact) {
  return person.role === 'Mother' ? 'mother' : person.role === 'Father' ? 'father' : 'parent';
}

export function parentalCarReserve(life: Life, parent: Contact) {
  const profile = npcProfile(life, parent);
  return Math.max(15000, Math.round(profile.commitments * 1.6));
}

export function canParentAffordCarGift(life: Life, parent: Contact, price: number) {
  const profile = npcProfile(life, parent);
  return profile.savings >= price + parentalCarReserve(life, parent);
}

type WeightedTier = 'economy' | 'utility' | 'luxury' | 'sports' | 'supercar';

function giftTierForCar(listing: AssetListing): WeightedTier {
  if (listing.category === 'sports' && (supercarIds.has(listing.id) || listing.price > 150000)) return 'supercar';
  return (listing.category ?? 'economy') as Exclude<WeightedTier, 'supercar'>;
}

function tierAllowedForParent(tier: WeightedTier, savings: number, income: number, reserve: number, price: number) {
  if (savings < price + reserve) return false;
  switch (tier) {
    case 'economy': return true;
    case 'utility': return savings >= 60000 && income >= 45000;
    case 'luxury': return savings >= 240000 && income >= 100000;
    case 'sports': return savings >= 280000 && income >= 110000;
    case 'supercar': return savings >= 650000 && income >= 180000 && savings >= price + Math.max(reserve, 220000);
  }
}

function tierWeightForParent(tier: WeightedTier, savings: number, income: number) {
  const ultraWealthy = savings >= 650000 && income >= 180000;
  const wealthy = savings >= 240000 && income >= 100000;
  switch (tier) {
    case 'economy': return ultraWealthy ? 34 : wealthy ? 50 : 68;
    case 'utility': return ultraWealthy ? 34 : wealthy ? 34 : 32;
    case 'luxury': return ultraWealthy ? 22 : 12;
    case 'sports': return ultraWealthy ? 9 : 4;
    case 'supercar': return 1;
  }
}

export function selectParentalCar(life: Life, parent: Contact, seedKey: string) {
  const profile = npcProfile(life, parent);
  const reserve = parentalCarReserve(life, parent);
  if (profile.savings <= reserve) return null;
  const activeIds = new Set(ownedAssets(life).map(({ id }) => id));

  const eligible = carRegistry
    .map((car) => assetById.get(car.id))
    .filter((listing): listing is AssetListing => !!listing && !listing.legacy && !activeIds.has(listing.id))
    .map((listing) => {
      const quote = propertyQuote(life, listing, life.character.city);
      const tier = giftTierForCar(listing);
      return { listing, quote, tier };
    })
    .filter(({ quote, tier }) => tierAllowedForParent(tier, profile.savings, profile.income, reserve, quote.price));

  if (!eligible.length) return null;

  // Group by tier so category weights stay balanced regardless of how many models exist in each class.
  const counts = new Map<WeightedTier, number>();
  for (const item of eligible) counts.set(item.tier, (counts.get(item.tier) ?? 0) + 1);
  const weighted = eligible.map((item) => ({
    ...item,
    weight: tierWeightForParent(item.tier, profile.savings, profile.income) / counts.get(item.tier)!,
  }));
  const totalWeight = weighted.reduce((sum, item) => sum + item.weight, 0);
  const random = npcRandom(life, seedKey, life.year);
  let remaining = random.next() * totalWeight;
  for (const item of weighted) {
    remaining -= item.weight;
    if (remaining <= 0) return { listing: item.listing, quote: item.quote };
  }
  const fallback = weighted[weighted.length - 1]!;
  return { listing: fallback.listing, quote: fallback.quote };
}

function hasPendingCarGift(life: Life) {
  return life.notices.some(({ details }) => details?.kind === 'car-gift');
}

function hasReceivedCarGiftBefore(life: Life) {
  return life.property.owned.some((asset) => asset.source === 'gift' && isCar(asset));
}

function grantParentalCarGift(
  life: Life,
  parent: Contact,
  listing: AssetListing,
  quote: ReturnType<typeof propertyQuote>,
) {
  if (!parent.alive || !isParent(life, parent.id) || activeNpcCustody(life, parent.id)) return null;
  if (ownedCars(life).length > 0 || hasReceivedCarGiftBefore(life)) return null;
  if (!canParentAffordCarGift(life, parent, quote.price)) return null;
  const profile = ensureNpc(life, parent);
  profile.savings -= quote.price;
  const asset = makeOwnership({
    id: listing.id,
    year: life.year,
    source: 'gift',
    city: life.character.city,
    acquisition: quote,
    giftedBy: parent.id,
  }, life.property.owned.length);
  life.property.owned.push(asset);
  parent.bond.affection = clamp(parent.bond.affection + 5);
  parent.bond.trust = clamp(parent.bond.trust + 3);
  return asset;
}

export function offerParentalCarGift(life: Life, graduated = false) {
  if (life.character.causeOfDeath || activePrison(life) || life.travel?.active) return;
  if (life.character.age < vehicleGiftAge) return;
  if (ownedCars(life).length > 0 || hasReceivedCarGiftBefore(life)) return;
  if (life.seen.includes(parentalGiftSeenKey) || hasPendingCarGift(life)) return;
  if (life.usedActions.includes(carGiftCheckedKey)) return;

  // Defer until pending decisions (e.g., graduation-plan) finish so graduation gift opportunities are not lost.
  if (life.pending) {
    const marker = graduated ? deferredGraduationGiftKey : deferredBirthdayGiftKey;
    if (!life.usedActions.includes(deferredGraduationGiftKey) && !life.usedActions.includes(marker)) {
      life.usedActions.push(marker);
    }
    return;
  }

  life.usedActions.push(carGiftCheckedKey);

  const eligibleParents = life.family
    .filter((parent) => parent.alive && isParent(life, parent.id) && !activeNpcCustody(life, parent.id) &&
      parent.bond.affection >= 52 && parent.bond.trust >= 46 && parent.bond.resentment <= 35)
    .map((parent) => ({ parent, offer: selectParentalCar(life, parent, `parent-car-offer:${parent.id}`) }))
    .filter((entry): entry is { parent: Contact; offer: NonNullable<ReturnType<typeof selectParentalCar>> } => !!entry.offer)
    .sort((a, b) => (npcProfile(life, b.parent).savings + b.parent.bond.affection * 100) -
      (npcProfile(life, a.parent).savings + a.parent.bond.affection * 100));

  const chosen = eligibleParents[0];
  if (!chosen) return;

  const { parent, offer } = chosen;
  const profile = npcProfile(life, parent);
  const age = life.character.age;
  const birthdayMilestone = age === 16 || age === 18 || age === 21;
  const baseChance = graduated ? .22 : age === 15 ? .06 : age <= 21 ? (birthdayMilestone ? .16 : .09) : .03;
  const bondBonus = (parent.bond.affection + parent.bond.trust - 100) / 1400;
  const empathyBonus = (profile.traits.empathy - 50) / 1200;
  const chance = Math.max(.02, Math.min(.36, baseChance + bondBonus + empathyBonus));
  const random = npcRandom(life, `parent-car-chance:${parent.id}`, life.year);
  if (random.next() >= chance) return;

  life.seen.push(parentalGiftSeenKey);
  const role = parentRoleLabel(parent);
  const title = life.property.owned.some(isCar) ? 'A Car from Family' : 'My First Car!';
  const text = graduated
    ? `My ${role}, ${parent.name}, decided to celebrate my graduation by surprising me with a ${offer.listing.name}.`
    : `My ${role}, ${parent.name}, decided to surprise me with a ${offer.listing.name} for my birthday.`;
  const notice = recordNotice(life, 'family', title, text);
  notice.details = { kind: 'car-gift', person: parent.id, vehicle: offer.listing.id, price: offer.quote.price };
}

export function processDeferredParentalCarGift(life: Life) {
  if (life.pending || life.character.causeOfDeath || activePrison(life)) return;
  const graduated = life.usedActions.includes(deferredGraduationGiftKey);
  const birthday = life.usedActions.includes(deferredBirthdayGiftKey);
  if (!graduated && !birthday) return;
  life.usedActions = life.usedActions.filter((key) => key !== deferredGraduationGiftKey && key !== deferredBirthdayGiftKey);
  offerParentalCarGift(life, graduated);
}

export function respondToCarGift(
  life: Life,
  detail: Extract<FamilyDetails, { kind: 'car-gift' }>,
  response: FamilyResponse,
) {
  if (response !== 'accept-car' && response !== 'decline-car') return 'Choose whether to accept or decline the car.';
  const parent = findContact(life, detail.person);
  const listing = assetById.get(detail.vehicle);
  if (!parent || !listing || listing.kind !== 'cars') {
    record(life, 'family', 'The vehicle gift offer could no longer be completed.');
    return null;
  }

  if (response === 'decline-car') {
    const story = `I thanked ${parent.name} for offering me a ${listing.name}, but politely declined.`;
    remember(life, parent, story);
    record(life, 'family', story);
    return null;
  }

  if (!parent.alive || !isParent(life, parent.id) || activeNpcCustody(life, parent.id)) {
    const story = `${parent.name} was no longer able to complete the ${listing.name} gift.`;
    record(life, 'family', story);
    return null;
  }
  if (ownedCars(life).length > 0 || hasReceivedCarGiftBefore(life)) {
    const story = `Since I already had a vehicle arrangement, ${parent.name} held off on buying the ${listing.name}.`;
    remember(life, parent, story);
    record(life, 'family', story);
    return null;
  }
  const quote = propertyQuote(life, listing, life.character.city);
  if (!canParentAffordCarGift(life, parent, quote.price)) {
    const story = `${parent.name} reviewed their finances and realized buying the ${listing.name} would leave too little in savings, so they held off on the gift.`;
    remember(life, parent, story);
    record(life, 'family', story);
    return null;
  }
  const created = grantParentalCarGift(life, parent, listing, quote);
  if (!created) {
    record(life, 'family', `${parent.name} was unable to complete the ${listing.name} gift right now.`);
    return null;
  }
  const story = `I accepted the ${listing.name} from ${parent.name}. It is now listed under my vehicles.`;
  remember(life, parent, story);
  record(life, 'family', story, { happiness: 5 });
  return null;
}

export function askForCarIssue(life: Life, parentId: string) {
  if (life.character.causeOfDeath) return 'This life has already ended.';
  if (life.pending) return 'Resolve the pending decision first.';
  if (activePrison(life)) return 'Unavailable during incarceration.';
  if (isHospitalized(life)) return 'Unavailable while hospitalized.';
  if (life.travel?.active) return 'Available when you return home.';
  if (life.character.age < vehicleGiftAge) return `Available from age ${vehicleGiftAge}.`;
  const parent = life.family.find(({ id, alive }) => id === parentId && alive);
  if (!parent || !isParent(life, parent.id) || activeNpcCustody(life, parent.id)) return 'This parent is unavailable.';
  if (ownedCars(life).length > 0) return 'You already own a car.';
  if (hasReceivedCarGiftBefore(life)) return 'Your parents already gifted you a car.';
  if (hasPendingCarGift(life)) return 'Respond to the current car gift offer first.';
  if (life.usedActions.includes(askCarActionKey)) return 'You already asked your parents for a car this year.';
  return null;
}

export function applyAskForCar(life: Life, parentId: string) {
  const issue = askForCarIssue(life, parentId);
  if (issue) return issue;
  const parent = life.family.find(({ id }) => id === parentId)!;
  const role = parentRoleLabel(parent);
  life.usedActions.push(askCarActionKey);

  const offer = selectParentalCar(life, parent, `ask-car:${parent.id}`);
  if (!offer || !canParentAffordCarGift(life, parent, offer.quote.price)) {
    const story = `My ${role} said we could not afford a car right now.`;
    remember(life, parent, story);
    recordNotice(life, 'family', 'Car Request Declined', story, { happiness: -1 });
    return null;
  }

  const profile = npcProfile(life, parent);
  const { affection, trust, resentment } = parent.bond;
  const discipline = life.character.attributes.discipline;
  const reserve = parentalCarReserve(life, parent);
  const comfort = Math.min(18, Math.round((profile.savings - offer.quote.price - reserve) / 6000));
  const score = affection * .34 + trust * .36 + profile.traits.empathy * .18 + discipline * .12 + comfort - resentment * .65 - 16;
  const roll = npcRandom(life, `ask-car-roll:${parent.id}`, life.year).integer(0, 100);

  if (roll < clamp(Math.round(score))) {
    const created = grantParentalCarGift(life, parent, offer.listing, offer.quote);
    if (created) {
      if (!life.seen.includes(parentalGiftSeenKey)) life.seen.push(parentalGiftSeenKey);
      const story = `I asked ${parent.name} for a car, and they agreed to buy me a ${offer.listing.name}.`;
      remember(life, parent, story);
      recordNotice(life, 'family', 'A Car from Family', story, { happiness: 5 });
      return null;
    }
  }

  const story = discipline < 45
    ? `My ${role} said they wanted me to be more responsible first.`
    : `My ${role} told me I should save up for my own vehicle.`;
  remember(life, parent, story);
  recordNotice(life, 'family', 'Car Request Declined', story, { happiness: -1 });
  return null;
}
