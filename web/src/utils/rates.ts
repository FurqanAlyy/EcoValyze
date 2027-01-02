// How a price is made from the rates. The page uses it for the sample offer, and the mock server for
// every real one, so both always give the same result. All numbers are sample data.
import {
  deductionIds,
  materialIds,
  ruleIds,
  type DeductionId,
  type MaterialId,
  type RateId,
  type RateValues,
} from '@/types/rates';
import type { DeviceCategory, Pkr } from '@/types/submission';

export const categories = ['smartphone', 'laptop', 'tablet'] as const;
const plurals: Record<DeviceCategory, string> = {
  smartphone: 'smartphones',
  laptop: 'laptops',
  tablet: 'tablets',
};

/** How much of each material is in one device, in the unit of its rate. Samples, not measured. */
const contents: Record<DeviceCategory, Record<MaterialId, number>> = {
  smartphone: { gold: 0.034, palladium: 0.012, silver: 0.3, cobalt: 0.004, copper: 0.015, aluminium: 0.02 },
  laptop: { gold: 0.2, palladium: 0.08, silver: 2, cobalt: 0.03, copper: 0.2, aluminium: 0.57 },
  tablet: { gold: 0.058, palladium: 0.018, silver: 0.6, cobalt: 0.012, copper: 0.04, aluminium: 0.075 },
};

export const materials: Record<MaterialId, { name: string; unit: string }> = {
  gold: { name: 'Gold', unit: 'per gram' },
  palladium: { name: 'Palladium', unit: 'per gram' },
  silver: { name: 'Silver', unit: 'per gram' },
  cobalt: { name: 'Cobalt', unit: 'per kg' },
  copper: { name: 'Copper', unit: 'per kg' },
  aluminium: { name: 'Aluminium', unit: 'per kg' },
};

export const deductionNames: Record<DeductionId, string> = {
  crackedScreen: 'Cracked screen',
  worseScreen: 'Screen worse than declared',
  scratchedFrame: 'Scratched frame',
  bentFrame: 'Bent frame',
  crackedBack: 'Cracked back cover',
  noPower: 'Does not power on',
  battery: 'Battery',
  chargingPort: 'Charging port',
  speakers: 'Speakers',
  keyboard: 'Keyboard',
};

export const costIds = categories.map((category) => `collection.${category}` as const);
export const marginIds = categories.map((category) => `margin.${category}` as const);

/** Phones and tablets have no keyboard. */
export function hasDeduction(id: DeductionId, category: DeviceCategory): boolean {
  return id !== 'keyboard' || category === 'laptop';
}

/** Everything that can be changed, in the order of the page. */
export const rateIds: readonly RateId[] = [
  ...materialIds,
  ...costIds,
  ...marginIds,
  ...deductionIds.flatMap((id) =>
    categories
      .filter((category) => hasDeduction(id, category))
      .map((category) => `${id}.${category}` as const),
  ),
  ...ruleIds,
];

/** Such as "Gold", "Cracked screen, laptops" or "Offer valid for, hours". */
export function getRateName(id: RateId): string {
  if (id === 'offerHours') return 'Offer valid for, hours';
  if (id === 'ratesMaxAgeDays') return 'Rates out of date after, days';
  if (id === 'pickupNoticeHours') return 'Pickup notice, hours';
  const [kind = '', category] = id.split('.');
  if (!category) return materials[id as MaterialId].name;
  const name =
    kind === 'collection'
      ? 'Collection and processing'
      : kind === 'margin'
        ? 'Platform margin'
        : deductionNames[kind as DeductionId];
  return `${name}, ${plurals[category as DeviceCategory]}`;
}

/** Only a margin and a deduction can be 0. The highest one only stops typing mistakes. */
export function isAllowedRate(id: RateId, value: number): boolean {
  const canBeZero = id.startsWith('margin.') || (id.includes('.') && !id.startsWith('collection.'));
  return Number.isInteger(value) && value >= (canBeZero ? 0 : 1) && value <= 10_000_000;
}

/** A change of more than 20% is often a typing mistake. */
export function isLargeChange(from: number, to: number): boolean {
  return from > 0 && Math.abs(to - from) / from > 0.2;
}

/** Of one device, before the model is taken into account. Rounded to the nearest PKR 10. */
export function getMaterialsValue(values: RateValues, category: DeviceCategory): Pkr {
  const total = materialIds.reduce((sum, id) => sum + contents[category][id] * values[id], 0);
  return Math.round(total / 10) * 10;
}

export type PriceParts = { materials: Pkr; condition: Pkr; collection: Pkr; margin: Pkr };

/** The costs are negative, so the parts add up to the offer. */
export function getPriceParts(
  values: RateValues,
  category: DeviceCategory,
  damage: readonly DeductionId[],
): PriceParts {
  const condition = damage.reduce((sum, id) => sum + values[`${id}.${category}`], 0);
  return {
    materials: getMaterialsValue(values, category),
    condition: 0 - condition,
    collection: -values[`collection.${category}`],
    margin: -values[`margin.${category}`],
  };
}

export function addParts({ materials: worth, condition, collection, margin }: PriceParts): Pkr {
  return worth + condition + collection + margin;
}
