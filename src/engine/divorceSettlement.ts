import { money } from '../i18n/en.ts';
import { activeFwbList } from './adultLife.ts';
import { recordNotice } from './eventNotices.ts';
import { ensurePublicFame, isOfficiallyFamous } from './fame.ts';
import { clamp, postTransaction, record } from './journal.ts';
import { npcProfile, npcRandom, remember } from './npcs.ts';
import { wholeDollarCents } from './pricing.ts';
import { activePrison } from './prisonState.ts';
import { boundaryEvidence, relationshipState } from './relationships.ts';
import { findContact } from './school.ts';
import { estate } from './wealth.ts';
import type { DivorceSettlementChoice, Romance } from './socialTypes.ts';
import type { Contact, Life } from './types.ts';

const clampRange = (value: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(value)));

export function prenupAcceptChance(life: Life, person: Contact): number {
  const profile = npcProfile(life, person);
  const wealth = estate(life).total;
  const wealthBoost = wealth >= 100_000_000 ? 12 : wealth >= 25_000_000 ? 6 : 0;
  return clampRange(
    42
      + person.bond.trust * 0.30
      + person.bond.affection * 0.16
      + profile.traits.empathy * 0.14
      - profile.traits.materialism * 0.38
      + wealthBoost,
    12,
    92,
  );
}

export function queueDivorceSettlement(
  life: Life,
  person: Contact,
  fault: 'mutual' | 'betrayal',
  romanceSnapshot?: Romance,
): void {
  if (life.character.causeOfDeath) return;
  const currentEstate = Math.max(0, estate(life).total);
  const liquid = Math.max(0, life.character.bank);
  if (currentEstate < 500_000 && liquid < 500_000) return;

  const hasPrenup = Boolean(romanceSnapshot?.prenup?.signed);
  const premarital = romanceSnapshot?.prenup?.premaritalNetWorth ?? 0;
  const yearsMarried = romanceSnapshot?.wedding !== null && romanceSnapshot?.wedding !== undefined
    ? Math.max(1, life.year - romanceSnapshot.wedding)
    : 1;

  let claim = 0;
  let alimonyAnnual = 0;
  let alimonyYears = 0;

  if (hasPrenup) {
    const maritalGains = Math.max(0, currentEstate - premarital);
    if (maritalGains < 250_000) {
      recordNotice(
        life,
        'finance',
        'Prenup Protected Your Assets',
        `Our signed prenuptial agreement kept my premarital wealth completely intact in the divorce from ${person.name}.`,
        { stress: -4, happiness: 3 },
      );
      return;
    }
    const shareRate = fault === 'betrayal' ? 0.18 : 0.10;
    claim = wholeDollarCents(Math.min(Math.round(currentEstate * 0.25), Math.round(maritalGains * shareRate)));
  } else {
    const shareRate = fault === 'betrayal' ? 0.48 : 0.36;
    const basePool = Math.max(liquid, Math.round(liquid * 0.65 + currentEstate * 0.35));
    claim = wholeDollarCents(Math.round(basePool * shareRate));
    if (yearsMarried >= 3 && currentEstate >= 2_500_000) {
      alimonyYears = Math.min(5, Math.max(3, Math.floor(yearsMarried / 2)));
      alimonyAnnual = wholeDollarCents(Math.min(5_000_000, Math.max(150_000, Math.round(claim * 0.12))));
    }
  }

  if (claim < 100_000) return;

  life.social.pendingDivorce = {
    person: person.id,
    claim,
    alimonyAnnual,
    alimonyYears,
    fault,
    hasPrenup,
  };

  const alimonyText = alimonyAnnual > 0
    ? ` plus ${money(alimonyAnnual)}/yr alimony for ${alimonyYears} years`
    : '';
  const reasonNote = fault === 'betrayal'
    ? ' citing infidelity'
    : hasPrenup
      ? ' on post-marriage gains under our prenup'
      : ' (no prenup signed)';

  recordNotice(
    life,
    'finance',
    'Divorce Settlement',
    `${person.name}’s attorneys filed for ${money(claim)}${alimonyText}${reasonNote}.`,
    { stress: 6 },
  ).details = { kind: 'divorce-settlement', person: person.id };
}

function applySettlementPayment(
  life: Life,
  person: Contact,
  totalDue: number,
  alimonyAnnual: number,
  alimonyYears: number,
): { cashPaid: number; convertedAnnual: number } {
  const cashPaid = Math.min(life.character.bank, wholeDollarCents(totalDue));
  if (cashPaid > 0) {
    postTransaction(life, `Divorce settlement to ${person.name}`, -cashPaid, 'other');
  }
  const unpaid = Math.max(0, wholeDollarCents(totalDue - cashPaid));
  const convertedAnnual = unpaid > 0 ? wholeDollarCents(Math.ceil(unpaid / 4)) : 0;
  const totalAlimonyAnnual = alimonyAnnual + convertedAnnual;
  const totalAlimonyYears = Math.max(alimonyYears, convertedAnnual > 0 ? 4 : 0);

  if (totalAlimonyAnnual > 0 && totalAlimonyYears > 0) {
    life.social.alimony ??= [];
    life.social.alimony.push({
      person: person.id,
      annualAmount: totalAlimonyAnnual,
      remainingYears: totalAlimonyYears,
    });
  }
  return { cashPaid, convertedAnnual };
}

export function resolveDivorceSettlement(life: Life, choice: DivorceSettlementChoice): string | null {
  const pending = life.social.pendingDivorce;
  const idx = life.notices.findIndex((n) => n.details?.kind === 'divorce-settlement');
  if (idx >= 0) life.notices.splice(idx, 1);
  if (!pending) return 'No active divorce settlement to resolve.';

  const person = findContact(life, pending.person);
  delete life.social.pendingDivorce;
  if (!person) return null;

  const rng = npcRandom(life, `divorce-settle:${person.id}:${choice}:${life.year}`, life.year);

  if (choice === 'settle') {
    const { cashPaid, convertedAnnual } = applySettlementPayment(
      life,
      person,
      pending.claim,
      pending.alimonyAnnual,
      pending.alimonyYears,
    );
    const tail = convertedAnnual > 0
      ? ` The unpaid balance was converted into ${money(convertedAnnual)}/yr installments over 4 years.`
      : '';
    const notice = recordNotice(
      life,
      'finance',
      'Divorce Settled',
      `I settled the divorce cleanly with ${person.name} (${money(cashPaid)} paid upfront).${tail}`,
      { stress: -3 },
    );
    if (cashPaid > 0) notice.context = { money: { amount: -cashPaid, label: 'Divorce settlement' } };
    return null;
  }

  if (choice === 'lawyer') {
    const retainer = Math.min(life.character.bank, wholeDollarCents(Math.max(150_000, Math.round(pending.claim * 0.06))));
    if (retainer > 0) postTransaction(life, 'Elite divorce attorney retainer', -retainer, 'other');
    const winChance = pending.hasPrenup ? 0.80 : pending.fault === 'betrayal' ? 0.50 : 0.68;
    const won = rng.next() < winChance;
    const finalClaim = won
      ? wholeDollarCents(Math.round(pending.claim * (0.40 + rng.next() * 0.15)))
      : wholeDollarCents(Math.round(pending.claim * 0.88));
    const finalAlimony = won ? wholeDollarCents(Math.round(pending.alimonyAnnual * 0.45)) : pending.alimonyAnnual;
    const { cashPaid, convertedAnnual } = applySettlementPayment(
      life,
      person,
      finalClaim,
      finalAlimony,
      pending.alimonyYears,
    );
    const tail = convertedAnnual > 0
      ? ` Remaining balance rolled into ${money(convertedAnnual)}/yr installments.`
      : '';
    const notice = recordNotice(
      life,
      'finance',
      won ? 'Legal Victory' : 'Partial Settlement',
      won
        ? `My elite divorce attorney slashed ${person.name}’s claim down to ${money(finalClaim)} (${money(cashPaid)} paid now).${tail}`
        : `My legal team trimmed the claim modestly to ${money(finalClaim)} (${money(cashPaid)} paid now).${tail}`,
      { happiness: won ? 4 : -2, stress: won ? -4 : 3 },
    );
    if (cashPaid + retainer > 0) {
      notice.context = { money: { amount: -(cashPaid + retainer), label: 'Settlement & legal fees' } };
    }
    return null;
  }

  // Fight in court without elite counsel
  const winChance = pending.fault === 'betrayal' ? 0.15 : 0.30;
  const won = rng.next() < winChance;
  const finalClaim = won
    ? wholeDollarCents(Math.round(pending.claim * 0.65))
    : wholeDollarCents(Math.round(pending.claim * 1.15));
  const { cashPaid, convertedAnnual } = applySettlementPayment(
    life,
    person,
    finalClaim,
    pending.alimonyAnnual,
    pending.alimonyYears,
  );
  const tail = convertedAnnual > 0
    ? ` Unpaid court award added ${money(convertedAnnual)}/yr installments.`
    : '';
  const notice = recordNotice(
    life,
    'finance',
    won ? 'Court Ruling Favored You' : 'Lost in Family Court',
    won
      ? `The judge trimmed ${person.name}’s demand to ${money(finalClaim)} (${money(cashPaid)} paid now).${tail}`
      : `The court sided with ${person.name}, ordering ${money(finalClaim)} including court fees (${money(cashPaid)} paid now).${tail}`,
    { happiness: won ? 3 : -8, stress: won ? 2 : 9 },
  );
  if (cashPaid > 0) notice.context = { money: { amount: -cashPaid, label: 'Court settlement' } };
  return null;
}

export function advanceAlimonyAndAffairs(life: Life): void {
  if (life.character.causeOfDeath) return;

  // 1. Annual Alimony & Divorce Installments
  if (life.social.alimony?.length) {
    const remaining: NonNullable<Life['social']['alimony']> = [];
    for (const item of life.social.alimony) {
      const ex = findContact(life, item.person);
      if (!ex?.alive || item.remainingYears <= 0) continue;
      if (!activePrison(life)) {
        const paid = Math.min(life.character.bank, item.annualAmount);
        if (paid > 0) {
          postTransaction(life, `Alimony payment to ${ex.name}`, -paid, 'other');
          record(life, 'finance', `Paid ${money(paid)} in annual alimony to ${ex.name}.`);
        }
      }
      const nextYears = item.remainingYears - 1;
      if (nextYears > 0) remaining.push({ ...item, remainingYears: nextYears });
    }
    if (remaining.length) life.social.alimony = remaining;
    else delete life.social.alimony;
  }

  // 2. Affair Scandal Leak (when married with active secret FWB or unseen affair breach)
  const marriage = life.social.romances.find((r) => r.status === 'married' && r.ended === null);
  if (!marriage || activePrison(life)) return;
  const spouse = findContact(life, marriage.person);
  if (!spouse?.alive) return;
  if (relationshipState(life, spouse.id)?.agreement === 'non-exclusive') return;

  const activeFwbs = activeFwbList(life);
  if (!activeFwbs.length) return;

  const famous = isOfficiallyFamous(life) || Boolean(life.royalty?.active);
  const leakChance = famous ? 0.34 : 0.14;
  const rng = npcRandom(life, `affair-leak:${spouse.id}:${life.year}`, life.year);
  if (rng.next() >= leakChance) return;

  const partner = findContact(life, activeFwbs[0]!.person);
  if (!partner?.alive) return;

  boundaryEvidence(life, [partner.id], 'intimacy');
  if (famous) {
    const fame = ensurePublicFame(life);
    if (fame) {
      fame.scandalHeat = clamp(fame.scandalHeat + 22);
      fame.publicImage = clamp(fame.publicImage - 15);
      fame.hype = clamp(fame.hype + 12);
    }
    const story = `Paparazzi published candid photos of my secret affair with ${partner.name}, igniting a massive tabloid scandal while married to ${spouse.name}!`;
    remember(life, spouse, story);
    recordNotice(life, 'community', 'Affair Caught on Camera!', story, { happiness: -7, stress: 12 });
  } else {
    const story = `A friend spotted me sneaking out with ${partner.name} behind ${spouse.name}’s back — rumors quickly reached home.`;
    remember(life, spouse, story);
    recordNotice(life, 'community', 'Affair Rumors', story, { stress: 8 });
  }
}
