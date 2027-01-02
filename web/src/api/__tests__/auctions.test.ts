import { acceptPrice, getAuction, getAuctions, getLotDevices } from '@/api/auctions';
import {
  closeNow,
  jumpToNextDrop,
  letOtherCompanyWin,
  setApprovalExpired,
  startSampleAuctions,
} from '@/api/dev/demoAuctions';
import { getMyCompany } from '@/api/company';
import { updateDatabase } from '@/api/mock/database';
import { tokenStore } from '@/auth/tokenStore';
import type { ListQuery } from '@/types/list';
import { getPrices } from '@/utils/auctionPlan';

import { stopAuction } from '../../../test/admin';
import { setPaymentOverdue } from '../../../test/payments';
import { readSaved } from '../../../test/storage';

const minute = 60 * 1000;
/** 11:32:46 am in Lahore, as in the designs. The live auctions started at 11:00. */
const openedAt = new Date('2027-01-02T06:32:46Z').getTime();
let mockNow = openedAt;

jest.mock('@/api/mock/clock', () => ({
  clockReady: Promise.resolve(),
  getServerTime: () => mockNow,
}));
jest.mock('@/api/mock/server', () => ({
  ...jest.requireActual<object>('@/api/mock/server'),
  mockDelay: () => Promise.resolve(),
}));

const lot = 'LOT-0012';
const start = new Date('2027-01-02T06:00:00Z').getTime();
const chenab = 'recycler-11';
const indus = 'recycler-8';

const logInAs = async (accountId: string) => {
  await updateDatabase(({ sessions }) => sessions.push({ token: accountId, accountId }));
  tokenStore.save(accountId);
};
const getState = async (id = lot) => {
  const result = await getAuction(id);
  if (!result.ok) throw new Error(result.error);
  return result.data.state;
};
const find = (id = lot) => readSaved().auctions.find((auction) => auction.lot === id)!;
const ask = (query: Partial<ListQuery>) =>
  getAuctions({ search: '', tab: 'live', filters: {}, page: 1, ...query });

beforeEach(async () => {
  mockNow = openedAt;
  await logInAs(chenab);
});

describe('price', () => {
  test('matches the design after 32 minutes', async () => {
    expect(await getState()).toMatchObject({
      status: 'live',
      price: 88000,
      next: { price: 86000, at: '2027-01-02T06:35:00.000Z' },
    });
  });

  test('is right at every step, to the millisecond', () => {
    const auction = find();
    for (let drops = 1; drops <= 15; drops += 1) {
      const at = start + drops * 5 * minute;
      expect(getPrices(auction, at - 1).price).toBe(100000 - (drops - 1) * 2000);
      expect(getPrices(auction, at).price).toBe(100000 - drops * 2000);
    }
  });

  test('stops at the minimum', async () => {
    mockNow = start + 80 * minute;
    expect(await getState()).toMatchObject({ status: 'live', price: 70000, next: undefined });
    mockNow = start + 89 * minute;
    expect(await getState()).toMatchObject({ price: 70000 });
  });

  test('a last drop that is larger than what is left ends exactly at the minimum', () => {
    const auction = find('LOT-0016');
    const at = (drops: number) => getPrices(auction, auction.startsAt + drops * auction.interval);
    expect(at(11)).toMatchObject({ price: 106000, next: undefined });
    expect(getPrices({ ...auction, closesAt: Infinity }, auction.startsAt + 12 * auction.interval).price).toBe(104000);
    expect(getPrices({ ...auction, closesAt: Infinity }, auction.startsAt + 99 * auction.interval).price).toBe(104000);
  });

  test('is open until the exact closing time', async () => {
    mockNow = start + 90 * minute - 1;
    expect((await getState()).status).toBe('live');
    mockNow = start + 90 * minute;
    expect(await getState()).toEqual({
      status: 'notSold',
      endedAt: new Date(start + 90 * minute).toISOString(),
    });
    expect(await acceptPrice(lot, 70000)).toEqual({ ok: false, error: 'closed' });
  });

  test('starts at the exact moment', async () => {
    const { startsAt } = find('LOT-0015');
    mockNow = startsAt - 1;
    expect((await getState('LOT-0015')).status).toBe('upcoming');
    expect(await acceptPrice('LOT-0015', 102000)).toEqual({ ok: false, error: 'notStarted' });
    mockNow = startsAt;
    expect(await getState('LOT-0015')).toMatchObject({ status: 'live', price: 102000 });
  });
});

describe('accepting', () => {
  test('creates one sale, one invoice and one purchase', async () => {
    expect(await acceptPrice(lot, 88000)).toEqual({ ok: true, data: { status: 'won', price: 88000 } });
    const { invoices, purchases } = readSaved();
    expect(invoices.filter((invoice) => invoice.lot === lot)).toEqual([
      expect.objectContaining({
        id: 'INV-0012',
        companyId: 'REC-0011',
        amount: 88000,
        payments: [],
        dueAt: new Date('2027-01-04T12:00:00Z').getTime(),
      }),
    ]);
    expect(purchases.filter((purchase) => purchase.lot === lot)).toHaveLength(1);
    expect(await getState()).toMatchObject({ status: 'won', payment: { reference: lot } });
  });

  test('accepts nothing when the price dropped, and returns the new price', async () => {
    mockNow = start + 35 * minute;
    expect(await acceptPrice(lot, 88000)).toEqual({
      ok: true,
      data: { status: 'priceChanged', price: 86000 },
    });
    expect(find().sale).toBeUndefined();
  });

  test.each([86000, 90000, 1, NaN])('never sells for another price, such as %d', async (price) => {
    expect(await acceptPrice(lot, price)).toMatchObject({ data: { status: 'priceChanged' } });
    expect(find().sale).toBeUndefined();
  });

  test('two companies at once: only one wins', async () => {
    await logInAs(indus);
    const second = acceptPrice(lot, 88000);
    tokenStore.save(chenab);
    const first = acceptPrice(lot, 88000);
    const answers = await Promise.all([second, first]);
    expect(answers.filter(({ ok }) => ok)).toHaveLength(1);
    expect(answers).toContainEqual({ ok: false, error: 'sold' });
    const { invoices, purchases } = readSaved();
    expect(invoices.filter((invoice) => invoice.lot === lot)).toHaveLength(1);
    expect(purchases.filter((purchase) => purchase.lot === lot)).toHaveLength(1);
  });

  test('sending it again returns the same sale, also after the price dropped', async () => {
    await Promise.all([acceptPrice(lot, 88000), acceptPrice(lot, 88000)]);
    mockNow += 20 * minute;
    expect(await acceptPrice(lot, 88000)).toEqual({ ok: true, data: { status: 'won', price: 88000 } });
    expect(readSaved().invoices.filter((invoice) => invoice.lot === lot)).toHaveLength(1);
  });
});

describe('refusals', () => {
  test.each([
    ['sold', () => letOtherCompanyWin(lot), 'sold'],
    ['stopped', () => stopAuction(lot, 'The weight needs checking.'), 'stopped'],
    ['closed', () => closeNow(lot), 'closed'],
    ['expired approval', () => setApprovalExpired('REC-0011', true), 'approvalExpired'],
    ['overdue payment', () => setPaymentOverdue('REC-0011', true), 'paymentOverdue'],
    ['pending company', () => logInAs('recycler-19'), 'pending'],
    ['rejected company', () => logInAs('recycler-16'), 'rejected'],
    ['admin', () => logInAs('admin-1'), 'notAllowed'],
    ['no session', () => Promise.resolve(tokenStore.clear()), 'notAllowed'],
  ])('%s', async (_name, prepare, error) => {
    await prepare();
    expect(await acceptPrice(lot, 88000)).toEqual({ ok: false, error });
    expect(readSaved().invoices.some((invoice) => invoice.lot === lot && invoice.companyId === 'REC-0011')).toBe(false);
  });

  test('an unknown lot', async () => {
    expect(await acceptPrice('LOT-9999', 1)).toEqual({ ok: false, error: 'notFound' });
  });

  test('an approval is valid on its last day, and an invoice until its exact due time', async () => {
    await acceptPrice(lot, 88000);
    const blockedBy = async () => {
      const result = await getMyCompany();
      return result.ok ? result.data.blockedBy : result.error;
    };
    const { dueAt } = readSaved().invoices.find((invoice) => invoice.lot === lot)!;
    mockNow = dueAt - 1;
    expect(await blockedBy()).toBeUndefined();
    mockNow = dueAt;
    expect(await blockedBy()).toBe('paymentOverdue');
    await setPaymentOverdue('REC-0011', false);
    mockNow = new Date('2027-01-18T18:59:59Z').getTime();
    expect(await blockedBy()).toBeUndefined();
    mockNow = new Date('2027-01-18T19:00:00Z').getTime();
    expect(await blockedBy()).toBe('approvalExpired');
  });
});

describe('what a recycler receives', () => {
  /** Every key and value, at any depth. */
  const flatten = (value: unknown): unknown[] =>
    value !== null && typeof value === 'object'
      ? Object.entries(value).flatMap(([key, item]) => [key, ...flatten(item)])
      : [value];

  test('never has the minimum price, in any state', async () => {
    await stopAuction('LOT-0013', 'The weight needs checking.');
    await closeNow('LOT-0014');
    for (const accountId of [chenab, indus, 'recycler-19']) {
      await logInAs(accountId);
      const { auctions } = readSaved();
      const answers = [
        await ask({ tab: 'live' }),
        await ask({ tab: 'upcoming' }),
        await ask({ tab: 'closed' }),
        await acceptPrice(lot, 1),
        await acceptPrice('LOT-0013', 1),
      ];
      for (const auction of auctions) {
        const own = flatten([await getAuction(auction.id), await getLotDevices(auction.id)]);
        // No sample price has reached its minimum, so the number cannot be there for another reason.
        expect(own).not.toContain(auction.minimum);
        expect(own.join(' ')).not.toMatch(/minimum|interval/i);
      }
      const values = flatten(answers);
      auctions.forEach(({ minimum }) => expect(values).not.toContain(minimum));
      expect(values.join(' ')).not.toMatch(/minimum/i);
    }
  });

  test('an unsold lot does not show its last price', async () => {
    mockNow = start + 90 * minute;
    expect(flatten(await getAuction(lot))).not.toContain(70000);
    const closed = await ask({ tab: 'closed', search: lot });
    expect(closed).toMatchObject({ data: { rows: [{ result: 'notSold' }] } });
    expect(flatten(closed)).not.toContain(70000);
  });

  test('never names the other company or a customer', async () => {
    const answers = JSON.stringify([await ask({ tab: 'closed' }), await getAuction('LOT-0011')]);
    expect(answers).toContain('otherCompany');
    expect(answers).not.toMatch(/Indus|REC-/);
    const devices = await getLotDevices(lot);
    if (!devices.ok) throw new Error();
    expect(devices.data).toHaveLength(50);
    expect(new Set(devices.data.map(({ reference }) => reference)).size).toBe(50);
    devices.data.forEach((device) =>
      expect(Object.keys(device).sort()).toEqual(['condition', 'model', 'reference']),
    );
  });
});

describe('list', () => {
  test('has the lots of the designs, in their order', async () => {
    const lots = async (tab: string) => {
      const result = await ask({ tab });
      return result.ok ? result.data.rows.map((row) => Number(row.lot.slice(4))) : [];
    };
    expect(await lots('live')).toEqual([12, 13, 14]);
    expect(await lots('upcoming')).toEqual([15, 16, 17]);
    expect(await lots('closed')).toEqual([11, 10, 9, 8, 7, 6, 4, 2]);
  });

  test('results depend on who asks', async () => {
    const results = async () => {
      const result = await ask({ tab: 'closed' });
      return result.ok ? result.data.rows.map((row) => 'result' in row && row.result) : [];
    };
    const mine = 'boughtByYou';
    const other = 'otherCompany';
    expect(await results()).toEqual([other, 'notSold', mine, mine, other, mine, mine, mine]);
    await logInAs(indus);
    expect(await results()).toEqual([mine, 'notSold', other, other, mine, other, other, other]);
  });

  test('says when to ask again: the next drop of any auction', async () => {
    expect(await ask({})).toMatchObject({ data: { nextChangeAt: '2027-01-02T06:35:00.000Z' } });
  });

  test('no auction starts by itself, and one button starts the three samples again', async () => {
    await acceptPrice(lot, 88000);
    mockNow += 7 * 24 * 60 * minute;
    const { length } = readSaved().auctions;
    expect(await ask({})).toMatchObject({ ok: true, data: { total: 0 } });
    expect(readSaved().auctions).toHaveLength(length);
    await startSampleAuctions();
    expect(await ask({})).toMatchObject({ ok: true, data: { total: 3 } });
    expect(readSaved().invoices.some((invoice) => invoice.lot === lot)).toBe(false);
  });
});

test('jump to the next drop moves the whole auction', async () => {
  await jumpToNextDrop(lot);
  expect(await getState()).toMatchObject({ price: 86000 });
  expect(find().closesAt - find().startsAt).toBe(90 * minute);
});
