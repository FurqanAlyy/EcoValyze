// Mock only. Sample rates and prices, not real ones. Materials, collection, margin and the order of
// the models are those of mobile/src/api/mock/offers.ts and models.ts. The deductions are those of
// mobile/src/api/mock/checks.ts. The real server calculates offers.
import type { DamageId, ReviewChoice, ReviewPrice } from '@/types/adminSubmission';
import type { DeviceCategory, DeviceModel, Pkr } from '@/types/submission';
import { startOfPakistanDay } from '@/utils/pakistanTime';

import type { Database } from './database';
import { settings } from './settings';

const hour = 60 * 60 * 1000;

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

type CategoryRates = { materials: number; collection: number; margin: number };
export type Rates = {
  updatedAt: number;
  devices: Partial<Record<DeviceCategory, CategoryRates>>;
};

/** Updated every day at 9 am in Pakistan, as in the mobile app. */
export function getRates(now: number, problem?: Database['rates']): Rates {
  const nineToday = startOfPakistanDay(new Date(now)).getTime() + 9 * hour;
  const updatedAt = nineToday > now ? nineToday - 24 * hour : nineToday;
  const smartphone = { materials: problem === 'low' ? 500 : 1900, collection: 310, margin: 120 };
  return {
    updatedAt: problem === 'outdated' ? updatedAt - (settings.ratesMaxAgeDays + 1) * 24 * hour : updatedAt,
    devices: {
      smartphone: problem === 'missing' ? undefined : smartphone,
      tablet: { materials: 3300, collection: 420, margin: 180 },
      laptop: { materials: 12200, collection: 1300, margin: 500 },
    },
  };
}

type Deduction = { label: string; amounts: Record<DeviceCategory, Pkr> };
const deductions: Record<DamageId, Deduction> = {
  crackedScreen: { label: 'Cracked screen', amounts: { smartphone: 180, laptop: 900, tablet: 320 } },
  scratchedFrame: { label: 'Scratched frame', amounts: { smartphone: 40, laptop: 120, tablet: 60 } },
  crackedBack: { label: 'Cracked back cover', amounts: { smartphone: 200, laptop: 250, tablet: 240 } },
  noPower: { label: 'Does not power on', amounts: { smartphone: 380, laptop: 1400, tablet: 520 } },
  worseScreen: {
    label: 'Screen worse than declared',
    amounts: { smartphone: 100, laptop: 600, tablet: 160 },
  },
  keyboard: { label: 'Damaged keyboard', amounts: { smartphone: 0, laptop: 450, tablet: 0 } },
};

/** As in the designs, the last phone choice is only there after the visit of an agent. */
export function getDamageOptions(category: DeviceCategory, wasVisited: boolean) {
  return (Object.keys(deductions) as DamageId[])
    .filter(
      (id) =>
        (id !== 'worseScreen' || wasVisited) && deductions[id].amounts[category] > 0,
    )
    .map((id) => ({
      id,
      label: deductions[id].label,
      amount: -deductions[id].amounts[category],
    }));
}

export function getDamageLabel(id: DamageId): string {
  return deductions[id].label;
}

/** The only place where a price is made. An admin never sends one. */
export function calculatePrice(
  category: DeviceCategory,
  { modelId, damage }: ReviewChoice,
  rates: Rates,
  now: number,
): ReviewPrice {
  if (now - rates.updatedAt > settings.ratesMaxAgeDays * 24 * hour) {
    return { status: 'noPrice', reason: 'ratesOutdated' };
  }
  const position = findModels(category).findIndex(({ id }) => id === modelId);
  const device = rates.devices[category];
  if (position < 0 || !device) return { status: 'noPrice', reason: 'noRate' };
  const condition = [...new Set(damage)].reduce(
    (sum, id) => sum + deductions[id].amounts[category],
    0,
  );
  const breakdown = {
    // Other models are worth a little less, as in the mobile app.
    recoverableMaterials: (device.materials * (50 - position)) / 50,
    condition: 0 - condition,
    collectionAndProcessing: -device.collection,
    platformMargin: -device.margin,
  };
  const parts = Object.values(breakdown);
  const amount = parts.reduce((sum, part) => sum + part, 0);
  // Never a price that does not add up in whole rupees.
  if (!parts.every(Number.isInteger)) return { status: 'noPrice', reason: 'noRate' };
  return amount > 0
    ? { status: 'price', amount, breakdown }
    : { status: 'noPrice', reason: 'tooLow' };
}
