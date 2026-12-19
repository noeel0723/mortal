import { carById } from '../data/cars.ts';
import { motorcycleById } from '../data/motorcycles.ts';
import { assetById } from '../data/shops.ts';
import { relationshipResult, relationshipSnapshot } from './activityEffects.ts';
import { recordNotice, resultMeter } from './eventNotices.ts';
import { jointTitle } from './household.ts';
import { contactIssue } from './interactions.ts';
import { clamp } from './journal.ts';
import { romanceHistory } from './love.ts';
import { allContacts, isFamily, npcRandom, remember } from './npcs.ts';
import { activeAsset, currentAssetValue, isHouse, isMotorcycle, movingAge, vehicleGiftAge } from './property.ts';
import type { OwnedAsset } from './property.ts';
import { activeFor, relationshipMemory, successfulContact, takingSpace, trackConnection } from './relationships.ts';
import { findContact } from './school.ts';
import { pickStory } from './stories.ts';
import type { Contact, Life } from './types.ts';

function isEligibleRelationship(life: Life, person: Contact) {
  if (isFamily(life, person.id)) return true;
  if (activeFor(life, person.id)) return true;
  if (life.social.children[person.id]) return true;
  return 'friend' in person && Boolean(person.friend);
}

export function giftAssetMinRecipientAge(asset: OwnedAsset) {
  return isHouse(asset) ? movingAge : vehicleGiftAge;
}

export function giftAssetBaseIssue(life: Life, id: string): string | null {
  if (life.character.causeOfDeath || life.pending) return 'Resolve the current life event first.';
  const asset = activeAsset(life, id);
  if (!asset || asset.sale !== null) return 'This asset is unavailable to gift.';
  const home = isHouse(asset);
  if (home && life.character.age < movingAge) return `Available from age ${movingAge}.`;
  if (!home && life.character.age < vehicleGiftAge) return `Available from age ${vehicleGiftAge}.`;
  if (home) {
    if (life.property.residence === asset.ownershipId) return 'Move into another home or rent a place before gifting this residence.';
    if (asset.rental?.offered) return 'End the rental listing before gifting this property.';
    if (jointTitle(life, asset.ownershipId)) return 'A jointly titled home cannot be gifted away.';
  }
  return null;
}

export function giftAssetRecipients(life: Life, id: string): Contact[] {
  const asset = activeAsset(life, id);
  if (!asset || asset.sale !== null) return [];
  const minAge = giftAssetMinRecipientAge(asset);
  const seen = new Set<string>();
  const eligible = allContacts(life).filter((person) => {
    if (seen.has(person.id)) return false;
    seen.add(person.id);
    if (!person.alive || person.age < minAge) return false;
    if (!isEligibleRelationship(life, person)) return false;
    if (contactIssue(life, person) || takingSpace(life, person.id)) return false;
    return true;
  });
  const rank = (person: Contact) => (activeFor(life, person.id) ? 0 : isFamily(life, person.id) ? 1 : 2);
  return eligible.sort((a, b) => rank(a) - rank(b) || b.bond.affection - a.bond.affection || a.name.localeCompare(b.name));
}

export function giftAssetIssue(life: Life, id: string, personId?: string): string | null {
  const base = giftAssetBaseIssue(life, id);
  if (base) return base;
  const asset = activeAsset(life, id)!;
  if (!personId) {
    return giftAssetRecipients(life, id).length ? null : `No eligible family, partner, or friends (age ${giftAssetMinRecipientAge(asset)}+) are available.`;
  }
  const person = findContact(life, personId);
  if (!person || !person.alive) return 'This person is unavailable.';
  if (!isEligibleRelationship(life, person)) return 'You can only gift assets to family, a partner, or friends.';
  const contactErr = contactIssue(life, person);
  if (contactErr) return contactErr;
  if (takingSpace(life, person.id)) return 'They’ve asked for time apart.';
  const minAge = giftAssetMinRecipientAge(asset);
  if (person.age < minAge) return `${person.name} must be at least ${minAge} to receive this gift.`;
  return null;
}

export function assetGiftAppreciation(life: Life, asset: OwnedAsset, person: Contact): number {
  const listing = assetById.get(asset.id)!;
  const home = isHouse(asset);
  const marketValue = currentAssetValue(life, asset);
  const carClass = carById.get(asset.id)?.category;
  const motoClass = motorcycleById.get(asset.id)?.category;
  const premiumBonus = home
    ? (marketValue >= 80_000_000 ? 6 : marketValue >= 25_000_000 ? 4 : 2)
    : (carClass === 'luxury' || carClass === 'sports' || motoClass === 'sports' ? 6 : motoClass === 'lifestyle' ? 3 : 0);
  const conditionDelta = asset.needsRepair
    ? -12
    : Math.round(((asset.condition - 75) / 25) * 6);
  const bondTouch = (isFamily(life, person.id) || activeFor(life, person.id) ? 3 : 1)
    - (person.bond.resentment >= 60 ? 6 : person.bond.resentment >= 35 ? 3 : 0);
  const variation = npcRandom(life, `asset-gift:${asset.ownershipId}:${person.id}`, life.year).integer(-3, 3);
  const base = home ? 91 : 84;
  return Math.max(home ? 74 : 68, clamp(base + premiumBonus + conditionDelta + bondTouch + variation));
}

export function giftAsset(life: Life, id: string, personId: string): string | null {
  const issue = giftAssetIssue(life, id, personId);
  if (issue) return issue;
  const original = activeAsset(life, id)!;
  const listing = assetById.get(original.id)!;
  const person = findContact(life, personId)!;
  const home = isHouse(original);
  const motorcycle = isMotorcycle(original);
  const before = relationshipSnapshot(life, person);
  const score = assetGiftAppreciation(life, original, person);

  // High-impact relationship gains appropriate for gifting a real house or vehicle
  const highTier = score >= 90;
  const affectionGain = home ? (highTier ? 26 : 21) : (highTier ? 20 : 15);
  const trustGain = home ? (highTier ? 16 : 12) : (highTier ? 12 : 9);
  const respectGain = home ? (highTier ? 14 : 10) : (highTier ? 10 : 7);
  const familiarityGain = home ? 8 : 6;
  const resentmentDrop = home ? 16 : 12;

  person.bond.affection = clamp(person.bond.affection + affectionGain);
  person.bond.trust = clamp(person.bond.trust + trustGain);
  person.bond.respect = clamp(person.bond.respect + respectGain);
  person.bond.familiarity = clamp(person.bond.familiarity + familiarityGain);
  person.bond.resentment = clamp(person.bond.resentment - resentmentDrop);

  // Transfer ownership cleanly while preserving full Ownership History & save validity
  const updated: OwnedAsset = {
    ...original,
    rental: original.rental ? { ...original.rental, offered: false, occupied: false } : null,
    sale: { year: life.year, proceeds: 0, fee: 0, giftedTo: person.id },
    history: [...original.history, { year: life.year, action: 'gift' as const, amount: 0, condition: original.condition }].slice(-40),
  };
  life.property.owned = life.property.owned.map((entry) => entry.ownershipId === original.ownershipId ? updated : entry);

  const kindLabel = home ? 'home' : motorcycle ? 'motorcycle' : 'car';
  const reactions = home
    ? [
      `They were speechless as I handed over the keys, thanking me warmly for such a life-changing gift.`,
      `They looked deeply moved and told me they would never forget the generosity of receiving a home of their own.`,
    ]
    : motorcycle
      ? [
        `Their face lit up the moment I handed over the keys to the ${listing.name}, and they thanked me enthusiastically.`,
        `They could hardly believe I was giving them my ${listing.name} and told me how much the gesture meant to them.`,
      ]
      : [
        `Their eyes widened when I handed over the keys to the ${listing.name}, and they thanked me warmly for such a generous gift.`,
        `They were thrilled to receive the ${listing.name} and told me they would treasure it for years to come.`,
      ];
  const story = pickStory(
    life,
    `asset-gift:${original.ownershipId}:${person.id}`,
    reactions.map((reaction) => `I gifted my ${listing.name} (${kindLabel}) to ${person.name}. ${reaction}`),
  );

  trackConnection(life, person.id, 'gift');
  successfulContact(life, person);
  relationshipMemory(life, person.id, 'experience', home ? 10 : 8, false, { text: story, activity: 'gift', source: 'experienced' });
  remember(life, person, story);
  if (activeFor(life, person.id)) romanceHistory(life, person.id, story);

  const title = home ? 'House Gifted' : motorcycle ? 'Motorcycle Gifted' : 'Car Gifted';
  const notice = recordNotice(
    life,
    isFamily(life, person.id) ? 'family' : 'community',
    title,
    story,
    { happiness: home ? 8 : 5 },
    'relationships',
  );
  notice.meter = resultMeter('Appreciation', score, score);
  notice.relationships = [relationshipResult(life, person, before)];
  return null;
}
