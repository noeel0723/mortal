import { carRegistry } from '../data/cars.ts';
import type { CarCategory } from '../data/cars.ts';
import { countries, countryOf } from '../data/geography.ts';
import { assetById } from '../data/shops.ts';
import type { AssetListing } from '../data/shops.ts';
import { recordNotice } from './eventNotices.ts';
import { clamp, postTransaction } from './journal.ts';
import { activeNpcCustody } from './legalStatus.ts';
import { ensureNpc, isParent, npcProfile, npcRandom, remember } from './npcs.ts';
import { activeAsset, independentDrivingAge, isCar, makeOwnership, ownedAssets, propertyQuote, vehicleGiftAge } from './property.ts';
import type { OwnedAsset } from './property.ts';
import { activePrison } from './prisonState.ts';
import { findContact } from './school.ts';
import type { Contact, Effect, FamilyDetails, FamilyResponse, Life } from './types.ts';

const annualDriveLimit = 3;
const driveActionPrefix = 'drive-car:';
const askCarActionKey = 'ask-for-car';
const parentalGiftSeenKey = 'parental-car-gift';

function annualDrivesUsed(life: Life) {
  return life.usedActions.filter((key) => key.startsWith(driveActionPrefix)).length;
}

export function ownedCars(life: Life) {
  return ownedAssets(life).filter(isCar);
}

export function driveVehicleIssue(life: Life, id: string) {
  if (life.character.causeOfDeath) return 'This life has already ended.';
  if (life.pending) return 'Resolve the pending decision first.';
  if (activePrison(life)) return 'Unavailable during incarceration.';
  if (life.travel?.active) return 'Your vehicle is not with you while traveling.';
  const asset = activeAsset(life, id);
  const listing = asset ? assetById.get(asset.id) : undefined;
  if (!asset || !listing || listing.kind !== 'cars') return 'Choose an owned car to drive.';
  if (asset.sale) return 'This vehicle has already been sold.';
  if (asset.city !== life.character.city) return `This vehicle is parked in ${asset.city}.`;
  const minAge = independentDrivingAge(life, 'cars');
  if (life.character.age < minAge) {
    return `Independent driving is available from age ${minAge} in ${countries[countryOf(life.character.city)].name}.`;
  }
  if (asset.condition < 30) return 'This vehicle is in critical condition. Service or repair it before driving.';
  if (annualDrivesUsed(life) >= annualDriveLimit) return 'You have already gone out for enough drives this year.';
  return null;
}

export function applyDriveVehicle(life: Life, id: string) {
  const issue = driveVehicleIssue(life, id);
  if (issue) return issue;
  const original = activeAsset(life, id)!;
  const listing = assetById.get(original.id)!;
  const used = annualDrivesUsed(life);
  const random = npcRandom(life, `drive-vehicle:${original.ownershipId}:${used}`, life.year);
  const condition = original.condition;
  const reliability = original.reliability ?? 80;
  const poorFactor = condition < 50 ? 3.2 : condition < 70 ? 2 : condition < 90 ? 1.2 : 0.65;
  const relPenalty = Math.max(0, (70 - reliability) / 140);
  const accidentChance = Math.min(.14, .012 * poorFactor + relPenalty * .25);
  const breakdownChance = Math.min(.18, .018 * poorFactor + relPenalty * .45);
  const minorIssueChance = Math.min(.26, .04 * poorFactor + relPenalty * .5);

  const roll = random.next();
  const baseWear = random.integer(2, 3);
  let nextCondition = clamp(condition - baseWear);
  let nextReliability = clamp(reliability - 1);
  let expense = 0;
  let title = 'Out for a Drive';
  let story: string;
  let effects: Effect | undefined;

  if (roll < accidentChance) {
    const damage = random.integer(14, 21);
    nextCondition = clamp(condition - damage);
    nextReliability = clamp(reliability - 6);
    const fine = Math.min(life.character.bank, Math.max(0, Math.round(propertyQuote(life, listing, original.city).price * .035)));
    expense = fine;
    const healthDrop = Math.min(Math.max(0, life.character.attributes.health - 15), random.integer(2, 4));
    title = 'Minor Traffic Accident';
    story = fine > 0
      ? `I was involved in a minor traffic accident while driving my ${listing.name}. Nobody was seriously hurt, but the car took visible damage and I paid for roadside handling.`
      : `I had a minor traffic accident while driving my ${listing.name}. Nobody was seriously hurt, though the car will need repairs soon.`;
    effects = { happiness: -3, stress: 3, ...(healthDrop > 0 ? { health: -healthDrop } : {}) };
  } else if (roll < accidentChance + breakdownChance) {
    const wear = random.integer(12, 17);
    nextCondition = clamp(condition - wear);
    nextReliability = clamp(reliability - 5);
    const tow = Math.min(life.character.bank, Math.max(0, Math.round(propertyQuote(life, listing, original.city).price * .022)));
    expense = tow;
    title = 'Vehicle Breakdown';
    story = tow > 0
      ? `My ${listing.name} broke down partway through the drive. I paid for a tow and will need to have it repaired.`
      : `My ${listing.name} stalled and broke down during the drive. It will need repairs before heading back out.`;
    effects = { happiness: -2, stress: 2 };
  } else if (roll < accidentChance + breakdownChance + minorIssueChance) {
    const wear = random.integer(6, 9);
    nextCondition = clamp(condition - wear);
    nextReliability = clamp(reliability - 3);
    title = 'Mechanical Warning';
    story = random.pick([
      `A warning light came on while driving my ${listing.name}. I made it home safely, though it needs a service soon.`,
      `My ${listing.name} started making an unusual rattling noise on the drive back. It could use a checkup soon.`,
    ]);
    effects = { happiness: -1, stress: 1 };
  } else {
    story = random.pick([
      `I took my ${listing.name} for a relaxing drive around ${life.character.city}.`,
      `I went for a late-night drive in my ${listing.name} to clear my head.`,
      `I spent the afternoon driving my ${listing.name} around town.`,
      `I took my ${listing.name} out for a weekend trip along quieter roads.`,
    ]);
    // Diminishing returns prevent unlimited Happiness farming across repeated drives.
    if (used === 0) effects = { happiness: 2, stress: -1 };
    else if (used === 1) effects = { happiness: 1 };
  }

  if (expense > 0) {
    postTransaction(life, `Roadside assistance · ${listing.name}`, -expense, 'maintenance', { kind: 'asset', ref: original.ownershipId });
  }
  const updated: OwnedAsset = {
    ...original,
    condition: nextCondition,
    reliability: nextReliability,
    history: [...original.history, { year: life.year, action: 'drive', amount: -expense, condition: nextCondition }].slice(-40),
  };
  life.property.owned = life.property.owned.map((entry) => entry.ownershipId === updated.ownershipId ? updated : entry);
  life.usedActions.push(`${driveActionPrefix}${used + 1}`);
  recordNotice(life, 'life', title, story, effects);
  return null;
}

function parentRoleLabel(person: Contact) {
  return person.role === 'Mother' ? 'mother' : person.role === 'Father' ? 'father' : 'parent';
}

function parentalCarReserve(life: Life, parent: Contact) {
  const profile = npcProfile(life, parent);
  return Math.max(12000, Math.round(profile.commitments * 1.6));
}

function allowedGiftCategories(savings: number, income: number): CarCategory[] {
  if (savings >= 600000 && income >= 180000) return ['luxury', 'sports', 'utility'];
  if (savings >= 240000 && income >= 95000) return ['luxury', 'utility', 'economy', 'sports'];
  if (savings >= 75000 && income >= 55000) return ['economy', 'utility'];
  return ['economy'];
}

export function selectParentalCar(life: Life, parent: Contact, seedKey: string) {
  const profile = npcProfile(life, parent);
  const reserve = parentalCarReserve(life, parent);
  const budget = profile.savings - reserve;
  if (budget <= 0) return null;
  const activeIds = new Set(ownedAssets(life).map(({ id }) => id));
  const candidates = carRegistry
    .map((car) => assetById.get(car.id))
    .filter((listing): listing is AssetListing => !!listing && !listing.legacy && !activeIds.has(listing.id))
    .map((listing) => ({ listing, quote: propertyQuote(life, listing, life.character.city) }))
    .filter(({ quote }) => quote.price <= budget);
  if (!candidates.length) return null;

  const preferred = allowedGiftCategories(profile.savings, profile.income);
  const tiered = candidates.filter(({ listing }) => listing.category && preferred.includes(listing.category));
  const pool = tiered.length ? tiered : candidates.filter(({ listing }) => listing.category === 'economy');
  const usable = pool.length ? pool : candidates;

  // Keep exceptionally expensive sports cars rare unless the parent truly has ample wealth above the car price.
  const realistic = usable.filter(({ listing, quote }) =>
    listing.category !== 'sports' || quote.price <= 80000 || profile.savings >= quote.price + Math.max(reserve, 160000));
  const finalPool = realistic.length ? realistic : usable;
  const random = npcRandom(life, seedKey, life.year);
  return random.pick(finalPool);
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
  const profile = ensureNpc(life, parent);
  if (profile.savings < quote.price) return null;
  if (ownedAssets(life).some(({ id }) => id === listing.id)) return null;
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
  if (life.character.causeOfDeath || life.pending || activePrison(life) || life.travel?.active) return;
  if (life.character.age < vehicleGiftAge) return;
  if (ownedCars(life).length > 0 || hasReceivedCarGiftBefore(life)) return;
  if (life.seen.includes(parentalGiftSeenKey) || hasPendingCarGift(life)) return;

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
  const milestone = graduated || age === 16 || age === 18 || age === 21;
  const baseChance = age <= 21 ? (milestone ? .22 : .11) : .035;
  const bondBonus = (parent.bond.affection + parent.bond.trust - 100) / 1400;
  const empathyBonus = (profile.traits.empathy - 50) / 1200;
  const chance = Math.max(.02, Math.min(.38, baseChance + bondBonus + empathyBonus));
  const random = npcRandom(life, `parent-car-chance:${parent.id}`, life.year);
  if (random.next() >= chance) return;

  life.seen.push(parentalGiftSeenKey);
  const role = parentRoleLabel(parent);
  const occasion = graduated ? 'graduation' : 'birthday';
  const title = life.property.owned.some(isCar) ? 'A Car from Family' : 'My First Car!';
  const text = `My ${role}, ${parent.name}, decided to surprise me with a ${offer.listing.name} for my ${occasion}.`;
  const notice = recordNotice(life, 'family', title, text);
  notice.details = { kind: 'car-gift', person: parent.id, vehicle: offer.listing.id, price: offer.quote.price };
}

export function respondToCarGift(
  life: Life,
  detail: Extract<FamilyDetails, { kind: 'car-gift' }>,
  response: FamilyResponse,
) {
  if (response !== 'accept-car' && response !== 'decline-car') return 'Choose whether to accept or decline the car.';
  const parent = findContact(life, detail.person);
  const listing = assetById.get(detail.vehicle);
  if (!parent || !listing || listing.kind !== 'cars') return 'This gift offer is no longer available.';

  if (response === 'decline-car') {
    const story = `I thanked ${parent.name} for offering me a ${listing.name}, but politely declined.`;
    remember(life, parent, story);
    recordNotice(life, 'family', 'Gift Declined', story);
    return null;
  }

  if (!parent.alive) return `${parent.name} is no longer able to complete this gift.`;
  if (ownedAssets(life).some(({ id }) => id === listing.id)) {
    const story = `I already owned a ${listing.name}, so ${parent.name} held off on the purchase.`;
    recordNotice(life, 'family', 'Gift Unavailable', story);
    return null;
  }
  const quote = propertyQuote(life, listing, life.character.city);
  const profile = npcProfile(life, parent);
  if (profile.savings < quote.price) {
    const story = `${parent.name} checked their finances again and realized they could no longer cover the ${listing.name}.`;
    recordNotice(life, 'family', 'Gift Unavailable', story);
    return null;
  }
  const created = grantParentalCarGift(life, parent, listing, quote);
  if (!created) return 'Unable to complete the vehicle gift right now.';
  const story = `I accepted the ${listing.name} from ${parent.name}. It is now listed under my vehicles.`;
  remember(life, parent, story);
  recordNotice(life, 'family', 'New Vehicle Received', story, { happiness: 5 });
  return null;
}

export function askForCarIssue(life: Life, parentId: string) {
  if (life.character.causeOfDeath) return 'This life has already ended.';
  if (life.pending) return 'Resolve the pending decision first.';
  if (activePrison(life)) return 'Unavailable during incarceration.';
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
  if (!offer) {
    const story = `My ${role} said we could not afford a car right now.`;
    remember(life, parent, story);
    recordNotice(life, 'family', 'Car Request Declined', story, { happiness: -1 });
    return null;
  }

  const profile = npcProfile(life, parent);
  const { affection, trust, resentment } = parent.bond;
  const discipline = life.character.attributes.discipline;
  const comfort = Math.min(18, Math.round((profile.savings - offer.quote.price) / 6000));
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
