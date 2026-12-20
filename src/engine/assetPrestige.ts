import { carById } from '../data/cars.ts';
import type { HouseAmenityId } from '../data/houseAmenities.ts';
import { houseById } from '../data/houses.ts';
import type { HouseCategory } from '../data/houses.ts';
import { motorcycleById } from '../data/motorcycles.ts';
import { assetById } from '../data/shops.ts';
import { luxuryFleetPrestige } from './luxury.ts';
import { activeRoyalty } from './royalty.ts';
import { royalRankSpecs } from '../data/royalty.ts';
import { npcProfile } from './npcs.ts';
import { isHouse, ownedAssets } from './property.ts';
import type { Contact, Life } from './types.ts';

export type PrestigeSummary = {
  houseTier: HouseCategory | 'none';
  houseName?: string;
  houseAmenities: HouseAmenityId[];
  vehicleTier: 'none' | 'economy' | 'utility' | 'upscale' | 'luxury';
  vehicleName?: string;
  houseScore: number;
  vehicleScore: number;
  bonusPoints: number;
  isLuxuryHome: boolean;
  isLuxuryVehicle: boolean;
};

const houseCategoryPoints: Record<HouseCategory, number> = {
  'entry-level': 1,
  'mid-class': 3,
  'upper-middle': 6,
  'upper-class': 9,
  luxury: 12,
  'ultra-luxury': 15,
};

const houseCategoryRank: Record<HouseCategory, number> = {
  'entry-level': 1,
  'mid-class': 2,
  'upper-middle': 3,
  'upper-class': 4,
  luxury: 5,
  'ultra-luxury': 6,
};

export function playerAssetPrestige(life: Life): PrestigeSummary {
  const owned = ownedAssets(life);

  // Evaluate best owned house (preferring current residence if owned)
  let houseTier: HouseCategory | 'none' = 'none';
  let houseName: string | undefined;
  let houseAmenities: HouseAmenityId[] = [];
  let bestHouseScore = 0;

  for (const asset of owned) {
    if (!isHouse(asset)) continue;
    const def = houseById.get(asset.id);
    const listing = assetById.get(asset.id);
    const category: HouseCategory = def?.category ??
      ((listing?.price ?? 0) >= 340_000 ? 'luxury' : (listing?.price ?? 0) >= 140_000 ? 'upper-middle' : 'entry-level');
    const amenityBonus = Math.min(4, (asset.amenities?.length ?? 0));
    const score = houseCategoryPoints[category] + amenityBonus;
    const isCurrentRes = life.property.residence === asset.ownershipId;
    if (score > bestHouseScore || (score === bestHouseScore && isCurrentRes)) {
      bestHouseScore = score;
      houseTier = category;
      houseName = listing?.name;
      houseAmenities = [...(asset.amenities ?? [])];
    }
  }

  // Evaluate best owned vehicle (car or motorcycle)
  let vehicleTier: PrestigeSummary['vehicleTier'] = 'none';
  let vehicleName: string | undefined;
  let bestVehicleScore = 0;

  for (const asset of owned) {
    if (isHouse(asset)) continue;
    const listing = assetById.get(asset.id);
    const car = carById.get(asset.id);
    const moto = motorcycleById.get(asset.id);
    let tier: PrestigeSummary['vehicleTier'] = 'economy';
    let score = 1;
    if (car) {
      if (car.category === 'luxury' || car.category === 'sports' || car.price >= 6_500_000) {
        tier = 'luxury';
        score = 7;
      } else if (car.price >= 3_000_000) {
        tier = 'upscale';
        score = 4;
      } else if (car.category === 'utility') {
        tier = 'utility';
        score = 2;
      }
    } else if (moto) {
      if (moto.category === 'sports' || moto.price >= 2_000_000) {
        tier = 'luxury';
        score = 6;
      } else if (moto.category === 'lifestyle' || moto.price >= 400_000) {
        tier = 'upscale';
        score = 3;
      }
    } else if ((listing?.price ?? 0) >= 6_500_000) {
      tier = 'luxury';
      score = 7;
    }
    if (score > bestVehicleScore) {
      bestVehicleScore = score;
      vehicleTier = tier;
      vehicleName = listing?.name;
    }
  }

  const fleetScore = luxuryFleetPrestige(life);
  const royal = activeRoyalty(life);
  const royalScore = royal ? royalRankSpecs[royal.rank].prestige : 0;
  const bonusPoints = Math.min(30, bestHouseScore + bestVehicleScore + fleetScore + royalScore);
  const isLuxuryHome = houseTier !== 'none' && houseCategoryRank[houseTier] >= 4;
  const isLuxuryVehicle = vehicleTier === 'luxury' || fleetScore >= 4;

  return {
    houseTier,
    houseName,
    houseAmenities,
    vehicleTier,
    vehicleName,
    houseScore: bestHouseScore,
    vehicleScore: bestVehicleScore,
    bonusPoints,
    isLuxuryHome,
    isLuxuryVehicle,
  };
}

export function assetPrestigeBonusForNpc(life: Life, person: Contact): number {
  const prestige = playerAssetPrestige(life);
  if (prestige.bonusPoints <= 0) return 0;
  const materialism = npcProfile(life, person).traits.materialism;
  const multiplier = 0.65 + (materialism / 100) * 0.8; // 0.65x – 1.45x
  return Math.min(26, Math.round(prestige.bonusPoints * multiplier));
}
