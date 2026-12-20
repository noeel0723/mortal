import { carById } from '../data/cars.ts';
import { houseAmenitySpecs } from '../data/houseAmenities.ts';
import type { HouseAmenityId } from '../data/houseAmenities.ts';
import { nationalEconomies } from '../data/cityEconomies.ts';
import { motorcycleById } from '../data/motorcycles.ts';
import { policyForCity } from '../data/nationalPolicies.ts';
import { assetById, starterHome } from '../data/shops.ts';
import type { AssetListing } from '../data/shops.ts';
import { recordNotice, resultMeter } from './eventNotices.ts';
import { jointTitle, moveHousehold, settleJointAsset } from './household.ts';
import { clamp, postTransaction } from './journal.ts';
import { ensureNpc, isParent, npcProfile, npcRandom } from './npcs.ts';
import { indexedCents, localExpense, wholeDollarCents } from './pricing.ts';
import { national } from './world.ts';
import { worldBounds } from './worldTypes.ts';
import { countryOf } from '../data/geography.ts';
import type { CountryId } from '../data/geography.ts';
import { worldForCity } from './internationalWorld.ts';
import { skillRandom } from './skills.ts';
import type { City, Life } from './types.ts';

export type OwnedAsset = { id: string; year: number; source: 'purchase' | 'gift' | 'inheritance'; city: City;
  acquisitionCountry?: CountryId;
  giftedBy?: string;
  needsRepair?: boolean;
  acquisition: { price: number; priceIndex: number; marketIndex: number } | null; ownershipId: string;
  condition: number; reliability: number | null; improvements: number;
  amenities?: HouseAmenityId[];
  history: { year: number; action: AssetOperation | 'wear' | 'borrow' | 'drive' | 'gift'; amount: number; condition: number }[];
  sale: { year: number; proceeds: number; fee: number; giftedTo?: string } | null;
  rental: { offered: boolean; occupied: boolean; income: number; expenses: number; vacancies: number; lastYear: number | null; lastRent: number } | null };
export type PropertyState = { residence: string; owned: OwnedAsset[] };
export const assetOperations = ['maintain', 'renovate', 'service', 'repair', 'sell', 'offer-rental', 'end-rental'] as const;
export type AssetOperation = typeof assetOperations[number];
export type PropertyAction = { type: 'buy-asset'; id: string } | { type: 'rent-home' } |
  { type: 'ask-for-home'; parent: string } | { type: 'move-into-home'; id: string } |
  { type: 'manage-asset'; id: string; operation: AssetOperation } |
  { type: 'drive-vehicle'; id: string } |
  { type: 'vehicle-ride-together'; id: string; person: string } |
  { type: 'house-add-amenity'; id: string; amenity: HouseAmenityId } |
  { type: 'house-use-amenity'; id: string; amenity: HouseAmenityId } |
  { type: 'gift-asset'; id: string; person: string } |
  { type: 'ask-for-car'; parent: string } |
  { type: 'ask-for-motorcycle'; parent: string };

export const movingAge = 18;
export const vehicleGiftAge = 15;
export const movingFee = 3500;
export const initialProperty = (): PropertyState => ({ residence: 'family', owned: [] });

export const ownedAssets = (life: Life) => life.property.owned.filter((asset) => asset.sale === null);
export const isHouse = (asset: OwnedAsset) => assetById.get(asset.id)?.kind === 'houses';
export const isCar = (asset: OwnedAsset) => assetById.get(asset.id)?.kind === 'cars';
export const isMotorcycle = (asset: OwnedAsset) => assetById.get(asset.id)?.kind === 'motorcycles';
export const isVehicle = (asset: OwnedAsset) => isCar(asset) || isMotorcycle(asset);

export type VehicleConditionTone = 'excellent' | 'good' | 'fair' | 'poor' | 'critical';
export function vehicleConditionLabel(condition: number) {
  if (condition >= 90) return 'Excellent';
  if (condition >= 70) return 'Good';
  if (condition >= 50) return 'Fair';
  if (condition >= 30) return 'Poor';
  return 'Critical';
}
export function vehicleConditionTone(condition: number): VehicleConditionTone {
  if (condition >= 90) return 'excellent';
  if (condition >= 70) return 'good';
  if (condition >= 50) return 'fair';
  if (condition >= 30) return 'poor';
  return 'critical';
}

export function independentDrivingAge(life: Life, kind: 'cars' | 'motorcycles' = 'cars') {
  const legal = policyForCity(life.character.city).legal;
  return (kind === 'motorcycles' ? legal.motorcycle : legal.driving) ?? 18;
}

export function makeOwnership(
  asset: Pick<OwnedAsset, 'id' | 'year' | 'source' | 'city' | 'acquisition' | 'giftedBy'>,
  sequence: number,
): OwnedAsset {
  const home = assetById.get(asset.id)?.kind === 'houses';
  return {
    id: asset.id, year: asset.year, source: asset.source, city: asset.city, acquisition: asset.acquisition,
    ...(asset.giftedBy ? { giftedBy: asset.giftedBy } : {}),
    acquisitionCountry: countryOf(asset.city), ownershipId: `owned-${asset.year}-${sequence}-${asset.id}`, condition: 100, reliability: home ? null : 95, improvements: 0,
    history: [], sale: null, rental: home ? { offered: false, occupied: false, income: 0, expenses: 0, vacancies: 0, lastYear: null, lastRent: 0 } : null,
  };
}

export function propertyQuote(life: Life, listing: AssetListing, city = life.character.city) {
  const world = worldForCity(life, city);
  const market = world.cities[city];
  const countryProfile = nationalEconomies[countryOf(city)];
  const countryHousing = Math.round(countryProfile.wages * .6 + countryProfile.cost * .4);
  const marketIndex = listing.kind === 'houses'
    ? Math.max(worldBounds.localIndex[0], Math.min(worldBounds.localIndex[1], indexedCents(market.housing, countryHousing)))
    : Math.round(7000 + market.cost * .3);
  const priceIndex = national(world).priceIndex;
  return { price: wholeDollarCents(indexedCents(listing.price, priceIndex, marketIndex)), marketIndex, priceIndex };
}

export function currentAssetValue(life: Life, asset: OwnedAsset) {
  const listing = assetById.get(asset.id)!;
  const local = propertyQuote(life, listing, asset.city).price;
  if (isHouse(asset)) {
    const amenityBps = (asset.amenities ?? []).reduce((sum, id) => sum + (houseAmenitySpecs[id]?.valueBoostBps ?? 0), 0);
    return wholeDollarCents(indexedCents(local, 6400 + 36 * asset.condition, 10000 + 425 * asset.improvements + amenityBps));
  }
  const depreciation = Math.max(.16, .89 ** Math.max(1, life.year - asset.year + 1));
  return wholeDollarCents(indexedCents(local, Math.round(depreciation * 10000), 4100 + 38 * asset.condition + 21 * (asset.reliability ?? 0)));
}

export function assetSaleQuote(life: Life, asset: OwnedAsset) {
  const value = currentAssetValue(life, asset);
  const fee = wholeDollarCents(indexedCents(value, isHouse(asset) ? 500 : 650));
  return { value, fee, proceeds: Math.max(0, value - fee) };
}

export function rentalQuote(life: Life, asset: OwnedAsset) {
  const city = worldForCity(life, asset.city).cities[asset.city];
  return { rent: wholeDollarCents(indexedCents(currentAssetValue(life, asset), 1020 + (city.jobs - 50) * 7)),
    demand: clamp(Math.round(53 + (city.housing - 9500) / 65 + (city.jobs - 50) * .6 + (asset.condition - 70) / 3)) };
}

export const rentalTurnover = (asset: OwnedAsset, rent: number) => wholeDollarCents(indexedCents(rent, 1400 + (100 - asset.condition) * 13));

const carUpkeepRates = {
  economy: { service: 150, repair: 500 },
  utility: { service: 200, repair: 600 },
  luxury: { service: 250, repair: 800 },
  sports: { service: 300, repair: 1000 },
} as const;

const motorcycleUpkeepRates = {
  economy: { service: 150, repair: 500 },
  lifestyle: { service: 200, repair: 600 },
  sports: { service: 300, repair: 1000 },
} as const;

const yearlyAssetOpKey = (ownershipId: string, operation: AssetOperation) => `asset-op:${ownershipId}:${operation}`;

export function upkeepQuote(life: Life, asset: OwnedAsset, operation: AssetOperation) {
  const listing = assetById.get(asset.id)!;
  const price = propertyQuote(life, listing, asset.city).price;
  const carClass = carById.get(asset.id)?.category;
  const motorcycleClass = motorcycleById.get(asset.id)?.category;
  const isLegacyVehicle = listing.kind !== 'houses' && !carClass && !motorcycleClass;
  const rate = operation === 'maintain' ? 280 : operation === 'renovate' ? 1390 :
    operation === 'service' ? (carClass ? carUpkeepRates[carClass].service : motorcycleClass ? motorcycleUpkeepRates[motorcycleClass].service : isLegacyVehicle ? 200 : 280) :
      operation === 'repair' ? (carClass ? carUpkeepRates[carClass].repair : motorcycleClass ? motorcycleUpkeepRates[motorcycleClass].repair : isLegacyVehicle ? 600 : 600) : 0;
  if (!rate) return 0;
  const motorcycle = listing.kind === 'motorcycles';
  const floor = operation === 'service' ? 100 : operation === 'repair' ? (motorcycle ? 200 : 300) : 200;
  return Math.max(floor, wholeDollarCents(indexedCents(price, rate)));
}

export function activeAsset(life: Life, id: string) {
  const active = ownedAssets(life);
  return active.find((asset) => asset.ownershipId === id) ?? active.find((asset) => asset.id === id);
}

function managementIssue(life: Life, id: string, operation: AssetOperation) {
  const asset = activeAsset(life, id);
  if (!asset || !assetOperations.includes(operation)) return 'This asset or action is unavailable.';
  const home = isHouse(asset);
  if (home && life.character.age < movingAge) return `Available from age ${movingAge}.`;
  if (!home && life.character.age < vehicleGiftAge) return `Available from age ${vehicleGiftAge}.`;
  if (operation === 'sell') {
    if (life.property.residence === asset.ownershipId) return 'Move into another home or rent a place before selling this residence.';
    return asset.rental?.offered ? 'End the rental listing before selling this property.' : null;
  }
  if (operation === 'offer-rental' || operation === 'end-rental') {
    if (operation === 'offer-rental' && jointTitle(life, asset.ownershipId)) return 'A jointly titled home cannot be rented out.';
    if (!asset.rental) return 'Only a house can be rented out.';
    if (life.property.residence === asset.ownershipId) return 'Move out before offering this home for rent.';
    if (asset.rental.offered === (operation === 'offer-rental')) return 'The rental status is already set.';
    return asset.history.some(({ year, action }) => year === life.year && (action === 'offer-rental' || action === 'end-rental')) ?
      'The rental status can change again next year.' : null;
  }
  if (home !== (operation === 'maintain' || operation === 'renovate')) return 'This upkeep is for a different asset type.';
  if (operation === 'renovate' && asset.improvements >= 3) return 'This home already has three major improvements.';
  if (operation === 'service' && asset.needsRepair) return 'This vehicle requires repairs before regular service can be performed.';
  if (operation === 'service' && asset.condition >= 90) return 'This vehicle is already in excellent condition and does not need service.';
  if (operation === 'repair' && !asset.needsRepair && asset.condition >= 90 && (asset.reliability ?? 100) >= 90) {
    return 'This vehicle does not need repairs right now.';
  }
  if (operation === 'maintain' && asset.condition >= 100) return 'This property is already in excellent condition.';
  const urgentRepair = operation === 'repair' && (Boolean(asset.needsRepair) || asset.condition < 30);
  const doneThisYear = life.usedActions.includes(yearlyAssetOpKey(asset.ownershipId, operation)) ||
    asset.history.some(({ year, action }) => action === operation && year === life.year);
  if (!urgentRepair && doneThisYear) return 'Already done this year.';
  return life.character.bank < upkeepQuote(life, asset, operation) ? 'Your balance does not cover this work.' : null;
}

export const assetActionLabels: Record<AssetOperation, string> = { maintain: 'Maintain Property', renovate: 'Renovate Property', service: 'Service Vehicle',
  repair: 'Repair Vehicle', sell: 'Sell Asset', 'offer-rental': 'Offer for Rent', 'end-rental': 'Stop Renting Out' };

function manageAsset(life: Life, id: string, operation: AssetOperation) {
  const original = activeAsset(life, id)!;
  const asset = { ...original, rental: original.rental ? { ...original.rental } : null, history: [...original.history] };
  const listing = assetById.get(asset.id)!;
  const detail = { kind: 'asset', ref: asset.ownershipId } as const;
  const beforeCondition = asset.condition;
  let amount = 0;
  let bankDelta = 0;
  let story: string;
  switch (operation) {
    case 'sell': {
      const { fee, proceeds } = assetSaleQuote(life, asset);
      asset.sale = { year: life.year, fee, proceeds };
      amount = proceeds;
      const shared = settleJointAsset(life, asset.ownershipId, proceeds);
      bankDelta = postTransaction(life, `Sold ${listing.name} after transaction costs`, proceeds - shared, 'asset-sale', detail);
      const description = countryOf(asset.city) === countryOf(life.character.city) ? listing.name : `${listing.name} in ${asset.city}`;
      story = shared ? `I sold ${description} and the proceeds after fees were split according to its joint title.` :
        `I sold ${description} and received the proceeds after fees.`;
      break;
    }
    case 'offer-rental': case 'end-rental': {
      asset.rental!.offered = operation === 'offer-rental';
      if (!asset.rental!.offered) asset.rental!.occupied = false;
      story = asset.rental!.offered ? `I listed ${listing.name} for rent.` : `I took ${listing.name} off the rental market.`;
      break;
    }
    default: {
      amount = -upkeepQuote(life, asset, operation);
      bankDelta = postTransaction(life, `${assetActionLabels[operation]} · ${listing.name}`, amount, operation === 'renovate' ? 'renovation' : 'maintenance', detail);
      const conditionGain = { maintain: 15, renovate: 26, service: 16, repair: 34 }[operation];
      const wasBroken = Boolean(asset.needsRepair);
      asset.condition = clamp(asset.condition + conditionGain);
      const law = life.livingLaw;
      if (law && (operation === 'maintain' || operation === 'repair')) {
        const damage = law.victims.findLast((entry) => entry.asset === asset.ownershipId && entry.damageEstimate !== undefined);
        if (damage && damage.repairReceipt === undefined) {
          law.victims = law.victims.map((entry) => entry === damage ? { ...entry, repairReceipt: life.transactions.length - 1 } : entry);
        }
      }
      if (asset.reliability !== null) asset.reliability = clamp(asset.reliability + (operation === 'repair' ? 34 : 19));
      if (operation === 'repair' && asset.needsRepair) delete asset.needsRepair;
      if (operation === 'renovate') asset.improvements++;
      const opKey = yearlyAssetOpKey(asset.ownershipId, operation);
      if (!life.usedActions.includes(opKey)) life.usedActions.push(opKey);
      story = operation === 'service' ? `I had my ${listing.name} serviced. It is running smoothly again.` :
        operation === 'repair' ? (wasBroken ?
          `I had my ${listing.name} repaired after breaking down. It is back on the road now.` :
          `I had my ${listing.name} repaired. Its condition improved noticeably.`) :
          `I paid for ${operation === 'renovate' ? 'renovations' : 'upkeep'} on ${listing.name}.`;
    }
  }
  asset.history = [...asset.history, { year: life.year, action: operation, amount, condition: asset.condition }].slice(-40);
  life.property.owned = life.property.owned.map((entry) => entry.ownershipId === asset.ownershipId ? asset : entry);
  if (operation === 'service' || operation === 'repair') {
    recordNotice(life, 'finance', operation === 'repair' ? 'Vehicle repaired' : 'Vehicle serviced', story);
  } else {
    const notice = recordNotice(life, 'finance', operation === 'sell' ? 'Asset Sold' : assetActionLabels[operation], story);
    if (operation === 'maintain' || operation === 'renovate') {
      notice.meter = resultMeter('Condition', beforeCondition, asset.condition);
    }
    if (bankDelta !== 0) {
      const label = operation === 'sell' ? 'Sale proceeds' : operation === 'renovate' ? 'Renovation cost' : 'Maintenance cost';
      notice.context = { money: { amount: bankDelta, label } };
    }
  }
}

export function settleAssets(life: Life, elapsedYear: number) {
  let rentCollected = 0;
  let rentedCount = 0;
  let vacantCount = 0;
  life.property.owned = life.property.owned.map((asset) => {
    if (asset.sale) return asset;
    const home = isHouse(asset);
    const age = elapsedYear - asset.year;
    const random = skillRandom(life.seed, `asset:${asset.ownershipId}:${elapsedYear}`);
    const local = worldForCity(life, asset.city).cities[asset.city];
    const accident = random.next() < (home ? .045 : .075) ? random.integer(4, 12) : 0;
    const rental = asset.rental ? { ...asset.rental } : null;
    if (rental?.offered && rental.lastYear !== elapsedYear) {
      const quote = rentalQuote(life, asset);
      rental.lastYear = elapsedYear;
      rental.occupied = random.next() * 100 < Math.max(18, Math.min(92, quote.demand + (rental.occupied ? 10 : 0)));
      rental.lastRent = rental.occupied ? quote.rent : 0;
      if (rental.occupied) {
        const cost = rentalTurnover(asset, quote.rent);
        const detail = { kind: 'asset', ref: asset.ownershipId } as const;
        rental.lastRent = postTransaction(life, `Rent from ${assetById.get(asset.id)!.name} in ${asset.city}`, quote.rent,
          'rental-income', detail, countryOf(asset.city));
        rental.income += rental.lastRent;
        rentCollected += rental.lastRent;
        rentedCount++;
        rental.expenses += -postTransaction(life, `Rental turnover at ${assetById.get(asset.id)!.name}`, -Math.min(cost, rental.lastRent), 'maintenance', detail);
      } else {
        rental.vacancies++;
        vacantCount++;
      }
    }
    const condition = clamp(asset.condition - (home ? 2 + Number(age > 18) + Number(!!rental?.occupied) : 4 + Number(age > 10)) - accident);
    const history = accident ? [...asset.history, { year: life.year, action: 'wear' as const, amount: 0, condition }].slice(-40) : asset.history;
    const reliability = asset.reliability === null ? null : clamp(asset.reliability - 3 - Number(local.cost > 11000) - Math.ceil(accident / 2));
    return { ...asset, condition, reliability, history, rental };
  });
  return { rentCollected, rentedCount, vacantCount };
}

export const rentMovingFee = (life: Life) => localExpense(life.world, life.character.city, movingFee, true);

export function propertyIssue(life: Life, action: PropertyAction) {
  if (life.character.causeOfDeath) return 'This life has already ended.';
  if (life.pending) return 'Resolve the pending decision first.';
  if (action.type === 'manage-asset') return managementIssue(life, action.id, action.operation);
  if (action.type === 'drive-vehicle' || action.type === 'ask-for-car' || action.type === 'ask-for-motorcycle') return null;
  if (life.character.age < movingAge) return `Available from age ${movingAge}.`;
  switch (action.type) {
    case 'buy-asset': {
      const listing = assetById.get(action.id);
      if (!listing || listing.legacy) return 'This listing is unavailable.';
      if (ownedAssets(life).some(({ id }) => id === listing.id)) return 'You already own this item.';
      return life.character.bank < propertyQuote(life, listing).price ? 'Your balance does not cover this purchase.' : null;
    }
    case 'rent-home':
      if (life.property.residence === 'rent') return 'You are already renting.';
      return life.character.bank < rentMovingFee(life) ? 'Your balance does not cover moving costs.' : null;
    case 'move-into-home': {
      const owned = activeAsset(life, action.id);
      if (!owned || !isHouse(owned)) return 'You do not own this house.';
      if (countryOf(owned.city) !== countryOf(life.character.city)) return `Use Emigrate to relocate to ${owned.city} before moving in.`;
      if (owned.city !== life.character.city) return `Relocate to ${owned.city} before moving into this house.`;
      if (owned.rental?.offered) return 'Stop renting this home out before moving in.';
      return life.property.residence === owned.ownershipId ? 'You already live here.' : null;
    }
    case 'ask-for-home': {
      const parent = life.family.find(({ id, alive }) => id === action.parent && alive);
      if (!parent || !isParent(life, parent.id)) return 'This parent is unavailable.';
      if (ownedAssets(life).some(isHouse)) return 'You already own a home.';
      if (npcProfile(life, parent).savings < propertyQuote(life, starterHome).price) return 'They cannot afford to buy a home right now.';
      return null;
    }
    case 'gift-asset':
      return null;
  }
}

export function applyPropertyAction(life: Life, action: PropertyAction) {
  const issue = propertyIssue(life, action);
  if (issue) return issue;
  const familyMove = () => moveHousehold(life, life.character.city) ? ' My family moved in with me.' : '';
  switch (action.type) {
    case 'buy-asset': {
      const listing = assetById.get(action.id)!;
      const acquisition = propertyQuote(life, listing);
      const hadHomeBefore = life.property.owned.some((item) => assetById.get(item.id)?.kind === 'houses');
      const hadVehicleBefore = life.property.owned.some((item) => {
        const kind = assetById.get(item.id)?.kind;
        return kind === 'cars' || kind === 'motorcycles';
      });
      life.property.owned.push(makeOwnership({ id: listing.id, year: life.year, source: 'purchase', city: life.character.city, acquisition }, life.property.owned.length));
      const purchaseStory = listing.kind === 'houses' && !hadHomeBefore
        ? `I bought my first home, ${listing.name}. Holding the keys felt like a real turning point.`
        : (listing.kind === 'cars' || listing.kind === 'motorcycles') && !hadVehicleBefore
          ? `I bought my first ${listing.kind === 'motorcycles' ? 'motorcycle' : 'car'}, a ${listing.name}.`
          : `I bought ${listing.name}.`;
      recordNotice(life, 'finance', 'Purchase Complete', purchaseStory, { bank: -acquisition.price }, 'shopping');
      break;
    }
    case 'rent-home': {
      const firstPlace = life.property.residence === 'family' &&
        !life.property.owned.some((item) => assetById.get(item.id)?.kind === 'houses') &&
        !life.journal.some((entry) => /moved into (a rented place|my first place of my own)/i.test(entry.text));
      life.property.residence = 'rent';
      const rentStory = firstPlace
        ? `I moved into my first place of my own. For the first time, I was responsible for keeping everything running.${familyMove()}`
        : `I moved into a rented place.${familyMove()}`;
      recordNotice(life, 'life', 'A Place of My Own', rentStory, { bank: -rentMovingFee(life), happiness: 3 }, 'housing');
      break;
    }
    case 'move-into-home': {
      const asset = activeAsset(life, action.id)!;
      life.property.residence = asset.ownershipId;
      recordNotice(life, 'life', 'New Home', `I moved into ${assetById.get(asset.id)!.name}.${familyMove()}`, { happiness: 3 });
      break;
    }
    case 'ask-for-home': {
      const parent = life.family.find(({ id }) => id === action.parent)!;
      const { affection, trust, resentment } = parent.bond;
      const random = npcRandom(life, `housing-request:${parent.id}`, life.year);
      const approved = random.next() * 100 < clamp(affection * .4 + trust * .55 - resentment * .7 - 8);
      if (approved) {
        const acquisition = propertyQuote(life, starterHome);
        ensureNpc(life, parent).savings -= acquisition.price;
        const asset = makeOwnership({ id: starterHome.id, year: life.year, source: 'gift', city: life.character.city, acquisition, giftedBy: parent.id }, life.property.owned.length);
        life.property.owned.push(asset);
        life.property.residence = asset.ownershipId;
      }
      const notice = recordNotice(life, 'family', approved ? 'A Home from Family' : 'Housing Request Declined', approved ?
        `${parent.name} agreed to buy me ${starterHome.name}, and I moved in.${familyMove()}` : `${parent.name} was able to afford a home but decided against buying me one.`,
      { happiness: approved ? 6 : -2 });
      if (approved) {
        const label = parent.role === 'Mother' || parent.role === 'Father' ? parent.role : parent.name;
        notice.context = { coveredBy: `Paid by ${label}` };
      }
      break;
    }
    case 'manage-asset': manageAsset(life, action.id, action.operation); break;
    case 'drive-vehicle': case 'gift-asset': case 'ask-for-car': case 'ask-for-motorcycle': return 'This action is handled separately.';
  }
  return null;
}
