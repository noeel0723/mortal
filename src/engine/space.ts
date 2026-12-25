import { countryOf } from '../data/geography.ts';
import {
  astronautRankSpecs,
  spaceAgencyByCountry,
  spaceMissionSpecs,
  spaceTourismSpecs,
  spaceTrainingSpecs,
} from '../data/space.ts';
import { money } from '../i18n/en.ts';
import { ceoIncomeTax } from './business.ts';
import { endEmployment } from './career.ts';
import { activeCombatCareer } from './combat.ts';
import { recordNotice, resultMeter } from './eventNotices.ts';
import { ensurePublicFame, maybeAnnounceOfficialFame } from './fame.ts';
import { clamp, postTransaction, record } from './journal.ts';
import { npcRandom } from './npcs.ts';
import { activePoliticalOffice } from './politics.ts';
import { countryWageMultipliers, localExpense, wholeDollarCents } from './pricing.ts';
import { activePrison } from './prisonState.ts';
import { activeService, hasHigherDegree, hasMajorCriminalRecord, hasMilitaryVeteranEdge } from './service.ts';
import { currentSportsContract } from './sportsTypes.ts';
import { activeSyndicate } from './syndicate.ts';
import { currentWorldEra } from './worldEras.ts';
import { astronautRanks } from './spaceTypes.ts';
import type {
  AstronautRank,
  SpaceAction,
  SpaceCareerRecord,
  SpaceEndReason,
  SpaceState,
  SpaceTourismPackage,
} from './spaceTypes.ts';
import type { Effect, Life, ResultMeter, SpaceDilemmaDetails } from './types.ts';

export function cloneSpace(state: SpaceState): SpaceState {
  return {
    ...state,
    active: state.active ? { ...state.active } : null,
    history: state.history.map((item) => ({ ...item })),
  };
}

function ensureSpace(life: Life): SpaceState {
  return (life.space ??= { active: null, history: [], tourismFlights: 0 });
}

export function activeAstronaut(life: Life): SpaceCareerRecord | null {
  return life.space?.active ?? null;
}

export function astronautHeadline(rec: SpaceCareerRecord): string {
  return `${astronautRankSpecs[rec.rank].title} · ${rec.agencyName}`;
}

export function nextAstronautRank(rank: AstronautRank): AstronautRank | null {
  const idx = astronautRanks.indexOf(rank);
  return idx >= 0 && idx < astronautRanks.length - 1 ? astronautRanks[idx + 1]! : null;
}

function astronautSalaryFor(life: Life, rank: AstronautRank): number {
  const countryScale = countryWageMultipliers[countryOf(life.character.city)] ?? 1;
  const eraScale = currentWorldEra(life).spaceFactor;
  const raw = Math.round(astronautRankSpecs[rank].baseSalary * countryScale * eraScale);
  return wholeDollarCents(localExpense(life.world, life.character.city, raw));
}

export function spaceTourismCost(life: Life, pkg: SpaceTourismPackage): number {
  return wholeDollarCents(localExpense(life.world, life.character.city, spaceTourismSpecs[pkg].baseCost));
}

function hasStemBackground(life: Life): boolean {
  return (life.academic?.qualifications ?? []).some((q) =>
    /engineer|science|physics|math|computer|aero|astro|tech|chemistry|biology/i.test(
      `${q.title} ${q.programId} ${(q.careerEligibility ?? []).join(' ')}`,
    ));
}

function postSpaceNotice(
  life: Life,
  title: string,
  text: string,
  effects?: Effect,
  meter?: ResultMeter,
  details?: SpaceDilemmaDetails,
) {
  const notice = recordNotice(life, 'career', title, text, effects);
  if (meter) notice.meter = meter;
  if (details) notice.details = details;
  return notice;
}

function closeAstronaut(life: Life, reason: SpaceEndReason) {
  const state = ensureSpace(life);
  const cur = state.active;
  if (!cur) return;
  cur.endYear = life.year;
  cur.endReason = reason;
  state.history.push(cur);
  state.active = null;
}

export function spaceApplyIssue(life: Life): string | null {
  if (life.character.causeOfDeath) return 'This life has already concluded.';
  if (life.pending) return 'Resolve the current life event first.';
  if (activePrison(life)) return 'Unavailable while in custody.';
  if (life.academic.enrollment) return 'Finish or leave school before applying to the Space Agency.';
  if (activeAstronaut(life)) return 'You are already an active astronaut.';
  if (activeService(life)) return 'Leave military or intelligence service before joining the Space Agency.';
  if (activePoliticalOffice(life)) return 'Resign from public office before applying.';
  if (activeSyndicate(life)) return 'Active Syndicate members are disqualified from space clearance.';
  if (life.royalty?.active) return 'Abdicate your royal title before joining the astronaut corps.';
  if (currentSportsContract(life) || activeCombatCareer(life)) return 'Leave your pro sports contract before applying.';
  if (hasMajorCriminalRecord(life)) return 'A criminal record disqualifies you from Space Agency clearance.';
  if (life.character.age < 22) return 'Astronaut selection requires age 22+.';
  if (life.character.age > 50) return 'You are past the maximum astronaut selection age (50).';
  if (!hasHigherDegree(life) && !hasMilitaryVeteranEdge(life)) {
    return 'Requires a university degree (STEM preferred) or Military Officer/Sergeant experience.';
  }
  if (life.character.attributes.smarts < 75) return 'Requires at least 75% Smarts.';
  if (life.character.attributes.health < 70) return 'Requires at least 70% Health.';
  if (life.space?.lastApplyYear === life.year) return 'You already applied to the Space Agency this year.';
  return null;
}

export function spaceTourismIssue(life: Life, pkg: SpaceTourismPackage): string | null {
  if (life.character.causeOfDeath) return 'This life has already concluded.';
  if (life.pending) return 'Resolve the current life event first.';
  if (activePrison(life)) return 'Unavailable while in custody.';
  if (life.character.age < 18) return 'Space tourism requires age 18+.';
  if (life.character.attributes.health < 45) return 'Requires at least 45% Health for flight clearance.';
  if (life.space?.lastTourismYear === life.year) return 'You already took a space tourism flight this year.';
  const cost = spaceTourismCost(life, pkg);
  if (life.character.bank < cost) return `Requires ${money(cost)} for launch booking.`;
  return null;
}

export function performSpaceAction(life: Life, action: SpaceAction): string | null {
  const state = ensureSpace(life);

  switch (action.type) {
    case 'space-apply': {
      const issue = spaceApplyIssue(life);
      if (issue) return issue;
      state.lastApplyYear = life.year;
      const stemBonus = hasStemBackground(life) ? 16 : 0;
      const vetBonus = hasMilitaryVeteranEdge(life) ? 14 : 0;
      const eraBonus = currentWorldEra(life).id === 'space-renaissance' ? 10 : 0;
      const score = Math.round(
        life.character.attributes.smarts * 0.40
        + life.character.attributes.health * 0.30
        + life.character.attributes.discipline * 0.20
        + stemBonus
        + vetBonus
        + eraBonus,
      );
      const roll = npcRandom(life, `space-apply:${life.year}`, life.year).integer(55, 96);
      if (score < roll) {
        postSpaceNotice(life, 'Selection Deferred', 'The astronaut selection board passed on my application this cycle.', { happiness: -4 });
        return null;
      }
      if (life.career.current) endEmployment(life, 'resigned');
      const country = countryOf(life.character.city);
      const agencyName = spaceAgencyByCountry[country] ?? 'National Space Agency';
      const salary = astronautSalaryFor(life, 'cadet');
      state.active = {
        agencyName,
        country,
        city: life.character.city,
        rank: 'cadet',
        startYear: life.year,
        yearsServed: 0,
        readiness: 65,
        performance: 60,
        missionsCompleted: 0,
        moonWalks: 0,
        marsLandings: 0,
        medals: 0,
        salary,
      };
      postSpaceNotice(
        life,
        `Joined ${agencyName}!`,
        `I was selected into the ${agencyName} Astronaut Corps as an Astronaut Cadet (${money(salary)}/yr).`,
        { happiness: 14, smarts: 2, discipline: 3 },
      );
      return null;
    }

    case 'space-train': {
      const astro = activeAstronaut(life);
      if (!astro) return 'You are not an active astronaut.';
      if (state.lastTrainYear === life.year) return 'You already completed astronaut training this year.';
      state.lastTrainYear = life.year;
      const spec = spaceTrainingSpecs[action.kind];
      const before = astro.readiness;
      astro.readiness = clamp(astro.readiness + spec.readinessGain);
      astro.performance = clamp(astro.performance + spec.perfGain);
      postSpaceNotice(
        life,
        spec.title,
        `I completed intensive ${spec.title.toLowerCase()} at ${astro.agencyName} (${spec.tagline}).`,
        { athleticism: 3, discipline: 3, stress: 2 },
        resultMeter('Flight Readiness', before, astro.readiness),
      );
      return null;
    }

    case 'space-mission': {
      const astro = activeAstronaut(life);
      if (!astro) return 'You are not an active astronaut.';
      if (state.lastMissionYear === life.year) return 'You already flew a space mission this year.';
      const spec = spaceMissionSpecs[action.mission];
      const rankIdx = astronautRanks.indexOf(astro.rank);
      if (rankIdx < spec.minRankIndex) {
        return `Requires rank ${astronautRankSpecs[astronautRanks[spec.minRankIndex]!].title} or higher.`;
      }
      state.lastMissionYear = life.year;
      const eraBoost = currentWorldEra(life).id === 'space-renaissance' ? 8 : 0;
      const score = Math.round(
        astro.readiness * 0.38
        + astro.performance * 0.28
        + life.character.attributes.smarts * 0.22
        + life.character.attributes.health * 0.12
        + eraBoost,
      );
      const rng = npcRandom(life, `space-mission:${action.mission}:${life.year}:${astro.missionsCompleted}`, life.year);
      const target = spec.difficulty + rng.integer(-12, 14);
      if (score >= target) {
        const bonus = wholeDollarCents(localExpense(life.world, life.character.city, Math.round(spec.bonusPay * currentWorldEra(life).spaceFactor)));
        postTransaction(life, `${astro.agencyName} mission bonus · ${spec.title}`, bonus, 'employment-bonus');
        astro.missionsCompleted += 1;
        if (action.mission === 'lunar-surface') astro.moonWalks += 1;
        if (action.mission === 'mars-pioneer') astro.marsLandings += 1;
        const medalWon = action.mission === 'lunar-surface' || action.mission === 'mars-pioneer' || rng.next() < 0.35;
        if (medalWon) astro.medals += 1;
        const beforePerf = astro.performance;
        astro.performance = clamp(astro.performance + 10);
        astro.readiness = clamp(astro.readiness - 8);
        const fame = ensurePublicFame(life);
        if (fame) {
          fame.fame = clamp(fame.fame + spec.fameGain);
          fame.publicImage = clamp(fame.publicImage + 6);
          fame.lastActiveYear = life.year;
        }
        maybeAnnounceOfficialFame(life);
        const historicNote = action.mission === 'mars-pioneer'
          ? ' Billions watched live as I planted our flag on the Martian surface!'
          : action.mission === 'lunar-surface'
            ? ' Stepping onto the lunar dust made headlines across the globe!'
            : '';
        postSpaceNotice(
          life,
          `${spec.title} Succeeded!`,
          `Mission accomplished with ${astro.agencyName}! Earned ${money(bonus)} flight bonus.${historicNote}${medalWon ? ' Awarded a Distinguished Space Medal.' : ''}`,
          { happiness: 14, stress: 5 },
          resultMeter('Performance', beforePerf, astro.performance),
        );
        return null;
      }

      // Mission scrubbed or catastrophic failure
      const risk = Math.max(0.01, spec.kiaRisk * (astro.readiness >= 80 ? 0.65 : 1.15));
      if (rng.next() < risk) {
        const cause = `Lost in space during ${spec.title} (${astro.agencyName})`;
        closeAstronaut(life, 'died');
        life.character.causeOfDeath = cause;
        record(life, 'life', `I was ${cause.toLowerCase()}.`);
        return null;
      }
      astro.readiness = clamp(astro.readiness - 12);
      astro.performance = clamp(astro.performance - 6);
      postSpaceNotice(
        life,
        `${spec.title} Aborted`,
        `A hardware anomaly forced an emergency abort during ${spec.title}. Our crew splashed down safely.`,
        { happiness: -6, stress: 12, health: -4 },
      );
      return null;
    }

    case 'space-promote': {
      const astro = activeAstronaut(life);
      if (!astro) return 'You are not an active astronaut.';
      const next = nextAstronautRank(astro.rank);
      if (!next) return 'You are already Chief Flight Director.';
      const spec = astronautRankSpecs[next];
      if (astro.yearsServed < spec.minYears) return `Requires ${spec.minYears}+ years in the Space Agency.`;
      if (astro.performance < spec.minPerf) return `Requires ${spec.minPerf}%+ Performance.`;
      if (astro.missionsCompleted < spec.minMissions) return `Requires ${spec.minMissions}+ completed missions.`;
      astro.rank = next;
      astro.salary = astronautSalaryFor(life, next);
      postSpaceNotice(
        life,
        `Promoted to ${spec.title}`,
        `${astro.agencyName} promoted me to ${spec.title} (${money(astro.salary)}/yr).`,
        { happiness: 12 },
      );
      return null;
    }

    case 'space-retire': {
      const astro = activeAstronaut(life);
      if (!astro) return 'You are not an active astronaut.';
      const title = astronautRankSpecs[astro.rank].title;
      closeAstronaut(life, 'retired');
      postSpaceNotice(
        life,
        'Retired from Spaceflight',
        `I retired as ${title} after ${astro.missionsCompleted} space missions and ${astro.yearsServed} years of service.`,
        { happiness: 6, stress: -10 },
      );
      return null;
    }

    case 'space-tourism': {
      const issue = spaceTourismIssue(life, action.pkg);
      if (issue) return issue;
      const spec = spaceTourismSpecs[action.pkg];
      const cost = spaceTourismCost(life, action.pkg);
      postTransaction(life, spec.title, -cost, 'travel');
      state.lastTourismYear = life.year;
      state.tourismFlights += 1;
      const fame = ensurePublicFame(life);
      if (fame) {
        fame.fame = clamp(fame.fame + spec.fameGain);
        fame.publicImage = clamp(fame.publicImage + 5);
        fame.lastActiveYear = life.year;
      }
      maybeAnnounceOfficialFame(life);
      const notice = postSpaceNotice(
        life,
        spec.title,
        `I booked a private ${spec.title.toLowerCase()} for ${money(cost)} — gazing back at Earth in zero-G was pure magic.`,
        { happiness: spec.happinessGain, stress: -12 },
      );
      notice.context = { money: { amount: -cost, label: 'Spaceflight ticket' } };
      return null;
    }

    case 'space-dilemma': {
      const idx = life.notices.findIndex(
        (n) => n.details?.kind === 'space-dilemma' && n.details.dilemma === action.dilemma,
      );
      if (idx < 0) return 'This space emergency is no longer active.';
      life.notices.splice(idx, 1);
      const astro = activeAstronaut(life);
      if (!astro) return null;
      const rng = npcRandom(life, `space-dilemma:${action.dilemma}:${action.choice}:${life.year}`, life.year);

      if (action.dilemma === 'solar-flare' || action.dilemma === 'oxygen-leak') {
        if (action.choice === 'primary') {
          if (rng.next() < 0.04) {
            const cause = `Died heroically resolving an orbital ${action.dilemma === 'solar-flare' ? 'solar storm' : 'oxygen leak'}`;
            closeAstronaut(life, 'died');
            life.character.causeOfDeath = cause;
            record(life, 'life', `I ${cause.toLowerCase()}.`);
            return null;
          }
          astro.performance = clamp(astro.performance + 14);
          astro.medals += 1;
          const fame = ensurePublicFame(life);
          if (fame) fame.fame = clamp(fame.fame + 10);
          postSpaceNotice(life, 'Heroic Orbital Save', 'I performed a manual override and saved the crew. Mission Control awarded me a medal!', { happiness: 14, stress: 6 });
        } else if (action.choice === 'secondary') {
          astro.performance = clamp(astro.performance + 6);
          postSpaceNotice(life, 'Backup Systems Engaged', 'I followed emergency protocol and rerouted life support safely.', { discipline: 3 });
        } else {
          astro.performance = clamp(astro.performance - 6);
          postSpaceNotice(life, 'Early De-Orbit', 'I triggered an early capsule return to keep everyone out of harm’s way.', { stress: -2 });
        }
        return null;
      }

      // Anomalous orbital signal
      if (action.choice === 'primary') {
        astro.performance = clamp(astro.performance + 10);
        const fame = ensurePublicFame(life);
        if (fame) fame.fame = clamp(fame.fame + 14);
        postSpaceNotice(life, 'Published Signal Telemetry', 'My discovery of a repeating deep-space radio burst captivated scientists worldwide!', { happiness: 12, smarts: 3 });
      } else {
        astro.performance = clamp(astro.performance + 8);
        postSpaceNotice(life, 'Classified Briefing', `I handed the raw telemetry straight to ${astro.agencyName} directors for classified study.`, { discipline: 3 });
      }
      return null;
    }
  }
}

export function advanceSpace(life: Life): void {
  const astro = activeAstronaut(life);
  if (!astro || life.character.causeOfDeath) return;

  if (activePrison(life)) {
    closeAstronaut(life, 'incarcerated');
    record(life, 'career', `My ${astro.agencyName} astronaut career ended due to incarceration.`);
    return;
  }
  if (countryOf(life.character.city) !== astro.country) {
    closeAstronaut(life, 'emigrated');
    record(life, 'career', `I left ${astro.agencyName} after emigrating abroad.`);
    return;
  }

  astro.yearsServed += 1;
  const tax = ceoIncomeTax(life.character.city, astro.salary);
  const net = wholeDollarCents(Math.max(100, astro.salary - tax));
  postTransaction(life, `${astronautHeadline(astro)} salary`, net, 'salary');

  const rng = npcRandom(life, `space-tick:${life.year}`, life.year);
  astro.readiness = clamp(astro.readiness - rng.integer(2, 5));

  if (rng.next() < 0.30) {
    const roll = rng.next();
    if (roll < 0.36) {
      postSpaceNotice(
        life,
        'Solar Flare Warning!',
        'A violent solar storm hit our orbital module mid-shift, threatening power relays.',
        undefined,
        undefined,
        { kind: 'space-dilemma', dilemma: 'solar-flare' },
      );
    } else if (roll < 0.72) {
      postSpaceNotice(
        life,
        'Cabin Pressure Drop!',
        'Telemetry flagged a hairline oxygen leak near the airlock bulkhead.',
        undefined,
        undefined,
        { kind: 'space-dilemma', dilemma: 'oxygen-leak' },
      );
    } else {
      postSpaceNotice(
        life,
        'Deep-Space Signal',
        'Our orbital dish locked onto an unexplained rhythmic radio signal from deep space.',
        undefined,
        undefined,
        { kind: 'space-dilemma', dilemma: 'orbital-signal' },
      );
    }
  }
}

export function closeSpaceOnDeath(life: Life): void {
  if (life.space?.active) closeAstronaut(life, 'died');
}
