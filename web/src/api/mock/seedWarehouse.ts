// Mock only. The lots of the designs with all their devices, and who had each device. Sample data.
import { formatPkr } from '@/utils/formatPkr';
import { deviceConditions, type DeviceCondition } from '@/types/auction';

import { getNextId } from './auctions';
import type { Database, StoredLot, StoredSeal } from './database';
import { atTime, getDay } from './dates';
import { pickSampleArea } from './locations';
import { createContents, sampleLots, type SampleLotId } from './lots';
import { findModel } from './rates';
import { warehouseDevices } from './seedDevices';
import { settings } from './settings';
import {
  addCustody,
  compareTimes,
  createJourney,
  createReceipt,
  describeCondition,
  findDevices,
  findSubmission,
  recordHandover,
  sumWeights,
  toLotName,
  toTag,
} from './warehouse';

const hina = { adminId: 'EV-S003', adminName: 'Hina Tariq' };
const agents = ['Bilal Ahmed', 'Adeel Raza'] as const;
const sealPhoto = { name: 'seal.jpg', type: 'image/jpeg', size: 840_000 };

/** The lots that are or were in an auction: number, contents, and days since they were sealed. */
const auctionedLots: readonly [number: number, sample: SampleLotId, sealedDaysAgo: number][] = [
  [2, 'phones40C', 42],
  [4, 'laptops16', 31],
  [6, 'phones50G', 21],
  [7, 'laptops24', 19],
  [8, 'phones50F', 16],
  [9, 'laptops20B', 12],
  [10, 'laptops12', 7],
  [11, 'phones50E', 5],
  [12, 'phones50A', 2],
  [13, 'laptops20A', 2],
  [14, 'phones40B', 2],
  [15, 'phones50C', 1],
  [16, 'laptops18', 1],
  [17, 'phones50D', 1],
];
/** LOT-0018 is sealed, and the others are open. */
const openLots = [
  [19, 'smartphone', 'phones2'],
  [20, 'laptop', 'laptops1'],
  [21, 'tablet', 'carton'],
] as const;

/** Such as "S-0412" for LOT-0012, as in the designs. */
export const toSealNumber = (lot: number) => `S-${String(400 + lot).padStart(4, '0')}`;

/** What the first auction of a sample lot starts with. */
export const toDemoLot = (lot: number) => ({
  id: getNextId('AUC', toLotName(lot), []),
  lot: toLotName(lot),
  seal: toSealNumber(lot),
});

/** Needs the submissions, because some of these devices have one. */
export function fillWarehouse(database: Database, now: Date): void {
  auctionedLots.forEach(([number, sample, daysAgo]) =>
    addSampleLot(database, { number, sample, sealedOn: new Date(atTime(getDay(now, -daysAgo), '12:00')) }),
  );
  database.nextTag = 1 + Math.max(...warehouseDevices.map(([tag]) => tag));
  addDesignLots(database, now);
  database.purchases.forEach((purchase) => {
    const buyer = database.invoices.find(({ id }) => id === purchase.invoiceId)?.buyer.name ?? '';
    if (purchase.collected) recordHandover(database, purchase.lot, purchase.collected, buyer);
  });
}

type SampleLotPlan = { number: number; sample: SampleLotId; sealedOn: Date };

/** A whole sealed lot, with new tags. Its devices came in until the day before. */
export function addSampleLot(
  database: Database,
  { number, sample, sealedOn }: SampleLotPlan,
): StoredLot {
  const { category, weightKg, photo } = sampleLots[sample];
  const contents = createContents(sample);
  const count = contents.length;
  const lot = toLotName(number);
  // A lot that is not full was open for 30 days.
  const daysOpen = count >= settings.lotSize ? 17 : settings.lotDays;
  const total = Math.round(weightKg * 1000);
  const even = Math.floor(total / count);
  contents.forEach(({ model, condition }, index) => {
    const offset = Math.floor((index * daysOpen) / count) - daysOpen;
    addSampleDevice(database, {
      tag: toTag(database.nextTag),
      reference: getReference(number, index),
      lot,
      model,
      condition,
      // The first ones are a gram heavier, so the sum is exact.
      weightGrams: even + (index < total - even * count ? 1 : 0),
      price: getSamplePrice(category === 'smartphone', condition, index),
      day: getDay(sealedOn, offset),
      agent: agents[index % 2] ?? agents[0],
    });
    database.nextTag += 1;
  });
  const sealedAt = atTime(getDay(sealedOn, 0), '16:10');
  const stored: StoredLot = {
    lot,
    category,
    openedAt: atTime(getDay(sealedOn, -daysOpen), '18:20'),
    version: 1,
    photo,
    seals: [createSeal(number, total, sealedAt)],
  };
  database.lots.push(stored);
  return stored;
}

function addDesignLots(database: Database, now: Date): void {
  // The oldest first, like all devices.
  [...warehouseDevices]
    .reverse()
    .forEach(([tag, reference, lot, model, condition, weightGrams, price, day]) =>
      addSampleDevice(database, {
        tag: toTag(tag),
        reference: `EV-${reference}`,
        lot: toLotName(lot),
        model,
        condition: deviceConditions[condition],
        weightGrams,
        price,
        day: getDay(now, day),
        agent: agents[tag % 2] ?? agents[0],
      }),
    );
  const open = (number: number) => {
    const devices = findDevices(database, toLotName(number));
    const openedAt = devices.map(({ received }) => received.at).sort(compareTimes)[0] ?? '';
    return { lot: toLotName(number), openedAt, version: 1 };
  };
  // As in the design. Early in the morning it was half an hour ago.
  const sealedAt = new Date(
    Math.min(new Date(atTime(getDay(now, 0), '09:40')).getTime(), now.getTime() - 30 * 60 * 1000),
  ).toISOString();
  database.lots.push({
    ...open(18),
    category: 'smartphone',
    photo: 'phones3',
    seals: [createSeal(18, sumWeights(findDevices(database, toLotName(18))), sealedAt)],
  });
  openLots.forEach(([number, category, photo]) => {
    database.lots.push({ ...open(number), category, photo, seals: [] });
  });
}

function createSeal(lot: number, weightGrams: number, at: string): StoredSeal {
  return {
    ...hina,
    at,
    number: toSealNumber(lot),
    weightGrams,
    expectedGrams: weightGrams,
    photos: [sealPhoto],
  };
}

export type SampleDeviceInput = {
  tag: string;
  reference: string;
  lot: string;
  model: string;
  condition: DeviceCondition;
  weightGrams: number;
  price: number;
  /** When it was collected and received. */
  day: string;
  agent: string;
};

/** With the same history as a device that was received in the app. */
export function addSampleDevice(database: Database, input: SampleDeviceInput): void {
  const { tag, reference, lot, model, condition, weightGrams, price, day } = input;
  const submission = findSubmission(database, reference);
  const journey = submission
    ? createJourney(submission)
    : createSampleJourney(input);
  const device = {
    tag,
    reference,
    lot,
    model,
    condition,
    weightGrams,
    price,
    category: findModel(model).category,
    collectedAt: journey.at(-1)?.at ?? '',
    received: { ...hina, at: atTime(day, '18:20') },
    ...(!submission && {
      origin: { area: pickSampleArea(reference), submittedAt: journey[0]?.at ?? '' },
    }),
  };
  database.devices.push(device);
  addCustody(
    database,
    ...journey.map((entry) => ({ tag, ...entry })),
    ...createReceipt(device, condition === 'notWorking' ? 'destroyed' : 'erased'),
  );
}

function createSampleJourney({ reference, price, condition, day, agent }: SampleDeviceInput) {
  const before = (days: number) => getDay(new Date(atTime(day, '12:00')), -days);
  return [
    {
      title: 'Submitted by the customer',
      note: `${reference}, 4 photos`,
      at: atTime(before(2), '10:15'),
    },
    {
      title: 'Offer accepted',
      note: formatPkr(price),
      at: atTime(before(1), '12:30'),
    },
    {
      title: 'Collected and checked',
      by: agent,
      note: describeCondition(condition),
      at: atTime(day, '14:40'),
    },
  ];
}

/** Every reference is there once, also beside those of the submissions. */
function getReference(lot: number, index: number): string {
  const first = lot <= 13 ? 19_001 + lot * 90 : 15_000 + lot * 90;
  return `EV-${first + index + Math.floor(index / 2)}`;
}

/** The 12 laptops of LOT-0010 add up to PKR 54,000, as in the design for a new auction. */
function getSamplePrice(isPhone: boolean, condition: DeviceCondition, index: number): number {
  const [noDamage, damaged, notWorking] = isPhone ? [1450, 1260, 1050] : [4900, 4500, 4300];
  const base = { noDamage, damaged, notWorking }[condition];
  return base + ((index % 3) - 1) * 10;
}
