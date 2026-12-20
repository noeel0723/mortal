import { carRegistry } from '../data/cars.ts';
import { countries, countryOf } from '../data/geography.ts';
import { motorcycleById, motorcycleRegistry } from '../data/motorcycles.ts';
import { assetById } from '../data/shops.ts';
import type { AssetListing, VehicleKind } from '../data/shops.ts';
import { recordNotice, resultMeter } from './eventNotices.ts';
import { clamp, postTransaction, record } from './journal.ts';
import { activeNpcCustody } from './legalStatus.ts';
import { isHospitalized, medicalMobilityIssue } from './medicalFunction.ts';
import { ensureNpc, isParent, npcProfile, npcRandom, remember } from './npcs.ts';
import {
  activeAsset, independentDrivingAge, isCar, isMotorcycle, isVehicle, makeOwnership, ownedAssets, propertyQuote, vehicleGiftAge,
} from './property.ts';
import type { OwnedAsset } from './property.ts';
import { activePrison } from './prisonState.ts';
import { findContact } from './school.ts';
import type { Contact, Effect, FamilyDetails, FamilyResponse, Life } from './types.ts';

const driveBenefitPrefix = 'drive-benefit:';
const askCarActionKey = 'ask-for-car';
const askVehicleActionKey = 'ask-for-vehicle';
const parentalCarGiftSeenKey = 'parental-car-gift';
const parentalMotorcycleGiftSeenKey = 'parental-motorcycle-gift';
const vehicleGiftCheckedKey = 'car-gift-checked';
const deferredBirthdayGiftKey = 'deferred-car-gift:birthday';
const deferredGraduationGiftKey = 'deferred-car-gift:graduation';

function annualDriveBenefitsUsed(life: Life) {
  return life.usedActions.filter((key) => key.startsWith(driveBenefitPrefix)).length;
}

export function ownedCars(life: Life) {
  return ownedAssets(life).filter(isCar);
}

export function ownedMotorcycles(life: Life) {
  return ownedAssets(life).filter(isMotorcycle);
}

export function ownedVehiclesByKind(life: Life, kind: VehicleKind) {
  return kind === 'cars' ? ownedCars(life) : ownedMotorcycles(life);
}

function vehicleVerb(kind: VehicleKind) {
  return kind === 'motorcycles' ? 'ride' : 'drive';
}

export function driveVehicleIssue(life: Life, id: string) {
  if (life.character.causeOfDeath) return 'This life has already ended.';
  if (life.pending) return 'Resolve the pending decision first.';
  if (activePrison(life)) return 'Unavailable during incarceration.';
  if (isHospitalized(life)) return 'Unavailable while hospitalized.';
  if (life.travel?.active) return 'Your vehicle is not with you while traveling.';
  const asset = activeAsset(life, id);
  const listing = asset ? assetById.get(asset.id) : undefined;
  if (!asset || !listing || (listing.kind !== 'cars' && listing.kind !== 'motorcycles')) return 'Choose an owned vehicle.';
  const kind: VehicleKind = listing.kind;
  const verb = vehicleVerb(kind);
  if (life.character.attributes.health < 20) return `You are not well enough to ${verb} right now.`;
  const mobilityIssue = medicalMobilityIssue(life, kind === 'motorcycles' ? 8 : 6);
  if (mobilityIssue) {
    return kind === 'motorcycles'
      ? 'Your current medical condition prevents you from riding safely right now.'
      : 'Your current medical condition prevents you from driving safely right now.';
  }
  if (asset.sale) return 'This vehicle has already been sold.';
  if (asset.city !== life.character.city) return `This vehicle is parked in ${asset.city}.`;
  const minAge = independentDrivingAge(life, kind);
  if (life.character.age < minAge) {
    const label = kind === 'motorcycles' ? 'Independent motorcycle riding' : 'Independent driving';
    return `${label} is available from age ${minAge} in ${countries[countryOf(life.character.city)].name}.`;
  }
  if (asset.needsRepair) {
    return kind === 'motorcycles'
      ? 'This motorcycle broke down and needs repairs before you can ride it again.'
      : 'This vehicle broke down and needs repairs before you can drive it again.';
  }
  if (asset.condition < 30) {
    return kind === 'motorcycles'
      ? 'This motorcycle is in critical condition and needs repairs before riding.'
      : 'This vehicle is in critical condition and needs repairs before driving.';
  }
  return null;
}

function routineRideStories(listing: AssetListing, city: string) {
  if (listing.trackOnly) {
    return [
      `I took my ${listing.name} out for a private track session on a closed course.`,
      `I spent the afternoon running clean laps on my ${listing.name} at a private circuit.`,
      `I booked closed-course track time and pushed my ${listing.name} through sweeping corners.`,
    ];
  }
  const category = motorcycleById.get(listing.id)?.category;
  if (category === 'sports') {
    return [
      `I took my ${listing.name} out for a weekend ride.`,
      `I rode my ${listing.name} along open roads outside ${city}.`,
      `I spent the afternoon enjoying a spirited ride on my ${listing.name}.`,
    ];
  }
  if (category === 'lifestyle') {
    return [
      `I went for an evening ride on my ${listing.name}.`,
      `I spent the afternoon cruising around ${city} on my ${listing.name}.`,
      `I took my ${listing.name} out for a relaxed cruise through town.`,
    ];
  }
  return [
    `I took my ${listing.name} for a short ride around town.`,
    `I rode my ${listing.name} through ${city} to run a few errands.`,
    `I went for a smooth afternoon ride around ${city} on my ${listing.name}.`,
  ];
}

export function applyDriveVehicle(life: Life, id: string) {
  const issue = driveVehicleIssue(life, id);
  if (issue) return issue;
  const original = activeAsset(life, id)!;
  const listing = assetById.get(original.id)!;
  const motorcycle = listing.kind === 'motorcycles';
  const benefitsUsed = annualDriveBenefitsUsed(life);
  const tripsThisYear = original.history.filter((entry) => entry.year === life.year && entry.action === 'drive').length;
  const random = npcRandom(life, `drive-vehicle:${original.ownershipId}:${tripsThisYear}:${life.journal.length}`, life.year);
  const condition = original.condition;
  const reliability = original.reliability ?? 80;

  // Well-maintained vehicles rarely experience problems; worn vehicles carry higher incident odds.
  // Motorcycles carry a modest proportional road-risk adjustment without being overly punishing.
  const relPenalty = Math.max(0, (70 - reliability) / 220);
  const [accidentBase, breakdownBase, warningBase] = condition >= 90 ? [.005, .004, .015] :
    condition >= 70 ? [.01, .012, .035] :
      condition >= 50 ? [.02, .035, .08] : [.04, .08, .15];
  const accidentChance = Math.min(motorcycle ? .14 : .12, accidentBase * (motorcycle ? 1.18 : 1) + relPenalty * .2);
  const breakdownChance = Math.min(.18, breakdownBase + relPenalty * .35);
  const warningChance = Math.min(.25, warningBase + relPenalty * .4);

  const roll = random.next();
  const baseWear = condition >= 70 ? 1 : random.integer(1, 2);
  let nextCondition = clamp(condition - baseWear);
  let nextReliability = clamp(reliability - (tripsThisYear % 2 === 1 ? 1 : 0));
  let needsRepair = Boolean(original.needsRepair);
  let expense = 0;
  let expenseLabel: string | undefined;
  let title: string;
  let story: string;
  let effects: Effect | undefined;

  if (roll < accidentChance) {
    title = listing.trackOnly ? 'Track Spill' : motorcycle ? 'Riding Accident' : 'Traffic Accident';
    expenseLabel = listing.trackOnly ? 'Paddock recovery' : 'Roadside recovery';
    const damage = random.integer(14, 21);
    nextCondition = clamp(condition - damage);
    nextReliability = clamp(reliability - 6);
    const severeDamage = damage >= 18 || nextCondition < 40;
    if (severeDamage) needsRepair = true;
    const fine = Math.min(life.character.bank, Math.max(0, Math.round(propertyQuote(life, listing, original.city).price * .03)));
    expense = fine;
    const healthDrop = Math.min(Math.max(0, life.character.attributes.health - 15), random.integer(2, motorcycle ? 5 : 4));
    if (listing.trackOnly) {
      story = severeDamage
        ? (fine > 0
          ? `I had a minor low-side slide on the closed course while riding my ${listing.name}. Nobody was seriously hurt, and I paid for paddock recovery, but the motorcycle needs repairs before I can ride it again.`
          : `I had a minor low-side slide on the closed course while riding my ${listing.name}. Nobody was seriously hurt, though the motorcycle needs repairs before I can ride it again.`)
        : (fine > 0
          ? `I ran wide and had a minor spill during a private track session on my ${listing.name}. Nobody was seriously hurt, and I covered the recovery costs, though the motorcycle took visible wear.`
          : `I ran wide and had a minor spill during a private track session on my ${listing.name}. Nobody was seriously hurt, though the motorcycle will need attention soon.`);
    } else if (motorcycle) {
      story = severeDamage
        ? (fine > 0
          ? `I was involved in a minor traffic accident in ${life.character.city} while riding my ${listing.name}. Nobody was seriously hurt, and I paid for roadside recovery, but the motorcycle needs repairs before I can ride it again.`
          : `I was involved in a minor traffic accident in ${life.character.city} while riding my ${listing.name}. Nobody was seriously hurt, though the motorcycle needs repairs before I can ride it again.`)
        : (fine > 0
          ? `I had a minor spill in ${life.character.city} while riding my ${listing.name}. Nobody was seriously hurt, and I covered the roadside costs, though the motorcycle took visible wear.`
          : `I had a minor spill in ${life.character.city} while riding my ${listing.name}. Nobody was seriously hurt, though the motorcycle will need attention soon.`);
    } else {
      story = severeDamage
        ? (fine > 0
          ? `I was involved in a minor traffic accident in ${life.character.city} while driving my ${listing.name}. Nobody was seriously hurt, and I paid for roadside handling, but the car needs repairs before I can drive it again.`
          : `I was involved in a minor traffic accident in ${life.character.city} while driving my ${listing.name}. Nobody was seriously hurt, though the car needs repairs before I can drive it again.`)
        : (fine > 0
          ? `I had a minor fender-bender in ${life.character.city} while driving my ${listing.name}. Nobody was hurt, and I covered the roadside costs, though the car took visible wear.`
          : `I had a minor fender-bender in ${life.character.city} while driving my ${listing.name}. Nobody was hurt, though the car will need attention soon.`);
    }
    effects = { happiness: -3, stress: 3, ...(healthDrop > 0 ? { health: -healthDrop } : {}) };
  } else if (roll < accidentChance + breakdownChance) {
    title = motorcycle ? 'Motorcycle Breakdown' : 'Vehicle Breakdown';
    expenseLabel = listing.trackOnly ? 'Paddock recovery' : motorcycle ? 'Roadside recovery' : 'Tow cost';
    const wear = random.integer(11, 16);
    nextCondition = clamp(condition - wear);
    nextReliability = clamp(reliability - 5);
    needsRepair = true;
    const tow = Math.min(life.character.bank, Math.max(0, Math.round(propertyQuote(life, listing, original.city).price * .02)));
    expense = tow;
    if (listing.trackOnly) {
      story = tow > 0
        ? `My ${listing.name} broke down during a private track session. I paid for paddock recovery, and it will need repairs before I can ride it again.`
        : `My ${listing.name} stalled and broke down during a closed-course session. It will need repairs before I can take it back on track.`;
    } else if (motorcycle) {
      story = tow > 0
        ? `My ${listing.name} broke down during a ride around ${life.character.city}. I paid for roadside recovery, and it will need repairs before I can ride it again.`
        : `My ${listing.name} stalled and broke down during a ride around ${life.character.city}. It will need repairs before I can take it back on the road.`;
    } else {
      story = tow > 0
        ? `My ${listing.name} broke down during a drive around ${life.character.city}. I paid for a tow, and it will need repairs before it can be driven again.`
        : `My ${listing.name} stalled and broke down during a drive around ${life.character.city}. It will need repairs before I can take it back on the road.`;
    }
    effects = { happiness: -2, stress: 2 };
  } else if (roll < accidentChance + breakdownChance + warningChance) {
    title = motorcycle ? 'Mechanical Issue' : 'Warning Light';
    const wear = random.integer(5, 8);
    nextCondition = clamp(condition - wear);
    nextReliability = clamp(reliability - 3);
    story = listing.trackOnly
      ? random.pick([
        `My ${listing.name} felt rough during a private track session. I pitted in safely, though it could use a service soon.`,
        `I noticed an unusual mechanical rattle while running my ${listing.name} on the closed course. It should be serviced before my next track day.`,
      ])
      : motorcycle
        ? random.pick([
          `My ${listing.name} felt rough and sputtered during a ride around ${life.character.city}. I made it back safely, though it could use a service soon.`,
          `I noticed an unusual rattling noise while riding my ${listing.name} home. It should be serviced before the issue gets worse.`,
        ])
        : random.pick([
          `A dashboard warning light came on while driving my ${listing.name} around ${life.character.city}. I made it back safely, though it could use a service soon.`,
          `My ${listing.name} started making an unusual rattling noise on the way home. It should be serviced before the issue gets worse.`,
        ]);
    effects = { happiness: -1, stress: 1 };
  } else {
    title = listing.trackOnly ? 'Track Session' : motorcycle ? 'Motorcycle Ride' : 'Out for a Drive';
    story = motorcycle
      ? random.pick(routineRideStories(listing, life.character.city))
      : random.pick([
        `I took my ${listing.name} for a relaxing drive around ${life.character.city}.`,
        `I went for a late-night drive in my ${listing.name} to clear my head.`,
        `I spent the afternoon driving my ${listing.name} around town.`,
        `I took my ${listing.name} out for a weekend trip along quieter roads outside ${life.character.city}.`,
        `I ran a few errands and enjoyed a smooth cruise in my ${listing.name}.`,
      ]);
    // Shared annual diminishing returns across Cars and Motorcycles prevent mood farming by switching vehicles.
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
  const notice = recordNotice(life, 'life', title, story, effects);
  if (expense > 0 && expenseLabel) {
    notice.context = { money: { amount: -expense, label: expenseLabel } };
  }
  if (nextCondition !== condition) {
    notice.meter = resultMeter('Condition', condition, nextCondition);
  }
  return null;
}

function parentRoleLabel(person: Contact) {
  return person.role === 'Mother' ? 'mother' : person.role === 'Father' ? 'father' : 'parent';
}

export function parentalVehicleReserve(life: Life, parent: Contact, kind: VehicleKind = 'cars') {
  const profile = npcProfile(life, parent);
  return kind === 'motorcycles'
    ? Math.max(6000, Math.round(profile.commitments * 1.15))
    : Math.max(15000, Math.round(profile.commitments * 1.6));
}

export function parentalCarReserve(life: Life, parent: Contact) {
  return parentalVehicleReserve(life, parent, 'cars');
}

export function canParentAffordVehicleGift(life: Life, parent: Contact, price: number, kind: VehicleKind = 'cars') {
  const profile = npcProfile(life, parent);
  return profile.savings >= price + parentalVehicleReserve(life, parent, kind);
}

export function canParentAffordCarGift(life: Life, parent: Contact, price: number) {
  return canParentAffordVehicleGift(life, parent, price, 'cars');
}

type CarGiftTier = 'car-economy' | 'car-utility' | 'car-luxury' | 'car-luxury-flagship' | 'car-sports' | 'car-sports-high' | 'car-supercar';
type MotorcycleGiftTier = 'moto-economy' | 'moto-lifestyle' | 'moto-lifestyle-cruiser' | 'moto-sports' | 'moto-supersport' | 'moto-superbike';
type GiftTier = CarGiftTier | MotorcycleGiftTier;

function giftTierForVehicle(listing: AssetListing): GiftTier {
  if (listing.kind === 'motorcycles') {
    const category = motorcycleById.get(listing.id)?.category ?? 'economy';
    if (category === 'sports') {
      if (listing.price >= 2_400_000) return 'moto-superbike';
      if (listing.price >= 1_200_000) return 'moto-supersport';
      return 'moto-sports';
    }
    if (category === 'lifestyle') return listing.price >= 1_500_000 ? 'moto-lifestyle-cruiser' : 'moto-lifestyle';
    return 'moto-economy';
  }
  if (listing.category === 'sports') {
    if (listing.price >= 25_000_000) return 'car-supercar';
    if (listing.price >= 11_000_000) return 'car-sports-high';
    return 'car-sports';
  }
  if (listing.category === 'luxury') {
    return listing.price >= 20_000_000 ? 'car-luxury-flagship' : 'car-luxury';
  }
  return listing.category === 'utility' ? 'car-utility' : 'car-economy';
}

function tierAllowedForParent(tier: GiftTier, savings: number, income: number, reserve: number, price: number) {
  if (savings < price + reserve) return false;
  switch (tier) {
    case 'car-economy': return true;
    case 'car-utility': return savings >= 60000 && income >= 45000;
    case 'car-luxury': return savings >= 240000 && income >= 100000;
    case 'car-luxury-flagship': return savings >= 550000 && income >= 165000 && savings >= price + Math.max(reserve, 180000);
    case 'car-sports': return savings >= 200000 && income >= 95000;
    case 'car-sports-high': return savings >= 360000 && income >= 130000;
    case 'car-supercar': return savings >= 650000 && income >= 180000 && savings >= price + Math.max(reserve, 220000);
    case 'moto-economy': return true;
    case 'moto-lifestyle': return savings >= 30000 && income >= 35000;
    case 'moto-lifestyle-cruiser': return savings >= 55000 && income >= 50000;
    case 'moto-sports': return savings >= 75000 && income >= 60000;
    case 'moto-supersport': return savings >= 115000 && income >= 75000;
    case 'moto-superbike': return savings >= 320000 && income >= 125000 && savings >= price + Math.max(reserve, 130000);
  }
}

function tierWeightForParent(tier: GiftTier, savings: number, income: number) {
  const ultraWealthy = savings >= 650000 && income >= 180000;
  const wealthy = savings >= 240000 && income >= 100000;
  const comfortable = savings >= 55000 && income >= 50000;
  switch (tier) {
    case 'car-economy': return ultraWealthy ? 34 : wealthy ? 50 : 68;
    case 'car-utility': return ultraWealthy ? 32 : wealthy ? 34 : 32;
    case 'car-luxury': return ultraWealthy ? 20 : 12;
    case 'car-luxury-flagship': return 2;
    case 'car-sports': return ultraWealthy ? 7 : 4;
    case 'car-sports-high': return ultraWealthy ? 4 : 2;
    case 'car-supercar': return 1;
    case 'moto-economy': return wealthy ? 44 : comfortable ? 60 : 78;
    case 'moto-lifestyle': return wealthy ? 28 : comfortable ? 26 : 22;
    case 'moto-lifestyle-cruiser': return wealthy ? 14 : 10;
    case 'moto-sports': return wealthy ? 8 : 4;
    case 'moto-supersport': return wealthy ? 5 : 2;
    case 'moto-superbike': return 1;
  }
}

export function canParentGiftVehicle(life: Life, parent: Contact, listing: AssetListing, price: number) {
  if ((listing.kind !== 'cars' && listing.kind !== 'motorcycles') || listing.legacy || listing.trackOnly) return false;
  const profile = npcProfile(life, parent);
  const reserve = parentalVehicleReserve(life, parent, listing.kind);
  const tier = giftTierForVehicle(listing);
  return tierAllowedForParent(tier, profile.savings, profile.income, reserve, price);
}

export function selectParentalVehicle(life: Life, parent: Contact, kind: VehicleKind, seedKey: string) {
  const profile = npcProfile(life, parent);
  const reserve = parentalVehicleReserve(life, parent, kind);
  if (profile.savings <= reserve) return null;
  const activeIds = new Set(ownedAssets(life).map(({ id }) => id));
  const registry = kind === 'cars' ? carRegistry : motorcycleRegistry;

  const eligible = registry
    .map((entry) => assetById.get(entry.id))
    .filter((listing): listing is AssetListing => !!listing && !listing.legacy && !listing.trackOnly && !activeIds.has(listing.id))
    .map((listing) => {
      const quote = propertyQuote(life, listing, life.character.city);
      const tier = giftTierForVehicle(listing);
      return { listing, quote, tier };
    })
    .filter(({ quote, tier }) => tierAllowedForParent(tier, profile.savings, profile.income, reserve, quote.price));

  if (!eligible.length) return null;

  // Group by tier so category weights stay balanced regardless of how many models exist in each class.
  const counts = new Map<GiftTier, number>();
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

export function selectParentalCar(life: Life, parent: Contact, seedKey: string) {
  return selectParentalVehicle(life, parent, 'cars', seedKey);
}

function giftSeenKey(kind: VehicleKind) {
  return kind === 'motorcycles' ? parentalMotorcycleGiftSeenKey : parentalCarGiftSeenKey;
}

function hasPendingVehicleGift(life: Life, kind?: VehicleKind) {
  return life.notices.some(({ details }) => {
    if (!details) return false;
    if (kind === 'cars') return details.kind === 'car-gift';
    if (kind === 'motorcycles') return details.kind === 'motorcycle-gift';
    return details.kind === 'car-gift' || details.kind === 'motorcycle-gift';
  });
}

function hasReceivedVehicleGiftBefore(life: Life, kind: VehicleKind) {
  return life.property.owned.some((asset) => asset.source === 'gift' && assetById.get(asset.id)?.kind === kind);
}

function hasReceivedVehicleGiftThisYear(life: Life) {
  return life.property.owned.some((asset) => asset.source === 'gift' && asset.year === life.year && isVehicle(asset));
}

function hasAskedForVehicleThisYear(life: Life) {
  return life.usedActions.includes(askVehicleActionKey) || life.usedActions.includes(askCarActionKey);
}

function grantParentalVehicleGift(
  life: Life,
  parent: Contact,
  listing: AssetListing,
  quote: ReturnType<typeof propertyQuote>,
) {
  if (listing.kind !== 'cars' && listing.kind !== 'motorcycles') return null;
  if (!parent.alive || !isParent(life, parent.id) || activeNpcCustody(life, parent.id)) return null;
  if (ownedVehiclesByKind(life, listing.kind).length > 0 || hasReceivedVehicleGiftBefore(life, listing.kind)) return null;
  if (hasReceivedVehicleGiftThisYear(life)) return null;
  if (!canParentGiftVehicle(life, parent, listing, quote.price)) return null;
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

function eligibleGiftOfferForKind(life: Life, kind: VehicleKind) {
  if (ownedVehiclesByKind(life, kind).length > 0 || hasReceivedVehicleGiftBefore(life, kind)) return null;
  if (life.seen.includes(giftSeenKey(kind)) || hasPendingVehicleGift(life)) return null;
  const candidates = life.family
    .filter((parent) => parent.alive && isParent(life, parent.id) && !activeNpcCustody(life, parent.id) &&
      parent.bond.affection >= 52 && parent.bond.trust >= 46 && parent.bond.resentment <= 35)
    .map((parent) => ({ parent, offer: selectParentalVehicle(life, parent, kind, `parent-${kind}-offer:${parent.id}`) }))
    .filter((entry): entry is { parent: Contact; offer: NonNullable<ReturnType<typeof selectParentalVehicle>> } => !!entry.offer)
    .sort((a, b) => (npcProfile(life, b.parent).savings + b.parent.bond.affection * 100) -
      (npcProfile(life, a.parent).savings + a.parent.bond.affection * 100));
  return candidates[0] ?? null;
}

export function offerParentalVehicleGift(life: Life, graduated = false) {
  if (life.character.causeOfDeath || activePrison(life) || life.travel?.active) return;
  if (life.character.age < vehicleGiftAge) return;
  if (hasPendingVehicleGift(life) || hasReceivedVehicleGiftThisYear(life)) return;
  if (life.usedActions.includes(vehicleGiftCheckedKey)) return;

  const carPossible = ownedCars(life).length === 0 && !hasReceivedVehicleGiftBefore(life, 'cars') && !life.seen.includes(parentalCarGiftSeenKey);
  const motoPossible = ownedMotorcycles(life).length === 0 && !hasReceivedVehicleGiftBefore(life, 'motorcycles') && !life.seen.includes(parentalMotorcycleGiftSeenKey);
  if (!carPossible && !motoPossible) return;

  // Defer until pending decisions (e.g., graduation-plan) finish so graduation gift opportunities are not lost.
  if (life.pending) {
    const marker = graduated ? deferredGraduationGiftKey : deferredBirthdayGiftKey;
    if (!life.usedActions.includes(deferredGraduationGiftKey) && !life.usedActions.includes(marker)) {
      life.usedActions.push(marker);
    }
    return;
  }

  life.usedActions.push(vehicleGiftCheckedKey);

  const carCandidate = carPossible ? eligibleGiftOfferForKind(life, 'cars') : null;
  const motoCandidate = motoPossible ? eligibleGiftOfferForKind(life, 'motorcycles') : null;
  if (!carCandidate && !motoCandidate) return;

  let chosenKind: VehicleKind;
  if (carCandidate && motoCandidate) {
    const age = life.character.age;
    // Younger teens lean slightly more toward motorcycles; older teens/graduates lean toward cars when affordable.
    const preferMotoChance = graduated ? .30 : age === 15 ? .65 : age <= 17 ? .50 : .32;
    chosenKind = npcRandom(life, 'parent-vehicle-kind', life.year).next() < preferMotoChance ? 'motorcycles' : 'cars';
  } else {
    chosenKind = carCandidate ? 'cars' : 'motorcycles';
  }

  const chosen = chosenKind === 'cars' ? carCandidate! : motoCandidate!;
  const { parent, offer } = chosen;
  const profile = npcProfile(life, parent);
  const age = life.character.age;
  const birthdayMilestone = age === 16 || age === 18 || age === 21;
  const baseChance = graduated ? .22 : age === 15 ? .06 : age <= 21 ? (birthdayMilestone ? .16 : .09) : .03;
  const bondBonus = (parent.bond.affection + parent.bond.trust - 100) / 1400;
  const empathyBonus = (profile.traits.empathy - 50) / 1200;
  const chance = Math.max(.02, Math.min(.36, baseChance + bondBonus + empathyBonus));
  const random = npcRandom(life, `parent-${chosenKind}-chance:${parent.id}`, life.year);
  if (random.next() >= chance) return;

  life.seen.push(giftSeenKey(chosenKind));
  const role = parentRoleLabel(parent);
  const title = chosenKind === 'motorcycles'
    ? (life.property.owned.some(isMotorcycle) ? 'A Motorcycle from Family' : 'My First Motorcycle!')
    : (life.property.owned.some(isCar) ? 'A Car from Family' : 'My First Car!');
  const text = graduated
    ? `My ${role}, ${parent.name}, decided to celebrate my graduation by surprising me with a ${offer.listing.name}.`
    : `My ${role}, ${parent.name}, decided to surprise me with a ${offer.listing.name} for my birthday.`;
  const notice = recordNotice(life, 'family', title, text);
  notice.details = chosenKind === 'motorcycles'
    ? { kind: 'motorcycle-gift', person: parent.id, vehicle: offer.listing.id, price: offer.quote.price }
    : { kind: 'car-gift', person: parent.id, vehicle: offer.listing.id, price: offer.quote.price };
}

export function offerParentalCarGift(life: Life, graduated = false) {
  offerParentalVehicleGift(life, graduated);
}

export function processDeferredParentalVehicleGift(life: Life) {
  if (life.pending || life.character.causeOfDeath || activePrison(life)) return;
  const graduated = life.usedActions.includes(deferredGraduationGiftKey);
  const birthday = life.usedActions.includes(deferredBirthdayGiftKey);
  if (!graduated && !birthday) return;
  life.usedActions = life.usedActions.filter((key) => key !== deferredGraduationGiftKey && key !== deferredBirthdayGiftKey);
  offerParentalVehicleGift(life, graduated);
}

export function processDeferredParentalCarGift(life: Life) {
  processDeferredParentalVehicleGift(life);
}

export function respondToVehicleGift(
  life: Life,
  detail: Extract<FamilyDetails, { kind: 'car-gift' | 'motorcycle-gift' }>,
  response: FamilyResponse,
) {
  const expectedKind: VehicleKind = detail.kind === 'motorcycle-gift' ? 'motorcycles' : 'cars';
  const acceptKey: FamilyResponse = expectedKind === 'motorcycles' ? 'accept-motorcycle' : 'accept-car';
  const declineKey: FamilyResponse = expectedKind === 'motorcycles' ? 'decline-motorcycle' : 'decline-car';
  const noun = expectedKind === 'motorcycles' ? 'motorcycle' : 'car';
  if (response !== acceptKey && response !== declineKey) return `Choose whether to accept or decline the ${noun}.`;
  const parent = findContact(life, detail.person);
  const listing = assetById.get(detail.vehicle);
  if (!parent || !listing || listing.kind !== expectedKind) {
    record(life, 'family', 'The vehicle gift offer could no longer be completed.');
    return null;
  }

  if (response === declineKey) {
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
  if (ownedVehiclesByKind(life, expectedKind).length > 0 || hasReceivedVehicleGiftBefore(life, expectedKind) || hasReceivedVehicleGiftThisYear(life)) {
    const story = `Since I already had a vehicle arrangement, ${parent.name} held off on buying the ${listing.name}.`;
    remember(life, parent, story);
    record(life, 'family', story);
    return null;
  }
  const quote = propertyQuote(life, listing, life.character.city);
  if (!canParentGiftVehicle(life, parent, listing, quote.price)) {
    const story = `${parent.name} reviewed their finances and realized buying the ${listing.name} would stretch their savings too thin, so they held off on the gift.`;
    remember(life, parent, story);
    record(life, 'family', story);
    return null;
  }
  const created = grantParentalVehicleGift(life, parent, listing, quote);
  if (!created) {
    record(life, 'family', `${parent.name} was unable to complete the ${listing.name} gift right now.`);
    return null;
  }
  const story = `I accepted the ${listing.name} from ${parent.name}. It is now listed under my vehicles.`;
  remember(life, parent, story);
  record(life, 'family', story, { happiness: 5 });
  return null;
}

export function respondToCarGift(
  life: Life,
  detail: Extract<FamilyDetails, { kind: 'car-gift' }>,
  response: FamilyResponse,
) {
  return respondToVehicleGift(life, detail, response);
}

export function askForVehicleIssue(life: Life, parentId: string, kind: VehicleKind) {
  if (life.character.causeOfDeath) return 'This life has already ended.';
  if (life.pending) return 'Resolve the pending decision first.';
  if (activePrison(life)) return 'Unavailable during incarceration.';
  if (isHospitalized(life)) return 'Unavailable while hospitalized.';
  if (life.travel?.active) return 'Available when you return home.';
  if (life.character.age < vehicleGiftAge) return `Available from age ${vehicleGiftAge}.`;
  const parent = life.family.find(({ id, alive }) => id === parentId && alive);
  if (!parent || !isParent(life, parent.id) || activeNpcCustody(life, parent.id)) return 'This parent is unavailable.';
  const noun = kind === 'motorcycles' ? 'motorcycle' : 'car';
  if (ownedVehiclesByKind(life, kind).length > 0) return `You already own a ${noun}.`;
  if (hasReceivedVehicleGiftBefore(life, kind)) return `Your parents already gifted you a ${noun}.`;
  if (hasPendingVehicleGift(life)) return 'Respond to the current vehicle gift offer first.';
  if (hasReceivedVehicleGiftThisYear(life)) return 'Your parents already gifted you a vehicle this year.';
  if (hasAskedForVehicleThisYear(life)) return 'You already asked your parents for a vehicle this year.';
  return null;
}

export function askForCarIssue(life: Life, parentId: string) {
  return askForVehicleIssue(life, parentId, 'cars');
}

export function askForMotorcycleIssue(life: Life, parentId: string) {
  return askForVehicleIssue(life, parentId, 'motorcycles');
}

export function applyAskForVehicle(life: Life, parentId: string, kind: VehicleKind) {
  const issue = askForVehicleIssue(life, parentId, kind);
  if (issue) return issue;
  const parent = life.family.find(({ id }) => id === parentId)!;
  const role = parentRoleLabel(parent);
  const noun = kind === 'motorcycles' ? 'motorcycle' : 'car';
  const declineTitle = kind === 'motorcycles' ? 'Motorcycle Request Declined' : 'Car Request Declined';
  const giftTitle = kind === 'motorcycles' ? 'A Motorcycle from Family' : 'A Car from Family';
  life.usedActions.push(askVehicleActionKey);

  const offer = selectParentalVehicle(life, parent, kind, `ask-${kind}:${parent.id}`);
  if (!offer || !canParentGiftVehicle(life, parent, offer.listing, offer.quote.price)) {
    const story = `My ${role} said we could not afford a ${noun} right now.`;
    remember(life, parent, story);
    recordNotice(life, 'family', declineTitle, story, { happiness: -1 });
    return null;
  }

  const profile = npcProfile(life, parent);
  const { affection, trust, resentment } = parent.bond;
  const discipline = life.character.attributes.discipline;
  const reserve = parentalVehicleReserve(life, parent, kind);
  const comfortScale = kind === 'motorcycles' ? 3500 : 6000;
  const comfort = Math.min(18, Math.round((profile.savings - offer.quote.price - reserve) / comfortScale));
  const score = affection * .34 + trust * .36 + profile.traits.empathy * .18 + discipline * .12 + comfort - resentment * .65 - 16;
  const roll = npcRandom(life, `ask-${kind}-roll:${parent.id}`, life.year).integer(0, 100);

  if (roll < clamp(Math.round(score))) {
    const created = grantParentalVehicleGift(life, parent, offer.listing, offer.quote);
    if (created) {
      const seenKey = giftSeenKey(kind);
      if (!life.seen.includes(seenKey)) life.seen.push(seenKey);
      const story = `I asked ${parent.name} for a ${noun}, and they agreed to buy me a ${offer.listing.name}.`;
      remember(life, parent, story);
      recordNotice(life, 'family', giftTitle, story, { happiness: 5 });
      return null;
    }
  }

  const story = discipline < 45
    ? `My ${role} said they wanted me to be more responsible first.`
    : `My ${role} told me I should save up for my own ${noun}.`;
  remember(life, parent, story);
  recordNotice(life, 'family', declineTitle, story, { happiness: -1 });
  return null;
}

export function applyAskForCar(life: Life, parentId: string) {
  return applyAskForVehicle(life, parentId, 'cars');
}

export function applyAskForMotorcycle(life: Life, parentId: string) {
  return applyAskForVehicle(life, parentId, 'motorcycles');
}
