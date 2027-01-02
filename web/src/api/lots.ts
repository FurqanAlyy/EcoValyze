// Mock implementation. Replace the function bodies with HTTP calls when the backend is ready.
// Only for admins. Every number is calculated from the devices at this moment.
import type { AdminError, Handled } from '@/types/admin';
import type { ServerMoment } from '@/types/auction';
import type { ListPage, ListQuery } from '@/types/list';
import type {
  LotDeviceRow,
  LotRecord,
  LotRow,
  LotSeal,
  LotsList,
  SealError,
  SealInput,
  UsedSeal,
} from '@/types/lot';
import type { Result } from '@/types/result';
import { isPhoto } from '@/utils/files';
import { normalizeReference } from '@/utils/transferReference';

import { changeAsAdmin, readAsAdmin, toHandled, toLastAction } from './mock/admin';
import { getNextChange } from './mock/auctions';
import type { Database, StoredLot, StoredSeal } from './mock/database';
import { toIso } from './mock/payments';
import { queryList } from './mock/queryList';
import { fail, succeed } from './mock/server';
import { settings } from './mock/settings';
import {
  compareTimes,
  countConditions,
  findDevices,
  findLot,
  findUsedSeal,
  getLotDays,
  getLotStage,
  getNextMidnight,
  getPayment,
  getReadyAt,
  getSeal,
  needsWeightNote,
  sumWeights,
  touchLot,
} from './mock/warehouse';

const rules = { lotSize: settings.lotSize, lotDays: settings.lotDays };

/** Lots that are in an auction or sold are not in it. */
export function getLots(): Promise<Result<LotsList & ServerMoment, AdminError>> {
  return readAsAdmin(({ database, now }) => {
    const rows = database.lots.map((lot) => toRow(database, lot, now));
    const pick = (stage: LotRow['stage']) => rows.filter((row) => row.stage === stage);
    return succeed({
      ...rules,
      ready: pick('ready'),
      sealed: pick('sealed').sort((a, b) => b.lot.localeCompare(a.lot)),
      // The one that is ready first.
      open: pick('open').sort((a, b) => compareTimes(a.readyAt, b.readyAt)),
      ...getMoment(database, now),
    });
  });
}

export function getLot(
  name: string,
): Promise<Result<LotRecord & ServerMoment, AdminError | 'notFound'>> {
  return readAsAdmin(({ database, stamp, now }) => {
    const lot = findLot(database, name);
    if (!lot) return fail('notFound');
    const devices = findDevices(database, name);
    const row = toRow(database, lot, now);
    const paidCount = devices.length - row.unpaid.count;
    return succeed({
      ...row,
      ...rules,
      version: lot.version,
      lastAction: toLastAction(lot, stamp),
      openedAt: lot.openedAt,
      average: paidCount > 0 ? Math.round(row.paid / paidCount) : undefined,
      conditions: countConditions(devices),
      seals: lot.seals.map(toSeal),
      maxDifferencePercent: settings.sealDifferencePercent,
      ...getMoment(database, now),
    });
  });
}

/** The newest first. */
export function getDevicesInLot(
  name: string,
  query: ListQuery,
): Promise<Result<ListPage<LotDeviceRow>, AdminError | 'notFound'>> {
  return readAsAdmin(({ database }) => {
    if (!findLot(database, name)) return fail('notFound');
    const rows = findDevices(database, name)
      .reverse()
      .sort((a, b) => compareTimes(b.received.at, a.received.at))
      .map((device): LotDeviceRow => ({
        tag: device.tag,
        deviceName: device.model,
        condition: device.condition,
        receivedAt: device.received.at,
        weightGrams: device.weightGrams,
        ...getPayment(database, device),
      }));
    return succeed(
      queryList(rows, query, { searchIn: ({ tag, deviceName }) => [tag, deviceName] }),
    );
  });
}

/**
 * Only for a ready lot. From then on nothing in it changes. The backend needs one atomic update
 * that only matches this version, and a unique index on the seal number.
 */
export function sealLot(
  name: string,
  { version, weightGrams, sealNumber, uploadIds, note }: SealInput,
): Promise<Result<undefined, SealError> | Handled | UsedSeal> {
  return changeAsAdmin(({ database, stamp, now }) => {
    const lot = findLot(database, name);
    if (!lot) return fail('notFound');
    if (lot.version !== version) return toHandled(lot);
    if (getLotStage(database, lot, now) !== 'ready') return fail('notReady');
    if (!Number.isInteger(weightGrams) || weightGrams <= 0) return fail('weightInvalid');
    if (!normalizeReference(sealNumber)) return fail('sealMissing');
    const used = findUsedSeal(database, sealNumber);
    if (used) return { ok: false as const, error: 'sealUsed' as const, lot: used.lot };
    const photos = database.uploads
      .filter(({ id, file }) => uploadIds.includes(id) && isPhoto(file))
      .slice(0, settings.sealPhotos);
    if (photos.length === 0) return fail('photoMissing');
    const expectedGrams = sumWeights(findDevices(database, name));
    const written = note?.trim() || undefined;
    if (needsWeightNote(weightGrams, expectedGrams) && !written) return fail('noteMissing');
    lot.seals.push({
      ...stamp,
      number: sealNumber.trim().toUpperCase(),
      weightGrams,
      expectedGrams,
      photos: photos.map(({ file }) => file),
      note: written,
    });
    touchLot(lot, stamp);
    database.uploads = database.uploads.filter((item) => !photos.includes(item));
    return succeed(undefined);
  });
}

/** Not while an auction is planned or live, and not after a sale. The old number stays used. */
export function openSeal(
  name: string,
  { version, reason }: { version: number; reason: string },
): Promise<
  Result<undefined, AdminError | 'notFound' | 'notSealed' | 'inAuction' | 'reasonMissing'> | Handled
> {
  return changeAsAdmin(({ database, stamp, now }) => {
    const lot = findLot(database, name);
    if (!lot) return fail('notFound');
    if (lot.version !== version) return toHandled(lot);
    const seal = getSeal(lot);
    if (!seal) return fail('notSealed');
    if (getLotStage(database, lot, now) !== 'sealed') return fail('inAuction');
    const written = reason.trim();
    if (written.length < settings.reasonLength) return fail('reasonMissing');
    seal.opened = { ...stamp, reason: written };
    touchLot(lot, stamp);
    return succeed(undefined);
  });
}

function toRow(database: Database, lot: StoredLot, now: number): LotRow {
  const devices = findDevices(database, lot.lot);
  const payments = devices.map((device) => getPayment(database, device));
  const sum = (list: typeof payments) => list.reduce((total, { price }) => total + price, 0);
  const unpaid = payments.filter(({ isPaid }) => !isPaid);
  return {
    lot: lot.lot,
    category: lot.category,
    stage: getLotStage(database, lot, now),
    deviceCount: devices.length,
    days: getLotDays(lot, now),
    readyAt: toIso(getReadyAt(lot)),
    weightGrams: getSeal(lot)?.weightGrams ?? sumWeights(devices),
    paid: sum(payments.filter(({ isPaid }) => isPaid)),
    unpaid: { count: unpaid.length, amount: sum(unpaid) },
  };
}

function toSeal({ number, adminName, at, photos, opened, ...seal }: StoredSeal): LotSeal {
  return {
    number,
    by: adminName,
    at,
    weightGrams: seal.weightGrams,
    expectedGrams: seal.expectedGrams,
    photoNames: photos.map(({ name }) => name),
    note: seal.note,
    opened: opened && { by: opened.adminName, at: opened.at, reason: opened.reason },
  };
}

/** The days change at midnight in Pakistan, and a stage also with an auction. */
function getMoment(database: Database, now: number): ServerMoment {
  const changes = database.auctions.flatMap((auction) => getNextChange(auction, now) ?? []);
  return {
    serverTime: toIso(now),
    nextChangeAt: toIso(Math.min(getNextMidnight(now), ...changes)),
  };
}
