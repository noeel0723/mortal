import {
  jetDestinationSpecs,
  luxuryById,
  partyThemeSpecs,
} from '../data/luxury.ts';
import { money } from '../i18n/en.ts';
import { changeBond } from './activityEffects.ts';
import { activeFwbFor, activeFwbList } from './adultLife.ts';
import { recordNotice, resultMeter } from './eventNotices.ts';
import { clamp, postTransaction, record } from './journal.ts';
import { allContacts, npcRandom, remember } from './npcs.ts';
import { localExpense, wholeDollarCents } from './pricing.ts';
import { activePrison } from './prisonState.ts';
import { isHouse, ownedAssets } from './property.ts';
import { activeFor, communicationEnded } from './relationships.ts';
import { findContact } from './school.ts';
import type {
  LuxuryAction,
  LuxuryAssetKind,
  LuxuryState,
  OwnedLuxuryAsset,
  PartyTheme,
} from './luxuryTypes.ts';
import type { Contact, Life } from './types.ts';

export function cloneLuxury(state: LuxuryState): LuxuryState {
  return {
    ...state,
    assets: state.assets.map((item) => ({ ...item })),
  };
}

function ensureLuxury(life: Life): LuxuryState {
  return (life.luxury ??= { assets: [], partiesHosted: 0, jetTripsTaken: 0 });
}

export function activeLuxuryAssets(life: Life, kind?: LuxuryAssetKind): OwnedLuxuryAsset[] {
  return (life.luxury?.assets ?? []).filter(
    (item) => item.soldYear === undefined && (!kind || item.kind === kind),
  );
}

export function luxuryAssetValue(life: Life, asset: OwnedLuxuryAsset): number {
  const age = Math.max(0, life.year - asset.purchaseYear);
  const ageFactor = Math.max(0.55, 1 - age * 0.03);
  const condFactor = 0.5 + (asset.condition / 100) * 0.5;
  return wholeDollarCents(Math.max(100, Math.round(asset.purchasePrice * ageFactor * condFactor)));
}

export function luxuryFleetValue(life: Life): number {
  return activeLuxuryAssets(life).reduce((sum, item) => sum + luxuryAssetValue(life, item), 0);
}

export function luxuryFleetPrestige(life: Life): number {
  let bestYacht = 0;
  let bestJet = 0;
  for (const item of activeLuxuryAssets(life)) {
    const spec = luxuryById.get(item.catalogId);
    if (!spec) continue;
    if (item.kind === 'yacht') bestYacht = Math.max(bestYacht, spec.prestige);
    if (item.kind === 'jet') bestJet = Math.max(bestJet, spec.prestige);
  }
  return Math.min(14, Math.round((bestYacht + bestJet) * 0.5));
}

export function luxuryCatalogPrice(life: Life, catalogId: string): number {
  const spec = luxuryById.get(catalogId);
  if (!spec) return 0;
  return wholeDollarCents(localExpense(life.world, life.character.city, spec.basePrice));
}

export function luxuryUpkeepCost(life: Life, asset: OwnedLuxuryAsset): number {
  const spec = luxuryById.get(asset.catalogId);
  if (!spec) return 0;
  return wholeDollarCents(localExpense(life.world, life.character.city, spec.annualUpkeep));
}

export function luxuryPartyCost(life: Life, theme: PartyTheme): number {
  const spec = partyThemeSpecs[theme];
  const hasOwnedVenue = theme === 'yacht-deck'
    ? activeLuxuryAssets(life, 'yacht').length > 0
    : ownedAssets(life).some((a) => isHouse(a));
  const base = hasOwnedVenue ? spec.baseCost : Math.round(spec.baseCost * 1.45);
  return wholeDollarCents(localExpense(life.world, life.character.city, base));
}

export function luxuryJetTripCost(life: Life, destination: keyof typeof jetDestinationSpecs): number {
  const spec = jetDestinationSpecs[destination];
  return wholeDollarCents(localExpense(life.world, life.character.city, spec.baseFuelCost));
}

export function jetTripCompanions(life: Life): Contact[] {
  return allContacts(life).filter((person) =>
    person.alive
    && person.city === life.character.city
    && !communicationEnded(life, person.id)
    && (Boolean(activeFwbFor(life, person.id)) || activeFor(life, person.id) || ('friend' in person && person.friend)),
  );
}

export function luxuryActionIssue(life: Life, action: LuxuryAction): string | null {
  if (life.character.causeOfDeath) return 'This life has already concluded.';
  if (life.pending) return 'Resolve the current life event first.';
  if (activePrison(life)) return 'Unavailable while in custody.';
  if (life.character.age < 18) return 'You must be at least 18 to manage luxury fleet & VIP events.';

  const state = life.luxury;
  switch (action.type) {
    case 'luxury-buy': {
      const spec = luxuryById.get(action.catalogId);
      if (!spec) return 'Unknown luxury asset.';
      const price = luxuryCatalogPrice(life, action.catalogId);
      if (life.character.bank < price) return `Requires ${money(price)} in cash.`;
      return null;
    }
    case 'luxury-maintain': {
      const item = activeLuxuryAssets(life).find((a) => a.id === action.id);
      if (!item) return 'Asset not found.';
      if (state?.lastMaintainYear === life.year) return 'You already serviced your fleet this year.';
      const cost = wholeDollarCents(Math.round(luxuryUpkeepCost(life, item) * 0.6));
      if (life.character.bank < cost) return `Requires ${money(cost)} for maintenance.`;
      return null;
    }
    case 'luxury-sell': {
      const item = activeLuxuryAssets(life).find((a) => a.id === action.id);
      if (!item) return 'Asset not found.';
      return null;
    }
    case 'luxury-party': {
      if (state?.lastPartyYear === life.year) return 'You already hosted a VIP party this year.';
      if (action.theme === 'yacht-deck' && activeLuxuryAssets(life, 'yacht').length === 0) {
        return 'You must own a yacht to host a Yacht Deck Party.';
      }
      if (action.audience === 'fwb-vip' && life.character.age < 21) {
        return 'FWB & Exclusive VIP parties require age 21+.';
      }
      const cost = luxuryPartyCost(life, action.theme);
      if (life.character.bank < cost) return `Requires ${money(cost)} to host this party.`;
      return null;
    }
    case 'luxury-jet-trip': {
      if (activeLuxuryAssets(life, 'jet').length === 0) return 'You must own a Private Jet first.';
      if (state?.lastJetTripYear === life.year) return 'You already took a private jet getaway this year.';
      if (action.companionId) {
        const comp = findContact(life, action.companionId);
        if (!comp || !comp.alive) return 'Chosen companion is unavailable.';
      }
      const cost = luxuryJetTripCost(life, action.destination);
      if (life.character.bank < cost) return `Requires ${money(cost)} for fuel & flight ops.`;
      return null;
    }
  }
}

export function performLuxuryAction(life: Life, action: LuxuryAction): string | null {
  const issue = luxuryActionIssue(life, action);
  if (issue) return issue;
  const state = ensureLuxury(life);

  switch (action.type) {
    case 'luxury-buy': {
      const spec = luxuryById.get(action.catalogId)!;
      const price = luxuryCatalogPrice(life, action.catalogId);
      postTransaction(life, `Purchased ${spec.name}`, -price, 'shopping');
      const id = `lux-${life.year}-${state.assets.length + 1}`;
      state.assets.push({
        id,
        catalogId: spec.id,
        kind: spec.kind,
        name: spec.name,
        purchaseYear: life.year,
        purchasePrice: price,
        condition: 100,
      });
      if (life.fame) life.fame.fame = clamp(life.fame.fame + Math.min(8, Math.round(spec.prestige / 2)));
      recordNotice(
        life,
        'life',
        spec.kind === 'yacht' ? 'Yacht Acquired' : 'Private Jet Acquired',
        `I purchased a ${spec.name} for ${money(price)}. My luxury prestige surged.`,
        { happiness: 12, reputation: 6 },
      );
      return null;
    }

    case 'luxury-maintain': {
      const item = activeLuxuryAssets(life).find((a) => a.id === action.id)!;
      const cost = wholeDollarCents(Math.round(luxuryUpkeepCost(life, item) * 0.6));
      postTransaction(life, `Serviced ${item.name}`, -cost, 'maintenance');
      const before = item.condition;
      item.condition = clamp(item.condition + 28);
      state.lastMaintainYear = life.year;
      const notice = recordNotice(
        life,
        'life',
        'Fleet Refurbished',
        `My crew serviced and detailed ${item.name} for ${money(cost)}.`,
        { happiness: 3 },
      );
      notice.meter = resultMeter('Condition', before, item.condition);
      return null;
    }

    case 'luxury-sell': {
      const item = activeLuxuryAssets(life).find((a) => a.id === action.id)!;
      const proceeds = luxuryAssetValue(life, item);
      item.soldYear = life.year;
      item.saleProceeds = proceeds;
      postTransaction(life, `Sold ${item.name}`, proceeds, 'asset-sale');
      recordNotice(
        life,
        'life',
        'Luxury Asset Sold',
        `I sold ${item.name} for ${money(proceeds)}.`,
        { happiness: 2 },
      );
      return null;
    }

    case 'luxury-party': {
      const spec = partyThemeSpecs[action.theme];
      const cost = luxuryPartyCost(life, action.theme);
      postTransaction(life, `Hosted ${spec.title}`, -cost, 'leisure');
      state.lastPartyYear = life.year;
      state.partiesHosted += 1;

      const fameBoost = action.theme === 'celebrity-afterparty' ? 7 : action.theme === 'yacht-deck' ? 5 : 3;
      if (life.fame) life.fame.fame = clamp(life.fame.fame + fameBoost);

      let extraNote = '';
      if (action.audience === 'fwb-vip') {
        const localFwb = activeFwbList(life)
          .map((item) => ({ item, person: findContact(life, item.person) }))
          .find(({ person }) => person && person.alive && person.city === life.character.city);
        if (localFwb?.person) {
          const { item: picked, person } = localFwb;
          picked.chemistry = clamp(picked.chemistry + 9);
          picked.encounters += 1;
          picked.lastMeetYear = life.year;
          changeBond(person, { affection: 5, familiarity: 4 }, 1);
          remember(life, person, `Spent an unforgettable night together at my ${spec.title}.`);
          extraNote = action.theme === 'yacht-deck'
            ? ` ${person.name} stayed behind on the upper deck with me long after the music faded.`
            : ` ${person.name} slipped away with me to the private VIP suite after midnight.`;
        }
      } else if (action.audience === 'friends') {
        const friends = allContacts(life).filter((p) => p.alive && 'friend' in p && p.friend).slice(0, 4);
        for (const friend of friends) changeBond(friend, { affection: 4, familiarity: 3 }, 1);
        if (friends.length) extraNote = ` ${friends.length} close friends celebrated late into the night.`;
      } else {
        extraNote = ' Prominent guests and press buzzed about the evening for weeks.';
      }

      recordNotice(
        life,
        'life',
        spec.title,
        `I hosted a lavish ${spec.title} for ${money(cost)}.${extraNote}`,
        { happiness: 11, stress: -7, reputation: 5 },
      );
      return null;
    }

    case 'luxury-jet-trip': {
      const dest = jetDestinationSpecs[action.destination];
      const jet = activeLuxuryAssets(life, 'jet')[0]!;
      const cost = luxuryJetTripCost(life, action.destination);
      postTransaction(life, `Private jet flight · ${dest.name}`, -cost, 'travel');
      state.lastJetTripYear = life.year;
      state.jetTripsTaken += 1;
      jet.condition = clamp(jet.condition - 3);
      if (life.fame) life.fame.fame = clamp(life.fame.fame + 3);

      let companionNote = ' I traveled solo and savored total privacy at 45,000 feet.';
      if (action.companionId) {
        const person = findContact(life, action.companionId);
        if (person && person.alive) {
          changeBond(person, { affection: 7, trust: 4, familiarity: 4 }, 1);
          const fwb = activeFwbFor(life, person.id);
          if (fwb) {
            fwb.chemistry = clamp(fwb.chemistry + 10);
            fwb.encounters += 1;
            fwb.lastMeetYear = life.year;
            companionNote = ` ${person.name} joined me aboard ${jet.name} — between champagne in the cabin and our villa in ${dest.name}, our chemistry hit a new peak.`;
          } else {
            companionNote = ` ${person.name} flew with me aboard ${jet.name} for an unforgettable weekend in ${dest.name}.`;
          }
          remember(life, person, `Flew privately to ${dest.name} aboard ${jet.name}.`);
        }
      }

      recordNotice(
        life,
        'life',
        `Jet Getaway: ${dest.name}`,
        `I boarded ${jet.name} for ${dest.name} (${dest.vibe}).${companionNote}`,
        { happiness: 14, stress: -12, health: 2 },
      );
      return null;
    }
  }
}

export function advanceLuxury(life: Life) {
  if (life.character.causeOfDeath) return;
  const state = life.luxury;
  if (!state) return;
  const active = activeLuxuryAssets(life);
  if (!active.length) return;

  const rng = npcRandom(life, `luxury-tick:${life.year}`, life.year);
  let totalUpkeep = 0;
  for (const item of active) {
    item.condition = clamp(item.condition - rng.integer(4, 7));
    totalUpkeep += luxuryUpkeepCost(life, item);
  }
  if (totalUpkeep > 0 && life.character.bank >= totalUpkeep) {
    postTransaction(life, 'Luxury fleet upkeep', -totalUpkeep, 'maintenance');
  } else if (totalUpkeep > 0) {
    // Low cash: condition wears faster if upkeep couldn't be paid
    for (const item of active) item.condition = clamp(item.condition - 8);
    record(life, 'life', `I fell behind on ${money(totalUpkeep)} in yacht & jet maintenance, causing faster wear.`);
  }
}
