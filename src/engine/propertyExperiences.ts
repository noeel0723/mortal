import { carById } from '../data/cars.ts';
import { houseAmenitySpecs, isHouseAmenityId } from '../data/houseAmenities.ts';
import type { HouseAmenityId } from '../data/houseAmenities.ts';
import { motorcycleById } from '../data/motorcycles.ts';
import { assetById } from '../data/shops.ts';
import { money } from '../i18n/en.ts';
import { activeFwbFor } from './adultLife.ts';
import { recordNotice, resultMeter } from './eventNotices.ts';
import { hasMetPlayer } from './introductions.ts';
import { clamp, postTransaction } from './journal.ts';
import { activeNpcCustody } from './legalStatus.ts';
import { isActiveRomance, romanceFor } from './love.ts';
import { isHospitalized } from './medicalFunction.ts';
import { allContacts, isFamily } from './npcs.ts';
import { activePrison } from './prisonState.ts';
import { wholeDollarCents } from './pricing.ts';
import { activeAsset, currentAssetValue, isHouse, isMotorcycle, propertyQuote } from './property.ts';
import type { OwnedAsset } from './property.ts';
import { relationshipMemory, successfulContact } from './relationships.ts';
import { findContact } from './school.ts';
import { incidentalPractice, skillRandom } from './skills.ts';
import { driveVehicleIssue } from './vehicles.ts';
import type { Contact, Life } from './types.ts';

export function houseAmenityQuote(life: Life, asset: OwnedAsset, amenity: HouseAmenityId): number {
  const listing = assetById.get(asset.id);
  const spec = houseAmenitySpecs[amenity];
  if (!listing || !spec) return 0;
  const localPrice = propertyQuote(life, listing, asset.city).price;
  const maxAmenityCost = 1_500_000_000; // $15M cap so $1B landmarks have realistic luxury renovations
  return Math.min(maxAmenityCost, Math.max(spec.minCost, wholeDollarCents(Math.round(localPrice * spec.costRate))));
}

export function houseAddAmenityIssue(life: Life, id: string, amenity: HouseAmenityId): string | null {
  if (life.character.causeOfDeath) return 'This life has ended.';
  if (life.pending) return 'Resolve the pending event first.';
  if (activePrison(life)) return 'Unavailable while incarcerated.';
  if (!isHouseAmenityId(amenity)) return 'Choose a valid home feature.';
  const asset = activeAsset(life, id);
  if (!asset || !isHouse(asset)) return 'Choose an owned house.';
  if (asset.city !== life.character.city) return `You must be in ${asset.city} to renovate this home.`;
  if (asset.amenities?.includes(amenity)) return `Already installed ${houseAmenitySpecs[amenity].name}.`;
  const cost = houseAmenityQuote(life, asset, amenity);
  if (life.character.bank < cost) return `Need ${money(cost)} to install ${houseAmenitySpecs[amenity].name}.`;
  return null;
}

export function performHouseAddAmenity(life: Life, id: string, amenity: HouseAmenityId): string | null {
  const issue = houseAddAmenityIssue(life, id, amenity);
  if (issue) return issue;
  const asset = activeAsset(life, id)!;
  const listing = assetById.get(asset.id)!;
  const spec = houseAmenitySpecs[amenity];
  const cost = houseAmenityQuote(life, asset, amenity);
  const beforeValue = currentAssetValue(life, asset);

  postTransaction(life, `Installed ${spec.name} at ${listing.name}`, -cost, 'housing');
  asset.amenities = [...(asset.amenities ?? []), amenity];
  asset.condition = clamp(asset.condition + 4);
  asset.history = [...asset.history, { year: life.year, action: 'renovate' as const, amount: -cost, condition: asset.condition }].slice(-40);
  const afterValue = currentAssetValue(life, asset);

  recordNotice(
    life,
    'finance',
    `${spec.name} Installed`,
    `Installed a ${spec.name.toLowerCase()} at ${listing.name} for ${money(cost)}. Home value rose from ${money(beforeValue)} to ${money(afterValue)}!`,
    { happiness: 6 },
  ).context = { money: { amount: -cost, label: 'Renovation cost' } };
  return null;
}

const amenityUseKey = (ownershipId: string, amenity: HouseAmenityId) => `house-amenity:${ownershipId}:${amenity}`;

export function houseUseAmenityIssue(life: Life, id: string, amenity: HouseAmenityId): string | null {
  if (life.character.causeOfDeath) return 'This life has ended.';
  if (life.pending) return 'Resolve the pending event first.';
  if (activePrison(life)) return 'Unavailable while incarcerated.';
  if (isHospitalized(life)) return 'Unavailable while hospitalized.';
  if (life.travel?.active) return 'Return home to use your house amenities.';
  if (!isHouseAmenityId(amenity)) return 'Choose a valid home feature.';
  const asset = activeAsset(life, id);
  if (!asset || !isHouse(asset)) return 'Choose an owned house.';
  if (asset.city !== life.character.city) return `This house is in ${asset.city}.`;
  if (!asset.amenities?.includes(amenity)) return `Install ${houseAmenitySpecs[amenity].name} first.`;
  if (life.usedActions.includes(amenityUseKey(asset.ownershipId, amenity))) {
    return `Already used ${houseAmenitySpecs[amenity].name} here this year.`;
  }
  return null;
}

export function performHouseUseAmenity(life: Life, id: string, amenity: HouseAmenityId): string | null {
  const issue = houseUseAmenityIssue(life, id, amenity);
  if (issue) return issue;
  const asset = activeAsset(life, id)!;
  const spec = houseAmenitySpecs[amenity];
  life.usedActions.push(amenityUseKey(asset.ownershipId, amenity));
  if (spec.skill) {
    incidentalPractice(life, spec.skill.id, spec.skill.amount, 95);
  }
  recordNotice(life, 'life', spec.activityLabel, spec.activityOutcome, spec.effects);
  return null;
}

export type RideCompanion = {
  person: Contact;
  relationTag: 'FWB' | 'Partner' | 'Friend' | 'Family';
};

export function vehicleRideCompanions(life: Life): RideCompanion[] {
  const seen = new Set<string>();
  const list: RideCompanion[] = [];
  for (const person of allContacts(life)) {
    if (!person.alive || seen.has(person.id)) continue;
    if (person.city !== life.character.city || person.age < 5) continue;
    if (!hasMetPlayer(life, person.id) || activeNpcCustody(life, person.id)) continue;

    const fwb = activeFwbFor(life, person.id);
    const romance = isActiveRomance(romanceFor(life, person.id));
    const isBuddy = 'friend' in person && person.friend;
    const family = isFamily(life, person.id);

    if (fwb) list.push({ person, relationTag: 'FWB' });
    else if (romance) list.push({ person, relationTag: 'Partner' });
    else if (isBuddy) list.push({ person, relationTag: 'Friend' });
    else if (family) list.push({ person, relationTag: 'Family' });
    else continue;

    seen.add(person.id);
  }
  const priority = { FWB: 0, Partner: 1, Friend: 2, Family: 3 } as const;
  return list.sort((a, b) => priority[a.relationTag] - priority[b.relationTag] || b.person.bond.affection - a.person.bond.affection);
}

export function vehiclePrestigeTier(asset: OwnedAsset): 'standard' | 'upscale' | 'luxury' {
  const listing = assetById.get(asset.id);
  if (!listing) return 'standard';
  const car = carById.get(asset.id);
  if (car) {
    if (car.category === 'luxury' || car.category === 'sports' || car.price >= 6_500_000) return 'luxury';
    if (car.price >= 3_000_000) return 'upscale';
    return 'standard';
  }
  const moto = motorcycleById.get(asset.id);
  if (moto) {
    if (moto.category === 'sports' || moto.price >= 2_000_000) return 'luxury';
    if (moto.category === 'lifestyle' || moto.price >= 400_000) return 'upscale';
    return 'standard';
  }
  return listing.price >= 6_500_000 ? 'luxury' : listing.price >= 3_000_000 ? 'upscale' : 'standard';
}

const rideKeyPrefix = (ownershipId: string) => `vehicle-ride:${ownershipId}:`;

export function vehicleRideTogetherIssue(life: Life, id: string, personId: string): string | null {
  const baseIssue = driveVehicleIssue(life, id);
  if (baseIssue) return baseIssue;
  const asset = activeAsset(life, id)!;
  const listing = assetById.get(asset.id);
  if (listing?.trackOnly) return 'Track-only vehicles cannot be taken on public joyrides.';
  const usedCount = life.usedActions.filter((key) => key.startsWith(rideKeyPrefix(asset.ownershipId))).length;
  if (usedCount >= 2) return 'You already took 2 joyrides with company in this vehicle this year.';
  const companion = vehicleRideCompanions(life).find(({ person }) => person.id === personId);
  if (!companion) return 'Choose an available local companion.';
  return null;
}

export function performVehicleRideTogether(life: Life, id: string, personId: string): string | null {
  const issue = vehicleRideTogetherIssue(life, id, personId);
  if (issue) return issue;

  const asset = activeAsset(life, id)!;
  const listing = assetById.get(asset.id)!;
  const companion = vehicleRideCompanions(life).find(({ person }) => person.id === personId)!;
  const person = findContact(life, personId)!;
  const moto = isMotorcycle(asset);
  const tier = vehiclePrestigeTier(asset);
  const usedCount = life.usedActions.filter((key) => key.startsWith(rideKeyPrefix(asset.ownershipId))).length;
  life.usedActions.push(`${rideKeyPrefix(asset.ownershipId)}${usedCount + 1}`);

  asset.condition = clamp(asset.condition - 1);
  asset.history = [...asset.history, { year: life.year, action: 'drive' as const, amount: 0, condition: asset.condition }].slice(-40);

  const rng = skillRandom(life.seed, `ride-together:${asset.ownershipId}:${personId}:${life.year}:${usedCount}`);
  const fwb = activeFwbFor(life, personId);
  const beforeBond = person.bond.affection;

  if (fwb) {
    const canCarHookup = !moto && life.character.age >= 21 && person.age >= 21;
    const hookupChance = !canCarHookup ? 0 : tier === 'luxury' ? 0.76 : tier === 'upscale' ? 0.45 : 0.18;
    const carHookup = rng.next() < hookupChance;
    const chemGain = tier === 'luxury' ? (carHookup ? 13 : 9) : tier === 'upscale' ? (carHookup ? 9 : 6) : 5;
    fwb.chemistry = clamp(fwb.chemistry + chemGain);
    fwb.lastMeetYear = life.year;
    if (carHookup) {
      fwb.encounters += 1;
      fwb.attachment = clamp(fwb.attachment + (fwb.rule === 'no-strings' ? 3 : 5));
    }
    successfulContact(life, person);
    person.bond.affection = clamp(person.bond.affection + (tier === 'luxury' ? 7 : 4));
    relationshipMemory(life, person.id, 'experience', tier === 'luxury' ? 4 : 2);

    let title: string;
    let story: string;
    if (carHookup) {
      title = tier === 'luxury' ? 'Late-Night Luxury Car Hookup' : 'Spontaneous Car Hookup';
      story = tier === 'luxury'
        ? `${person.name} was completely mesmerized by the sleek cabin of my ${listing.name}. We pulled over at a quiet overlook and ended up hooking up in the back seat.`
        : `A late-night drive with ${person.name} in my ${listing.name} got heated fast — we parked somewhere quiet and hooked up inside the car.`;
    } else if (tier === 'luxury') {
      title = `Dazzled in the ${listing.name}`;
      story = moto
        ? `${person.name} held on tight as we tore through the night streets on my ${listing.name}, completely thrilled by the ride.`
        : `${person.name} couldn’t stop admiring my ${listing.name} as we cruised through the city lights, sparks flying the whole drive.`;
    } else {
      title = `Late-Night Ride with ${person.name}`;
      story = moto
        ? `I took ${person.name} out for a breezy night ride on my ${listing.name}.`
        : `I picked up ${person.name} for a relaxed late-night cruise in my ${listing.name}.`;
    }

    const notice = recordNotice(
      life,
      'life',
      title,
      story,
      { happiness: carHookup ? 9 : tier === 'luxury' ? 7 : 5, stress: carHookup ? -7 : -4 },
    );
    notice.meter = resultMeter('Chemistry', clamp(fwb.chemistry - chemGain), fwb.chemistry);
    return null;
  }

  // Partner / Friend / Family joyride
  successfulContact(life, person);
  const bondGain = tier === 'luxury' ? 6 : tier === 'upscale' ? 4 : 3;
  person.bond.affection = clamp(person.bond.affection + bondGain);
  person.bond.familiarity = clamp(person.bond.familiarity + 4);
  relationshipMemory(life, person.id, 'experience', 2);

  const story = companion.relationTag === 'Partner'
    ? (tier === 'luxury'
      ? `I took ${person.name} on a scenic sunset drive in my ${listing.name}. They loved every minute of the luxury ride.`
      : `I went on a cozy ${moto ? 'ride' : 'drive'} around ${life.character.city} with ${person.name} in my ${listing.name}.`)
    : (tier === 'luxury'
      ? `I took ${person.name} out for a spin in my ${listing.name} — heads turned everywhere we went.`
      : `I took ${person.name} along for a fun ${moto ? 'ride' : 'drive'} across town in my ${listing.name}.`);

  const notice = recordNotice(
    life,
    'life',
    moto ? `Rode with ${person.name}` : `Drove with ${person.name}`,
    story,
    { happiness: tier === 'luxury' ? 7 : 5, stress: -4 },
  );
  notice.meter = resultMeter('Relationship', beforeBond, person.bond.affection);
  return null;
}
