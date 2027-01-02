// Mock only. The rules for devices and lots in the warehouse, which the backend needs too.
import { deviceConditions, type DeviceCondition, type LotDevice } from '@/types/auction';
import type { Erasure } from '@/types/inventory';
import type { LotStage } from '@/types/lot';
import type { DeviceCategory, IsoDateTime, Pkr } from '@/types/submission';
import { startOfPakistanDay, toIsoDate } from '@/utils/pakistanTime';
import { formatPkr } from '@/utils/formatPkr';
import { normalizeReference } from '@/utils/transferReference';

import { getPhase } from './auctions';
import type {
  AdminStamp,
  Database,
  StoredAuction,
  StoredCustody,
  StoredDevice,
  StoredLot,
  StoredSeal,
  StoredSubmission,
} from './database';
import { defaultPhotos, getLotPhoto, lotPhotos } from './lots';
import { settings } from './settings';
import { getAgreedPrice, getDeviceName, getVerifiedAt } from './submissions';

const day = 24 * 60 * 60 * 1000;

export const toTag = (number: number) => `WH-${String(number).padStart(5, '0')}`;
export const toLotName = (number: number) => `LOT-${String(number).padStart(4, '0')}`;

/** The only way to write the history. An entry is never changed, so a correction is a new one. */
export function addCustody({ custody }: Database, ...entries: StoredCustody[]): void {
  custody.push(...entries);
}

export function findLot({ lots }: Database, lot: string): StoredLot | undefined {
  return lots.find((item) => item.lot === lot);
}

export function findDevices({ devices }: Database, lot: string): StoredDevice[] {
  return devices.filter((device) => device.lot === lot);
}

/** The seal that is on the lot now. */
export function getSeal({ seals }: StoredLot): StoredSeal | undefined {
  const last = seals.at(-1);
  return last?.opened ? undefined : last;
}

/** Midnights in Pakistan since it opened: 0 on the first day. It stops when the lot is sealed. */
export function getLotDays(lot: StoredLot, now: number): number {
  const seal = getSeal(lot);
  const end = seal ? new Date(seal.at) : new Date(now);
  const passed = startOfPakistanDay(end).getTime() - startOfPakistanDay(new Date(lot.openedAt)).getTime();
  return Math.round(passed / day);
}

/** The midnight after which the lot is ready, also with a few devices. */
export function getReadyAt({ openedAt }: StoredLot): number {
  return startOfPakistanDay(new Date(openedAt)).getTime() + settings.lotDays * day;
}

export function getNextMidnight(now: number): number {
  return startOfPakistanDay(new Date(now)).getTime() + day;
}

/** Never saved. It follows from the devices, the days, the seal and the auction. */
export function getLotStage(database: Database, lot: StoredLot, now: number): LotStage {
  const seal = getSeal(lot);
  if (!seal) {
    const count = findDevices(database, lot.lot).length;
    if (count === 0) return 'open';
    const isFull = count >= settings.lotSize;
    return isFull || getLotDays(lot, now) >= settings.lotDays ? 'ready' : 'open';
  }
  const auction = database.auctions.find((item) => item.lot === lot.lot && item.seal === seal.number);
  const phase = auction && getPhase(auction, now);
  if (phase === 'upcoming') return 'scheduled';
  if (phase === 'live') return 'live';
  const invoice = database.invoices.findLast((item) => item.lot === lot.lot);
  if (phase !== 'sold' || invoice?.cancelledAt !== undefined) return 'sealed';
  const purchase = database.purchases.find((item) => item.lot === lot.lot);
  return purchase?.collected ? 'handedOver' : 'sold';
}

/** The lot that takes the next device of this kind. Undefined when a new one has to start. */
export function findOpenLot(
  database: Database,
  category: DeviceCategory,
  now: number,
): StoredLot | undefined {
  return database.lots.find(
    (lot) => lot.category === category && getLotStage(database, lot, now) === 'open',
  );
}

export function getNextLotName({ lots, auctions }: Database): string {
  const numbers = [...lots, ...auctions].map(({ lot }) => Number(lot.slice(4)));
  return toLotName(1 + Math.max(0, ...numbers));
}

type NewDevice = Omit<StoredDevice, 'tag' | 'lot'>;

/**
 * Gives the device the next tag and puts it in the open lot, or starts a new one. All of it is one
 * change, so two admins can never get the same tag, and no lot can have a device too many.
 */
export function addDevice(database: Database, device: NewDevice, now: number): StoredDevice {
  const { category, received } = device;
  let lot = findOpenLot(database, category, now);
  if (!lot) {
    lot = {
      lot: getNextLotName(database),
      category,
      openedAt: received.at,
      version: 1,
      photo: defaultPhotos[category],
      seals: [],
    };
    database.lots.push(lot);
  }
  // The days of an empty lot start with its first device.
  if (findDevices(database, lot.lot).length === 0) lot.openedAt = received.at;
  const added = { ...device, tag: toTag(database.nextTag), lot: lot.lot };
  database.nextTag += 1;
  database.devices.push(added);
  return added;
}

/** What happened before the device reached the warehouse. */
export function createJourney(
  submission: StoredSubmission,
): Omit<StoredCustody, 'tag'>[] {
  const { reference, photos, statusHistory, pickup, createdAt } = submission;
  const price = getAgreedPrice(submission);
  const acceptedAt = statusHistory.find(({ status }) => status === 'offerAccepted')?.at ?? createdAt;
  return [
    {
      title: 'Submitted by the customer',
      note: `${reference}, ${photos.length} photos`,
      at: createdAt,
    },
    {
      title: 'Offer accepted',
      note: price === undefined ? undefined : formatPkr(price),
      at: acceptedAt,
    },
    {
      title: 'Collected and checked',
      by: pickup?.agentName,
      note: describeCondition(getAgentCondition(submission)),
      at: getVerifiedAt(submission),
    },
  ];
}

const conditionTexts: Record<DeviceCondition, string> = {
  noDamage: 'powers on, no damage',
  damaged: 'powers on, damaged',
  notWorking: 'does not power on',
};
export const describeCondition = (condition: DeviceCondition) => conditionTexts[condition];

/** What is written down when the warehouse takes a device. */
export function createReceipt(
  { tag, lot, received, weightGrams, condition, flag }: StoredDevice,
  erasure: Erasure,
): StoredCustody[] {
  const { adminName: by, at } = received;
  const found = flag
    ? `${describeCondition(condition)}, but the agent recorded ${describeCondition(flag.agentCondition)}`
    : 'condition as the agent recorded';
  return [
    {
      tag,
      at,
      by,
      title: 'Received at the warehouse',
      note: `${(weightGrams / 1000).toFixed(3)} kg, ${found}`,
    },
    erasure === 'erased'
      ? { tag, at, by, title: 'Data erased' }
      : { tag, at, by, title: 'Data cannot be erased', note: 'the storage will be destroyed' },
    { tag, at, title: 'Tag assigned', note: tag },
    { tag, at, title: `Added to ${lot}` },
  ];
}

/** What the agent wrote down at the customer. */
export function getAgentCondition({
  agentCondition,
  reviews,
  assessment,
}: StoredSubmission): DeviceCondition {
  if (agentCondition) return agentCondition;
  const damage = reviews.at(-1)?.damage ?? assessment?.damage ?? [];
  if (damage.includes('noPower')) return 'notWorking';
  return damage.length > 0 ? 'damaged' : 'noDamage';
}

export function findSubmission(
  { submissions }: Database,
  reference: string,
): StoredSubmission | undefined {
  return submissions.find((item) => item.reference === reference);
}

/** Older devices have no submission in the sample data, and were all paid. */
export function getPayment(
  database: Database,
  { reference, price }: StoredDevice,
): { price: Pkr; isPaid: boolean } {
  const submission = findSubmission(database, reference);
  if (!submission) return { price, isPaid: true };
  return {
    price: submission.payment?.amount ?? getAgreedPrice(submission) ?? price,
    isPaid: submission.status === 'paid',
  };
}

/** Verified or paid, and not received yet. The first verified one first. */
export function findWithAgents({ submissions, devices }: Database): StoredSubmission[] {
  const received = new Set(devices.map(({ reference }) => reference));
  return submissions
    .filter(
      ({ reference, status }) =>
        (status === 'deviceVerified' || status === 'paid') && !received.has(reference),
    )
    .sort((a, b) => getVerifiedAt(a).localeCompare(getVerifiedAt(b)));
}

export function toNewDevice(
  submission: StoredSubmission,
): Pick<StoredDevice, 'reference' | 'category' | 'model' | 'price' | 'collectedAt'> {
  return {
    reference: submission.reference,
    category: submission.device.category,
    model: getDeviceName(submission),
    price: getAgreedPrice(submission) ?? 0,
    collectedAt: getVerifiedAt(submission),
  };
}

export const sumWeights = (devices: readonly StoredDevice[]): number =>
  devices.reduce((sum, { weightGrams }) => sum + weightGrams, 0);

/** More than this needs a note. Exactly 3% is still fine. In whole numbers, so it is exact. */
export function needsWeightNote(measured: number, expected: number): boolean {
  return Math.abs(measured - expected) * 100 > expected * settings.sealDifferencePercent;
}

/** A seal number stays used after that seal was opened. */
export function findUsedSeal({ lots }: Database, sealNumber: string): StoredLot | undefined {
  const wanted = normalizeReference(sealNumber);
  return lots.find(({ seals }) =>
    seals.some(({ number }) => normalizeReference(number) === wanted),
  );
}

/**
 * What a recycler may know about a lot, as it was sealed for that auction. It is built field by
 * field: never a customer, what they were paid, or who works at the warehouse.
 */
export function getAuctionedLot(database: Database, { lot: name, seal: number }: StoredAuction) {
  const lot = findLot(database, name);
  const seal = lot?.seals.find((item) => item.number === number);
  if (!lot || !seal) throw new Error(`${name} has no seal ${number}.`);
  const stored = findDevices(database, name);
  const devices = stored.map(
    ({ reference, model, condition }): LotDevice => ({ reference, model, condition }),
  );
  const collected = stored.map(({ collectedAt }) => collectedAt).sort(compareTimes);
  const received = stored.map(({ received: { at } }) => at).sort(compareTimes);
  return {
    category: lot.category,
    weightKg: seal.weightGrams / 1000,
    photo: getLotPhoto(lot.photo),
    photos: lotPhotos[lot.category],
    devices,
    custody: {
      collectedFrom: toPakistanDate(collected[0] ?? seal.at),
      collectedTo: toPakistanDate(collected.at(-1) ?? seal.at),
      receivedAt: received.at(-1) ?? seal.at,
      sealedAt: seal.at,
      seal: number,
    },
  };
}

export function countConditions(
  devices: readonly { condition: DeviceCondition }[],
): Record<DeviceCondition, number> {
  const count = (wanted: DeviceCondition) =>
    devices.filter(({ condition }) => condition === wanted).length;
  const [noDamage, damaged, notWorking] = deviceConditions;
  return { noDamage: count(noDamage), damaged: count(damaged), notWorking: count(notWorking) };
}

/** Two times can be written in different time zones. */
export function compareTimes(a: IsoDateTime, b: IsoDateTime): number {
  return new Date(a).getTime() - new Date(b).getTime();
}

function toPakistanDate(at: IsoDateTime) {
  return toIsoDate(new Date(at));
}

/** An admin did something with the lot. */
export function touchLot(lot: StoredLot, stamp: AdminStamp): void {
  lot.version += 1;
  lot.lastAction = stamp;
}
