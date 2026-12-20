import { countryOf } from '../data/geography.ts';
import {
  royalDecreeSpecs,
  royalHouseByCountry,
  royalRankSpecs,
  royalTitleFor,
} from '../data/royalty.ts';
import { money } from '../i18n/en.ts';
import { endEmployment } from './career.ts';
import { recordNotice, resultMeter } from './eventNotices.ts';
import { recordFirstMeeting } from './introductions.ts';
import { clamp, postTransaction, record } from './journal.ts';
import { changeRomance, isActiveRomance } from './love.ts';
import { ensureNpc, makeNpc, npcRandom } from './npcs.ts';
import { activePoliticalOffice } from './politics.ts';
import { localExpense, wholeDollarCents } from './pricing.ts';
import { activePrison } from './prisonState.ts';
import { activeService } from './service.ts';
import { activeSyndicate } from './syndicate.ts';
import { estate } from './wealth.ts';
import type {
  RoyalEndReason,
  RoyalRank,
  RoyaltyAction,
  RoyaltyState,
} from './royaltyTypes.ts';
import type { Effect, Life, ResultMeter, RoyalDilemmaDetails } from './types.ts';

export function cloneRoyalty(state: RoyaltyState): RoyaltyState {
  return { ...state };
}

export function activeRoyalty(life: Life): RoyaltyState | null {
  return life.royalty?.active ? life.royalty : null;
}

export function royalDisplayTitle(life: Life): string | null {
  const roy = activeRoyalty(life);
  if (!roy) return null;
  return royalTitleFor(roy.country, roy.rank, life.character.gender);
}

export function royalStipendFor(life: Life, rank: RoyalRank): number {
  return wholeDollarCents(localExpense(life.world, life.character.city, royalRankSpecs[rank].baseStipend));
}

export function createBirthRoyalty(life: Life, rank: RoyalRank): RoyaltyState {
  const country = countryOf(life.character.city);
  const house = royalHouseByCountry[country] ?? royalHouseByCountry.veyra;
  return {
    houseName: house.houseName,
    country,
    rank,
    origin: 'birth',
    respect: 72,
    stipendAnnual: royalStipendFor(life, rank),
    startedYear: life.year,
    yearsReigned: 0,
    decreesIssued: 0,
    publicServices: 0,
    active: true,
  };
}

function postRoyalNotice(
  life: Life,
  title: string,
  text: string,
  effects?: Effect,
  meter?: ResultMeter,
  details?: RoyalDilemmaDetails,
) {
  const notice = recordNotice(life, 'life', title, text, effects);
  if (meter) notice.meter = meter;
  if (details) notice.details = details;
  return notice;
}

function endRoyalty(life: Life, reason: RoyalEndReason) {
  if (!life.royalty?.active) return;
  life.royalty.active = false;
  life.royalty.endedYear = life.year;
  life.royalty.endReason = reason;
}

export function royalGalaIssue(life: Life): string | null {
  if (life.character.causeOfDeath) return 'This life has already concluded.';
  if (life.pending) return 'Resolve the current life event first.';
  if (activePrison(life)) return 'Unavailable while in custody.';
  if (activeRoyalty(life)) return 'You already hold a royal title.';
  if (life.character.age < 18) return 'Must be at least 18 to attend a Royal Gala.';
  if (activeSyndicate(life)) return 'Active Syndicate members are barred from royal court.';
  if (life.social.romances.some((rel) => isActiveRomance(rel))) {
    return 'You must be single to pursue a Royal Gala courtship.';
  }
  if (life.royalty?.lastGalaYear === life.year || life.usedActions.includes('royal-gala')) {
    return 'You already attended a Royal Gala this year.';
  }
  const qualifies = life.character.attributes.looks >= 70
    || (life.fame?.fame ?? 0) >= 40
    || estate(life).total >= 50_000_000;
  if (!qualifies) return 'Requires 70%+ Looks, 40%+ Fame, or $500,000+ Net Worth for a Royal Gala invite.';
  const ticketCost = wholeDollarCents(localExpense(life.world, life.character.city, 1_500_000));
  if (life.character.bank < ticketCost) return `Requires ${money(ticketCost)} for gala attire & entry.`;
  return null;
}

export function canAscendThrone(life: Life): boolean {
  const roy = activeRoyalty(life);
  return Boolean(roy && roy.rank === 'prince' && life.character.age >= 30 && roy.respect >= 60);
}

export function performRoyaltyAction(life: Life, action: RoyaltyAction): string | null {
  if (life.character.causeOfDeath) return 'This life has already concluded.';
  if (life.pending) return 'Resolve the current life event first.';
  if (activePrison(life)) return 'Unavailable while in custody.';

  switch (action.type) {
    case 'royalty-gala': {
      const issue = royalGalaIssue(life);
      if (issue) return issue;
      const ticketCost = wholeDollarCents(localExpense(life.world, life.character.city, 1_500_000));
      postTransaction(life, 'Royal Gala attendance', -ticketCost, 'leisure');
      if (!life.usedActions.includes('royal-gala')) life.usedActions.push('royal-gala');
      const country = countryOf(life.character.city);
      const house = royalHouseByCountry[country] ?? royalHouseByCountry.veyra;
      const rng = npcRandom(life, `royal-gala:${life.year}`, life.year);
      const chance = Math.min(0.75, 0.25 + (life.character.attributes.looks / 250) + ((life.fame?.fame ?? 0) / 300));
      const matched = rng.next() < chance;
      if (!matched) {
        if (life.royalty) life.royalty.lastGalaYear = life.year;
        postRoyalNotice(
          life,
          'Royal Gala',
          `I mingled with aristocrats of ${house.houseName} at the gala, though no royal courtship sparked this year.`,
          { happiness: 4, reputation: 3 },
        );
        return null;
      }

      // Courtship & Royal Marriage!
      const nobleRank: RoyalRank = rng.next() < 0.35 ? 'count' : 'baron';
      const stipend = royalStipendFor(life, nobleRank);
      const nobleGender = life.character.gender === 'woman' ? 'man' : 'woman';
      const spouseId = `npc-royal-${life.year}-${rng.integer(10, 99)}`;
      const spouseAge = Math.max(20, Math.min(55, life.character.age + rng.integer(-3, 6)));
      const spouse = makeNpc(life, spouseId, spouseAge, 'Acquaintance', undefined, {
        city: life.character.city,
        gender: nobleGender,
      });
      spouse.bond.affection = 82;
      spouse.bond.trust = 78;
      spouse.bond.familiarity = 70;
      life.social.people.push(spouse);
      const spouseProfile = ensureNpc(life, spouse);
      spouseProfile.localPartner = null;
      recordFirstMeeting(life, spouse, `At the ${house.houseName} Royal Gala`);
      if (!life.social.romances.some((rel) => isActiveRomance(rel))) {
        changeRomance(life, spouse.id, 'engaged', `Became engaged to ${spouse.name} of ${house.houseName}.`);
        changeRomance(life, spouse.id, 'married', `Married into ${house.houseName} at a lavish royal ceremony.`);
      }
      if (life.career.current) endEmployment(life, 'resigned');
      life.royalty = {
        houseName: house.houseName,
        country,
        rank: nobleRank,
        origin: 'marriage',
        respect: 68,
        stipendAnnual: stipend,
        startedYear: life.year,
        yearsReigned: 0,
        decreesIssued: 0,
        publicServices: 0,
        active: true,
        lastGalaYear: life.year,
      };
      const newTitle = royalTitleFor(country, nobleRank, life.character.gender);
      postRoyalNotice(
        life,
        'Married into Royalty',
        `At the gala I swept ${spouse.name} of ${house.houseName} off their feet. We married and I became ${newTitle} with an annual stipend of ${money(stipend)}!`,
        { happiness: 18, reputation: 15 },
      );
      return null;
    }

    case 'royalty-service': {
      const roy = activeRoyalty(life);
      if (!roy) return 'You do not hold an active royal title.';
      if (roy.lastServiceYear === life.year) return 'You already performed royal public service this year.';
      roy.lastServiceYear = life.year;
      roy.publicServices += 1;
      const before = roy.respect;
      roy.respect = clamp(roy.respect + 9);
      if (life.fame) life.fame.fame = clamp(life.fame.fame + 4);
      postRoyalNotice(
        life,
        'Royal Public Service',
        `I represented ${roy.houseName} at charity foundations and hospital visits across the realm.`,
        { happiness: 6, reputation: 5 },
        resultMeter('Public Respect', before, roy.respect),
      );
      return null;
    }

    case 'royalty-decree': {
      const roy = activeRoyalty(life);
      if (!roy) return 'You do not hold an active royal title.';
      if (roy.lastDecreeYear === life.year) return 'You already issued a royal decree this year.';
      const spec = royalDecreeSpecs[action.decree];
      roy.lastDecreeYear = life.year;
      roy.decreesIssued += 1;
      const before = roy.respect;
      roy.respect = clamp(roy.respect + spec.respectDelta);
      let grantText = '';
      if (spec.stipendBonus > 0) {
        const grant = wholeDollarCents(localExpense(life.world, life.character.city, spec.stipendBonus));
        postTransaction(life, 'Royal household treasury grant', grant, 'other');
        grantText = ` The palace treasury released ${money(grant)}.`;
      }
      postRoyalNotice(
        life,
        spec.title,
        `As ${royalTitleFor(roy.country, roy.rank, life.character.gender)}, I issued a decree to ${spec.title.toLowerCase()}.${grantText}`,
        { happiness: 5, stress: spec.respectDelta < 0 ? 4 : -2 },
        resultMeter('Public Respect', before, roy.respect),
      );
      return null;
    }

    case 'royalty-banquet': {
      const roy = activeRoyalty(life);
      if (!roy) return 'You do not hold an active royal title.';
      if (roy.lastBanquetYear === life.year) return 'You already hosted a royal banquet this year.';
      const cost = wholeDollarCents(localExpense(life.world, life.character.city, 1_200_000));
      if (life.character.bank < cost) return `Requires ${money(cost)} to host a palace banquet.`;
      postTransaction(life, 'Palace Royal Banquet', -cost, 'leisure');
      roy.lastBanquetYear = life.year;
      const before = roy.respect;
      roy.respect = clamp(roy.respect + 6);
      if (life.fame) life.fame.fame = clamp(life.fame.fame + 5);
      postRoyalNotice(
        life,
        'Royal Banquet',
        `I hosted a grand state banquet for diplomats and nobility of ${roy.houseName}.`,
        { happiness: 9, stress: -4, reputation: 6 },
        resultMeter('Public Respect', before, roy.respect),
      );
      return null;
    }

    case 'royalty-ascend': {
      const roy = activeRoyalty(life);
      if (!roy || roy.rank !== 'prince') return 'Only a Royal Heir can ascend to the throne.';
      if (!canAscendThrone(life)) return 'Requires age 30+ and at least 60% Public Respect to ascend.';
      roy.rank = 'monarch';
      roy.stipendAnnual = royalStipendFor(life, 'monarch');
      roy.respect = clamp(roy.respect + 10);
      const title = royalTitleFor(roy.country, 'monarch', life.character.gender);
      postRoyalNotice(
        life,
        'Coronation Day',
        `Before millions of citizens, I was crowned ${title} of ${roy.houseName} (${money(roy.stipendAnnual)}/yr stipend).`,
        { happiness: 20, reputation: 20 },
      );
      return null;
    }

    case 'royalty-abdicate': {
      const roy = activeRoyalty(life);
      if (!roy) return 'You do not hold an active royal title.';
      const title = royalTitleFor(roy.country, roy.rank, life.character.gender);
      endRoyalty(life, 'abdicated');
      postRoyalNotice(
        life,
        'Abdicated the Title',
        `I formally abdicated my title as ${title} of ${roy.houseName} to live as a private citizen.`,
        { happiness: 4, stress: -12 },
      );
      return null;
    }

    case 'royalty-dilemma': {
      const idx = life.notices.findIndex(
        (n) => n.details?.kind === 'royal-dilemma' && n.details.dilemma === action.dilemma,
      );
      if (idx < 0) return 'This royal decision is no longer active.';
      life.notices.splice(idx, 1);
      const roy = activeRoyalty(life);
      if (!roy) return null;

      if (action.dilemma === 'royal-scandal') {
        if (action.choice === 'primary') {
          roy.respect = clamp(roy.respect + 4);
          postRoyalNotice(life, 'Formal Apology', 'My sincere address calmed the press and steadied public trust.', { stress: 2 });
        } else if (action.choice === 'secondary') {
          roy.respect = clamp(roy.respect - 7);
          postRoyalNotice(life, 'Tabloid Lawsuit', 'Palace lawyers sued the tabloids, fueling weeks of heated gossip.', { stress: 6 });
        } else {
          roy.respect = clamp(roy.respect - 3);
          if (life.fame) life.fame.fame = clamp(life.fame.fame + 6);
          postRoyalNotice(life, 'Owned the Headlines', 'I laughed off the scandal in public. Critics grumbled, but fans adored the boldness.', { happiness: 6 });
        }
        return null;
      }

      if (action.dilemma === 'palace-intrigue') {
        if (action.choice === 'primary') {
          roy.respect = clamp(roy.respect + 7);
          postRoyalNotice(life, 'Diplomatic Coup', 'I quietly won over the court elders and neutralized my rival’s whisper campaign.', { smarts: 2 });
        } else if (action.choice === 'secondary') {
          roy.respect = clamp(roy.respect - 5);
          postRoyalNotice(life, 'Privileges Stripped', 'I revoked their palace invitations. The court fell silent, though whispers lingered.', { stress: 4 });
        } else {
          roy.respect = clamp(roy.respect + 5);
          postRoyalNotice(life, 'Unity Summit', 'We staged a united royal portrait for the nation and buried the feud.', { happiness: 4 });
        }
        return null;
      }

      if (action.dilemma === 'public-protest') {
        if (action.choice === 'primary') {
          const donate = Math.min(life.character.bank, Math.round(roy.stipendAnnual * 0.25));
          if (donate > 0) postTransaction(life, 'Royal charity donation', -wholeDollarCents(donate), 'other');
          roy.respect = clamp(roy.respect + 12);
          postRoyalNotice(life, 'Generous Gesture', 'I pledged part of my stipend to public clinics, turning critics into supporters.', { happiness: 6 });
        } else if (action.choice === 'secondary') {
          roy.respect = clamp(roy.respect + 5);
          postRoyalNotice(life, 'Televised Address', 'I spoke directly to the nation about modernization and duty.', { stress: 3 });
        } else {
          roy.respect = clamp(roy.respect - 11);
          postRoyalNotice(life, 'Cold Silence', 'I kept the palace gates shut. Public resentment deepened.', { stress: 5 });
        }
        return null;
      }

      if (action.dilemma === 'throne-succession') {
        if (action.choice === 'primary') {
          roy.rank = 'monarch';
          roy.stipendAnnual = royalStipendFor(life, 'monarch');
          roy.respect = clamp(roy.respect + 12);
          const title = royalTitleFor(roy.country, 'monarch', life.character.gender);
          postRoyalNotice(
            life,
            'Ascended the Throne',
            `I accepted the crown and became ${title} of ${roy.houseName} (${money(roy.stipendAnnual)}/yr stipend).`,
            { happiness: 22, reputation: 20 },
          );
        } else {
          roy.respect = clamp(roy.respect + 4);
          postRoyalNotice(life, 'Remained Royal Heir', 'I humbly declined early coronation and continued preparing as Royal Heir.', { stress: -4 });
        }
        return null;
      }

      return null;
    }
  }
}

export function advanceRoyalty(life: Life) {
  const roy = activeRoyalty(life);
  if (!roy) return;

  if (activePrison(life)) {
    endRoyalty(life, 'incarcerated');
    record(life, 'life', `My royal title in ${roy.houseName} was stripped due to incarceration.`);
    return;
  }
  if (countryOf(life.character.city) !== roy.country) {
    endRoyalty(life, 'emigrated');
    record(life, 'life', `I gave up my active royal status in ${roy.houseName} upon emigrating.`);
    return;
  }
  if (activePoliticalOffice(life) || activeService(life)) {
    // Royalty stays ceremonial if somehow combined, no conflict crash
  }

  roy.yearsReigned += 1;

  // Pay tax-free annual royal stipend starting at age 18 (allowance starts when adult)
  if (life.character.age >= 18) {
    postTransaction(life, `${roy.houseName} royal stipend`, roy.stipendAnnual, 'other');
  }

  // Natural respect drift & deposition risk if respect hits rock bottom
  const rng = npcRandom(life, `royal-tick:${life.year}`, life.year);
  roy.respect = clamp(roy.respect + rng.integer(-3, 2));
  if (life.character.age >= 18 && roy.respect <= 8) {
    endRoyalty(life, 'deposed');
    postRoyalNotice(
      life,
      'Title Revoked',
      `Public respect for my reign collapsed. Parliament stripped my title in ${roy.houseName}.`,
      { happiness: -20, stress: 18 },
    );
    return;
  }

  // Annual royal interactive dilemmas (age 18+)
  if (life.character.age >= 18 && rng.next() < 0.34) {
    if (roy.rank === 'prince' && life.character.age >= 32 && roy.respect >= 60 && rng.next() < 0.35) {
      postRoyalNotice(
        life,
        'Call to the Throne',
        `The reigning sovereign of ${roy.houseName} is ready to step aside and invites me to accept the crown.`,
        undefined,
        undefined,
        { kind: 'royal-dilemma', dilemma: 'throne-succession' },
      );
    } else {
      const roll = rng.next();
      if (roll < 0.38) {
        postRoyalNotice(
          life,
          'Palace Tabloid Scandal',
          `Paparazzi leaked candid photos from a private evening, sparking headlines across the nation.`,
          undefined,
          undefined,
          { kind: 'royal-dilemma', dilemma: 'royal-scandal' },
        );
      } else if (roll < 0.72) {
        postRoyalNotice(
          life,
          'Palace Intrigue',
          `A rival noble inside ${roy.houseName} is quietly questioning my standing at court.`,
          undefined,
          undefined,
          { kind: 'royal-dilemma', dilemma: 'palace-intrigue' },
        );
      } else {
        postRoyalNotice(
          life,
          'Anti-Monarchy Protest',
          'Demonstrators gathered outside the palace gates protesting royal household spending.',
          undefined,
          undefined,
          { kind: 'royal-dilemma', dilemma: 'public-protest' },
        );
      }
    }
  }
}

export function closeRoyaltyOnDeath(life: Life) {
  if (!life.royalty?.active) return;
  endRoyalty(life, 'died');
}
