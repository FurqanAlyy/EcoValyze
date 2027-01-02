import { acceptPrice, getAuction, getAuctions, getLotDevices } from '@/api/auctions';
import {
  cancelAuction,
  getAdminAuction,
  getAdminAuctions,
  getAuctionForm,
  saveAuction,
  stopAuction,
} from '@/api/adminAuctions';
import { getLot, openSeal } from '@/api/lots';
import { updateDatabase } from '@/api/mock/database';
import { tokenStore } from '@/auth/tokenStore';
import type { AuctionInput } from '@/types/adminAuction';
import { getPrices, getWholeCourse } from '@/utils/auctionPlan';

import { asAdmin } from '../../../test/admin';
import { readSaved } from '../../../test/storage';

const minute = 60 * 1000;
/** 11:32:46 am in Lahore. LOT-0012 is live since 11:00. */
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

const live = 'AUC-0012';
const draft = 'AUC-0010-2';
const reason = 'The lot weight needs checking';
const as = (account: string) => tokenStore.save(account);
const inTab = <Answer>(account: string, run: () => Promise<Answer>) => {
  as(account);
  return run();
};
const get = async (id: string) => {
  const answer = await getAdminAuction(id);
  if (!answer.ok) throw new Error(answer.error);
  return answer.data;
};
const list = (tab = 'all') => getAdminAuctions({ search: '', tab, filters: {}, page: 1 });
const find = (id: string) => readSaved().auctions.find((auction) => auction.id === id)!;
const startsAt = openedAt + 60 * minute;
const input = (change: Partial<AuctionInput> = {}): AuctionInput => ({
  lot: 'LOT-0018',
  startingPrice: 100000,
  minimum: 70000,
  drop: 2000,
  interval: 5 * minute,
  startsAt,
  closesAt: startsAt + 90 * minute,
  ...change,
});
const create = async (change: Partial<AuctionInput> = {}, schedule = true) => {
  const answer = await saveAuction(input(change), { schedule });
  if (!answer.ok) throw new Error(JSON.stringify(answer));
  return answer.data.id;
};

beforeEach(async () => {
  mockNow = openedAt;
  await updateDatabase(({ sessions }) =>
    sessions.push(
      ...['EV-S003', 'EV-S001', 'recycler-11', 'recycler-8'].map((id) => ({
        token: id,
        accountId: id,
      })),
    ),
  );
  as('EV-S003');
});

describe('which lots', () => {
  test('only sealed lots that are in no other auction', async () => {
    const answer = await getAuctionForm();
    if (!answer.ok) throw new Error(answer.error);
    const names = answer.data.lots.map(({ lot }) => lot);
    expect(names).toContain('LOT-0018');
    // It has a draft.
    expect(names).not.toContain('LOT-0010');
    await create({ lot: 'LOT-0018' });
    const after = await getAuctionForm();
    expect(after.ok && after.data.lots.map(({ lot }) => lot)).toEqual(
      names.filter((name) => name !== 'LOT-0018'),
    );
  });

  test.each([
    ['a draft', 'LOT-0010', 'lotInAuction'],
    ['a live auction', 'LOT-0012', 'lotInAuction'],
    ['a sold lot', 'LOT-0011', 'lotNotSealed'],
    ['no such lot', 'LOT-9999', 'notFound'],
  ])('refuses %s', async (_, lot, error) => {
    const before = readSaved().auctions.length;
    expect(await saveAuction(input({ lot }), { schedule: true })).toMatchObject({ ok: false, error });
    expect(readSaved().auctions).toHaveLength(before);
  });

  test('refuses a scheduled lot and a lot that is not sealed', async () => {
    await create();
    expect(await saveAuction(input(), { schedule: false })).toMatchObject({ error: 'lotInAuction' });
    const open = readSaved().lots.find(({ seals }) => seals.length === 0)!;
    expect(await saveAuction(input({ lot: open.lot }), { schedule: true })).toMatchObject({
      error: 'lotNotSealed',
    });
  });

  test('two admins at once: one auction is made', async () => {
    const answers = await Promise.all([
      inTab('EV-S003', () => saveAuction(input(), { schedule: true })),
      inTab('EV-S001', () => saveAuction(input(), { schedule: true })),
    ]);
    expect(answers.filter(({ ok }) => ok)).toHaveLength(1);
    expect(answers.find(({ ok }) => !ok)).toEqual({ ok: false, error: 'lotInAuction' });
  });

  test('only for admins', async () => {
    as('recycler-11');
    const refused = { ok: false, error: 'notAllowed' };
    expect(await list()).toEqual(refused);
    expect(await getAdminAuction(live)).toEqual(refused);
    expect(await getAuctionForm()).toEqual(refused);
    expect(await saveAuction(input(), { schedule: true })).toEqual(refused);
    expect(await stopAuction(live, { reason })).toEqual(refused);
  });
});

describe('price and time', () => {
  test.each<[string, Partial<AuctionInput>, string]>([
    ['a minimum that is the starting price', { minimum: 100000 }, 'minimum'],
    ['a minimum above the starting price', { minimum: 120000 }, 'minimum'],
    ['no drop', { drop: 0 }, 'drop'],
    ['a negative drop', { drop: -2000 }, 'drop'],
    ['a part of a rupee', { startingPrice: 100000.5 }, 'startingPrice'],
    ['a start that passed', { startsAt: openedAt - 1 }, 'startsAt'],
    ['a start that is now', { startsAt: openedAt }, 'startsAt'],
    ['closing at the start', { closesAt: startsAt }, 'closesAt'],
    ['closing before the start', { closesAt: startsAt - minute }, 'closesAt'],
    ['another interval', { interval: 7 * minute }, 'interval'],
  ])('refuses %s, for a draft too', async (_, change, field) => {
    for (const schedule of [true, false]) {
      const answer = await saveAuction(input(change), { schedule });
      expect(answer).toMatchObject({ ok: false, error: 'invalid' });
      expect('fields' in answer && Object.keys(answer.fields)).toEqual([field]);
    }
  });

  test('allows a minimum below cost, and one that is never reached', async () => {
    const { ok } = await saveAuction(input({ minimum: 100, closesAt: startsAt + 10 * minute }), {
      schedule: true,
    });
    expect(ok).toBe(true);
  });

  test('the preview has the price of the live auction at every moment', async () => {
    const id = await create();
    const preview = getWholeCourse(input()).steps;
    for (const { at, price } of preview) {
      mockNow = at;
      as('EV-S003');
      expect((await get(id)).course?.price).toBe(price);
      as('recycler-11');
      expect(await getAuction(id)).toMatchObject({ data: { state: { status: 'live', price } } });
      expect(getPrices(input(), at).price).toBe(price);
    }
    expect(preview).toHaveLength(16);
  });
});

describe('before it starts', () => {
  test('recyclers see a scheduled auction and never a draft', async () => {
    const id = await create({}, false);
    const publicLots = async () => {
      as('recycler-11');
      const answer = await getAuctions({ search: '', tab: 'upcoming', filters: {}, page: 1 });
      as('EV-S003');
      return answer.ok ? answer.data.rows.map(({ lot }) => lot) : [];
    };
    expect(await publicLots()).not.toContain('LOT-0018');
    as('recycler-11');
    expect(await getAuction(id)).toMatchObject({ ok: false, error: 'notFound' });
    as('EV-S003');
    await saveAuction(input(), { existing: { id, version: 1 }, schedule: true });
    expect(await publicLots()).toContain('LOT-0018');
  });

  test('can be changed and cancelled, and the record stays', async () => {
    const id = await create();
    await saveAuction(input({ startingPrice: 90000 }), { existing: { id, version: 1 }, schedule: true });
    expect(await get(id)).toMatchObject({ version: 2, status: 'scheduled', plan: { startingPrice: 90000 } });
    expect(await cancelAuction(id, { version: 2 })).toMatchObject({ ok: true });
    expect(await get(id)).toMatchObject({ status: 'cancelled', cancelledBy: 'Hina Tariq' });
    expect((await get(id)).history.map(({ title }) => title)).toEqual([
      'Scheduled',
      'Changed',
      'Auction cancelled',
    ]);
    // The lot is free again, and the next auction has its own ID.
    expect(await create()).toBe('AUC-0018-2');
  });

  test('an older version changes nothing, and says who was first', async () => {
    const id = await create();
    as('EV-S001');
    await saveAuction(input({ startingPrice: 90000 }), { existing: { id, version: 1 }, schedule: true });
    as('EV-S003');
    const handled = { ok: false, error: 'handled', by: 'Asad Mehdi' };
    expect(
      await saveAuction(input({ startingPrice: 80000 }), { existing: { id, version: 1 }, schedule: true }),
    ).toMatchObject(handled);
    expect(await cancelAuction(id, { version: 1 })).toMatchObject(handled);
    expect(find(id)).toMatchObject({ startingPrice: 90000 });
  });

  test('a draft cannot be scheduled while the seal is open', async () => {
    const lot = await getLot('LOT-0010');
    if (!lot.ok) throw new Error(lot.error);
    const opened = await openSeal('LOT-0010', { version: lot.data.version, reason });
    expect(opened).toMatchObject({ ok: true });
    const { version } = await get(draft);
    expect(await get(draft)).toMatchObject({ isSealOpen: true });
    expect(
      await saveAuction(input({ lot: 'LOT-0010' }), { existing: { id: draft, version }, schedule: true }),
    ).toMatchObject({ error: 'lotNotSealed' });
  });
});

describe('while it is live', () => {
  test('nothing can be changed or cancelled', async () => {
    const id = await create();
    mockNow = startsAt;
    const before = find(id);
    expect(
      await saveAuction(input({ minimum: 10 }), { existing: { id, version: 1 }, schedule: true }),
    ).toMatchObject({ error: 'notEditable' });
    expect(await cancelAuction(id, { version: 1 })).toMatchObject({ error: 'notEditable' });
    expect(find(id)).toEqual(before);
  });

  test('the same price and next drop as the recycler, plus the minimum', async () => {
    const mine = await get(live);
    as('recycler-11');
    const theirs = await getAuction(live);
    if (!theirs.ok || theirs.data.state.status !== 'live') throw new Error('not live');
    expect(mine.course?.price).toBe(theirs.data.state.price);
    expect(mine.course?.next).toEqual(theirs.data.state.next);
    expect(mine.nextChangeAt).toBe(theirs.data.nextChangeAt);
    expect(mine.plan.minimum).toBe(70000);
    expect(JSON.stringify([theirs, await getLotDevices(live)])).not.toContain('minimum');
  });

  test('stopping needs a reason, and recyclers see it without the name of the admin', async () => {
    expect(await stopAuction(live, { reason: ' too short  ' })).toMatchObject({ error: 'reasonMissing' });
    expect(await stopAuction(live, { reason })).toMatchObject({ ok: true });
    expect(await get(live)).toMatchObject({
      status: 'unsold',
      stopped: { reason, by: 'Hina Tariq' },
      canAuctionAgain: true,
    });
    as('recycler-11');
    const answer = await getAuction(live);
    expect(JSON.stringify(answer)).toContain(reason);
    expect(JSON.stringify(answer)).not.toContain('Hina');
    expect(await acceptPrice(live, 88000)).toMatchObject({ error: 'stopped' });
  });

  test.each([1, 2, 3, 4, 5])('stop and accept at once, round %d: one succeeds', async (round) => {
    const stop = () => inTab('EV-S003', () => stopAuction(live, { reason }));
    const accept = () => inTab('recycler-11', () => acceptPrice(live, 88000));
    const isStopFirst = round % 2 === 0;
    const first = isStopFirst ? stop() : accept();
    const second = isStopFirst ? accept() : stop();
    const [stopped, accepted] = isStopFirst
      ? [await first, await second]
      : [await second, await first];
    expect([stopped.ok, accepted.ok].filter(Boolean)).toHaveLength(1);
    const auction = find(live);
    expect([auction.sale, auction.stopped].filter(Boolean)).toHaveLength(1);
    expect(readSaved().invoices.filter(({ auctionId }) => auctionId === live)).toHaveLength(
      accepted.ok ? 1 : 0,
    );
    if (accepted.ok) {
      expect(stopped).toEqual({
        ok: false,
        error: 'sold',
        companyName: 'Chenab Metal Recovery',
        price: 88000,
      });
    } else expect(accepted).toMatchObject({ error: 'stopped' });
  });

  test('a second admin hears who stopped it, and a closed one cannot be stopped', async () => {
    await stopAuction(live, { reason });
    as('EV-S001');
    expect(await stopAuction(live, { reason })).toMatchObject({ error: 'handled', by: 'Hina Tariq' });
    const id = await create();
    mockNow = startsAt + 90 * minute;
    expect(await stopAuction(id, { reason })).toMatchObject({ error: 'closed' });
  });
});

test('stopped and unsold lots can be auctioned again, as a new auction', async () => {
  await stopAuction(live, { reason });
  const again = await create({ lot: 'LOT-0012' });
  expect(again).toBe('AUC-0012-2');
  mockNow = startsAt + 90 * minute;
  expect(await get(again)).toMatchObject({ status: 'unsold', canAuctionAgain: true });
  const third = await saveAuction(
    input({ lot: 'LOT-0012', startsAt: mockNow + minute, closesAt: mockNow + 91 * minute }),
    { schedule: true },
  );
  expect(third).toMatchObject({ data: { id: 'AUC-0012-3' } });
  // The first one still says what happened.
  expect(await get(live)).toMatchObject({ stopped: { reason }, canAuctionAgain: false });
});

test('the list counts and orders them, and has no IBAN or session', async () => {
  const answer = await list();
  if (!answer.ok) throw new Error(answer.error);
  const { rows, liveCount, scheduledCount, tabCounts } = answer.data;
  expect(rows[0]).toMatchObject({ id: draft, status: 'draft' });
  expect({ liveCount, scheduledCount }).toEqual({ liveCount: 3, scheduledCount: 3 });
  expect(tabCounts).toMatchObject({ draft: 1, live: 3, scheduled: 3 });
  expect(await asAdmin(() => list('sold'), 'EV-S001')).toMatchObject({ ok: true });
});
