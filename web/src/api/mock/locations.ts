// Mock only. Stands in for a map service. The same places and estimate as in the mobile app.
import type { Coordinates, LahoreArea } from '@/types/pickup';

const areaCentres: Record<LahoreArea, Coordinates> = {
  Cantt: { latitude: 31.515, longitude: 74.385 },
  DHA: { latitude: 31.47, longitude: 74.41 },
  'Faisal Town': { latitude: 31.479, longitude: 74.306 },
  'Garden Town': { latitude: 31.502, longitude: 74.32 },
  'Green Town': { latitude: 31.433, longitude: 74.301 },
  Gulberg: { latitude: 31.516, longitude: 74.351 },
  Ichhra: { latitude: 31.532, longitude: 74.318 },
  'Iqbal Town': { latitude: 31.513, longitude: 74.287 },
  'Johar Town': { latitude: 31.47, longitude: 74.273 },
  'Model Town': { latitude: 31.483, longitude: 74.325 },
  Mughalpura: { latitude: 31.565, longitude: 74.362 },
  Sabzazar: { latitude: 31.517, longitude: 74.266 },
  Samanabad: { latitude: 31.537, longitude: 74.299 },
  Shahdara: { latitude: 31.621, longitude: 74.289 },
  Township: { latitude: 31.451, longitude: 74.306 },
  'Walled City': { latitude: 31.583, longitude: 74.315 },
  Walton: { latitude: 31.489, longitude: 74.359 },
  'Wapda Town': { latitude: 31.434, longitude: 74.266 },
};

/** Where every day starts. Made up. */
export const startOfDay: Coordinates = { latitude: 31.474, longitude: 74.337 };

export function getAreaCentre(area: LahoreArea): Coordinates {
  return areaCentres[area];
}

/**
 * Without a house number the address cannot be found. Otherwise it is a point near the middle of
 * the area, always the same one for the same address.
 */
export function locate(address: string, area: LahoreArea): Coordinates | undefined {
  if (!/\d/.test(address)) return undefined;
  const centre = areaCentres[area];
  const hash = [...address.trim().toLowerCase()].reduce(
    (sum, character) => (sum * 31 + character.charCodeAt(0)) % 9973,
    7,
  );
  const shift = (part: number) => ((part % 9) - 4) * 0.0008;
  return {
    latitude: Number((centre.latitude + shift(hash)).toFixed(4)),
    longitude: Number((centre.longitude + shift(Math.floor(hash / 9))).toFixed(4)),
  };
}

const roadFactor = 1.3;
const averageSpeed = 16;

/** An estimate: the straight line, made longer because roads are not straight. */
export function estimateLeg(
  from: Coordinates,
  to: Coordinates,
): { kilometres: number; minutes: number } {
  const radians = Math.PI / 180;
  const north = (to.latitude - from.latitude) * radians;
  const east =
    (to.longitude - from.longitude) *
    radians *
    Math.cos(((from.latitude + to.latitude) / 2) * radians);
  const kilometres = Math.round(Math.hypot(north, east) * 6371 * roadFactor * 10) / 10;
  return { kilometres, minutes: Math.max(1, Math.round((kilometres / averageSpeed) * 60)) };
}

/** How often a sample device comes from each area, as in the heatmap design. */
const sampleShares: Record<LahoreArea, number> = {
  'Johar Town': 51,
  'Model Town': 41,
  Gulberg: 38,
  'Wapda Town': 31,
  'Iqbal Town': 29,
  Township: 27,
  DHA: 26,
  Samanabad: 24,
  'Garden Town': 21,
  Cantt: 18,
  'Faisal Town': 17,
  'Green Town': 15,
  Ichhra: 11,
  Sabzazar: 10,
  Walton: 7,
  Shahdara: 6,
  'Walled City': 4,
  Mughalpura: 1,
};

/** Always the same area for the same reference, such as "EV-20376". */
export function pickSampleArea(reference: string): LahoreArea {
  const shares = Object.entries(sampleShares) as [LahoreArea, number][];
  const total = shares.reduce((sum, [, share]) => sum + share, 0);
  // Neighbouring references end up far from each other.
  let rest = (Number(reference.slice(3)) * 131) % total;
  for (const [area, share] of shares) {
    if (rest < share) return area;
    rest -= share;
  }
  return 'Johar Town';
}
