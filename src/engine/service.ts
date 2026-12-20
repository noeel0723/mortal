import { countryOf } from '../data/geography.ts';
import {
  agencyCodenames,
  agencyNameByCountry,
  agencyPensionMinYears,
  agencyRankSpecs,
  enlistedRankSpecs,
  espionageMissionSpecs,
  militaryBranchSpecs,
  militaryPensionMinYears,
  officerRankSpecs,
} from '../data/service.ts';
import { money } from '../i18n/en.ts';
import { ceoIncomeTax } from './business.ts';
import { endEmployment } from './career.ts';
import { activeCombatCareer } from './combat.ts';
import { recordNotice, resultMeter } from './eventNotices.ts';
import { startIllness } from './health.ts';
import { clamp, postTransaction, record } from './journal.ts';
import { npcRandom } from './npcs.ts';
import { activePoliticalOffice } from './politics.ts';
import { localExpense, wholeDollarCents } from './pricing.ts';
import { activePrison } from './prisonState.ts';
import { currentSportsContract } from './sportsTypes.ts';
import { activeSyndicate } from './syndicate.ts';
import {
  agencyRanks,
  enlistedRanks,
  officerRanks,
} from './serviceTypes.ts';
import type {
  AgencyRank,
  AgencyServiceRecord,
  EnlistedRank,
  MilitaryBranch,
  MilitaryRank,
  MilitaryServiceRecord,
  MilitaryTrack,
  OfficerRank,
  ServiceAction,
  ServiceEndReason,
  ServiceRecord,
  ServiceState,
} from './serviceTypes.ts';
import type { Effect, Life, ResultMeter, ServiceDilemmaDetails } from './types.ts';

function postServiceNotice(
  life: Life,
  title: string,
  text: string,
  effects?: Effect,
  meter?: ResultMeter,
  details?: ServiceDilemmaDetails,
) {
  const notice = recordNotice(life, 'career', title, text, effects);
  if (meter) notice.meter = meter;
  if (details) notice.details = details;
  return notice;
}

export function cloneService(state: ServiceState): ServiceState {
  return {
    ...state,
    active: state.active ? { ...state.active } : null,
    history: state.history.map((item) => ({ ...item })),
  };
}

function ensureService(life: Life): ServiceState {
  return (life.service ??= { active: null, history: [], pensionAnnual: 0 });
}

export function activeService(life: Life): ServiceRecord | null {
  return life.service?.active ?? null;
}

export function activeMilitary(life: Life): MilitaryServiceRecord | null {
  const cur = activeService(life);
  return cur?.kind === 'military' ? cur : null;
}

export function activeAgency(life: Life): AgencyServiceRecord | null {
  const cur = activeService(life);
  return cur?.kind === 'agency' ? cur : null;
}

export function militaryRankTitle(rank: MilitaryRank): string {
  if (rank in enlistedRankSpecs) return enlistedRankSpecs[rank as EnlistedRank].title;
  return officerRankSpecs[rank as OfficerRank].title;
}

export function serviceHeadline(recordItem: ServiceRecord): string {
  if (recordItem.kind === 'military') {
    return `${militaryRankTitle(recordItem.rank)} · ${militaryBranchSpecs[recordItem.branch].name}`;
  }
  return `${agencyRankSpecs[recordItem.rank].title} · ${recordItem.agencyName}`;
}

export function hasHigherDegree(life: Life): boolean {
  return (life.academic?.qualifications ?? []).some((q) =>
    q.level === 'undergraduate' || q.level === 'postgraduate');
}

export function hasMajorCriminalRecord(life: Life): boolean {
  return (life.prison?.records.length ?? 0) > 0;
}

export function hasMilitaryVeteranEdge(life: Life): boolean {
  const records = [
    ...(life.service?.active ? [life.service.active] : []),
    ...(life.service?.history ?? []),
  ];
  return records.some((item) => {
    if (item.kind !== 'military') return false;
    if (item.track === 'officer') return true;
    const idx = enlistedRanks.indexOf(item.rank as EnlistedRank);
    return idx >= 2; // Sergeant or higher
  });
}

function indexedSalary(life: Life, baseCents: number, multiplier = 1): number {
  const scaled = Math.round(baseCents * multiplier);
  return wholeDollarCents(localExpense(life.world, life.character.city, scaled));
}

function closeActiveRecord(life: Life, reason: ServiceEndReason, grantPension = false) {
  const state = ensureService(life);
  const cur = state.active;
  if (!cur) return;
  cur.endYear = life.year;
  cur.endReason = reason;
  if (grantPension) {
    const minYears = cur.kind === 'military' ? militaryPensionMinYears : agencyPensionMinYears;
    const rate = cur.kind === 'military' ? 0.40 : 0.45;
    if (cur.yearsServed >= minYears) {
      const earned = wholeDollarCents(Math.round(cur.salary * rate));
      state.pensionAnnual = Math.max(state.pensionAnnual, earned);
    }
  }
  state.history.push(cur);
  state.active = null;
}

export function militaryEnlistIssue(life: Life, branch: MilitaryBranch, track: MilitaryTrack): string | null {
  if (life.character.causeOfDeath) return 'This life has already concluded.';
  if (life.pending) return 'Resolve the current life event first.';
  if (activePrison(life)) return 'Unavailable while in custody.';
  if (life.academic.enrollment) return 'Finish or leave school before enlisting.';
  if (activeService(life)) return 'You are already serving.';
  if (activeSyndicate(life)) return 'Leave the Syndicate before entering government service.';
  if (activePoliticalOffice(life)) return 'Resign from public office before enlisting.';
  if (life.royalty?.active) return 'Abdicate your royal title before enlisting.';
  if (currentSportsContract(life) || activeCombatCareer(life)) return 'Leave your pro sports contract before enlisting.';
  if (hasMajorCriminalRecord(life)) return 'A criminal record disqualifies you from military enlistment.';
  const minAge = track === 'officer' ? 21 : 18;
  if (life.character.age < minAge) return `You must be at least ${minAge} for the ${track} track.`;
  if (life.character.age >= 50) return 'You are past the maximum enlistment age (49).';
  if (track === 'officer' && !hasHigherDegree(life)) return 'A university degree is required for Officer commission.';
  const spec = militaryBranchSpecs[branch];
  if (life.character.attributes.health < spec.minHealth) return `${spec.name} requires at least ${spec.minHealth}% Health.`;
  if (life.character.attributes.smarts < spec.minSmarts) return `${spec.name} requires at least ${spec.minSmarts}% Smarts.`;
  if (life.service?.lastApplyYear === life.year) return 'You already applied for service this year.';
  return null;
}

export function agencyApplyIssue(life: Life): string | null {
  if (life.character.causeOfDeath) return 'This life has already concluded.';
  if (life.pending) return 'Resolve the current life event first.';
  if (activePrison(life)) return 'Unavailable while in custody.';
  if (life.academic.enrollment) return 'Finish or leave school before applying.';
  if (activeAgency(life)) return 'You already work for the Secret Agency.';
  if (activeSyndicate(life)) return 'Active Syndicate ties disqualify you from intelligence vetting.';
  if (activePoliticalOffice(life)) return 'Resign from public office before applying.';
  if (life.royalty?.active) return 'Abdicate your royal title before joining the Secret Agency.';
  if (currentSportsContract(life) || activeCombatCareer(life)) return 'Leave your pro sports contract before applying.';
  if (life.character.age < 21) return 'You must be at least 21 to join the Secret Agency.';
  if (life.character.age >= 55) return 'You are past the maximum recruitment age (54).';
  const veteran = hasMilitaryVeteranEdge(life);
  if (!veteran && life.character.attributes.smarts < 68) return 'Requires at least 68% Smarts (or Military Sergeant/Officer experience).';
  if (life.character.attributes.health < 55) return 'Requires at least 55% Health.';
  if (life.service?.lastApplyYear === life.year) return 'You already applied for service this year.';
  return null;
}

export function nextMilitaryRank(rec: MilitaryServiceRecord): MilitaryRank | null {
  if (rec.track === 'enlisted') {
    const idx = enlistedRanks.indexOf(rec.rank as EnlistedRank);
    return idx >= 0 && idx < enlistedRanks.length - 1 ? enlistedRanks[idx + 1]! : null;
  }
  const idx = officerRanks.indexOf(rec.rank as OfficerRank);
  return idx >= 0 && idx < officerRanks.length - 1 ? officerRanks[idx + 1]! : null;
}

export function militaryRankSpec(rank: MilitaryRank) {
  return rank in enlistedRankSpecs
    ? enlistedRankSpecs[rank as EnlistedRank]
    : officerRankSpecs[rank as OfficerRank];
}

export function nextAgencyRank(rank: AgencyRank): AgencyRank | null {
  const idx = agencyRanks.indexOf(rank);
  return idx >= 0 && idx < agencyRanks.length - 1 ? agencyRanks[idx + 1]! : null;
}

function startAgencyRecord(life: Life, startingRank: AgencyRank): AgencyServiceRecord {
  const country = countryOf(life.character.city);
  const agencyName = agencyNameByCountry[country] ?? 'National Intelligence Agency';
  const rng = npcRandom(life, `agency-codename:${life.year}`, life.year);
  const codename = agencyCodenames[rng.integer(0, agencyCodenames.length - 1)]!;
  const salary = indexedSalary(life, agencyRankSpecs[startingRank].baseSalary);
  return {
    kind: 'agency',
    agencyName,
    codename,
    rank: startingRank,
    country,
    city: life.character.city,
    startYear: life.year,
    yearsServed: 0,
    cover: 90,
    standing: 50,
    missionsDone: 0,
    medals: 0,
    salary,
  };
}

function kiaChance(life: Life, baseRisk: number): number {
  let chance = baseRisk;
  if (life.character.talent === 'combat') chance *= 0.5;
  if (life.character.attributes.health >= 80) chance -= 0.01;
  if (life.character.attributes.health < 50) chance += 0.015;
  return Math.max(0.01, Math.min(0.12, chance));
}

export function performServiceAction(life: Life, action: ServiceAction): string | null {
  const state = ensureService(life);

  switch (action.type) {
    case 'military-enlist': {
      const issue = militaryEnlistIssue(life, action.branch, action.track);
      if (issue) return issue;
      state.lastApplyYear = life.year;
      const spec = militaryBranchSpecs[action.branch];
      const combatBonus = life.character.talent === 'combat' ? 15 : 0;
      const sportsBonus = life.character.talent === 'sports' ? 10 : 0;
      const score = Math.round(
        life.character.attributes.health * 0.35
        + life.character.attributes.smarts * 0.30
        + life.character.attributes.discipline * 0.25
        + combatBonus
        + sportsBonus,
      );
      const roll = npcRandom(life, `mil-enlist:${action.branch}:${life.year}`, life.year).integer(35, 82);
      if (score < roll) {
        postServiceNotice(life, 'Enlistment Rejected', `My application to the ${spec.name} (${action.track}) was rejected this year.`, { happiness: -4 });
        return null;
      }
      if (life.career.current) endEmployment(life, 'resigned');
      const startRank: MilitaryRank = action.track === 'officer' ? 'second-lieutenant' : 'private';
      const rankInfo = militaryRankSpec(startRank);
      const salary = indexedSalary(life, rankInfo.baseSalary, spec.salaryFactor);
      state.active = {
        kind: 'military',
        branch: action.branch,
        track: action.track,
        rank: startRank,
        country: countryOf(life.character.city),
        city: life.character.city,
        startYear: life.year,
        yearsServed: 0,
        performance: 55,
        deployments: 0,
        medals: 0,
        salary,
      };
      postServiceNotice(
        life,
        'Enlisted in Military',
        `I joined the ${spec.name} as a ${rankInfo.title} earning ${money(salary)}/year.`,
        { happiness: 8, discipline: 4 },
      );
      return null;
    }

    case 'military-drill': {
      const mil = activeMilitary(life);
      if (!mil) return 'You are not currently in the military.';
      if (state.lastDrillYear === life.year) return 'You already completed drills this year.';
      state.lastDrillYear = life.year;
      const bonus = life.character.talent === 'combat' || life.character.talent === 'sports' ? 4 : 0;
      const before = mil.performance;
      mil.performance = clamp(mil.performance + 10 + bonus);
      postServiceNotice(
        life,
        'Drills & Training',
        `I pushed hard through tactical drills and conditioning with the ${militaryBranchSpecs[mil.branch].name}.`,
        { athleticism: 4, discipline: 4, stress: 2 },
        resultMeter('Performance', before, mil.performance),
      );
      return null;
    }

    case 'military-deploy': {
      const mil = activeMilitary(life);
      if (!mil) return 'You are not currently in the military.';
      if (state.lastDeployYear === life.year) return 'You already completed a deployment this year.';
      state.lastDeployYear = life.year;
      const rng = npcRandom(life, `mil-deploy:${life.year}:${mil.deployments}`, life.year);
      const deathRisk = kiaChance(life, 0.05);
      if (rng.next() < deathRisk) {
        const cause = `Killed in action during a ${militaryBranchSpecs[mil.branch].name} deployment`;
        closeServiceOnDeath(life);
        life.character.causeOfDeath = cause;
        record(life, 'life', `I was ${cause.toLowerCase()}.`);
        return null;
      }
      const hazardPay = wholeDollarCents(localExpense(life.world, life.character.city, 1_400_000));
      postTransaction(life, 'Military hazard pay', hazardPay, 'employment-bonus');
      mil.deployments += 1;
      const before = mil.performance;
      mil.performance = clamp(mil.performance + 10);
      const injured = rng.next() < (life.character.talent === 'combat' ? 0.14 : 0.24);
      const medalWon = rng.next() < (life.character.talent === 'combat' ? 0.42 : 0.28);
      if (medalWon) mil.medals += 1;
      if (injured) startIllness(life, 'muscle-strain', undefined, undefined, false);
      const story = `I returned from an active ${militaryBranchSpecs[mil.branch].name} deployment and received ${money(hazardPay)} in hazard pay.`
        + (medalWon ? ' I was awarded a commendation medal for valor.' : '')
        + (injured ? ' I picked up a strain injury in the field.' : '');
      postServiceNotice(
        life,
        medalWon ? 'Decorated Deployment' : 'Deployment Complete',
        story,
        { happiness: medalWon ? 7 : 3, stress: 8, health: injured ? -10 : -2, discipline: 3 },
        resultMeter('Performance', before, mil.performance),
      );
      return null;
    }

    case 'military-promote': {
      const mil = activeMilitary(life);
      if (!mil) return 'You are not currently in the military.';
      const next = nextMilitaryRank(mil);
      if (!next) return 'You have already reached the highest rank on this track.';
      const spec = militaryRankSpec(next);
      if (mil.yearsServed < spec.minYears) return `Requires at least ${spec.minYears} years of service.`;
      if (mil.performance < spec.minPerf) return `Requires at least ${spec.minPerf}% Performance.`;
      mil.rank = next;
      mil.salary = indexedSalary(life, spec.baseSalary, militaryBranchSpecs[mil.branch].salaryFactor);
      postServiceNotice(
        life,
        'Military Promotion',
        `I was promoted to ${spec.title} in the ${militaryBranchSpecs[mil.branch].name} (${money(mil.salary)}/year).`,
        { happiness: 10 },
      );
      return null;
    }

    case 'military-retire': {
      const mil = activeMilitary(life);
      if (!mil) return 'You are not currently in the military.';
      const earnsPension = mil.yearsServed >= militaryPensionMinYears;
      const title = militaryRankTitle(mil.rank);
      closeActiveRecord(life, 'retired', true);
      postServiceNotice(
        life,
        'Honorable Discharge',
        earnsPension
          ? `I retired from the military as a ${title} with a lifetime pension of ${money(state.pensionAnnual)}/year.`
          : `I received an honorable discharge after ${mil.yearsServed} ${mil.yearsServed === 1 ? 'year' : 'years'} of service.`,
        { happiness: 5, stress: -8 },
      );
      return null;
    }

    case 'agency-apply': {
      const issue = agencyApplyIssue(life);
      if (issue) return issue;
      state.lastApplyYear = life.year;
      const veteran = hasMilitaryVeteranEdge(life);
      const combatBonus = life.character.talent === 'combat' ? 15 : 0;
      const criminalPenalty = hasMajorCriminalRecord(life) ? -22 : 0;
      const score = Math.round(
        life.character.attributes.smarts * 0.40
        + life.character.attributes.discipline * 0.28
        + life.character.attributes.health * 0.17
        + (veteran ? 20 : 0)
        + combatBonus
        + criminalPenalty,
      );
      const roll = npcRandom(life, `agency-apply:${life.year}`, life.year).integer(45, 92);
      if (score < roll) {
        postServiceNotice(life, 'Vetting Declined', 'The intelligence agency passed on my application after background review.', { happiness: -4 });
        return null;
      }
      if (activeMilitary(life)) closeActiveRecord(life, 'transferred', false);
      if (life.career.current) endEmployment(life, 'resigned');
      const startRank: AgencyRank = veteran ? 'field-operative' : 'analyst';
      const created = startAgencyRecord(life, startRank);
      state.active = created;
      postServiceNotice(
        life,
        'Recruited to Secret Agency',
        `I was sworn into ${created.agencyName} under codename "${created.codename}" as ${agencyRankSpecs[startRank].title} (${money(created.salary)}/year).`,
        { happiness: 10, smarts: 2 },
      );
      return null;
    }

    case 'agency-mission': {
      const ag = activeAgency(life);
      if (!ag) return 'You are not an active intelligence operative.';
      if (state.lastMissionYear === life.year) return 'You already ran a classified mission this year.';
      const spec = espionageMissionSpecs[action.mission];
      const rankIdx = agencyRanks.indexOf(ag.rank);
      if (rankIdx < spec.minRankIndex) return `Requires rank ${agencyRankSpecs[agencyRanks[spec.minRankIndex]!].title} or higher.`;
      state.lastMissionYear = life.year;
      const combatBonus = life.character.talent === 'combat' ? 12 : 0;
      const score = Math.round(
        life.character.attributes.smarts * 0.34
        + life.character.attributes.discipline * 0.24
        + ag.cover * 0.24
        + ag.standing * 0.18
        + combatBonus,
      );
      const rng = npcRandom(life, `agency-op:${action.mission}:${life.year}:${ag.missionsDone}`, life.year);
      const target = spec.difficulty + rng.integer(-12, 16);
      if (score >= target) {
        const payout = wholeDollarCents(localExpense(life.world, life.character.city, spec.basePayout));
        postTransaction(life, `Classified op bonus · ${spec.title}`, payout, 'employment-bonus');
        ag.missionsDone += 1;
        const standingBefore = ag.standing;
        ag.standing = clamp(ag.standing + spec.standingGain);
        ag.cover = clamp(ag.cover - Math.max(3, Math.round(spec.coverRisk * 0.5)));
        const medalWon = action.mission !== 'intel' && rng.next() < 0.30;
        if (medalWon) ag.medals += 1;
        postServiceNotice(
          life,
          `${spec.title} Succeeded`,
          `Operation complete under codename "${ag.codename}". HQ wired a ${money(payout)} covert bonus.${medalWon ? ' I received a classified intelligence star.' : ''}`,
          { happiness: 7, stress: 5 },
          resultMeter('Standing', standingBefore, ag.standing),
        );
        return null;
      }

      // Mission failed: check KIA risk
      if (rng.next() < kiaChance(life, spec.kiaRisk)) {
        const cause = `Killed in action during a classified ${ag.agencyName} operation`;
        closeServiceOnDeath(life);
        life.character.causeOfDeath = cause;
        record(life, 'life', `I was ${cause.toLowerCase()}.`);
        return null;
      }
      const coverBefore = ag.cover;
      ag.cover = clamp(ag.cover - (spec.coverRisk + 8));
      ag.standing = clamp(ag.standing - 9);
      if (ag.cover <= 0) {
        const agencyName = ag.agencyName;
        closeActiveRecord(life, 'burned', false);
        postServiceNotice(
          life,
          'Cover Burned',
          `My cover collapsed during ${spec.title}. ${agencyName} disavowed my identity and terminated my assignment.`,
          { happiness: -16, stress: 18, health: -6 },
        );
        return null;
      }
      postServiceNotice(
        life,
        `${spec.title} Compromised`,
        `The operation went sideways and my cover took heat. I pulled out before hostiles closed in.`,
        { happiness: -8, stress: 12, health: -6 },
        resultMeter('Cover Integrity', coverBefore, ag.cover),
      );
      return null;
    }

    case 'agency-cover': {
      const ag = activeAgency(life);
      if (!ag) return 'You are not an active intelligence operative.';
      if (state.lastCoverYear === life.year) return 'You already refreshed your cover this year.';
      state.lastCoverYear = life.year;
      const before = ag.cover;
      ag.cover = clamp(ag.cover + 22);
      postServiceNotice(
        life,
        'Cover Reinforced',
        `I rotated safehouses, scrubbed digital trails, and tightened my legend for ${ag.agencyName}.`,
        { stress: -4 },
        resultMeter('Cover Integrity', before, ag.cover),
      );
      return null;
    }

    case 'agency-drill': {
      const ag = activeAgency(life);
      if (!ag) return 'You are not an active intelligence operative.';
      if (state.lastDrillYear === life.year) return 'You already trained at headquarters this year.';
      state.lastDrillYear = life.year;
      const gain = life.character.talent === 'combat' ? 8 : 5;
      const before = ag.standing;
      ag.standing = clamp(ag.standing + gain);
      postServiceNotice(
        life,
        'Tradecraft Drill',
        'I drilled close-quarters defense, counter-surveillance, and cipher work at HQ.',
        { smarts: 2, discipline: 3, athleticism: 2, stress: 2 },
        resultMeter('Standing', before, ag.standing),
      );
      return null;
    }

    case 'agency-promote': {
      const ag = activeAgency(life);
      if (!ag) return 'You are not an active intelligence operative.';
      const next = nextAgencyRank(ag.rank);
      if (!next) return 'You are already Agency Director.';
      const spec = agencyRankSpecs[next];
      if (ag.missionsDone < spec.minMissions) return `Requires at least ${spec.minMissions} completed missions.`;
      if (ag.standing < spec.minStanding) return `Requires at least ${spec.minStanding}% Agency Standing.`;
      ag.rank = next;
      ag.salary = indexedSalary(life, spec.baseSalary);
      postServiceNotice(
        life,
        'Agency Promotion',
        `HQ promoted me to ${spec.title} at ${ag.agencyName} (${money(ag.salary)}/year).`,
        { happiness: 10 },
      );
      return null;
    }

    case 'agency-retire': {
      const ag = activeAgency(life);
      if (!ag) return 'You are not an active intelligence operative.';
      const earnsPension = ag.yearsServed >= agencyPensionMinYears;
      const title = agencyRankSpecs[ag.rank].title;
      closeActiveRecord(life, 'retired', true);
      postServiceNotice(
        life,
        'Retired from Intelligence',
        earnsPension
          ? `I stepped out of the shadows as ${title} with a government pension of ${money(state.pensionAnnual)}/year.`
          : `I resigned from intelligence service cleanly and returned to civilian life.`,
        { happiness: 6, stress: -10 },
      );
      return null;
    }

    case 'service-dilemma': {
      const idx = life.notices.findIndex(
        (n) => n.details?.kind === 'service-dilemma' && n.details.dilemma === action.dilemma,
      );
      if (idx < 0) return 'This service decision is no longer active.';
      life.notices.splice(idx, 1);
      const cur = activeService(life);
      if (!cur) return null;
      const rng = npcRandom(life, `svc-dilemma:${action.dilemma}:${action.choice}:${life.year}`, life.year);

      if (action.dilemma === 'deployment-crisis' && cur.kind === 'military') {
        if (action.choice === 'primary') {
          if (rng.next() < kiaChance(life, 0.055)) {
            const cause = 'Killed in action leading a frontline assault';
            closeServiceOnDeath(life);
            life.character.causeOfDeath = cause;
            record(life, 'life', `I was ${cause.toLowerCase()}.`);
            return null;
          }
          cur.performance = clamp(cur.performance + 14);
          cur.medals += 1;
          postServiceNotice(life, 'Valor Under Fire', 'I led the push myself and secured the sector. Command awarded me a medal.', { happiness: 10, stress: 6 });
        } else if (action.choice === 'secondary') {
          cur.performance = clamp(cur.performance + 6);
          postServiceNotice(life, 'Held the Line', 'We held formation and minimized casualties until backup arrived.', { happiness: 4, discipline: 2 });
        } else {
          cur.performance = clamp(cur.performance + 4);
          postServiceNotice(life, 'Support Called', 'I coordinated air support from cover and brought the unit home safely.', { stress: -2 });
        }
        return null;
      }

      if (action.dilemma === 'command-order' && cur.kind === 'military') {
        if (action.choice === 'primary') {
          cur.performance = clamp(cur.performance + 7);
          postServiceNotice(life, 'Orders Followed', 'I carried out the directive without question. My commander noted my loyalty.', { stress: 5 });
        } else if (action.choice === 'secondary') {
          cur.performance = clamp(cur.performance + 3);
          postServiceNotice(life, 'Quiet Counsel', 'I voiced my concern privately; the order was revised without incident.', { discipline: 3 });
        } else {
          cur.performance = clamp(cur.performance - 5);
          postServiceNotice(life, 'Inspector Report', 'I reported the questionable directive. Integrity stood, though brass grew frosty.', { happiness: 3, stress: 4 });
        }
        return null;
      }

      if (action.dilemma === 'agency-recruit' && cur.kind === 'military') {
        if (action.choice === 'primary') {
          closeActiveRecord(life, 'transferred', false);
          const created = startAgencyRecord(life, 'field-operative');
          state.active = created;
          postServiceNotice(
            life,
            'Joined Secret Agency',
            `I accepted the quiet tap and joined ${created.agencyName} as Field Operative "${created.codename}" (${money(created.salary)}/year).`,
            { happiness: 12 },
          );
        } else {
          cur.performance = clamp(cur.performance + 5);
          postServiceNotice(life, 'Stayed in Uniform', 'I turned down the intelligence recruiter and remained loyal to my unit.', { discipline: 3 });
        }
        return null;
      }

      if (action.dilemma === 'double-agent' && cur.kind === 'agency') {
        if (action.choice === 'primary') {
          const bribe = wholeDollarCents(localExpense(life.world, life.character.city, 3_500_000));
          postTransaction(life, 'Off-the-books intel payoff', bribe, 'other');
          cur.cover = clamp(cur.cover - 18);
          cur.standing = clamp(cur.standing - 10);
          postServiceNotice(life, 'Leaked Classified File', `I took ${money(bribe)} to leak a dossier. My cover grew dangerously thin.`, { stress: 12 });
        } else if (action.choice === 'secondary') {
          cur.standing = clamp(cur.standing + 14);
          cur.cover = clamp(cur.cover - 6);
          postServiceNotice(life, 'Double-Crossed Hostiles', 'I fed them forged intelligence and trapped their handler. HQ praised the play.', { happiness: 8, smarts: 2 });
        } else {
          cur.standing = clamp(cur.standing + 8);
          postServiceNotice(life, 'Reported Approach', 'I immediately flagged the foreign handler to counterintelligence.', { discipline: 3 });
        }
        return null;
      }

      if (action.dilemma === 'blown-cover' && cur.kind === 'agency') {
        if (action.choice === 'primary') {
          cur.cover = clamp(cur.cover + 10);
          postServiceNotice(life, 'Clean Escape', 'I slipped out through a dead-drop route before anyone made my face.', { stress: 5 });
        } else if (action.choice === 'secondary') {
          if (rng.next() < kiaChance(life, 0.06)) {
            const cause = 'Killed during a close-quarters covert ambush';
            closeServiceOnDeath(life);
            life.character.causeOfDeath = cause;
            record(life, 'life', `I was ${cause.toLowerCase()}.`);
            return null;
          }
          cur.cover = clamp(cur.cover + 6);
          cur.standing = clamp(cur.standing + 10);
          postServiceNotice(life, 'Threat Neutralized', 'I neutralized the tail and vanished into the night. HQ logged the win.', { happiness: 5, stress: 8 });
        } else {
          cur.standing = clamp(cur.standing - 6);
          cur.cover = clamp(cur.cover + 14);
          postServiceNotice(life, 'Emergency Extraction', 'HQ pulled me out on a ghost flight and rebuilt my cover identity.', { stress: -2 });
        }
        return null;
      }

      return null;
    }
  }
}

export function advanceService(life: Life) {
  const state = life.service;
  if (!state) return;

  if (!state.active && state.pensionAnnual > 0 && !activePrison(life)) {
    postTransaction(life, 'Government service pension', state.pensionAnnual, 'other');
    record(life, 'career', `I received ${money(state.pensionAnnual)} from my government service pension.`);
    return;
  }

  const cur = state.active;
  if (!cur) return;

  if (activePrison(life)) {
    closeActiveRecord(life, 'incarcerated', false);
    record(life, 'career', 'My government service ended due to incarceration.');
    return;
  }
  if (countryOf(life.character.city) !== cur.country) {
    closeActiveRecord(life, 'emigrated', false);
    record(life, 'career', 'My national service ended after relocating abroad.');
    return;
  }

  cur.yearsServed += 1;
  const tax = ceoIncomeTax(life.character.city, cur.salary);
  const net = wholeDollarCents(Math.max(100, cur.salary - tax));
  postTransaction(life, `${serviceHeadline(cur)} salary`, net, 'salary');

  const rng = npcRandom(life, `svc-tick:${life.year}`, life.year);
  if (cur.kind === 'military') {
    cur.performance = clamp(cur.performance + rng.integer(-2, 3));
    if (rng.next() < 0.34) {
      const canRecruit = cur.yearsServed >= 3 && cur.performance >= 70 && life.character.age >= 21 && life.character.attributes.smarts >= 62;
      if (canRecruit && rng.next() < 0.35) {
        postServiceNotice(
          life,
          'A Quiet Knock',
          `An unmarked official from ${agencyNameByCountry[cur.country] ?? 'National Intelligence'} praised my military record and offered a confidential transfer to the Secret Agency.`,
          undefined,
          undefined,
          { kind: 'service-dilemma', dilemma: 'agency-recruit' },
        );
      } else if (rng.next() < 0.55) {
        postServiceNotice(
          life,
          'Field Crisis',
          `During a tense ${militaryBranchSpecs[cur.branch].name} exercise, our unit came under sudden hostile fire. How should I respond?`,
          undefined,
          undefined,
          { kind: 'service-dilemma', dilemma: 'deployment-crisis' },
        );
      } else {
        postServiceNotice(
          life,
          'Chain of Command',
          'A senior officer issued a legally gray order to bury a logistics mistake. What will I do?',
          undefined,
          undefined,
          { kind: 'service-dilemma', dilemma: 'command-order' },
        );
      }
    }
  } else {
    cur.cover = clamp(cur.cover - rng.integer(1, 4));
    cur.standing = clamp(cur.standing + rng.integer(-1, 2));
    if (rng.next() < 0.36) {
      if (cur.cover < 55 || rng.next() < 0.5) {
        postServiceNotice(
          life,
          'Blown Cover',
          `While operating under codename "${cur.codename}", a local fixer recognized my real face outside a safehouse.`,
          undefined,
          undefined,
          { kind: 'service-dilemma', dilemma: 'blown-cover' },
        );
      } else {
        postServiceNotice(
          life,
          'Double Agent Offer',
          `A rival intelligence handler approached me in secret, offering a massive cash payout for a classified ${cur.agencyName} file.`,
          undefined,
          undefined,
          { kind: 'service-dilemma', dilemma: 'double-agent' },
        );
      }
    }
  }
}

export function closeServiceOnDeath(life: Life) {
  if (!life.service?.active) return;
  closeActiveRecord(life, 'died', false);
}
