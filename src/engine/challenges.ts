import { challengeCatalog } from '../data/challenges.ts';
import type { ChallengeId, ChallengeSpec } from '../data/challenges.ts';
import { activeCompany } from './business.ts';
import { isOfficiallyFamous } from './fame.ts';
import { activeLuxuryAssets } from './luxury.ts';
import { activeMogulStudio } from './mogul.ts';
import { activePoliticalOffice } from './politics.ts';
import { ownedAssets } from './property.ts';
import { activeRoyalty } from './royalty.ts';
import { activeAgency } from './service.ts';
import { activeAstronaut } from './space.ts';
import { activeSyndicate } from './syndicate.ts';
import { estate } from './wealth.ts';
import type { Life } from './types.ts';

export type ChallengeProgress = {
  spec: ChallengeSpec;
  checks: boolean[];
  completed: boolean;
};

export function evaluateChallenge(life: Life, spec: ChallengeSpec): ChallengeProgress {
  const netWorth = estate(life).total;
  const gen = life.legacy?.generation ?? 1;
  let checks: boolean[];

  switch (spec.id) {
    case 'avengers-tycoon':
      checks = [
        netWorth >= 100_000_000_000,
        ownedAssets(life).some((a) => a.id === 'avengers-tower'),
      ];
      break;
    case 'mars-pioneer': {
      const astro = activeAstronaut(life);
      const allSpace = [...(astro ? [astro] : []), ...(life.space?.history ?? [])];
      checks = [
        allSpace.length > 0,
        allSpace.some((r) => r.rank === 'lead-astronaut' || r.rank === 'flight-director'),
        allSpace.some((r) => r.marsLandings > 0),
      ];
      break;
    }
    case 'hollywood-mogul': {
      const studio = activeMogulStudio(life);
      const allStudios = [...(studio ? [studio] : []), ...(life.mogul?.history ?? [])];
      checks = [
        allStudios.length > 0,
        allStudios.some((s) => s.valuation >= 5_000_000_000 || (s.saleProceeds ?? 0) >= 5_000_000_000),
        allStudios.some((s) => s.awards > 0),
      ];
      break;
    }
    case 'triple-threat':
      checks = [
        Boolean(activeCompany(life)),
        Boolean(activePoliticalOffice(life)),
        isOfficiallyFamous(life),
      ];
      break;
    case 'royal-rebel':
      checks = [
        Boolean(activeRoyalty(life)),
        (life.fame?.scandalHeat ?? 0) >= 60,
      ];
      break;
    case 'casanova-21':
      checks = [
        Object.keys(life.adult?.discoveredStyles ?? {}).length >= 3,
        (life.adult?.annual?.afterHours ?? 0) >= 1,
      ];
      break;
    case 'combat-goat':
      checks = [
        (life.combat?.wins ?? 0) >= 15,
        (life.combat?.wins ?? 0) >= 15 && (life.combat?.losses ?? 0) === 0,
      ];
      break;
    case 'global-jetsetter':
      checks = [
        activeLuxuryAssets(life, 'yacht').length > 0,
        activeLuxuryAssets(life, 'jet').length > 0,
      ];
      break;
    case 'shadow-boss':
      checks = [
        activeSyndicate(life)?.rank === 'godfather',
        netWorth >= 1_000_000_000,
      ];
      break;
    case 'secret-director': {
      const ag = activeAgency(life);
      const allAg = [...(ag ? [ag] : []), ...(life.service?.history ?? [])];
      checks = [
        allAg.some((r) => r.kind === 'agency'),
        allAg.some((r) => r.kind === 'agency' && r.rank === 'director'),
      ];
      break;
    }
    case 'self-made-billionaire':
      checks = [
        gen === 1,
        gen === 1 && netWorth >= 100_000_000_000,
      ];
      break;
    case 'three-gen-dynasty':
      checks = [gen >= 3];
      break;
  }

  return { spec, checks, completed: checks.every(Boolean) };
}

export function evaluateAllChallenges(life: Life): ChallengeProgress[] {
  return challengeCatalog.map((spec) => evaluateChallenge(life, spec));
}

export function completedChallengeIdsForLife(life: Life): ChallengeId[] {
  return evaluateAllChallenges(life).filter((c) => c.completed).map((c) => c.spec.id);
}
