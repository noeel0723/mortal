import { cityIdFor, countryOf } from './geography.ts';
import type { City, CityId } from './geography.ts';
import type { VacationPlan } from '../engine/travelTypes.ts';

// Approximate city positions and connections used by the simulation.
const coordinates: Record<CityId, readonly [number, number]> = {
  'alder-bay': [0, 0], bellmere: [1, 1], northwick: [3, 1],
  'new-york': [41, -74], 'los-angeles': [34, -118], chicago: [42, -88], houston: [30, -95], miami: [26, -80],
  tokyo: [36, 140], osaka: [35, 136], kyoto: [35, 136.8], yokohama: [35.4, 139.6], fukuoka: [33.6, 130.4],
  jakarta: [-6, 107], surabaya: [-7, 113], bandung: [-6.9, 107.6], medan: [3.6, 98.7], makassar: [-5, 119],
  london: [51.5, 0], manchester: [53.5, -2], birmingham: [52.5, -1.9], liverpool: [53.4, -3], edinburgh: [56, -3.2],
  seoul: [37.6, 127], busan: [35.2, 129], incheon: [37.5, 126.6], daegu: [35.9, 128.6], daejeon: [36.4, 127.4],
  paris: [49, 2.4], lyon: [45.8, 4.8], marseille: [43.3, 5.4], bordeaux: [44.8, -.6], toulouse: [43.6, 1.4],
  berlin: [52.5, 13.4], munich: [48.1, 11.6], hamburg: [53.6, 10], frankfurt: [50.1, 8.7], cologne: [51, 7],
  rome: [41.9, 12.5], milan: [45.5, 9.2], naples: [40.9, 14.3], florence: [43.8, 11.3], turin: [45, 7.7],
  beijing: [40, 116], shanghai: [31.2, 121.5], guangzhou: [23.1, 113.3], shenzhen: [22.5, 114], chengdu: [30.7, 104.1],
  sydney: [-33.9, 151.2], melbourne: [-37.8, 145], brisbane: [-27.5, 153], perth: [-32, 115.9], adelaide: [-34.9, 138.6],
};

const java: readonly City[] = ['Jakarta', 'Bandung', 'Surabaya'];
const mainlandEurope = ['fr', 'de', 'it'];
const channelStations: readonly City[] = ['London', 'Paris'];
const radians = (degrees: number) => degrees * Math.PI / 180;
const fares = {
  short: { road: 1000, train: 2100, flight: 5300 },
  regional: { road: 2600, train: 4400, flight: 9700 },
  long: { road: 5600, train: 7400, flight: 15700 },
  'long-haul': { road: 8500, train: 11300, flight: 25500 },
};

export function vacationRoute(origin: City, destination: City) {
  const from = countryOf(origin);
  const to = countryOf(destination);
  const [latA, lonA] = coordinates[cityIdFor(origin)];
  const [latB, lonB] = coordinates[cityIdFor(destination)];
  const span = Math.sin(radians(latA - latB) / 2) ** 2 + Math.cos(radians(latA)) * Math.cos(radians(latB)) *
    Math.sin(radians(lonA - lonB) / 2) ** 2;
  const distance = (from === 'veyra') !== (to === 'veyra') ? 7500 : 12742 * Math.asin(Math.sqrt(Math.min(1, span)));
  const band = distance < 430 ? 'short' : distance < 1500 ? 'regional' : distance < 3700 ? 'long' : 'long-haul';
  const sameNetwork = from === to ? from !== 'id' || (java.includes(origin) && java.includes(destination)) :
    mainlandEurope.includes(from) && mainlandEurope.includes(to);
  const railLink = sameNetwork || (from === 'gb' || to === 'gb') && channelStations.includes(origin) && channelStations.includes(destination);
  const options: VacationPlan['transport'][] = [];
  if (origin !== destination) {
    if (sameNetwork) options.push('road');
    if (railLink) options.push('train');
    if (distance >= 170 || !sameNetwork) options.push('flight');
  }
  return { band, options, fares: fares[band] };
}
