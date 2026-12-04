import type { Industry } from '../engine/careerTypes.ts';
import type { CityEconomy } from '../engine/worldTypes.ts';
import type { City, CountryId } from './geography.ts';

type NationalProfile = { growth: number; inflation: number; unemployment: number; interest: number; labor: number;
  wages: number; cost: number; education: number; healthcare: number; stability: number; qualityOfLife: number };

// Rates and indices use basis points. Population covers the region represented in the simulation.
export const nationalEconomies: Record<CountryId, NationalProfile> = {
  veyra: { growth: 145, inflation: 165, unemployment: 560, interest: 320, labor: 55, wages: 10000, cost: 10000,
    education: 74, healthcare: 73, stability: 69, qualityOfLife: 74 },
  us: { growth: 205, inflation: 230, unemployment: 485, interest: 410, labor: 60, wages: 11050, cost: 10600,
    education: 77, healthcare: 69, stability: 73, qualityOfLife: 77 },
  jp: { growth: 105, inflation: 125, unemployment: 380, interest: 175, labor: 57, wages: 10250, cost: 10000,
    education: 85, healthcare: 86, stability: 83, qualityOfLife: 82 },
  id: { growth: 275, inflation: 285, unemployment: 650, interest: 490, labor: 53, wages: 9100, cost: 9200,
    education: 68, healthcare: 65, stability: 66, qualityOfLife: 71 },
};

type Profile = Required<Omit<CityEconomy, 'industryDemand'>> & { specializations: readonly Industry[] };
const city = (population: number, salaryIndex: number, cost: number, housing: number, rent: number,
  jobs: number, education: number, healthcare: number, qualityOfLife: number, ...specializations: Industry[]): Profile =>
  ({ population, salaryIndex, cost, housing, rent, jobs, education, healthcare, qualityOfLife, specializations });

export const cityEconomies: Record<City, Profile> = {
  'Alder Bay': city(362000, 10000, 10500, 10600, 16400, 57, 79, 68, 76, 'Technology', 'Finance', 'Creative & Media'),
  Bellmere: city(216000, 9800, 9800, 10000, 14500, 51, 75, 76, 75, 'Hospitality', 'Education', 'Retail'),
  Northwick: city(272000, 9900, 9400, 9500, 12900, 53, 78, 83, 73, 'Engineering', 'Healthcare', 'Administration'),
  'New York': city(2450000, 11350, 11400, 13500, 22600, 69, 84, 78, 75, 'Finance', 'Legal', 'Creative & Media'),
  'Los Angeles': city(1870000, 11000, 11050, 12850, 20800, 64, 80, 74, 76, 'Creative & Media', 'Technology', 'Hospitality'),
  Chicago: city(1310000, 10150, 9900, 10500, 17100, 61, 81, 76, 78, 'Finance', 'Engineering', 'Healthcare'),
  Houston: city(1160000, 10100, 9250, 9700, 14900, 63, 74, 75, 77, 'Engineering', 'Healthcare', 'Administration'),
  Miami: city(870000, 9700, 10500, 11900, 18400, 59, 72, 71, 80, 'Hospitality', 'Retail', 'Finance'),
  Tokyo: city(2850000, 11200, 11100, 12800, 20300, 71, 91, 89, 81, 'Technology', 'Finance', 'Administration'),
  Osaka: city(1420000, 10200, 9850, 10700, 16400, 63, 84, 85, 82, 'Engineering', 'Retail', 'Hospitality'),
  Kyoto: city(785000, 9850, 9950, 10800, 16600, 55, 92, 83, 86, 'Education', 'Hospitality', 'Creative & Media'),
  Yokohama: city(1270000, 10500, 10400, 11450, 18000, 63, 85, 86, 84, 'Engineering', 'Technology', 'Healthcare'),
  Fukuoka: city(865000, 9900, 9250, 9600, 14300, 62, 81, 82, 85, 'Technology', 'Retail', 'Finance'),
  Jakarta: city(2420000, 11100, 11250, 12150, 17900, 68, 77, 75, 69, 'Finance', 'Technology', 'Administration'),
  Surabaya: city(1120000, 10200, 10000, 10350, 14500, 61, 71, 70, 73, 'Engineering', 'Retail', 'Healthcare'),
  Bandung: city(980000, 9950, 9650, 9900, 13700, 58, 81, 71, 78, 'Education', 'Technology', 'Creative & Media'),
  Medan: city(925000, 9600, 9300, 9250, 12400, 55, 68, 65, 72, 'Retail', 'Finance', 'Hospitality'),
  Makassar: city(705000, 9750, 9750, 9850, 13200, 57, 69, 68, 75, 'Engineering', 'Hospitality', 'Administration'),
};
