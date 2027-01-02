// Mock only. What is in the sample lots. Only LOT-0012 is in the designs; the others are like it.
import { deviceConditions, type LotDevice, type LotPhoto } from '@/types/auction';
import type { DeviceCategory } from '@/types/submission';

import carton from './photos/carton.jpg';
import laptops1 from './photos/laptops1.jpg';
import laptops2 from './photos/laptops2.jpg';
import phones1 from './photos/phones1.jpg';
import phones2 from './photos/phones2.jpg';
import phones3 from './photos/phones3.jpg';

/** How many power on without damage, power on with damage, and do not power on. */
type Model = [name: string, noDamage: number, damaged: number, notWorking: number];
type SampleLot = {
  category: DeviceCategory;
  weightKg: number;
  photo: string;
  models: readonly Model[];
};

const phones50: Model[] = [
  ['Samsung Galaxy A12', 3, 6, 5],
  ['Infinix Hot 10', 2, 5, 4],
  ['Oppo A54', 2, 4, 3],
  ['Vivo Y20', 1, 4, 3],
  ['Tecno Spark 7', 1, 2, 1],
  ['Infinix Note 8', 0, 1, 2],
  ['Samsung Galaxy M12', 0, 0, 1],
];
const phones40: Model[] = [
  ['Samsung Galaxy A12', 2, 5, 4],
  ['Infinix Hot 10', 2, 4, 3],
  ['Oppo A54', 1, 3, 3],
  ['Vivo Y20', 1, 3, 2],
  ['Tecno Spark 7', 1, 2, 1],
  ['Infinix Note 8', 0, 1, 2],
];
const createLaptops = (counts: readonly (readonly [number, number, number])[]): Model[] =>
  ['Dell Latitude 5400', 'HP ProBook 440', 'Lenovo IdeaPad 3', 'Acer Aspire 5'].map(
    (name, index) => [name, ...(counts[index] ?? [0, 0, 0])],
  );
// prettier-ignore
const laptops20 = createLaptops([[1, 4, 2], [1, 3, 2], [1, 2, 2], [0, 1, 1]]);
// prettier-ignore
const laptops18 = createLaptops([[1, 3, 2], [1, 3, 1], [1, 2, 2], [0, 1, 1]]);
// prettier-ignore
const laptops12 = createLaptops([[1, 2, 1], [1, 2, 1], [0, 1, 1], [0, 1, 1]]);
// prettier-ignore
const laptops24 = createLaptops([[2, 4, 2], [1, 4, 2], [1, 2, 2], [1, 2, 1]]);
// prettier-ignore
const laptops16 = createLaptops([[1, 3, 2], [1, 2, 1], [1, 2, 1], [0, 1, 1]]);

const createPhoneLot = (weightKg: number, photo: string, models = phones50): SampleLot => ({
  category: 'smartphone',
  weightKg,
  photo,
  models,
});
const createLaptopLot = (weightKg: number, photo: string, models: Model[]): SampleLot => ({
  category: 'laptop',
  weightKg,
  photo,
  models,
});

export const sampleLots = {
  phones50A: createPhoneLot(9.2, phones1),
  laptops20A: createLaptopLot(38.4, laptops1, laptops20),
  phones40B: createPhoneLot(7.4, phones2, phones40),
  phones50C: createPhoneLot(9.5, phones3),
  laptops18: createLaptopLot(33.8, laptops2, laptops18),
  phones50D: createPhoneLot(9.3, phones2),
  phones50E: createPhoneLot(9.6, phones2),
  laptops12: createLaptopLot(22.1, laptops2, laptops12),
  laptops20B: createLaptopLot(36.8, laptops1, laptops20),
  phones50F: createPhoneLot(9.1, phones3),
  laptops24: createLaptopLot(45, laptops2, laptops24),
  phones50G: createPhoneLot(9.4, phones1),
  laptops16: createLaptopLot(29.6, laptops2, laptops16),
  phones40C: createPhoneLot(7.5, phones3, phones40),
} satisfies Record<string, SampleLot>;
export type SampleLotId = keyof typeof sampleLots;

const cartonPhoto = { src: carton, alt: 'Sealed carton with a label' };
export const lotPhotos: Record<'smartphone' | 'laptop' | 'tablet', LotPhoto[]> = {
  smartphone: [
    { src: phones1, alt: 'Twenty-one phones from the lot laid out in rows' },
    { src: phones2, alt: 'Rows of phones, some with cracked screens' },
    { src: phones3, alt: 'Close view of two damaged phones' },
    cartonPhoto,
  ],
  laptop: [
    { src: laptops1, alt: 'Open silver laptop from the lot' },
    { src: laptops2, alt: 'Open black laptop from the lot' },
    cartonPhoto,
  ],
  tablet: [cartonPhoto],
};

/** Every device of a lot. The table of contents is counted from the same list. */
export function createDevices(lot: string, sample: SampleLotId): LotDevice[] {
  const devices = sampleLots[sample].models.flatMap(([model, ...counts]) =>
    deviceConditions.flatMap((condition, index) =>
      Array.from({ length: counts[index] ?? 0 }, () => ({ model, condition })),
    ),
  );
  const first = 19_001 + Number(lot.slice(4)) * 90;
  // Mixed, but always in the same way. No lot has a multiple of 7 devices.
  return devices.flatMap((_, index) => {
    const device = devices[(index * 7) % devices.length];
    return device ? [{ reference: `EV-${first + index + Math.floor(index / 2)}`, ...device }] : [];
  });
}
