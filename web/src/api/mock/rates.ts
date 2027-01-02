// Mock only. The models, and how an offer is made from the saved rates. The order of the models is
// that of mobile/src/api/mock/models.ts. The real server calculates offers.
import type { DamageId, ReviewChoice, ReviewPrice } from '@/types/adminSubmission';
import type { DeviceCategory, DeviceModel } from '@/types/submission';
import { deductionNames, getPriceParts, hasDeduction } from '@/utils/rates';

import type { Database, StoredRates } from './database';

const day = 24 * 60 * 60 * 1000;

const names: Record<DeviceCategory, [brand: string, name: string][]> = {
  smartphone: [
    ['Samsung', 'Galaxy A12'],
    ['Samsung', 'Galaxy A13'],
    ['Samsung', 'Galaxy A03s'],
    ['Samsung', 'Galaxy A32'],
    ['Samsung', 'Galaxy M12'],
    ['Infinix', 'Hot 10'],
    ['Infinix', 'Note 8'],
    ['Oppo', 'A54'],
    ['Vivo', 'Y20'],
    ['Xiaomi', 'Redmi 9C'],
    ['Tecno', 'Spark 7'],
    // Only in the web designs. At the end, so no price of the mobile app changes.
    ['Oppo', 'A15'],
  ],
  laptop: [
    ['HP', 'Pavilion 15'],
    ['HP', 'EliteBook 840'],
    ['Dell', 'Inspiron 15'],
    ['Dell', 'Latitude 5490'],
    ['Lenovo', 'ThinkPad T480'],
    ['Lenovo', 'IdeaPad 3'],
    ['Acer', 'Aspire 5'],
    ['Dell', 'Latitude 5400'],
    ['HP', 'ProBook 440'],
  ],
  tablet: [
    ['Lenovo', 'Tab M8'],
    ['Lenovo', 'Tab M10'],
    ['Samsung', 'Galaxy Tab A7'],
    ['Samsung', 'Galaxy Tab A8'],
    ['Huawei', 'MatePad T10'],
  ],
};

export function findModels(category: DeviceCategory): DeviceModel[] {
  return names[category].map(([brand, name]) => ({
    id: name.toLowerCase().replaceAll(' ', '-'),
    category,
    brand,
    name,
  }));
}

/** By its full name, such as "Oppo A54". */
export function findModel(fullName: string): DeviceModel {
  const categories = Object.keys(names) as DeviceCategory[];
  const model = categories.flatMap(findModels).find((item) => getModelName(item) === fullName);
  if (!model) throw new Error(`There is no sample model "${fullName}".`);
  return model;
}

export function getModelName({ brand, name }: DeviceModel): string {
  return `${brand} ${name}`;
}

/** What an offer is made from now. */
export type Rates = Pick<StoredRates, 'values'> & {
  confirmedAt: number;
  problem?: Database['ratesProblem'];
};

/** The demo page can add a problem, to see why there is no price. */
export function getRates({ rates, ratesProblem }: Database, now: number): Rates {
  const { values, confirmedAt } = rates;
  return {
    values,
    confirmedAt:
      ratesProblem === 'outdated'
        ? now - (values.ratesMaxAgeDays + 1) * day
        : new Date(confirmedAt).getTime(),
    problem: ratesProblem,
  };
}

/** Every publication confirms all material rates, so they get old together. */
export function areOutdated({ values, confirmedAt }: Rates, now: number): boolean {
  return now - confirmedAt > values.ratesMaxAgeDays * day;
}

const damageLabels: Record<DamageId, string> = {
  crackedScreen: deductionNames.crackedScreen,
  scratchedFrame: deductionNames.scratchedFrame,
  crackedBack: deductionNames.crackedBack,
  noPower: deductionNames.noPower,
  worseScreen: deductionNames.worseScreen,
  keyboard: 'Damaged keyboard',
};

/** As in the designs, the last phone choice is only there after the visit of an agent. */
export function getDamageOptions(
  { values }: Pick<StoredRates, 'values'>,
  category: DeviceCategory,
  wasVisited: boolean,
) {
  return (Object.keys(damageLabels) as DamageId[])
    .filter((id) => (id !== 'worseScreen' || wasVisited) && hasDeduction(id, category))
    .map((id) => ({ id, label: damageLabels[id], amount: 0 - values[`${id}.${category}`] }));
}

export function getDamageLabel(id: DamageId): string {
  return damageLabels[id];
}

/** The only place where a price is made. An admin never sends one. */
export function calculatePrice(
  category: DeviceCategory,
  { modelId, damage }: ReviewChoice,
  rates: Rates,
  now: number,
): ReviewPrice {
  if (areOutdated(rates, now)) return { status: 'noPrice', reason: 'ratesOutdated' };
  const position = findModels(category).findIndex(({ id }) => id === modelId);
  const isPhone = category === 'smartphone';
  if (position < 0 || (isPhone && rates.problem === 'missing')) {
    return { status: 'noPrice', reason: 'noRate' };
  }
  const parts = getPriceParts(rates.values, category, [...new Set(damage)]);
  const materials = isPhone && rates.problem === 'low' ? 500 : parts.materials;
  const breakdown = {
    // Other models are worth a little less, as in the mobile app.
    recoverableMaterials: Math.round((materials * (50 - position)) / 50),
    condition: parts.condition,
    collectionAndProcessing: parts.collection,
    platformMargin: parts.margin,
  };
  const amount = Object.values(breakdown).reduce((sum, part) => sum + part, 0);
  return amount > 0
    ? { status: 'price', amount, breakdown }
    : { status: 'noPrice', reason: 'tooLow' };
}
