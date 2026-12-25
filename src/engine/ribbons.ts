import { ribbonSpecs } from '../data/ribbons.ts';
import type { RibbonId, RibbonSpec } from '../data/ribbons.ts';
import { estate } from './wealth.ts';
import type { Life } from './types.ts';

export type RibbonAward = RibbonSpec & {
  reason: string;
};

function childCount(life: Life): number {
  const parentEntries = Object.values(life.social?.parents ?? {});
  return parentEntries.filter((parents) => parents.includes('self')).length;
}

function allServiceRecords(life: Life) {
  return [
    ...(life.service?.active ? [life.service.active] : []),
    ...(life.service?.history ?? []),
  ];
}

function allPoliticalTerms(life: Life) {
  return [
    ...(life.politics?.active ? [life.politics.active] : []),
    ...(life.politics?.history ?? []),
  ];
}

function proSportsSeasons(life: Life): number {
  return life.sports?.seasons.length ?? 0;
}

export function evaluateLifeRibbon(life: Life): RibbonAward {
  const netWorth = estate(life).total;

  if (life.royalty && (life.royalty.rank === 'monarch' || life.royalty.rank === 'prince')) {
    return {
      ...ribbonSpecs.royal,
      reason: life.royalty.rank === 'monarch'
        ? `Reigned as Sovereign of ${life.royalty.houseName}.`
        : `Held the royal bloodline as Heir of ${life.royalty.houseName}.`,
    };
  }

  const allSpace = [...(life.space?.active ? [life.space.active] : []), ...(life.space?.history ?? [])];
  if (allSpace.some((r) => r.marsLandings > 0 || r.moonWalks > 0)) {
    const mars = allSpace.some((r) => r.marsLandings > 0);
    return {
      ...ribbonSpecs.astronaut,
      reason: mars
        ? 'Completed a historic crewed Mars Pioneer Expedition.'
        : 'Walked on the Moon during a Lunar Surface Mission.',
    };
  }

  const syndicateRank = life.syndicate?.membership?.rank;
  if (syndicateRank === 'godfather' || syndicateRank === 'underboss') {
    return {
      ...ribbonSpecs.godfather,
      reason: `Rose to ${syndicateRank === 'godfather' ? 'Godfather' : 'Underboss'} of ${life.syndicate?.membership?.familyName ?? 'the syndicate'}.`,
    };
  }

  const politicalTerms = allPoliticalTerms(life);
  if (politicalTerms.some((term) => term.tier === 'head-of-state')) {
    const top = politicalTerms.find((term) => term.tier === 'head-of-state')!;
    return {
      ...ribbonSpecs.president,
      reason: `Served as ${top.title}.`,
    };
  }

  const ipoCompany = life.business?.companies.find((company) => company.public);
  if (ipoCompany || netWorth >= 1_000_000_000) {
    return {
      ...ribbonSpecs.tycoon,
      reason: ipoCompany
        ? `Took ${ipoCompany.name} public through an IPO.`
        : 'Amassed a net worth exceeding $10,000,000.',
    };
  }

  const peakFame = life.fame?.fame ?? 0;
  const fameAwards = life.fame?.awards.length ?? 0;
  if (peakFame >= 75 || fameAwards > 0) {
    return {
      ...ribbonSpecs.famous,
      reason: fameAwards > 0
        ? `Won ${fameAwards} major entertainment ${fameAwards === 1 ? 'award' : 'awards'}.`
        : `Reached ${peakFame}% Fame in the spotlight.`,
    };
  }

  const combatBelts = Object.keys(life.combat?.championships ?? {}).length;
  const sportsSeasons = proSportsSeasons(life);
  if (combatBelts > 0 || sportsSeasons >= 5) {
    return {
      ...ribbonSpecs.legend,
      reason: combatBelts > 0
        ? `Captured ${combatBelts} world championship ${combatBelts === 1 ? 'belt' : 'belts'}.`
        : `Competed across ${sportsSeasons} professional sports seasons.`,
    };
  }

  const serviceRecords = allServiceRecords(life);
  const agencyRecords = serviceRecords.filter((rec) => rec.kind === 'agency');
  const totalSpyMissions = agencyRecords.reduce((sum, rec) => sum + rec.missionsDone, 0);
  if (totalSpyMissions >= 5 || agencyRecords.some((rec) => rec.rank === 'director')) {
    return {
      ...ribbonSpecs.shadow,
      reason: agencyRecords.some((rec) => rec.rank === 'director')
        ? 'Reached Agency Director in covert intelligence.'
        : `Completed ${totalSpyMissions} classified espionage missions.`,
    };
  }

  const militaryRecords = serviceRecords.filter((rec) => rec.kind === 'military');
  const totalDeployments = militaryRecords.reduce((sum, rec) => sum + rec.deployments, 0);
  const seniorOfficer = militaryRecords.some((rec) => rec.rank === 'colonel' || rec.rank === 'general');
  if (seniorOfficer || totalDeployments >= 3) {
    return {
      ...ribbonSpecs.hero,
      reason: seniorOfficer
        ? 'Commanded troops at senior officer rank.'
        : `Served through ${totalDeployments} military deployments.`,
    };
  }

  if (netWorth >= 100_000_000) {
    return {
      ...ribbonSpecs.loaded,
      reason: 'Built a final net worth of $1,000,000 or more.',
    };
  }

  const fwbRecords = life.adult?.fwb ?? [];
  const totalFwbEncounters = fwbRecords.reduce((sum, entry) => sum + entry.encounters, 0);
  if (totalFwbEncounters >= 15 || fwbRecords.length >= 3) {
    return {
      ...ribbonSpecs.lustful,
      reason: `Logged ${totalFwbEncounters} intimate encounters across ${fwbRecords.length} FWB arrangements.`,
    };
  }

  const prisonCount = life.prison?.records.length ?? 0;
  const syndicateMissions = life.syndicate?.membership?.missionsDone ?? 0;
  if (prisonCount >= 2 || syndicateMissions >= 4) {
    return {
      ...ribbonSpecs.wicked,
      reason: prisonCount >= 2
        ? `Served ${prisonCount} terms behind bars.`
        : `Carried out ${syndicateMissions} syndicate operations.`,
    };
  }

  if (politicalTerms.length > 0) {
    return {
      ...ribbonSpecs.politician,
      reason: `Held elected office (${politicalTerms[0]!.title}).`,
    };
  }

  const hasHigherDegree = (life.academic?.qualifications ?? []).some((q) =>
    q.level === 'undergraduate' || q.level === 'postgraduate' || q.level === 'vocational');
  if (hasHigherDegree && life.character.attributes.smarts >= 85) {
    return {
      ...ribbonSpecs.academic,
      reason: `Earned higher education with ${life.character.attributes.smarts}% Smarts.`,
    };
  }

  const kids = childCount(life);
  if (kids >= 4) {
    return {
      ...ribbonSpecs.fertile,
      reason: `Raised ${kids} children across a lifetime.`,
    };
  }

  if (life.character.age >= 90) {
    return {
      ...ribbonSpecs.geriatric,
      reason: `Lived to the remarkable age of ${life.character.age}.`,
    };
  }

  if (life.character.causeOfDeath && life.character.age < 30) {
    return {
      ...ribbonSpecs.unlucky,
      reason: `Passed away at age ${life.character.age}.`,
    };
  }

  return {
    ...ribbonSpecs.mediocre,
    reason: 'Lived a quiet life without chasing extremes.',
  };
}

export function earnedRibbonIdsFromLives(lives: readonly Life[]): Set<RibbonId> {
  const earned = new Set<RibbonId>();
  for (const life of lives) {
    if (life.character.causeOfDeath) earned.add(evaluateLifeRibbon(life).id);
  }
  return earned;
}
