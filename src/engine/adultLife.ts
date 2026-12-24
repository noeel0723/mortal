import {
  adultMinimumAge,
  afterHoursVenueSpecs,
  allureStyleSpecs,
  creatorPostSpecs,
  creatorTierSpecs,
  fwbCohabitBaseAnnualCost,
  fwbCohabitScenes,
  fwbGetawayBaseCost,
  fwbRuleSpecs,
  intimacySpotSpecs,
  intimacyStyleSpecs,
  sugarDateBaseCost,
  sugarGiftBaseCost,
  sugarRoleSpecs,
  sugarUpscaleDateBaseCost,
  vipVenueSpecs,
} from '../data/adultLife.ts';
import type { Industry } from './careerTypes.ts';
import { money } from '../i18n/en.ts';
import { assetPrestigeBonusForNpc, playerAssetPrestige } from './assetPrestige.ts';
import { ceoIncomeTax } from './business.ts';
import { recordNotice, resultMeter } from './eventNotices.ts';
import { chanceOfPregnancy } from './familyLife.ts';
import { matchesDeclaredLoveInterest, playerGender } from './identity.ts';
import { hasMetPlayer, recordFirstMeeting } from './introductions.ts';
import { clamp, postTransaction, record } from './journal.ts';
import { closeKin } from './kinship.ts';
import { changeRomance, isActiveRomance, romanceFor } from './love.ts';
import { allContacts, communicationCapacity, ensureNpc, isFamily, makeNpc, npcProfile, npcRandom, remember } from './npcs.ts';
import { localExpense } from './pricing.ts';
import { activePrison } from './prisonState.ts';
import { boundaryEvidence, communicationEnded, inPersonIssue, meaningfulTime, relationshipMemory, relationshipState } from './relationships.ts';
import { assessEncounterHealth, barrierFee } from './reproductiveHealth.ts';
import { findContact } from './school.ts';
import { incidentalPractice, skillRandom } from './skills.ts';
import { afterHoursVenues, intimacySpots, intimacyStyles } from './adultTypes.ts';
import type {
  AdultAction,
  AdultDramaChoice,
  AdultState,
  AfterHoursVenueId,
  AllureStyleId,
  CreatorPostKind,
  FwbRecord,
  FwbRule,
  IntimacySpotId,
  IntimacyStyleId,
  SugarArrangement,
  VipVenueId,
} from './adultTypes.ts';
import type { Contact, Life } from './types.ts';

const clampRange = (value: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(value)));

export function cloneAdult(state: AdultState): AdultState {
  return {
    fwb: state.fwb.map((item) => ({
      ...item,
      ...(item.livingTogether && { livingTogether: { ...item.livingTogether } }),
      ...(item.ended && { ended: { ...item.ended } }),
    })),
    ...(state.creator && { creator: { ...state.creator } }),
    sugar: state.sugar.map((item) => ({ ...item, ...(item.ended && { ended: { ...item.ended } }) })),
    ...(state.allure && { allure: { ...state.allure } }),
    ...(state.discoveredStyles && { discoveredStyles: { ...state.discoveredStyles } }),
    ...(state.annual && {
      annual: {
        ...state.annual,
        fwbInvites: { ...state.annual.fwbInvites },
        sugarDates: { ...state.annual.sugarDates },
      },
    }),
  };
}

function ensureAdult(life: Life): AdultState {
  return (life.adult ??= { fwb: [], sugar: [] });
}

function ensureAnnual(life: Life) {
  const adult = ensureAdult(life);
  if (adult.annual?.year !== life.year) {
    adult.annual = {
      year: life.year,
      fwbSearches: 0,
      sugarSearches: 0,
      vipOutings: 0,
      getaways: 0,
      fwbInvites: {},
      sugarDates: {},
    };
  }
  return adult.annual;
}

export function activeFwbList(life: Life): FwbRecord[] {
  return (life.adult?.fwb ?? []).filter((entry) => !entry.ended);
}

export function activeFwbFor(life: Life, personId: string): FwbRecord | undefined {
  return activeFwbList(life).find((entry) => entry.person === personId);
}

export function activeCohabitingFwb(life: Life): FwbRecord | undefined {
  return activeFwbList(life).find((entry) => Boolean(entry.livingTogether));
}

export function fwbCohabitCost(life: Life): number {
  return localExpense(life.world, life.character.city, fwbCohabitBaseAnnualCost);
}

export function activeSugarList(life: Life): SugarArrangement[] {
  return (life.adult?.sugar ?? []).filter((entry) => !entry.ended);
}

export function activeSugarFor(life: Life, personId: string): SugarArrangement | undefined {
  return activeSugarList(life).find((entry) => entry.person === personId);
}

export function fwbGetawayCost(life: Life) {
  return localExpense(life.world, life.character.city, fwbGetawayBaseCost);
}

export function vipVenueCost(life: Life, venue: VipVenueId) {
  return localExpense(life.world, life.character.city, vipVenueSpecs[venue].baseFee);
}

export function creatorPostCost(life: Life, kind: CreatorPostKind) {
  return localExpense(life.world, life.character.city, creatorPostSpecs[kind].baseCost);
}

export function sugarDateCost(life: Life, upscale = false) {
  return localExpense(life.world, life.character.city, upscale ? sugarUpscaleDateBaseCost : sugarDateBaseCost);
}

export function sugarGiftCost(life: Life) {
  return localExpense(life.world, life.character.city, sugarGiftBaseCost);
}

export function allureStyleCost(life: Life, style: AllureStyleId) {
  return localExpense(life.world, life.character.city, allureStyleSpecs[style].baseCost);
}

export function activeAllureBonus(life: Life): number {
  return life.adult?.allure?.bonus ?? 0;
}

export function secretIntimacyPreference(life: Life, person: Contact): IntimacyStyleId {
  const profile = npcProfile(life, person);
  const rng = skillRandom(life.seed, `secret-intimacy-pref:${person.id}`);
  if (profile.traits.riskTolerance >= 72) return rng.next() < 0.5 ? 'spontaneous-risky' : 'roleplay-power';
  if (profile.traits.empathy >= 72 && profile.traits.riskTolerance < 55) return 'slow-sensual';
  if (profile.traits.confidence >= 68) return rng.next() < 0.5 ? 'lingerie-tease' : 'wild-passionate';
  return intimacyStyles[rng.integer(0, intimacyStyles.length - 1)]!;
}

export function discoveredStyleFor(life: Life, personId: string): IntimacyStyleId | undefined {
  return life.adult?.discoveredStyles?.[personId];
}

export function unlockedIntimacySpots(life: Life): IntimacySpotId[] {
  const amenities = playerAssetPrestige(life).houseAmenities;
  return intimacySpots.filter((spot) => {
    const req = intimacySpotSpecs[spot].amenityRequired;
    return !req || amenities.includes(req);
  });
}

export function hasOwnedLuxuryHomeForParty(life: Life): boolean {
  const prestige = playerAssetPrestige(life);
  return prestige.houseTier === 'luxury' || prestige.houseTier === 'upper-middle';
}

export function hasOwnedYachtForParty(life: Life): boolean {
  return (life.luxury?.assets ?? []).some((a) => a.kind === 'yacht' && a.soldYear === undefined);
}

export function afterHoursCost(life: Life, venue: AfterHoursVenueId): number {
  return localExpense(life.world, life.character.city, afterHoursVenueSpecs[venue].baseCost);
}

export function eligibleTrioContacts(life: Life): Contact[] {
  if (life.character.age < adultMinimumAge) return [];
  return allContacts(life).filter((person) => {
    if (!person.alive || person.age < adultMinimumAge || !hasMetPlayer(life, person.id)) return false;
    if (isFamily(life, person.id) || communicationEnded(life, person.id)) return false;
    if (inPersonIssue(life, person)) return false;
    const isFwb = Boolean(activeFwbFor(life, person.id));
    const isRom = isActiveRomance(romanceFor(life, person.id));
    const isCloseFriend = 'friend' in person && person.friend && !npcProfile(life, person).formerFriend && person.bond.affection >= 55;
    return isFwb || isRom || isCloseFriend;
  }).sort((a, b) => b.bond.affection - a.bond.affection || a.id.localeCompare(b.id));
}

const conservativeIndustries: readonly Industry[] = ['Legal', 'Education', 'Administration'];

export function adultStigmaHiringPenalty(life: Life, industry: Industry): number {
  const stigma = life.adult?.creator?.stigma ?? 0;
  if (stigma < 50 || !conservativeIndustries.includes(industry)) return 0;
  return clampRange(Math.round((stigma - 42) * 0.28), 4, 14);
}

export function estimatedCreatorAnnualRevenue(life: Life): number {
  const creator = life.adult?.creator;
  if (!creator?.active || activePrison(life) || life.character.causeOfDeath) return 0;
  const spec = creatorTierSpecs[creator.tier];
  const effectiveAllure = clamp(creator.allure + activeAllureBonus(life));
  const allureFactor = 0.8 + effectiveAllure / 200;
  return Math.round(creator.subscribers * spec.centsPerSubYear * allureFactor);
}

export function projectedAdultIncome(life: Life): { gross: number; tax: number; net: number; sugarNet: number } {
  if (life.character.causeOfDeath || activePrison(life)) {
    return { gross: 0, tax: 0, net: 0, sugarNet: 0 };
  }
  const creatorGross = estimatedCreatorAnnualRevenue(life);
  const creatorTax = creatorGross > 0 ? ceoIncomeTax(life.character.city, creatorGross) : 0;
  let sugarNet = 0;
  for (const item of activeSugarList(life)) {
    const partner = findContact(life, item.person);
    if (!partner?.alive) continue;
    sugarNet += item.role === 'sugar-baby' ? item.allowance : -item.allowance;
  }
  return {
    gross: creatorGross,
    tax: creatorTax,
    net: creatorGross - creatorTax,
    sugarNet,
  };
}

export function fwbProposeIssue(life: Life, person: Contact | undefined): string | null {
  if (life.character.causeOfDeath) return 'This life has ended.';
  if (life.pending) return 'Resolve the pending decision first.';
  if (activePrison(life)) return 'Unavailable while incarcerated.';
  if (life.character.age < adultMinimumAge) return `Available from age ${adultMinimumAge}.`;
  if (!person?.alive || !hasMetPlayer(life, person.id)) return 'Choose someone you have met.';
  if (person.age < adultMinimumAge) return `Both people must be at least ${adultMinimumAge}.`;
  if (isFamily(life, person.id)) return 'Unavailable with relatives.';
  if (isActiveRomance(romanceFor(life, person.id))) return 'You are already in a romantic relationship with this person.';
  if (activeFwbFor(life, person.id)) return 'You already have an active FWB arrangement with them.';
  if (activeSugarFor(life, person.id)) return 'You already have a sugar arrangement with them.';
  if (communicationEnded(life, person.id)) return 'Communication with this person has ended.';
  if (!matchesDeclaredLoveInterest(life, person.gender)) return 'They are outside your current dating interest.';
  if (npcProfile(life, person).localPartner) return 'They are currently seeing someone else.';
  return inPersonIssue(life, person);
}

export function eligibleFwbContacts(life: Life): Contact[] {
  if (life.character.age < adultMinimumAge) return [];
  return allContacts(life)
    .filter((person) => !fwbProposeIssue(life, person))
    .sort((a, b) => b.bond.affection - a.bond.affection || a.id.localeCompare(b.id));
}

function addFwbRecord(life: Life, person: Contact, rule: FwbRule, initialChemistry: number): FwbRecord {
  const adult = ensureAdult(life);
  const spec = fwbRuleSpecs[rule];
  const recordEntry: FwbRecord = {
    person: person.id,
    started: life.year,
    rule,
    chemistry: clamp(initialChemistry),
    attachment: clamp(Math.round(14 + person.bond.affection * 0.16)),
    discretion: clamp(spec.discretionBase + (life.fame ? -8 : 0)),
    encounters: 0,
  };
  adult.fwb.push(recordEntry);
  return recordEntry;
}

export function startFwbFromFollowup(life: Life, person: Contact, enjoyment: number): { started: boolean; title: string; story: string } {
  if (life.character.age < adultMinimumAge || person.age < adultMinimumAge || isFamily(life, person.id) ||
      activeFwbFor(life, person.id) || isActiveRomance(romanceFor(life, person.id))) {
    return {
      started: false,
      title: 'FWB Unavailable',
      story: `${person.name} and I decided not to pursue a Friends with Benefits arrangement.`,
    };
  }
  const profile = ensureNpc(life, person);
  const random = npcRandom(life, `fwb-followup:${person.id}:${life.journal.length}`, life.year);
  const chance = clampRange(
    26 + enjoyment * 0.42 + profile.traits.riskTolerance * 0.25 + person.bond.compatibility * 0.18 - (profile.localPartner ? 60 : 0),
    8,
    92,
  );
  if (random.next() * 100 < chance) {
    const entry = addFwbRecord(life, person, 'no-strings', Math.round(45 + enjoyment * 0.45));
    entry.encounters = 1;
    entry.lastMeetYear = life.year;
    profile.casualContact = 'connected';
    return {
      started: true,
      title: 'FWB Arrangement Started',
      story: `${person.name} smiled and agreed — we set up a no-strings-attached Friends with Benefits arrangement.`,
    };
  }
  return {
    started: false,
    title: 'Declined FWB',
    story: `${person.name} appreciated my honesty, but said they didn’t want a Friends with Benefits arrangement.`,
  };
}

function hasExclusiveRomance(life: Life) {
  return life.social.romances.some((rom) => isActiveRomance(rom) && life.social.relationships[rom.person]?.agreement !== 'non-exclusive');
}

function triggerFameScandal(life: Life, amount: number, reason: string) {
  if (!life.fame) return;
  life.fame.scandalHeat = clamp(life.fame.scandalHeat + amount);
  life.fame.publicImage = clamp(life.fame.publicImage - Math.round(amount * 0.45));
  life.fame.hype = clamp(life.fame.hype + Math.round(amount * 0.35));
  record(life, 'community', reason);
}

export function adultActionIssue(life: Life, action: AdultAction): string | null {
  if (life.character.causeOfDeath) return 'This life has ended.';
  if (life.pending) return 'Resolve the pending decision first.';
  if (activePrison(life)) return 'Unavailable while incarcerated.';
  if (life.character.age < adultMinimumAge) return `21+ Adult features unlock at age ${adultMinimumAge}.`;
  if (life.travel?.active) return 'Return home before managing 21+ arrangements.';

  switch (action.type) {
    case 'fwb-propose': {
      const person = findContact(life, action.person);
      return fwbProposeIssue(life, person);
    }
    case 'fwb-search': {
      if ((life.adult?.annual?.year === life.year ? life.adult.annual.fwbSearches : 0) >= 3) {
        return 'You have already searched for FWB matches 3 times this year.';
      }
      if (!communicationCapacity(life)) return 'Your social circle is full.';
      return null;
    }
    case 'fwb-invite': {
      const recordEntry = activeFwbFor(life, action.person);
      const person = findContact(life, action.person);
      if (!recordEntry || !person?.alive) return 'Choose an active FWB partner.';
      const travel = inPersonIssue(life, person);
      if (travel) return travel;
      const used = life.adult?.annual?.year === life.year ? (life.adult.annual.fwbInvites[action.person] ?? 0) : 0;
      if (used >= 3) return `You have already met ${person.name} 3 times this year.`;
      if (action.protection === 'barrier' && life.character.bank < barrierFee(life)) {
        return 'Your balance does not cover barrier protection.';
      }
      return null;
    }
    case 'fwb-getaway': {
      const recordEntry = activeFwbFor(life, action.person);
      const person = findContact(life, action.person);
      if (!recordEntry || !person?.alive) return 'Choose an active FWB partner.';
      const travel = inPersonIssue(life, person);
      if (travel) return travel;
      const used = life.adult?.annual?.year === life.year ? life.adult.annual.getaways : 0;
      if (used >= 2) return 'You have already taken 2 private getaways this year.';
      const cost = fwbGetawayCost(life) + (action.protection === 'barrier' ? barrierFee(life) : 0);
      if (life.character.bank < cost) return `Need ${money(cost)} for a private weekend getaway.`;
      return null;
    }
    case 'fwb-rules': {
      const recordEntry = activeFwbFor(life, action.person);
      if (!recordEntry) return 'Choose an active FWB partner.';
      if (recordEntry.rule === action.rule) return 'Those ground rules are already active.';
      return null;
    }
    case 'fwb-dtr': {
      const recordEntry = activeFwbFor(life, action.person);
      const person = findContact(life, action.person);
      if (!recordEntry || !person?.alive) return 'Choose an active FWB partner.';
      return null;
    }
    case 'fwb-cohabit-start': {
      const recordEntry = activeFwbFor(life, action.person);
      const person = findContact(life, action.person);
      if (!recordEntry || !person?.alive) return 'Choose an active FWB partner.';
      if (recordEntry.livingTogether) return `You are already living together with ${person.name}.`;
      const existing = activeCohabitingFwb(life);
      if (existing) {
        const other = findContact(life, existing.person);
        return `You are already living together with ${other?.name ?? 'another FWB partner'}.`;
      }
      if (life.social.romances.some((r) => r.status === 'married' && r.ended === null)) {
        return 'Unavailable while married to a spouse.';
      }
      const travel = inPersonIssue(life, person);
      if (travel) return travel;
      if (life.property.residence === 'family') {
        return 'Move out of your family home (rent or own a house) before inviting an FWB to live with you.';
      }
      const cost = fwbCohabitCost(life);
      if (life.character.bank < cost) return `Need ${money(cost)} to cover living-together expenses.`;
      return null;
    }
    case 'fwb-cohabit-end': {
      const recordEntry = activeFwbFor(life, action.person);
      if (!recordEntry?.livingTogether) return 'You are not currently living together with this FWB.';
      return null;
    }
    case 'fwb-end': {
      if (!activeFwbFor(life, action.person)) return 'Choose an active FWB partner.';
      return null;
    }
    case 'adult-spicy-night': {
      if (!intimacyStyles.includes(action.style)) return 'Choose a valid intimacy style.';
      if (!unlockedIntimacySpots(life).includes(action.spot)) return 'That location is not unlocked yet.';
      const person = findContact(life, action.person);
      if (!person?.alive || person.age < adultMinimumAge) return `Both people must be at least ${adultMinimumAge}.`;
      const isFwb = Boolean(activeFwbFor(life, action.person));
      const isRom = isActiveRomance(romanceFor(life, action.person));
      if (!isFwb && !isRom) return 'Available with an active partner or FWB.';
      const travel = inPersonIssue(life, person);
      if (travel) return travel;
      const used = life.adult?.annual?.year === life.year ? (life.adult.annual.spicyNights ?? 0) : 0;
      if (used >= 4) return 'You already had 4 spicy nights this year.';
      if (action.protection === 'barrier' && life.character.bank < barrierFee(life)) {
        return 'Your balance does not cover barrier protection.';
      }
      return null;
    }
    case 'adult-trio': {
      if (!intimacyStyles.includes(action.style)) return 'Choose a valid mood style.';
      const used = life.adult?.annual?.year === life.year ? (life.adult.annual.trios ?? 0) : 0;
      if (used >= 2) return 'You already arranged 2 private trios this year.';
      if (action.first === action.second) return 'Choose two different people.';
      const first = findContact(life, action.first);
      const second = findContact(life, action.second);
      if (!first || !second || !first.alive || !second.alive) return 'Choose two eligible local adults.';
      if (first.age < adultMinimumAge || second.age < adultMinimumAge) return `Everyone must be at least ${adultMinimumAge}.`;
      if (closeKin(life, first.id, second.id) || isFamily(life, first.id) || isFamily(life, second.id)) {
        return 'Choose two unrelated adults.';
      }
      const eligibleIds = new Set(eligibleTrioContacts(life).map((p) => p.id));
      if (!eligibleIds.has(first.id) || !eligibleIds.has(second.id)) {
        return 'Choose two active local partners, FWBs, or close adult friends.';
      }
      if (action.protection === 'barrier' && life.character.bank < barrierFee(life)) {
        return 'Your balance does not cover barrier protection.';
      }
      return null;
    }
    case 'adult-after-hours': {
      if (!afterHoursVenues.includes(action.venue)) return 'Choose a valid After-Hours venue.';
      const used = life.adult?.annual?.year === life.year ? (life.adult.annual.afterHours ?? 0) : 0;
      if (used >= 1) return 'You already hosted an After-Hours Party this year.';
      if (action.venue === 'mansion' && !hasOwnedLuxuryHomeForParty(life)) {
        return 'Own an upper-middle or luxury house to host at home, or rent a Private Penthouse.';
      }
      if (action.venue === 'yacht' && !hasOwnedYachtForParty(life)) {
        return 'Own a Yacht to host a Midnight Yacht After-Hours, or rent a Private Penthouse.';
      }
      const cost = afterHoursCost(life, action.venue);
      if (life.character.bank < cost) return `Need ${money(cost)} to host this After-Hours Party.`;
      return null;
    }
    case 'adult-vip-nightlife': {
      const used = life.adult?.annual?.year === life.year ? life.adult.annual.vipOutings : 0;
      if (used >= 3) return 'You have already attended 3 VIP nightlife events this year.';
      if (life.character.attributes.health < 30) return 'Recover your health before going out to VIP nightlife.';
      const cost = vipVenueCost(life, action.venue);
      if (life.character.bank < cost) return `Need ${money(cost)} for VIP entry and bottle service.`;
      return null;
    }
    case 'adult-creator-start': {
      if (life.adult?.creator?.active) return 'Your Private Subscription page is already active.';
      const clean = action.handle.trim();
      if (clean.length < 2 || clean.length > 32) return 'Handle must be between 2 and 32 characters.';
      return null;
    }
    case 'adult-creator-post': {
      const creator = life.adult?.creator;
      if (!creator?.active) return 'Launch your Private Subscription page first.';
      const postsThisYear = creator.lastPostYear === life.year ? creator.postsThisYear : 0;
      if (postsThisYear >= 3) return 'You have already published 3 exclusive drops this year.';
      const cost = creatorPostCost(life, action.kind);
      if (life.character.bank < cost) return `Need ${money(cost)} for styling and production.`;
      return null;
    }
    case 'adult-creator-tier': {
      const creator = life.adult?.creator;
      if (!creator?.active) return 'Launch your Private Subscription page first.';
      if (creator.tier === action.tier) return 'That subscription tier is already active.';
      return null;
    }
    case 'adult-creator-close': {
      if (!life.adult?.creator?.active) return 'No active Private Subscription page to close.';
      return null;
    }
    case 'adult-sugar-start': {
      if ((life.adult?.annual?.year === life.year ? life.adult.annual.sugarSearches : 0) >= 2) {
        return 'You have already searched for sugar matches twice this year.';
      }
      if (activeSugarList(life).length >= 2) return 'You can maintain at most 2 active sugar arrangements at once.';
      if (!communicationCapacity(life)) return 'Your social circle is full.';
      const spec = sugarRoleSpecs[action.role];
      if (action.role === 'benefactor' && life.character.bank < spec.minBankToStart) {
        return `Need at least ${money(spec.minBankToStart)} in cash to sponsor a sugar arrangement.`;
      }
      return null;
    }
    case 'adult-sugar-date': {
      const arrangement = activeSugarFor(life, action.person);
      const person = findContact(life, action.person);
      if (!arrangement || !person?.alive) return 'Choose an active sugar arrangement.';
      const travel = inPersonIssue(life, person);
      if (travel) return travel;
      const used = life.adult?.annual?.year === life.year ? (life.adult.annual.sugarDates[action.person] ?? 0) : 0;
      if (used >= 3) return `You have already gone on 3 sugar dates with ${person.name} this year.`;
      if (arrangement.role === 'benefactor') {
        const cost = sugarDateCost(life, action.upscale);
        if (life.character.bank < cost) return `Need ${money(cost)} to host this date.`;
      }
      return null;
    }
    case 'adult-sugar-gift': {
      const arrangement = activeSugarFor(life, action.person);
      const person = findContact(life, action.person);
      if (!arrangement || !person?.alive) return 'Choose an active sugar arrangement.';
      if (arrangement.role === 'benefactor') {
        const cost = sugarGiftCost(life);
        if (life.character.bank < cost) return `Need ${money(cost)} for a luxury gift.`;
      }
      return null;
    }
    case 'adult-sugar-end': {
      if (!activeSugarFor(life, action.person)) return 'Choose an active sugar arrangement.';
      return null;
    }
    case 'adult-allure-style': {
      if (life.adult?.allure?.year === life.year && life.adult.allure.style === action.style) {
        return 'You already styled this look this year.';
      }
      const cost = allureStyleCost(life, action.style);
      if (life.character.bank < cost) return `Need ${money(cost)} for styling.`;
      return null;
    }
    case 'respond-adult-drama': {
      const notice = life.notices[0];
      if (notice?.entry !== action.entry || notice.details?.kind !== 'adult-drama') {
        return 'This decision is no longer available.';
      }
      return null;
    }
  }
}

function resolveFwbEncounter(
  life: Life,
  recordEntry: FwbRecord,
  person: Contact,
  protection: 'barrier' | 'no-barrier',
  isGetaway: boolean,
  style?: IntimacyStyleId,
  spot: IntimacySpotId = 'bedroom',
) {
  const barrier = protection === 'barrier';
  const fee = (isGetaway ? fwbGetawayCost(life) : 0) + (barrier ? barrierFee(life) : 0);
  if (fee > 0) postTransaction(life, isGetaway ? `Private getaway with ${person.name}` : 'Protection', -fee, 'adult-expense');

  const rng = skillRandom(life.seed, `fwb-meet:${person.id}:${life.year}:${recordEntry.encounters}:${isGetaway ? 'g' : 'i'}`);
  const styleSpec = style ? intimacyStyleSpecs[style] : undefined;
  const spotSpec = intimacySpotSpecs[unlockedIntimacySpots(life).includes(spot) ? spot : 'bedroom'];
  const secretPref = secretIntimacyPreference(life, person);
  const matchedSecret = Boolean(style && style === secretPref);
  const newlyDiscovered = matchedSecret && discoveredStyleFor(life, person.id) !== secretPref;
  if (matchedSecret) {
    const adult = ensureAdult(life);
    adult.discoveredStyles ??= {};
    adult.discoveredStyles[person.id] = secretPref;
  }

  const enjoyment = clamp(Math.round(
    48 + recordEntry.chemistry * 0.34 + (isGetaway ? 12 : 0) + (styleSpec?.chemBonus ?? 0) + spotSpec.bonus +
    (matchedSecret ? 12 : 0) + life.character.attributes.looks * 0.10 + activeAllureBonus(life) * 0.5 + rng.integer(-8, 10),
  ));
  const chemGain = (isGetaway ? rng.integer(5, 11) : rng.integer(3, 7))
    + (enjoyment >= 78 ? 2 : 0)
    + (matchedSecret ? 8 : 0)
    + (spotSpec.bonus > 0 ? 3 : 0);
  const attachGain = isGetaway ? rng.integer(6, 12) : rng.integer(2, 7);
  const discDelta = recordEntry.rule === 'secret' ? (isGetaway ? -4 : -2) : (isGetaway ? -2 : 0);

  const beforeChem = recordEntry.chemistry;
  recordEntry.chemistry = clamp(recordEntry.chemistry + chemGain);
  recordEntry.attachment = clamp(recordEntry.attachment + attachGain);
  recordEntry.discretion = clamp(recordEntry.discretion + discDelta);
  recordEntry.encounters += 1;
  recordEntry.lastMeetYear = life.year;

  person.bond.affection = clamp(person.bond.affection + (isGetaway ? 5 : 3) + (styleSpec ? Math.round(styleSpec.affectionBonus / 2) : 0) + (matchedSecret ? 5 : 0));
  person.bond.familiarity = clamp(person.bond.familiarity + 3);
  meaningfulTime(life, person, 'time', 3);

  const baseStory = isGetaway
    ? `I booked a private suite for a weekend getaway with ${person.name}. The chemistry was electric, though the lines between casual and real feelings felt thinner afterward.`
    : styleSpec
      ? styleSpec.story(person.name, spotSpec.phrase)
      : `${person.name} came over for a late-night visit under our ${fwbRuleSpecs[recordEntry.rule].label.toLowerCase()} rules. We had an unforgettable evening together.`;
  const discoveryNote = newlyDiscovered
    ? ` Secret Turn-On Discovered: ${person.name} absolutely loves ${styleSpec!.label}!`
    : matchedSecret
      ? ` Hit their sweet spot (${styleSpec!.label})!`
      : '';
  const story = `${baseStory}${discoveryNote}`;

  remember(life, person, story);
  boundaryEvidence(life, [person.id], 'intimacy');

  const notice = recordNotice(
    life,
    'community',
    newlyDiscovered ? 'Secret Turn-On Discovered!' : isGetaway ? 'Private Getaway' : styleSpec ? `${styleSpec.label}` : 'Late-Night FWB Invite',
    `${story} ${barrier ? 'We used barrier protection.' : 'We continued without barrier protection.'}`,
    {
      happiness: isGetaway ? 7 : matchedSecret ? 9 : 5,
      stress: isGetaway ? -6 : matchedSecret ? -7 : -4,
    },
  );
  notice.meter = resultMeter('Chemistry', beforeChem, recordEntry.chemistry);

  const entryIndex = life.journal.length;
  assessEncounterHealth(life, [person], barrier, entryIndex);
  chanceOfPregnancy(life, person, entryIndex, barrier);

  if (recordEntry.rule === 'secret' && life.fame && recordEntry.discretion < 55 && rng.next() < 0.28) {
    triggerFameScandal(
      life,
      10,
      `Gossip outlets snapped blurred photos linking me to ${person.name} after our private meeting.`,
    );
  }
}

export function performAdultAction(life: Life, action: AdultAction): string | null {
  const issue = adultActionIssue(life, action);
  if (issue) return issue;

  const adult = ensureAdult(life);
  const annual = ensureAnnual(life);

  switch (action.type) {
    case 'fwb-propose': {
      const person = findContact(life, action.person)!;
      const profile = ensureNpc(life, person);
      const rng = npcRandom(life, `fwb-propose:${person.id}:${action.rule}`, life.year);
      const prestigeBonus = assetPrestigeBonusForNpc(life, person);
      const chance = clampRange(
        18 + person.bond.affection * 0.35 + person.bond.compatibility * 0.25 + profile.traits.riskTolerance * 0.25 +
        life.character.attributes.looks * 0.14 + prestigeBonus - person.bond.resentment * 0.45 - (action.rule === 'secret' ? 8 : 0),
        8,
        96,
      );
      if (rng.next() * 100 < chance) {
        const entry = addFwbRecord(life, person, action.rule, Math.round(42 + person.bond.compatibility * 0.4 + rng.integer(-6, 10)));
        profile.casualContact = 'connected';
        const story = `I talked openly with ${person.name} and we agreed to become Friends with Benefits (${fwbRuleSpecs[action.rule].label}).`;
        remember(life, person, story);
        const notice = recordNotice(life, 'community', 'FWB Arrangement Started', story, { happiness: 4, stress: -2 });
        notice.meter = resultMeter('Chemistry', 0, entry.chemistry);
      } else {
        person.bond.resentment = clamp(person.bond.resentment + 4);
        const story = `I suggested a Friends with Benefits arrangement to ${person.name}, but they preferred not to cross that line.`;
        remember(life, person, story);
        recordNotice(life, 'community', 'FWB Proposal Declined', story, { happiness: -2, stress: 2 });
      }
      return null;
    }

    case 'fwb-search': {
      annual.fwbSearches += 1;
      const rng = skillRandom(life.seed, `fwb-search:${life.year}:${annual.fwbSearches}`);
      let matched: Contact | undefined;
      for (let i = 1; i <= 6; i++) {
        const id = `npc-fwb-${life.year}-${annual.fwbSearches}-${i}`;
        if (findContact(life, id)) continue;
        const candidateAge = clampRange(life.character.age + rng.integer(-4, 6), adultMinimumAge, 75);
        const person = makeNpc(life, id, candidateAge, 'Acquaintance');
        if (!matchesDeclaredLoveInterest(life, person.gender)) continue;
        const profile = ensureNpc(life, person);
        if (!profile.preferences.includes(playerGender(life.character))) continue;
        profile.localPartner = null;
        profile.datingGoal = 'casual';
        profile.casualContact = 'connected';
        person.bond.affection = clampRange(48 + rng.integer(0, 20), 40, 80);
        person.bond.compatibility = clampRange(55 + rng.integer(0, 28), 45, 92);
        person.bond.trust = clampRange(45 + rng.integer(0, 20), 35, 75);
        life.social.people.push(person);
        recordFirstMeeting(life, person, 'Through an adults-only casual singles mixer', undefined, { kind: 'dating', city: life.character.city });
        relationshipMemory(life, person.id, 'meeting', 2);
        matched = person;
        break;
      }
      if (!matched) {
        recordNotice(life, 'community', 'No FWB Match Tonight', 'I browsed local 21+ casual profiles, but nobody matched my boundaries tonight.');
        return null;
      }
      const entry = addFwbRecord(life, matched, action.rule, Math.round(52 + matched.bond.compatibility * 0.32));
      const story = `I matched with ${matched.name} (${matched.age}) through a 21+ casual mixer. We clicked right away and agreed to a ${fwbRuleSpecs[action.rule].label} FWB arrangement.`;
      remember(life, matched, story);
      const notice = recordNotice(life, 'community', 'New FWB Match', story, { happiness: 5, stress: -2 });
      notice.meter = resultMeter('Chemistry', 0, entry.chemistry);
      return null;
    }

    case 'fwb-invite': {
      const recordEntry = activeFwbFor(life, action.person)!;
      const person = findContact(life, action.person)!;
      annual.fwbInvites[action.person] = (annual.fwbInvites[action.person] ?? 0) + 1;
      resolveFwbEncounter(life, recordEntry, person, action.protection, false, action.style, action.spot);
      return null;
    }

    case 'fwb-getaway': {
      const recordEntry = activeFwbFor(life, action.person)!;
      const person = findContact(life, action.person)!;
      annual.getaways += 1;
      resolveFwbEncounter(life, recordEntry, person, action.protection, true);
      return null;
    }

    case 'fwb-rules': {
      const recordEntry = activeFwbFor(life, action.person)!;
      const person = findContact(life, action.person)!;
      const profile = npcProfile(life, person);
      const rng = npcRandom(life, `fwb-rules:${person.id}:${action.rule}`, life.year);
      const chance = clampRange(
        52 + person.bond.trust * 0.25 + (action.rule === 'exclusive-physical' ? profile.traits.loyalty * 0.2 : profile.traits.riskTolerance * 0.2) - 10,
        25,
        92,
      );
      if (rng.next() * 100 < chance) {
        recordEntry.rule = action.rule;
        recordEntry.discretion = clamp(Math.round((recordEntry.discretion + fwbRuleSpecs[action.rule].discretionBase) / 2));
        recordNotice(
          life,
          'community',
          'Ground Rules Updated',
          `${person.name} agreed to update our FWB boundaries to ${fwbRuleSpecs[action.rule].label}.`,
          { stress: -1 },
        );
      } else {
        recordNotice(
          life,
          'community',
          'Boundaries Unchanged',
          `${person.name} preferred to keep our current ${fwbRuleSpecs[recordEntry.rule].label.toLowerCase()} boundaries as they are.`,
        );
      }
      return null;
    }

    case 'fwb-dtr': {
      const recordEntry = activeFwbFor(life, action.person)!;
      const person = findContact(life, action.person)!;
      if (action.intent === 'cool-off') {
        const before = recordEntry.attachment;
        recordEntry.attachment = clamp(recordEntry.attachment - 20);
        const notice = recordNotice(
          life,
          'community',
          'Boundaries Reset',
          `I had an honest check-in with ${person.name} to keep things casual and dial back emotional expectations.`,
          { stress: -2 },
        );
        notice.meter = resultMeter('Attachment', before, recordEntry.attachment);
        return null;
      }
      const rng = npcRandom(life, `fwb-dtr:${person.id}:${life.year}`, life.year);
      const chance = clampRange(
        18 + recordEntry.attachment * 0.55 + recordEntry.chemistry * 0.20 + person.bond.affection * 0.22 - (hasExclusiveRomance(life) ? 25 : 0),
        10,
        94,
      );
      if (rng.next() * 100 < chance) {
        delete recordEntry.livingTogether;
        recordEntry.ended = { year: life.year, reason: 'upgraded' };
        const story = `${person.name} admitted they felt the same way — we ended our FWB label and officially started dating.`;
        changeRomance(life, person.id, 'dating', story);
        remember(life, person, story);
        recordNotice(life, 'community', 'Official Relationship', story, { happiness: 8, stress: -3 });
      } else {
        recordEntry.attachment = clamp(recordEntry.attachment - 8);
        person.bond.resentment = clamp(person.bond.resentment + 4);
        recordNotice(
          life,
          'community',
          'Kept It Casual',
          `${person.name} told me they enjoy our chemistry, but they aren’t ready for an official relationship right now.`,
          { happiness: -3, stress: 2 },
        );
      }
      return null;
    }

    case 'fwb-cohabit-start': {
      const recordEntry = activeFwbFor(life, action.person)!;
      const person = findContact(life, action.person)!;
      const cost = fwbCohabitCost(life);
      const prestige = playerAssetPrestige(life);
      const prestigeBonus = assetPrestigeBonusForNpc(life, person);
      const rng = npcRandom(life, `fwb-cohabit:${person.id}:${life.year}`, life.year);
      const acceptChance = clampRange(
        35 + recordEntry.chemistry * 0.45 + person.bond.affection * 0.25 + prestigeBonus - (recordEntry.rule === 'secret' ? 12 : 0),
        25,
        98,
      );
      if (rng.next() * 100 < acceptChance) {
        postTransaction(life, `FWB living-together setup with ${person.name}`, -cost, 'adult-expense');
        recordEntry.livingTogether = { sinceYear: life.year, host: 'player' };
        recordEntry.lastMeetYear = life.year;
        const beforeChem = recordEntry.chemistry;
        const luxuryChemBoost = prestige.isLuxuryHome ? 12 : prestige.houseTier === 'upper-middle' ? 10 : 8;
        recordEntry.chemistry = clamp(recordEntry.chemistry + luxuryChemBoost);
        recordEntry.attachment = clamp(recordEntry.attachment + 6);
        person.bond.affection = clamp(person.bond.affection + (prestige.isLuxuryHome ? 10 : 6));
        const hasPoolOrSpa = prestige.houseAmenities.includes('pool') || prestige.houseAmenities.includes('private-spa');
        const story = prestige.isLuxuryHome && prestige.houseName
          ? `${person.name} was completely dazzled touring my ${prestige.houseName}${hasPoolOrSpa ? ' and its private luxury amenities' : ''} — they moved right in while I cover all living costs (${money(cost)}/yr).`
          : prestige.houseTier === 'upper-middle' && prestige.houseName
            ? `${person.name} loved the upscale comfort of my ${prestige.houseName} and happily moved in while I cover all shared expenses (${money(cost)}/yr).`
            : `${person.name} moved in with me for a cozy FWB living-together arrangement — I’m covering all our shared living expenses (${money(cost)}/yr).`;
        remember(life, person, story);
        const notice = recordNotice(life, 'community', 'Living Together (FWB)', story, { happiness: prestige.isLuxuryHome ? 11 : 8, stress: -4 });
        notice.meter = resultMeter('Chemistry', beforeChem, recordEntry.chemistry);
        notice.context = { money: { amount: -cost, label: 'Shared living costs' } };
      } else {
        const story = `I invited ${person.name} to live together while we’re FWB, but they preferred to keep their own space for now.`;
        remember(life, person, story);
        recordNotice(life, 'community', 'Living Together Declined', story, { happiness: -2 });
      }
      return null;
    }

    case 'fwb-cohabit-end': {
      const recordEntry = activeFwbFor(life, action.person)!;
      const person = findContact(life, action.person)!;
      delete recordEntry.livingTogether;
      const story = `${person.name} and I went back to living in separate places while keeping our FWB arrangement active.`;
      remember(life, person, story);
      recordNotice(life, 'community', 'Moved Back Apart', story, { stress: -2 });
      return null;
    }

    case 'fwb-end': {
      const recordEntry = activeFwbFor(life, action.person)!;
      const person = findContact(life, action.person)!;
      const highFeelings = recordEntry.attachment >= 65;
      delete recordEntry.livingTogether;
      recordEntry.ended = { year: life.year, reason: highFeelings ? 'feelings' : 'mutual' };
      if (highFeelings) {
        person.bond.affection = clamp(person.bond.affection - 14);
        person.bond.resentment = clamp(person.bond.resentment + 15);
      } else {
        person.bond.trust = clamp(person.bond.trust + 2);
      }
      const story = highFeelings
        ? `I ended my FWB arrangement with ${person.name}. Feelings had grown complicated, leaving things tense between us.`
        : `I ended my FWB arrangement with ${person.name} on warm, respectful terms — we stayed friendly.`;
      remember(life, person, story);
      recordNotice(life, 'community', 'FWB Arrangement Ended', story, { stress: highFeelings ? 2 : -2 });
      return null;
    }

    case 'adult-spicy-night': {
      const person = findContact(life, action.person)!;
      annual.spicyNights = (annual.spicyNights ?? 0) + 1;
      const fwbEntry = activeFwbFor(life, action.person);
      if (fwbEntry) {
        resolveFwbEncounter(life, fwbEntry, person, action.protection, false, action.style, action.spot);
        return null;
      }

      // Romantic Partner / Spouse 21+ Spicy Night
      const barrier = action.protection === 'barrier';
      const fee = barrier ? barrierFee(life) : 0;
      if (fee > 0) postTransaction(life, 'Protection', -fee, 'adult-expense');

      const styleSpec = intimacyStyleSpecs[action.style];
      const spotSpec = intimacySpotSpecs[unlockedIntimacySpots(life).includes(action.spot) ? action.spot : 'bedroom'];
      const secretPref = secretIntimacyPreference(life, person);
      const matchedSecret = action.style === secretPref;
      const newlyDiscovered = matchedSecret && discoveredStyleFor(life, person.id) !== secretPref;
      if (matchedSecret) {
        adult.discoveredStyles ??= {};
        adult.discoveredStyles[person.id] = secretPref;
      }

      const beforeAff = person.bond.affection;
      const affGain = styleSpec.affectionBonus + (spotSpec.bonus > 0 ? 3 : 0) + (matchedSecret ? 8 : 0);
      person.bond.affection = clamp(person.bond.affection + affGain);
      person.bond.familiarity = clamp(person.bond.familiarity + 4);
      person.bond.trust = clamp(person.bond.trust + (action.style === 'slow-sensual' ? 4 : 2));
      meaningfulTime(life, person, 'time', 4);

      const baseStory = styleSpec.story(person.name, spotSpec.phrase);
      const discoveryNote = newlyDiscovered
        ? ` Secret Turn-On Discovered: ${person.name} can’t get enough of ${styleSpec.label}!`
        : matchedSecret
          ? ` Hit their favorite vibe (${styleSpec.label})!`
          : '';
      const story = `${baseStory}${discoveryNote}`;
      remember(life, person, story);

      const notice = recordNotice(
        life,
        'community',
        newlyDiscovered ? 'Secret Turn-On Discovered!' : `Spicy Night · ${styleSpec.label}`,
        `${story} ${barrier ? 'We used barrier protection.' : 'We skipped barrier protection.'}`,
        { happiness: matchedSecret ? 11 : 7, stress: matchedSecret ? -8 : -5 },
      );
      notice.meter = resultMeter('Affection', beforeAff, person.bond.affection);

      const entryIndex = life.journal.length;
      assessEncounterHealth(life, [person], barrier, entryIndex);
      chanceOfPregnancy(life, person, entryIndex, barrier);
      return null;
    }

    case 'adult-trio': {
      const first = findContact(life, action.first)!;
      const second = findContact(life, action.second)!;
      annual.trios = (annual.trios ?? 0) + 1;
      const barrier = action.protection === 'barrier';
      const fee = barrier ? barrierFee(life) : 0;
      if (fee > 0) postTransaction(life, 'Protection', -fee, 'adult-expense');

      const styleSpec = intimacyStyleSpecs[action.style];
      const rng = skillRandom(life.seed, `adult-trio:${first.id}:${second.id}:${life.year}:${annual.trios}`);

      const consentFor = (p: Contact) => {
        const fwb = activeFwbFor(life, p.id);
        const rom = romanceFor(life, p.id);
        const profile = npcProfile(life, p);
        if (fwb?.rule === 'exclusive-physical') return { ok: false, reason: 'exclusive-fwb' as const };
        const nonExcl = relationshipState(life, p.id)?.agreement === 'non-exclusive';
        const base = (fwb ? 44 + fwb.chemistry * 0.35 : isActiveRomance(rom) ? (nonExcl ? 52 : 24) : 28)
          + profile.traits.riskTolerance * 0.32
          + p.bond.trust * 0.16
          + activeAllureBonus(life) * 0.4
          - p.bond.resentment * 0.35;
        return { ok: rng.next() * 100 < clampRange(base, 12, 95), reason: 'declined' as const };
      };

      const r1 = consentFor(first);
      const r2 = consentFor(second);
      if (!r1.ok || !r2.ok) {
        const blocker = !r1.ok ? first : second;
        const reason = !r1.ok ? r1.reason : r2.reason;
        blocker.bond.resentment = clamp(blocker.bond.resentment + (reason === 'exclusive-fwb' ? 14 : 6));
        blocker.bond.trust = clamp(blocker.bond.trust - (reason === 'exclusive-fwb' ? 10 : 3));
        const msg = reason === 'exclusive-fwb'
          ? `${blocker.name} reminded me our FWB agreement is physically exclusive and shut down the trio idea cold.`
          : `I pitched a private trio with ${first.name} and ${second.name}, but ${blocker.name} wasn’t comfortable going that far.`;
        remember(life, blocker, msg);
        recordNotice(life, 'community', 'Trio Declined', msg, { happiness: -4, stress: 4 });
        return null;
      }

      const story = styleSpec.trioStory(first.name, second.name);
      for (const guest of [first, second]) {
        guest.bond.affection = clamp(guest.bond.affection + 7);
        guest.bond.familiarity = clamp(guest.bond.familiarity + 5);
        remember(life, guest, story);
        const fwb = activeFwbFor(life, guest.id);
        if (fwb) {
          fwb.chemistry = clamp(fwb.chemistry + 11);
          fwb.encounters += 1;
          fwb.lastMeetYear = life.year;
        }
      }
      boundaryEvidence(life, [first.id, second.id], 'intimacy');

      const notice = recordNotice(
        life,
        'community',
        `Private Trio · ${styleSpec.label}`,
        `${story} ${barrier ? 'We used barrier protection.' : 'We went without barrier protection.'}`,
        { happiness: 12, stress: -9, charisma: 1 },
      );
      const primaryFwb = activeFwbFor(life, first.id) ?? activeFwbFor(life, second.id);
      if (primaryFwb) {
        notice.meter = resultMeter('Chemistry', Math.max(0, primaryFwb.chemistry - 11), primaryFwb.chemistry);
      }
      const entryIndex = life.journal.length;
      assessEncounterHealth(life, [first, second], barrier, entryIndex);
      for (const guest of [first, second]) chanceOfPregnancy(life, guest, entryIndex, barrier);
      return null;
    }

    case 'adult-after-hours': {
      const spec = afterHoursVenueSpecs[action.venue];
      const cost = afterHoursCost(life, action.venue);
      annual.afterHours = (annual.afterHours ?? 0) + 1;
      postTransaction(life, spec.title, -cost, 'adult-expense');

      const venueIdx = afterHoursVenues.indexOf(action.venue);
      const intro = action.venue === 'yacht'
        ? `My yacht drifted out past the harbor lights as velvet-rope guests poured champagne on the upper deck. By 1 AM, the music dropped low and the vibe turned electric.`
        : action.venue === 'mansion'
          ? `The gates locked at midnight for my private Mansion After-Hours. Dim lights, chilled champagne, and bold whispers filled every room.`
          : `I rented a skyline private penthouse for an invite-only After-Hours party. Champagne flowed and sparks were flying across the glass terrace.`;

      const notice = recordNotice(
        life,
        'community',
        spec.title,
        intro,
        { happiness: 5, stress: -4 },
      );
      notice.context = { money: { amount: -cost, label: 'After-Hours party' } };
      notice.details = { kind: 'adult-drama', drama: 'after-hours-party', scene: venueIdx };
      return null;
    }

    case 'adult-vip-nightlife': {
      annual.vipOutings += 1;
      const spec = vipVenueSpecs[action.venue];
      const cost = vipVenueCost(life, action.venue);
      postTransaction(life, spec.name, -cost, 'adult-expense');

      const rng = skillRandom(life.seed, `vip-nightlife:${action.venue}:${life.year}:${annual.vipOutings}`);
      const attrs = life.character.attributes;
      attrs.energy = clamp(attrs.energy - spec.energyCost);
      const metSomeone = communicationCapacity(life) && rng.next() < spec.meetingChance;
      let guest: Contact | undefined;
      if (metSomeone) {
        const id = `npc-vip-${life.year}-${annual.vipOutings}`;
        if (!findContact(life, id)) {
          const guestAge = clampRange(life.character.age + rng.integer(-3, 9), adultMinimumAge, 70);
          guest = makeNpc(life, id, guestAge, 'Acquaintance');
          const profile = ensureNpc(life, guest);
          profile.income = Math.max(profile.income, 180_000 + rng.integer(0, 140_000));
          profile.datingGoal = 'casual';
          guest.bond.affection = clampRange(42 + rng.integer(0, 22), 35, 78);
          guest.bond.compatibility = clampRange(52 + rng.integer(0, 30), 40, 92);
          life.social.people.push(guest);
          recordFirstMeeting(life, guest, `At ${spec.name} in ${life.character.city}`, undefined, { kind: 'nightlife', city: life.character.city });
          relationshipMemory(life, guest.id, 'meeting', 2);
        }
      }

      const scandalTriggered = life.fame && rng.next() < spec.scandalRisk;
      if (scandalTriggered) {
        triggerFameScandal(
          life,
          8,
          `Late-night photos from ${spec.name} made the celebrity gossip feeds overnight.`,
        );
      }

      const story = `I spent an exclusive 21+ evening at ${spec.name} (${money(cost)}).` +
        (guest ? ` I hit it off with ${guest.name} (${guest.age}), who gave me their private number.` : ' I soaked in the music, cocktails, and skyline atmosphere.') +
        (scandalTriggered ? ' Rumor blogs picked up clips of the night.' : '');
      recordNotice(life, 'community', spec.name, story, {
        happiness: spec.happiness,
        stress: spec.stress,
        charisma: spec.charismaGain,
      });
      return null;
    }

    case 'adult-creator-start': {
      const handle = action.handle.trim().replace(/^@+/, '');
      const fameBonus = life.fame ? Math.round(life.fame.fame * 22) : 0;
      const baseSubs = Math.round(45 + life.character.attributes.looks * 1.4 + life.character.attributes.charisma * 1.1 + fameBonus);
      const allure = clamp(Math.round(life.character.attributes.looks * 0.55 + life.character.attributes.charisma * 0.35 + 15));
      adult.creator = {
        handle: `@${handle}`,
        started: life.year,
        active: true,
        tier: action.tier,
        subscribers: baseSubs,
        allure,
        stigma: clamp(life.fame ? 18 : 10),
        lifetimeEarnings: 0,
        posts: 0,
        postsThisYear: 0,
      };
      const notice = recordNotice(
        life,
        'career',
        'Subscription Page Launched',
        `I launched my 21+ Private Subscription page ${adult.creator.handle} (${creatorTierSpecs[action.tier].label}) with ${baseSubs.toLocaleString()} early subscribers.`,
        { happiness: 4, charisma: 1 },
      );
      notice.meter = resultMeter('Allure', 0, allure);
      return null;
    }

    case 'adult-creator-post': {
      const creator = adult.creator!;
      const spec = creatorPostSpecs[action.kind];
      const tier = creatorTierSpecs[creator.tier];
      const cost = creatorPostCost(life, action.kind);
      postTransaction(life, `${spec.name} (${creator.handle})`, -cost, 'adult-expense');

      const postsThisYear = creator.lastPostYear === life.year ? creator.postsThisYear : 0;
      const rng = skillRandom(life.seed, `adult-post:${life.year}:${creator.posts}:${action.kind}`);
      const fameBoost = life.fame ? 1 + life.fame.fame / 140 : 1;
      const subGain = Math.max(
        18,
        Math.round((spec.subGainBase + creator.allure * 1.6) * tier.growthFactor * fameBoost * (0.8 + rng.next() * 0.5)),
      );
      const grossTips = Math.round(
        (creator.subscribers * 0.09 + subGain * 0.65) * spec.tipFactor * (0.85 + rng.next() * 0.45),
      );
      const tax = ceoIncomeTax(life.character.city, grossTips);
      const netTips = Math.max(0, grossTips - tax);
      if (netTips > 0) postTransaction(life, `Subscriber tips · ${spec.name}`, netTips, 'adult-income');

      const oldAllure = creator.allure;
      creator.subscribers += subGain;
      creator.allure = clamp(creator.allure + spec.allureGain);
      creator.stigma = clamp(creator.stigma + spec.stigmaGain);
      creator.lifetimeEarnings += netTips;
      creator.posts += 1;
      creator.lastPostYear = life.year;
      creator.postsThisYear = postsThisYear + 1;

      incidentalPractice(life, 'photography', 2, 75);
      if (life.fame && spec.stigmaGain >= 5 && rng.next() < 0.35) {
        triggerFameScandal(life, 6, `My ${spec.name} on ${creator.handle} went viral and sparked heated tabloid chatter.`);
      }

      const notice = recordNotice(
        life,
        'career',
        `${spec.name} Published`,
        `My drop on ${creator.handle} brought in +${subGain.toLocaleString()} subscribers and ${money(netTips)} in net fan tips (after ${money(tax)} tax).`,
        { happiness: 3, stress: 1 },
      );
      notice.meter = resultMeter('Allure', oldAllure, creator.allure);
      return null;
    }

    case 'adult-creator-tier': {
      const creator = adult.creator!;
      creator.tier = action.tier;
      recordNotice(
        life,
        'career',
        'Subscription Tier Updated',
        `I switched ${creator.handle} to the ${creatorTierSpecs[action.tier].label}.`,
      );
      return null;
    }

    case 'adult-creator-close': {
      const creator = adult.creator!;
      creator.active = false;
      creator.closedYear = life.year;
      recordNotice(
        life,
        'career',
        'Subscription Page Closed',
        `I closed ${creator.handle} after earning ${money(creator.lifetimeEarnings)} in lifetime net revenue.`,
        { stress: -2 },
      );
      return null;
    }

    case 'adult-sugar-start': {
      annual.sugarSearches += 1;
      const spec = sugarRoleSpecs[action.role];
      const rng = skillRandom(life.seed, `sugar-match:${action.role}:${life.year}:${annual.sugarSearches}`);
      let partner: Contact | undefined;
      for (let i = 1; i <= 6; i++) {
        const id = `npc-sugar-${life.year}-${annual.sugarSearches}-${i}`;
        if (findContact(life, id)) continue;
        const targetAge = action.role === 'sugar-baby'
          ? clampRange(life.character.age + rng.integer(8, 26), Math.max(28, adultMinimumAge), 74)
          : clampRange(Math.max(adultMinimumAge, life.character.age - rng.integer(4, 16)), adultMinimumAge, 55);
        const candidate = makeNpc(life, id, targetAge, 'Acquaintance');
        if (!matchesDeclaredLoveInterest(life, candidate.gender)) continue;
        const profile = ensureNpc(life, candidate);
        if (!profile.preferences.includes(playerGender(life.character))) continue;
        profile.localPartner = null;
        profile.datingGoal = 'casual';
        if (action.role === 'sugar-baby') {
          profile.income = Math.max(profile.income, 320_000 + rng.integer(0, 260_000));
          candidate.occupation = rng.next() < 0.5 ? 'Venture Investor' : 'Managing Partner';
        }
        candidate.bond.affection = clampRange(50 + rng.integer(0, 18), 40, 75);
        candidate.bond.compatibility = clampRange(52 + rng.integer(0, 28), 45, 90);
        life.social.people.push(candidate);
        recordFirstMeeting(life, candidate, 'Through an exclusive 21+ sugar-dating network', undefined, { kind: 'dating', city: life.character.city });
        relationshipMemory(life, candidate.id, 'meeting', 2);
        partner = candidate;
        break;
      }
      if (!partner) {
        recordNotice(life, 'community', 'No Sugar Match Found', 'No verified match aligned with your preferences right now.');
        return null;
      }
      const appealFactor = clampRange(
        Math.round((life.character.attributes.looks + life.character.attributes.charisma) / 2),
        20,
        100,
      ) / 100;
      const allowance = Math.round(
        spec.minAllowance + (spec.maxAllowance - spec.minAllowance) * (0.35 + appealFactor * 0.50 + rng.next() * 0.15),
      );
      const arrangement: SugarArrangement = {
        person: partner.id,
        role: action.role,
        started: life.year,
        allowance,
        satisfaction: 68,
        discretion: life.fame ? 66 : 78,
        attachment: 18,
        dates: 0,
      };
      adult.sugar.push(arrangement);
      const story = action.role === 'sugar-baby'
        ? `I entered a Sugar Baby arrangement with ${partner.name} (${partner.age}), who offered an annual allowance of ${money(allowance)}.`
        : `I became a Sugar Benefactor for ${partner.name} (${partner.age}) with an agreed annual allowance of ${money(allowance)}.`;
      remember(life, partner, story);
      const notice = recordNotice(life, 'community', 'Sugar Arrangement Started', story, { happiness: 5 });
      notice.meter = resultMeter('Satisfaction', 0, arrangement.satisfaction);
      return null;
    }

    case 'adult-sugar-date': {
      const arrangement = activeSugarFor(life, action.person)!;
      const person = findContact(life, action.person)!;
      annual.sugarDates[action.person] = (annual.sugarDates[action.person] ?? 0) + 1;
      const upscale = Boolean(action.upscale);
      if (arrangement.role === 'benefactor') {
        const cost = sugarDateCost(life, upscale);
        postTransaction(life, `${upscale ? 'Luxury' : 'Private'} sugar date with ${person.name}`, -cost, 'adult-expense');
      }
      const before = arrangement.satisfaction;
      arrangement.satisfaction = clamp(arrangement.satisfaction + (upscale ? 12 : 7));
      arrangement.attachment = clamp(arrangement.attachment + (upscale ? 7 : 4));
      arrangement.discretion = clamp(arrangement.discretion - (upscale ? 3 : 1));
      arrangement.dates += 1;
      arrangement.lastDateYear = life.year;
      person.bond.affection = clamp(person.bond.affection + (upscale ? 6 : 3));
      meaningfulTime(life, person, 'time', 3);
      boundaryEvidence(life, [person.id], 'date');

      const story = upscale
        ? `I shared a lavish champagne dinner and penthouse evening with ${person.name}.`
        : `I met ${person.name} for a discreet upscale dinner and late-night conversation.`;
      remember(life, person, story);
      const notice = recordNotice(life, 'community', upscale ? 'Luxury Sugar Date' : 'Sugar Date', story, {
        happiness: upscale ? 7 : 4,
        stress: -3,
      });
      notice.meter = resultMeter('Satisfaction', before, arrangement.satisfaction);
      return null;
    }

    case 'adult-sugar-gift': {
      const arrangement = activeSugarFor(life, action.person)!;
      const person = findContact(life, action.person)!;
      const giftValue = sugarGiftCost(life);
      if (arrangement.role === 'benefactor') {
        postTransaction(life, `Luxury gift for ${person.name}`, -giftValue, 'adult-expense');
        const before = arrangement.satisfaction;
        arrangement.satisfaction = clamp(arrangement.satisfaction + 14);
        arrangement.attachment = clamp(arrangement.attachment + 5);
        person.bond.affection = clamp(person.bond.affection + 8);
        const notice = recordNotice(
          life,
          'community',
          'Luxury Gift Sent',
          `I spoiled ${person.name} with a designer gift worth ${money(giftValue)}.`,
          { happiness: 4 },
        );
        notice.meter = resultMeter('Satisfaction', before, arrangement.satisfaction);
      } else {
        const rng = skillRandom(life.seed, `sugar-gift-req:${person.id}:${life.year}:${arrangement.dates}`);
        const granted = arrangement.satisfaction >= 55 && rng.next() < 0.72;
        if (granted) {
          const bonus = Math.round(giftValue * (0.9 + rng.next() * 0.7));
          postTransaction(life, `Luxury pampering from ${person.name}`, bonus, 'adult-income');
          arrangement.satisfaction = clamp(arrangement.satisfaction - 4);
          recordNotice(
            life,
            'community',
            'Pampering Gift Received',
            `${person.name} happily wired me ${money(bonus)} for a designer shopping spree.`,
            { happiness: 6 },
          );
        } else {
          arrangement.satisfaction = clamp(arrangement.satisfaction - 8);
          recordNotice(
            life,
            'community',
            'Gift Request Declined',
            `${person.name} gently declined the extra shopping gift and hinted we should spend more quality time together first.`,
            { happiness: -2 },
          );
        }
      }
      return null;
    }

    case 'adult-sugar-end': {
      const arrangement = activeSugarFor(life, action.person)!;
      const person = findContact(life, action.person)!;
      arrangement.ended = { year: life.year, reason: 'mutual' };
      const story = `I wrapped up my sugar arrangement with ${person.name} cleanly and respectfully.`;
      remember(life, person, story);
      recordNotice(life, 'community', 'Sugar Arrangement Ended', story, { stress: -2 });
      return null;
    }

    case 'adult-allure-style': {
      const spec = allureStyleSpecs[action.style];
      const cost = allureStyleCost(life, action.style);
      postTransaction(life, `Allure styling · ${spec.name}`, -cost, 'adult-expense');
      const before = activeAllureBonus(life);
      adult.allure = { style: action.style, bonus: spec.bonus, year: life.year };
      if (adult.creator?.active) {
        adult.creator.allure = clamp(adult.creator.allure + Math.round(spec.bonus * 0.35));
      }
      const notice = recordNotice(
        life,
        'community',
        `${spec.name} Look`,
        `I upgraded my after-hours wardrobe with ${spec.name} (+${spec.bonus} Allure bonus).`,
        { happiness: 4, charisma: 1 },
      );
      notice.meter = resultMeter('Allure Bonus', before, spec.bonus);
      return null;
    }

    case 'respond-adult-drama':
      return answerAdultDrama(life, action.entry, action.choice);
  }
}

export function answerAdultDrama(life: Life, entry: number, choice: AdultDramaChoice): string | null {
  const notice = life.notices[0];
  const detail = notice?.details;
  if (notice?.entry !== entry || detail?.kind !== 'adult-drama') {
    return 'This decision is no longer available.';
  }
  life.notices.shift();

  if (detail.drama === 'fwb-feelings' && detail.person) {
    const recordEntry = activeFwbFor(life, detail.person);
    const person = findContact(life, detail.person);
    if (!recordEntry || !person?.alive) return null;
    if (choice === 'primary') {
      delete recordEntry.livingTogether;
      recordEntry.ended = { year: life.year, reason: 'upgraded' };
      const story = `I told ${person.name} I felt the same way — we made our relationship official.`;
      changeRomance(life, person.id, 'dating', story);
      remember(life, person, story);
      recordNotice(life, 'community', 'Official Relationship', story, { happiness: 7, stress: -2 });
    } else if (choice === 'secondary') {
      const before = recordEntry.attachment;
      recordEntry.attachment = clamp(recordEntry.attachment - 18);
      const result = recordNotice(
        life,
        'community',
        'Kept It Casual',
        `I gently reminded ${person.name} we agreed to keep things casual.`,
        { stress: -1 },
      );
      result.meter = resultMeter('Catching Feelings', before, recordEntry.attachment);
    } else {
      delete recordEntry.livingTogether;
      recordEntry.ended = { year: life.year, reason: 'feelings' };
      person.bond.resentment = clamp(person.bond.resentment + 10);
      recordNotice(
        life,
        'community',
        'FWB Ended',
        `I ended things with ${person.name} before feelings got even more complicated.`,
      );
    }
    return null;
  }

  if (detail.drama === 'fwb-cohabit-invite' && detail.person) {
    const recordEntry = activeFwbFor(life, detail.person);
    const person = findContact(life, detail.person);
    if (!recordEntry || !person?.alive || recordEntry.livingTogether || activeCohabitingFwb(life)) return null;
    if (choice === 'primary') {
      recordEntry.livingTogether = { sinceYear: life.year, host: 'partner' };
      recordEntry.lastMeetYear = life.year;
      const beforeChem = recordEntry.chemistry;
      recordEntry.chemistry = clamp(recordEntry.chemistry + 9);
      recordEntry.attachment = clamp(recordEntry.attachment + 6);
      person.bond.affection = clamp(person.bond.affection + 7);
      const story = `I moved in with ${person.name} while our FWB arrangement continues — they insisted on covering all living expenses.`;
      remember(life, person, story);
      const result = recordNotice(life, 'community', 'Moved In Together', story, { happiness: 9, stress: -5 });
      result.meter = resultMeter('Chemistry', beforeChem, recordEntry.chemistry);
    } else if (choice === 'secondary') {
      const cost = fwbCohabitCost(life);
      if (life.property.residence !== 'family' && life.character.bank >= cost) {
        postTransaction(life, `FWB living-together setup with ${person.name}`, -cost, 'adult-expense');
        recordEntry.livingTogether = { sinceYear: life.year, host: 'player' };
        recordEntry.lastMeetYear = life.year;
        const beforeChem = recordEntry.chemistry;
        recordEntry.chemistry = clamp(recordEntry.chemistry + 8);
        person.bond.affection = clamp(person.bond.affection + 6);
        const story = `Instead of moving into their place, I invited ${person.name} into mine and covered all shared living expenses (${money(cost)}/yr).`;
        remember(life, person, story);
        const result = recordNotice(life, 'community', 'Living Together at My Place', story, { happiness: 8, stress: -3 });
        result.meter = resultMeter('Chemistry', beforeChem, recordEntry.chemistry);
        result.context = { money: { amount: -cost, label: 'Shared living costs' } };
      } else {
        recordEntry.livingTogether = { sinceYear: life.year, host: 'partner' };
        recordEntry.lastMeetYear = life.year;
        const story = `My place wasn’t ready to host, so ${person.name} happily welcomed me into theirs and covered all expenses.`;
        remember(life, person, story);
        recordNotice(life, 'community', 'Moved In Together', story, { happiness: 7, stress: -4 });
      }
    } else {
      const story = `I thanked ${person.name} for the offer to live together, but we decided to keep separate places for now.`;
      remember(life, person, story);
      recordNotice(life, 'community', 'Kept Separate Places', story);
    }
    return null;
  }

  if (detail.drama === 'fwb-cohabit-night' && detail.person) {
    const recordEntry = activeFwbFor(life, detail.person);
    const person = findContact(life, detail.person);
    if (!recordEntry || !person?.alive) return null;
    const sceneIndex = (detail.scene ?? 0) % fwbCohabitScenes.length;
    const scene = fwbCohabitScenes[sceneIndex]!;
    const beforeChem = recordEntry.chemistry;
    if (choice === 'primary') {
      recordEntry.encounters += 1;
      recordEntry.lastMeetYear = life.year;
      recordEntry.chemistry = clamp(recordEntry.chemistry + 8);
      recordEntry.attachment = clamp(recordEntry.attachment + 5);
      person.bond.affection = clamp(person.bond.affection + 6);
      person.bond.familiarity = clamp(person.bond.familiarity + 3);
      const story = scene.primaryOutcome(person.name);
      remember(life, person, story);
      const result = recordNotice(life, 'community', scene.title, story, { happiness: 9, stress: -8 });
      result.meter = resultMeter('Chemistry', beforeChem, recordEntry.chemistry);
    } else if (choice === 'secondary') {
      recordEntry.encounters += 1;
      recordEntry.lastMeetYear = life.year;
      recordEntry.chemistry = clamp(recordEntry.chemistry + 5);
      recordEntry.attachment = clamp(recordEntry.attachment + 4);
      person.bond.affection = clamp(person.bond.affection + 5);
      const story = scene.secondaryOutcome(person.name);
      remember(life, person, story);
      const result = recordNotice(life, 'community', scene.title, story, { happiness: 6, stress: -6 });
      result.meter = resultMeter('Chemistry', beforeChem, recordEntry.chemistry);
    } else {
      recordEntry.lastMeetYear = life.year;
      person.bond.affection = clamp(person.bond.affection + 2);
      const story = scene.dismissOutcome(person.name);
      remember(life, person, story);
      recordNotice(life, 'community', scene.title, story, { happiness: 3, stress: -4 });
    }
    return null;
  }

  if (detail.drama === 'creator-stigma') {
    const creator = life.adult?.creator;
    if (!creator) return null;
    if (choice === 'primary') {
      creator.allure = clamp(creator.allure + 4);
      creator.stigma = clamp(creator.stigma + 5);
      creator.subscribers += 120;
      recordNotice(
        life,
        'career',
        'Owned the Spotlight',
        `I leaned into the buzz on ${creator.handle}, gaining +120 subscribers and +4 Allure.`,
        { happiness: 3 },
      );
    } else if (choice === 'secondary') {
      const before = creator.stigma;
      creator.stigma = clamp(creator.stigma - 12);
      const result = recordNotice(
        life,
        'career',
        'Went Low-Key',
        `I tightened privacy settings on ${creator.handle} to cool off workplace rumors.`,
        { stress: -2 },
      );
      result.meter = resultMeter('Career Stigma', before, creator.stigma);
    } else {
      recordNotice(life, 'career', 'Ignored the Gossip', 'I brushed off the rumors and carried on as usual.');
    }
    return null;
  }

  if (detail.drama === 'after-hours-party') {
    const venueId = afterHoursVenues[(detail.scene ?? 0) % afterHoursVenues.length]!;
    const spec = afterHoursVenueSpecs[venueId];
    const rng = skillRandom(life.seed, `after-hours-choice:${venueId}:${choice}:${life.year}`);
    const localFwb = activeFwbList(life)
      .map((item) => ({ item, person: findContact(life, item.person) }))
      .find(({ person }) => person?.alive && person.city === life.character.city);
    const localPartner = allContacts(life).find((p) => p.alive && p.city === life.character.city && isActiveRomance(romanceFor(life, p.id)));
    const companion = localFwb?.person ?? localPartner;

    if (choice === 'primary') {
      // Midnight Skinny-Dipping
      let extra = '';
      if (localFwb?.person) {
        localFwb.item.chemistry = clamp(localFwb.item.chemistry + 10);
        localFwb.item.encounters += 1;
        localFwb.item.lastMeetYear = life.year;
        localFwb.person.bond.affection = clamp(localFwb.person.bond.affection + 6);
        extra = ` ${localFwb.person.name} jumped straight in beside me, pulling me close under the glowing lights.`;
      } else if (localPartner) {
        localPartner.bond.affection = clamp(localPartner.bond.affection + 7);
        extra = ` ${localPartner.name} tossed their clothes aside and joined me in the warm midnight water.`;
      }
      const leaked = Boolean(life.fame) && rng.next() < spec.scandalRisk;
      if (leaked) {
        triggerFameScandal(life, 14, `Steamy midnight photos from my ${spec.title} leaked online overnight!`);
      }
      recordNotice(
        life,
        'community',
        'Midnight Skinny-Dipping',
        `Clothes hit the deck as the party turned wild after 2 AM.${extra}${leaked ? ' Someone snapped a blurred clip that hit gossip blogs by morning.' : ''}`,
        { happiness: 11, stress: -7, charisma: 2 },
      );
    } else if (choice === 'secondary') {
      // Slip Away to the VIP Suite
      if (companion) {
        const fwb = activeFwbFor(life, companion.id);
        const before = fwb ? fwb.chemistry : companion.bond.affection;
        if (fwb) {
          fwb.chemistry = clamp(fwb.chemistry + 12);
          fwb.encounters += 1;
          fwb.lastMeetYear = life.year;
        }
        companion.bond.affection = clamp(companion.bond.affection + 8);
        const story = `Halfway through the party, I grabbed ${companion.name} by the hand and slipped into the private VIP suite — we didn’t come back out until sunrise.`;
        remember(life, companion, story);
        const res = recordNotice(life, 'community', 'Private VIP Suite', story, { happiness: 12, stress: -8 });
        res.meter = resultMeter(fwb ? 'Chemistry' : 'Affection', before, fwb ? fwb.chemistry : companion.bond.affection);
      } else {
        const story = 'I slipped away to the velvet VIP suite with a dazzling mystery guest from the party — zero names exchanged, pure chemistry till dawn.';
        recordNotice(life, 'community', 'Mystery VIP Encounter', story, { happiness: 10, stress: -7, charisma: 2 });
      }
    } else {
      // Keep the Champagne Flowing -> chance to meet a new high-chemistry FWB prospect!
      let metText = '';
      if (communicationCapacity(life) && rng.next() < 0.72) {
        const id = `npc-afterhours-${life.year}-${life.journal.length}`;
        if (!findContact(life, id)) {
          const guestAge = clampRange(life.character.age + rng.integer(-3, 7), adultMinimumAge, 65);
          const guest = makeNpc(life, id, guestAge, 'Acquaintance');
          if (matchesDeclaredLoveInterest(life, guest.gender)) {
            const prof = ensureNpc(life, guest);
            prof.localPartner = null;
            prof.datingGoal = 'casual';
            prof.casualContact = 'connected';
            guest.bond.affection = clampRange(55 + rng.integer(0, 18), 45, 82);
            guest.bond.compatibility = clampRange(62 + rng.integer(0, 26), 50, 94);
            life.social.people.push(guest);
            recordFirstMeeting(life, guest, `At my ${spec.title}`, undefined, { kind: 'nightlife', city: life.character.city });
            addFwbRecord(life, guest, 'no-strings', Math.round(58 + guest.bond.compatibility * 0.3));
            metText = ` I clicked effortlessly with ${guest.name} (${guest.age}) over champagne — we traded keys and started a new FWB arrangement on the spot!`;
          }
        }
      }
      recordNotice(
        life,
        'community',
        'Champagne & Sparks',
        `I played the charismatic host all night as champagne flowed across the ${spec.title.toLowerCase()}.${metText}`,
        { happiness: 8, stress: -5, charisma: 3 },
      );
    }
    return null;
  }

  return null;
}

export function advanceAdultLife(life: Life) {
  const adult = life.adult;
  if (!adult || life.character.causeOfDeath) return;
  const incarcerated = Boolean(activePrison(life));

  // Decay Allure styling bonus gradually each year
  if (adult.allure && adult.allure.year < life.year) {
    const nextBonus = adult.allure.bonus - 4;
    if (nextBonus <= 0) delete adult.allure;
    else adult.allure = { ...adult.allure, bonus: nextBonus };
  }

  // 1. Advance active FWB arrangements
  const activeFwbs = activeFwbList(life);
  const isMarried = life.social.romances.some((r) => r.status === 'married' && r.ended === null);
  let invitedCohabitThisYear = false;
  for (const item of activeFwbs) {
    const person = findContact(life, item.person);
    if (!person?.alive) {
      delete item.livingTogether;
      item.ended = { year: life.year, reason: 'died' };
      continue;
    }
    if (person.city !== life.character.city) {
      delete item.livingTogether;
      item.ended = { year: life.year, reason: 'partner-moved' };
      record(life, 'community', `My FWB arrangement with ${person.name} naturally faded after we ended up in different cities.`);
      continue;
    }

    // Settle FWB Living Together costs & trigger annual 21+ spicy home event
    const hadLivingTogether = Boolean(item.livingTogether);
    if (item.livingTogether) {
      if (incarcerated || isMarried) {
        delete item.livingTogether;
        record(life, 'community', `My living-together setup with ${person.name} came to an end.`);
      } else if (item.livingTogether.host === 'player') {
        const annualCost = fwbCohabitCost(life);
        if (life.character.bank < annualCost) {
          delete item.livingTogether;
          recordNotice(
            life,
            'community',
            'Living Together Ended',
            `I couldn’t cover the ${money(annualCost)} shared living costs this year, so ${person.name} moved back into their own place.`,
            { stress: 3 },
          );
        } else {
          postTransaction(life, `Shared FWB living expenses with ${person.name}`, -annualCost, 'adult-expense');
          item.lastMeetYear = life.year;
        }
      } else {
        // Partner invited player -> Partner covers ALL living expenses!
        record(life, 'community', `${person.name} covered all our shared living expenses this year while we lived together.`);
        item.lastMeetYear = life.year;
      }

      // Every year while living together: queue a spicy 21+ interactive home event (including luxury/room-aware scenes)!
      if (item.livingTogether && !incarcerated) {
        const prestige = playerAssetPrestige(life);
        const eligibleScenes: number[] = [0, 1, 2, 3, 4, 5];
        if (item.livingTogether.host === 'player') {
          if (prestige.houseAmenities.includes('pool')) eligibleScenes.push(6, 6);
          if (prestige.houseAmenities.includes('private-spa')) eligibleScenes.push(7, 7);
          if (prestige.houseAmenities.includes('home-cinema')) eligibleScenes.push(8, 8);
          if (prestige.houseAmenities.includes('rooftop-lounge')) eligibleScenes.push(9, 9);
          if (prestige.isLuxuryHome) eligibleScenes.push(10, 10);
        }
        const pick = Math.abs(life.year + item.encounters + life.seed) % eligibleScenes.length;
        const normalizedScene = eligibleScenes[pick]!;
        const spec = fwbCohabitScenes[normalizedScene]!;
        recordNotice(
          life,
          'community',
          spec.title,
          spec.prompt(person.name),
        ).details = { kind: 'adult-drama', drama: 'fwb-cohabit-night', person: item.person, scene: normalizedScene };
      }
    }

    const metRecently = item.lastMeetYear === life.year - 1 || item.lastMeetYear === life.year;
    if (!metRecently) {
      item.chemistry = clamp(item.chemistry - 8);
      item.attachment = clamp(item.attachment - 5);
    }
    item.discretion = clamp(item.discretion + 3);

    // Multi-FWB jealousy if rule is exclusive-physical
    if (item.rule === 'exclusive-physical' && activeFwbs.length > 1) {
      const rng = skillRandom(life.seed, `fwb-jealousy:${item.person}:${life.year}`);
      if (rng.next() < 0.45) {
        delete item.livingTogether;
        item.ended = { year: life.year, reason: 'jealousy' };
        person.bond.resentment = clamp(person.bond.resentment + 20);
        recordNotice(
          life,
          'community',
          'FWB Exclusivity Broken',
          `${person.name} found out I was seeing other FWB partners despite our physically exclusive rule and ended things.`,
          { happiness: -4, stress: 5 },
        );
        continue;
      }
    }

    // FWB Partner spontaneously invites player to move in together (partner covers ALL costs!)
    const alreadyHasInviteNotice = life.notices.some(
      (n) => n.details?.kind === 'adult-drama' && n.details.drama === 'fwb-cohabit-invite',
    );
    const hasCohabitingPartner = life.social.romances.some(
      (r) => r.ended === null && life.social.relationships[r.person]?.living === 'together',
    );
    if (!hadLivingTogether && !item.livingTogether && !activeCohabitingFwb(life) && !invitedCohabitThisYear &&
      !alreadyHasInviteNotice && !isMarried && !hasCohabitingPartner && !incarcerated &&
      item.chemistry >= 65 && item.encounters >= 1) {
      const rng = skillRandom(life.seed, `fwb-cohabit-invite:${item.person}:${life.year}`);
      if (rng.next() < 0.38) {
        invitedCohabitThisYear = true;
        recordNotice(
          life,
          'community',
          'Move In Together?',
          `${person.name} suggested we live together while our FWB arrangement continues — and offered to cover all our shared living expenses.`,
        ).details = { kind: 'adult-drama', drama: 'fwb-cohabit-invite', person: item.person };
      }
    }

    // Catching feelings interactive drama
    if (item.attachment >= 72) {
      const rng = skillRandom(life.seed, `fwb-feelings:${item.person}:${life.year}`);
      if (rng.next() < 0.42) {
        recordNotice(
          life,
          'community',
          'Catching Feelings',
          `${person.name} texted late at night: "I think I’m falling for you. What are we?"`,
          { stress: 2 },
        ).details = { kind: 'adult-drama', drama: 'fwb-feelings', person: item.person };
      }
    }

    // Secret leak for celebrities/executives
    if (item.rule === 'secret' && item.discretion < 45 && life.fame) {
      const rng = skillRandom(life.seed, `fwb-leak:${item.person}:${life.year}`);
      if (rng.next() < 0.35) {
        delete item.livingTogether;
        item.ended = { year: life.year, reason: 'exposed' };
        triggerFameScandal(
          life,
          14,
          `Tabloids exposed my secret FWB arrangement with ${person.name}, sparking a media frenzy.`,
        );
      }
    }
  }

  // 2. Advance Private Subscription Creator
  const creator = adult.creator;
  if (creator?.active && !incarcerated) {
    const gross = estimatedCreatorAnnualRevenue(life);
    const tax = gross > 0 ? ceoIncomeTax(life.character.city, gross) : 0;
    const net = Math.max(0, gross - tax);
    if (net > 0) {
      postTransaction(life, `Subscription payouts (${creator.handle})`, net, 'adult-income');
      creator.lifetimeEarnings += net;
      record(
        life,
        'career',
        `${creator.handle} paid out ${money(net)} in net subscription earnings (${creator.subscribers.toLocaleString()} subscribers; ${money(tax)} tax withheld).`,
      );
    }
    const activeRecently = creator.lastPostYear === life.year - 1;
    if (!activeRecently) {
      creator.subscribers = Math.max(15, Math.round(creator.subscribers * 0.84));
      creator.allure = clamp(creator.allure - 3);
    } else {
      creator.subscribers = Math.round(creator.subscribers * 1.04);
    }
    creator.stigma = clamp(creator.stigma - 1);
    creator.postsThisYear = 0;
    if (creator.stigma >= 50) {
      const rng = skillRandom(life.seed, `creator-stigma:${life.year}`);
      if (rng.next() < 0.35) {
        recordNotice(
          life,
          'career',
          'Recognized Online',
          `An acquaintance whispered that people recognized your ${creator.handle} page.`,
          { stress: 2 },
        ).details = { kind: 'adult-drama', drama: 'creator-stigma' };
      }
    }
  }

  // 3. Advance active Sugar Arrangements
  for (const item of activeSugarList(life)) {
    const person = findContact(life, item.person);
    if (!person?.alive) {
      item.ended = { year: life.year, reason: 'died' };
      continue;
    }
    const datedRecently = item.lastDateYear === life.year - 1;
    if (!datedRecently) {
      item.satisfaction = clamp(item.satisfaction - 16);
    }
    if (item.satisfaction < 25) {
      item.ended = { year: life.year, reason: 'neglect' };
      recordNotice(
        life,
        'community',
        'Sugar Arrangement Faded',
        `My sugar arrangement with ${person.name} ended after we stopped making time for each other.`,
      );
      continue;
    }
    if (!incarcerated) {
      if (item.role === 'sugar-baby') {
        postTransaction(life, `Sugar allowance from ${person.name}`, item.allowance, 'adult-income');
        record(life, 'community', `${person.name} sent my annual sugar allowance of ${money(item.allowance)}.`);
      } else {
        if (life.character.bank < item.allowance) {
          item.ended = { year: life.year, reason: 'broke' };
          recordNotice(
            life,
            'community',
            'Sugar Allowance Missed',
            `I couldn’t cover the ${money(item.allowance)} allowance for ${person.name}, so our sugar arrangement ended.`,
            { stress: 3 },
          );
          continue;
        }
        postTransaction(life, `Sugar allowance for ${person.name}`, -item.allowance, 'adult-expense');
        record(life, 'community', `I transferred the annual ${money(item.allowance)} sugar allowance to ${person.name}.`);
      }
    }
    if (item.discretion < 45 && life.fame) {
      const rng = skillRandom(life.seed, `sugar-leak:${item.person}:${life.year}`);
      if (rng.next() < 0.30) {
        triggerFameScandal(
          life,
          12,
          `Celebrity blogs published rumors about my private sugar arrangement with ${person.name}.`,
        );
      }
    }
  }
}
