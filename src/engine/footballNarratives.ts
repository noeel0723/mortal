import type { FootballClub } from '../data/footballWorld.ts';
import { footballPositions } from '../data/footballWorld.ts';
import { money } from '../i18n/en.ts';
import { footballPrime, squadRoleLabels } from './footballPerformance.ts';
import { skillRandom } from './skills.ts';
import { squadRoles } from './sportsTypes.ts';
import type { FootballSeasonStats, SportsAvailability, SportsContract } from './sportsTypes.ts';
import type { Life } from './types.ts';

function pick<T>(seed: number, key: string, options: readonly T[]): T {
  return options[skillRandom(seed, key).integer(0, options.length - 1)]!;
}

export function footballSigningStory(
  life: Life,
  club: FootballClub,
  contract: SportsContract,
  context: { first: boolean; renewal: boolean; transfer: boolean; foreign: boolean; previousJob: boolean },
) {
  const position = footballPositions[contract.position!].name.toLowerCase();
  const years = contract.end - contract.start;
  const term = `${years}-year deal at ${money(contract.salary)} a year`;
  const jobNote = context.previousJob ? ' I left my previous job to take the full-time contract.' : '';
  const key = `football-sign:${club.id}:${contract.start}`;
  if (context.transfer && context.foreign) {
    return pick(life.seed, key, [
      `I completed an international move to ${club.name} in ${club.city}, ${club.countryName}, signing a ${term} as a ${position}.`,
      `I moved abroad to join ${club.name} in ${club.city} on a ${term}, ready to test myself as a ${position} in a new league.`,
    ]) + jobNote;
  }
  if (context.transfer) {
    return pick(life.seed, key, [
      `I completed a transfer to ${club.name} in ${club.city}, signing a ${term} as a ${position}.`,
      `I joined ${club.name} in ${club.city} on a ${term}, taking on a new challenge as a ${position}.`,
    ]) + jobNote;
  }
  if (context.renewal) {
    return pick(life.seed, key, [
      `I renewed my contract with ${club.name} in ${club.city}, agreeing to a ${term}.`,
      `I extended my stay at ${club.name} on a ${term} as a ${position}.`,
    ]) + jobNote;
  }
  if (context.first) {
    return pick(life.seed, key, [
      `I signed my first professional football contract with ${club.name} in ${club.city} as a ${position} on a ${term}.`,
      `My professional career began with ${club.name} in ${club.city}, where I signed a ${term} as a ${position}.`,
    ]) + jobNote;
  }
  return `I returned to professional football with ${club.name} in ${club.city}, signing a ${term} as a ${position}.${jobNote}`;
}

export function footballSeasonStory(
  life: Life,
  club: FootballClub,
  year: number,
  availability: SportsAvailability,
  earnings: number,
  contractSalary: number,
  stats: FootballSeasonStats | undefined,
  expires: boolean,
) {
  const key = `football-season-story:${club.id}:${year}`;
  const age = year - life.character.birthYear;
  const prime = footballPrime(life);
  const payText = availability === 'available'
    ? earnings < contractSalary ? 'I received prorated club pay.' : 'I received my contract salary.'
    : availability === 'medical'
      ? 'I missed the campaign on medical leave and received reduced pay.'
      : 'I was unavailable for selection and did not earn a salary.';

  if (!stats) {
    return `My ${year} season with ${club.name} ended. ${payText}`;
  }

  const roleStep = squadRoles.indexOf(stats.nextRole) - squadRoles.indexOf(stats.role);
  const statSummary = stats.appearances > 0
    ? stats.position === 'GK'
      ? `I made ${stats.appearances} league appearances, keeping ${stats.cleanSheets} clean ${stats.cleanSheets === 1 ? 'sheet' : 'sheets'} with ${stats.saves ?? 0} saves.`
      : `I made ${stats.appearances} league appearances, recording ${stats.goals ?? 0} ${stats.goals === 1 ? 'goal' : 'goals'} and ${stats.assists ?? 0} ${stats.assists === 1 ? 'assist' : 'assists'}.`
    : 'I did not make a league appearance during the campaign.';

  let opener: string;
  if (availability !== 'available') {
    opener = `My ${year} season with ${club.name} ended on the sidelines. ${payText}`;
  } else if (stats.finish === 1 && stats.appearances > 0) {
    opener = pick(life.seed, key, [
      `We won the domestic league with ${club.name} in ${year}.`,
      `My ${year} campaign with ${club.name} finished at the top of the table as league champions.`,
    ]);
  } else if (age <= 22 && (stats.rating ?? 0) >= 72 && stats.appearances >= Math.ceil(stats.fixtures * .5)) {
    opener = `I enjoyed a breakthrough ${year} season with ${club.name}, who finished ${stats.finish} of ${stats.leagueTeams}.`;
  } else if ((stats.rating ?? 0) >= 78 && stats.appearances >= Math.ceil(stats.fixtures * .5)) {
    opener = pick(life.seed, key, [
      `I delivered an outstanding ${year} campaign for ${club.name}, finishing ${stats.finish} of ${stats.leagueTeams}.`,
      `I was among ${club.name}’s standout performers in ${year} as we finished ${stats.finish} of ${stats.leagueTeams}.`,
    ]);
  } else if (stats.appearances > 0 && (stats.rating ?? 70) <= 58) {
    opener = `It was a difficult ${year} campaign at ${club.name}, where we finished ${stats.finish} of ${stats.leagueTeams}.`;
  } else if (age >= prime.to + 2 && stats.appearances > 0) {
    opener = `I completed another veteran campaign with ${club.name} in ${year}, finishing ${stats.finish} of ${stats.leagueTeams}.`;
  } else {
    opener = `My ${year} season with ${club.name} ended with a ${stats.finish} of ${stats.leagueTeams} finish.`;
  }

  let roleNote = '';
  if (!expires && roleStep > 0) {
    roleNote = ` My form earned me a ${squadRoleLabels[stats.nextRole].toLowerCase()} role for next season.`;
  } else if (!expires && roleStep < 0) {
    roleNote = ` I slipped down the pecking order and was moved to a ${squadRoleLabels[stats.nextRole].toLowerCase()} role for next season.`;
  }

  return `${opener} ${availability === 'available' ? `${statSummary} ${payText}` : ''}${roleNote}`.replace(/\s+/g, ' ').trim();
}

export function footballRetirementStory(life: Life, club: FootballClub, seasons: number, caps: number, trophies: number) {
  const milestones: string[] = [];
  if (trophies > 0) milestones.push(`${trophies} major ${trophies === 1 ? 'trophy' : 'trophies'}`);
  if (caps > 0) milestones.push(`${caps} senior international ${caps === 1 ? 'cap' : 'caps'}`);
  const summary = milestones.length ? ` with ${milestones.join(' and ')}` : '';
  return `I retired from professional football at age ${life.character.age} after ${seasons} completed ${seasons === 1 ? 'season' : 'seasons'}${summary}, closing my playing chapter with ${club.name}.`;
}
