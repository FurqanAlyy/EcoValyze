// Development only. Fills lots and moves them in time, to try the warehouse pages by hand.
import { createLiveAuction } from '@/api/mock/auctions';
import { getServerTime } from '@/api/mock/clock';
import { updateDatabase, type Database } from '@/api/mock/database';
import { getDay } from '@/api/mock/dates';
import { addSampleDevice } from '@/api/mock/seedWarehouse';
import { settings } from '@/api/mock/settings';
import {
  findDevices,
  findLot,
  getLotStage,
  getSeal,
  toTag,
} from '@/api/mock/warehouse';
import { deviceConditions } from '@/types/auction';
import type { DeviceCategory } from '@/types/submission';
import { startOfPakistanDay } from '@/utils/pakistanTime';

const day = 24 * 60 * 60 * 1000;

const samples: Record<DeviceCategory, { model: string; weightGrams: number; price: number }> = {
  smartphone: { model: 'Samsung Galaxy A12', weightGrams: 200, price: 1230 },
  laptop: { model: 'Dell Latitude 5400', weightGrams: 1780, price: 4600 },
  tablet: { model: 'Lenovo Tab M10', weightGrams: 460, price: 1900 },
};

export type DemoWarehouse = ReturnType<typeof getDemoWarehouse>;

export function getDemoWarehouse(database: Database) {
  const now = getServerTime();
  return {
    lots: database.lots
      .filter((lot) => !getSeal(lot))
      .map((lot) => ({
        lot: lot.lot,
        category: lot.category,
        count: findDevices(database, lot.lot).length,
      })),
    /** One that is sealed, and was never sold. */
    forAuction: database.lots.findLast(
      (lot) =>
        getLotStage(database, lot, now) === 'sealed' &&
        database.invoices.every((invoice) => invoice.lot !== lot.lot),
    )?.lot,
  };
}

/** Adds devices until there are that many. It never removes one. */
export function fillLot(name: string, count: number): Promise<void> {
  return updateDatabase((database) => {
    const lot = findLot(database, name);
    if (!lot || getSeal(lot)) return;
    const { model, weightGrams, price } = samples[lot.category];
    const today = getDay(new Date(getServerTime()), -1);
    for (let index = findDevices(database, name).length; index < Math.min(count, settings.lotSize); index += 1) {
      const number = database.nextTag;
      addSampleDevice(database, {
        tag: toTag(number),
        // Beside the references of the samples, and never one of a submission.
        reference: `EV-${30_000 + number}`,
        lot: name,
        model,
        condition: deviceConditions[index % 3] ?? 'damaged',
        weightGrams,
        price,
        day: today,
        agent: 'Bilal Ahmed',
      });
      database.nextTag += 1;
    }
  });
}

/** As if it was opened that many days ago. */
export function setLotDay(name: string, days: number): Promise<void> {
  return updateDatabase((database) => {
    const lot = findLot(database, name);
    if (!lot || getSeal(lot)) return;
    const today = startOfPakistanDay(new Date(getServerTime())).getTime();
    lot.openedAt = new Date(today - days * day + 12 * 60 * 60 * 1000).toISOString();
  });
}

/** What "Create auction" will do later, with sample prices. It is live at once. */
export function startAuction(name: string): Promise<void> {
  return updateDatabase((database) => {
    const now = getServerTime();
    const lot = findLot(database, name);
    const seal = lot && getSeal(lot);
    if (!lot || !seal || getLotStage(database, lot, now) !== 'sealed') return;
    const sample = lot.category === 'laptop' ? 'laptops20A' : 'phones50A';
    const auction = { ...createLiveAuction(sample, { lot: name, seal: seal.number }, now), demo: undefined };
    database.auctions = [...database.auctions.filter((item) => item.lot !== name), auction];
  });
}
