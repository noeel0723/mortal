import type { CountryId } from './geography.ts';
import type {
  AstronautRank,
  SpaceMissionKind,
  SpaceTourismPackage,
  SpaceTrainingKind,
} from '../engine/spaceTypes.ts';
import type { Emoji } from '../theme/tokens.ts';

export const spaceAgencyByCountry: Record<CountryId, string> = {
  us: 'NASA',
  jp: 'JAXA',
  id: 'BRIN Space Agency',
  gb: 'UK Space Agency (ESA)',
  kr: 'KASA',
  fr: 'CNES / ESA',
  de: 'DLR / ESA',
  it: 'ASI / ESA',
  cn: 'CNSA',
  au: 'Australian Space Agency',
  veyra: 'Veyra Space Agency (VSA)',
};

export type AstronautRankSpec = {
  id: AstronautRank;
  title: string;
  baseSalary: number; // cents/yr
  minYears: number;
  minPerf: number;
  minMissions: number;
};

export const astronautRankSpecs: Record<AstronautRank, AstronautRankSpec> = {
  cadet: { id: 'cadet', title: 'Astronaut Cadet', baseSalary: 9_200_000, minYears: 0, minPerf: 0, minMissions: 0 },
  specialist: { id: 'specialist', title: 'Flight Specialist', baseSalary: 13_500_000, minYears: 2, minPerf: 62, minMissions: 1 },
  commander: { id: 'commander', title: 'Mission Commander', baseSalary: 18_800_000, minYears: 5, minPerf: 72, minMissions: 3 },
  'lead-astronaut': { id: 'lead-astronaut', title: 'Lead Astronaut', baseSalary: 24_500_000, minYears: 8, minPerf: 80, minMissions: 5 },
  'flight-director': { id: 'flight-director', title: 'Chief Flight Director', baseSalary: 32_000_000, minYears: 12, minPerf: 86, minMissions: 7 },
};

export const spaceTrainingSpecs: Record<SpaceTrainingKind, { title: string; icon: Emoji; tagline: string; readinessGain: number; perfGain: number }> = {
  'zero-g': { title: 'Zero-G Conditioning', icon: 'fitness', tagline: 'Centrifuge & neutral-buoyancy pool', readinessGain: 12, perfGain: 4 },
  simulator: { title: 'Orbital Flight Sim', icon: 'rocket', tagline: 'Docking & emergency descent drills', readinessGain: 8, perfGain: 9 },
  'eva-drill': { title: 'EVA Spacewalk Drill', icon: 'repair', tagline: 'Extravehicular suit & repair protocol', readinessGain: 10, perfGain: 8 },
};

export type SpaceMissionSpec = {
  id: SpaceMissionKind;
  title: string;
  icon: Emoji;
  tagline: string;
  minRankIndex: number;
  difficulty: number;
  bonusPay: number; // cents
  fameGain: number;
  kiaRisk: number;
};

export const spaceMissionSpecs: Record<SpaceMissionKind, SpaceMissionSpec> = {
  'orbital-repair': {
    id: 'orbital-repair',
    title: 'Orbital Satellite Repair',
    icon: 'satellite',
    tagline: 'Low-Earth orbit EVA telescope & satellite repair',
    minRankIndex: 0,
    difficulty: 56,
    bonusPay: 1_800_000,
    fameGain: 6,
    kiaRisk: 0.02,
  },
  'station-expedition': {
    id: 'station-expedition',
    title: 'Space Station Expedition',
    icon: 'star',
    tagline: '6-month orbital science & docking mission',
    minRankIndex: 1,
    difficulty: 66,
    bonusPay: 3_500_000,
    fameGain: 10,
    kiaRisk: 0.03,
  },
  'lunar-surface': {
    id: 'lunar-surface',
    title: 'Lunar Surface Mission',
    icon: 'sparkle',
    tagline: 'Crewed landing & south-pole base research',
    minRankIndex: 2,
    difficulty: 76,
    bonusPay: 7_500_000,
    fameGain: 18,
    kiaRisk: 0.045,
  },
  'mars-pioneer': {
    id: 'mars-pioneer',
    title: 'Mars Pioneer Expedition',
    icon: 'trophy',
    tagline: 'Historic first-generation crewed mission to Mars',
    minRankIndex: 3,
    difficulty: 84,
    bonusPay: 18_000_000,
    fameGain: 32,
    kiaRisk: 0.06,
  },
};

export const spaceTourismSpecs: Record<SpaceTourismPackage, {
  title: string;
  tagline: string;
  baseCost: number;
  fameGain: number;
  happinessGain: number;
}> = {
  'sub-orbital': {
    title: 'Sub-Orbital Spaceflight',
    tagline: 'Cross the Kármán line & float in zero-G',
    baseCost: 1_500_000_000, // $15M
    fameGain: 10,
    happinessGain: 16,
  },
  'lunar-flyby': {
    title: 'Private Lunar Flyby',
    tagline: 'Loop around the Moon aboard a private capsule',
    baseCost: 4_500_000_000, // $45M
    fameGain: 18,
    happinessGain: 22,
  },
};
