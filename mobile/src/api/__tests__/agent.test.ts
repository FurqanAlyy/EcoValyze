import { tokenStore } from '@/auth/tokenStore';

import {
  getAgentPickup,
  getAgentProfile,
  getRoute,
  getToday,
  saveVisitAddress,
  startVerification,
} from '../agent';
import { findById, resetMockAccounts } from '../mock/accounts';
import { setNextAgent } from '../mock/options';
import { resetMockPickups } from '../mock/pickups';
import { orderVisits } from '../mock/route';
import { findSubmission, resetMockSubmissions, saveSubmission } from '../mock/submissions';
import { cancelPickup, changePickup, getPickupDetails } from '../pickups';
import { getSubmission } from '../submissions';

const visit = (number: number) => `mock-submission-2050${number}`;
const notFound = { ok: false, error: 'notFound' };
const logInAs = (name: string) => tokenStore.save(`mock-session:mock-${name}`);
async function unwrap<T>(result: Promise<{ ok: true; data: T } | { ok: false; error: string }>) {
  const value = await result;
  if (!value.ok) throw new Error(value.error);
  return value.data;
}
function read(number: number) {
  const submission = findSubmission(`mock-visit-${number}`, visit(number), new Date());
  if (!submission?.pickup) throw new Error('Not found');
  return { submission, pickup: submission.pickup };
}
const areas = async () => (await unwrap(getToday())).stops.map(({ area }) => area);

beforeEach(async () => {
  jest.useFakeTimers({
    // Monday, 10 am in Pakistan.
    now: new Date('2027-01-04T05:00:00Z'),
    doNotFake: ['setTimeout', 'clearTimeout', 'setImmediate', 'nextTick'],
  });
  resetMockAccounts();
  resetMockSubmissions();
  resetMockPickups();
  setNextAgent('works');
  await logInAs('agent');
});
afterEach(() => jest.useRealTimers());

describe('whose pickups', () => {
  test('an agent sees only what is assigned to them', async () => {
    const mine = (await unwrap(getToday())).stops.map(({ id }) => id);
    expect(mine).toEqual([1, 2, 3, 4, 5, 6].map(visit));
    await logInAs('agent-2');
    const theirs = (await unwrap(getToday())).stops.map(({ id }) => id);
    expect(theirs.length).toBeGreaterThan(0);
    expect(theirs.filter((id) => mine.includes(id))).toEqual([]);
    expect(await getAgentPickup(visit(3))).toEqual(notFound);
    expect(await startVerification(visit(3))).toEqual(notFound);
    expect(await saveVisitAddress(visit(5), { address: 'House 1', area: 'DHA' })).toEqual(notFound);
    expect(read(3).pickup.verificationStartedAt).toBeUndefined();
  });

  test('the day is today in Pakistan, on any date', async () => {
    jest.setSystemTime(new Date('2028-03-09T20:00:00Z'));
    const day = await unwrap(getToday());
    expect(day.date).toBe('2028-03-10');
    expect(day.stops).toHaveLength(6);
  });

  test('a customer, or no one, cannot use the agent API', async () => {
    const refused = { ok: false, error: 'invalidSession' };
    await logInAs('visit-3');
    expect(await getToday()).toEqual(refused);
    expect(await getAgentPickup(visit(3))).toEqual(refused);
    expect(await startVerification(visit(3))).toEqual(refused);
    await tokenStore.clear();
    expect(await getToday()).toEqual(refused);
  });

  test('a pickup on another day is not on the list and cannot be started', async () => {
    const { submission, pickup } = read(3);
    saveSubmission({ ...submission, pickup: { ...pickup, date: '2027-01-05' } });
    expect((await unwrap(getToday())).stops).toHaveLength(5);
    expect(await startVerification(visit(3))).toEqual(notFound);
  });
});

test('never sends the email, bank details, saved addresses or other submissions', async () => {
  const customer = findById('mock-visit-3');
  const replies = JSON.stringify([
    await unwrap(getToday()),
    await unwrap(getRoute()),
    await unwrap(getAgentPickup(visit(3))),
    await unwrap(startVerification(visit(3))),
    await unwrap(getAgentProfile()),
  ]);
  expect(customer?.email).toBe('nadia@example.com');
  expect(replies).not.toMatch(/@example|3316|Meezan|iban|bank|Consumer1|mock-visit|EV-20/i);
  const pickup = await unwrap(getAgentPickup(visit(3)));
  expect(Object.keys(pickup).sort()).toEqual(
    ['agreedOffer', 'canReportNotAvailable', 'canStart', 'condition', 'date', 'photos', 'stop', 'storage', 'totalCount'],
  );
  expect(pickup).toMatchObject({
    agreedOffer: 1250,
    stop: { customerName: 'Nadia Rehman', phone: '03130000000', address: 'House 42, Block G' },
    condition: [
      { label: 'Powers on', value: 'Yes' },
      { label: 'Cracked screen', value: 'Lower left corner' },
      { label: 'Light scratches', value: 'Frame, right side' },
      { label: 'Back cover', value: 'No damage' },
    ],
  });
});

describe('the route', () => {
  test('follows the design, and leaves out the stop without a location', async () => {
    const day = await unwrap(getRoute());
    expect(day.stops.map(({ number, area, status }) => [number, area, status])).toEqual([
      [1, 'Model Town', 'collected'],
      [2, 'Garden Town', 'collected'],
      [3, 'Johar Town', 'next'],
      [4, 'Wapda Town', 'scheduled'],
      [5, 'Township', 'locationMissing'],
      [6, 'Gulberg', 'scheduled'],
    ]);
    expect(day).toMatchObject({ collectedCount: 2, totalCount: 6, notIncluded: [5] });
    expect(day.stops[4]).toMatchObject({ location: null, leg: null });
    expect(day.stops[5].leg?.after).toBe(4);
    const sum = day.stops.reduce((total, { leg }) => total + (leg?.kilometres ?? 0), 0);
    expect(day.totalKilometres).toBeCloseTo(sum, 5);
  });

  test('an earlier window comes first, even when it is further away', () => {
    const make = (timeWindow: '11 am–1 pm' | '2–4 pm', latitude: number | null) => {
      const { submission, pickup } = read(3);
      const customer = findById('mock-visit-3');
      if (!customer) throw new Error('Not found');
      const location = latitude === null ? undefined : { latitude, longitude: 74.337 };
      return { customer, submission, pickup: { ...pickup, timeWindow, location } };
    };
    const late = make('2–4 pm', 31.475);
    const missing = make('11 am–1 pm', null);
    const far = make('11 am–1 pm', 31.6);
    const near = make('11 am–1 pm', 31.5);
    expect(orderVisits([late, missing, far, near])).toEqual([near, far, missing, late]);
  });
});

describe('a missing location', () => {
  const input = { address: 'House 9, Block B', area: 'Township' } as const;

  test('an address with a house number joins the route', async () => {
    const before = await unwrap(getRoute());
    const saved = await unwrap(saveVisitAddress(visit(5), input));
    expect(saved.stop).toMatchObject({ address: 'House 9, Block B', status: 'scheduled' });
    const after = await unwrap(getRoute());
    expect(after.notIncluded).toEqual([]);
    expect(after.stops.find(({ id }) => id === visit(5))?.leg).not.toBeNull();
    expect(after.totalKilometres).not.toBe(before.totalKilometres);
  });

  test('it changes this pickup only, and the customer sees it', async () => {
    const saved = JSON.stringify(findById('mock-visit-5')?.addresses);
    await unwrap(saveVisitAddress(visit(5), input));
    expect(JSON.stringify(findById('mock-visit-5')?.addresses)).toBe(saved);
    await logInAs('visit-5');
    expect((await unwrap(getSubmission(visit(5)))).pickup?.address).toBe('House 9, Block B');
    expect((await unwrap(getPickupDetails(visit(5)))).contact.address).toBe('House 42, Block G');
  });

  test('refuses an address without a number, another city and a known location', async () => {
    const invalid = { ok: false, error: 'invalidDetails' };
    expect(await saveVisitAddress(visit(5), { ...input, address: 'near the park' })).toEqual(invalid);
    expect(await saveVisitAddress(visit(5), { ...input, area: 'Karachi' as 'DHA' })).toEqual(invalid);
    expect(await saveVisitAddress(visit(3), input)).toEqual({ ok: false, error: 'notAllowed' });
  });
});

describe('a customer who cancels', () => {
  beforeEach(async () => {
    await logInAs('visit-3');
    await unwrap(cancelPickup(visit(3)));
    await logInAs('agent');
  });

  test('the stop goes last, without a number, phone or address', async () => {
    const day = await unwrap(getToday());
    expect(day).toMatchObject({ collectedCount: 2, totalCount: 5, notIncluded: [4] });
    expect(day.stops[5]).toMatchObject({
      id: visit(3),
      status: 'cancelled',
      number: null,
      leg: null,
      phone: null,
      address: null,
      location: null,
    });
    expect(day.stops.find(({ isNext }) => isNext)?.area).toBe('Wapda Town');
    expect((await unwrap(getAgentProfile())).leftCount).toBe(3);
  });

  test('it cannot be started, and its photos are no longer sent', async () => {
    expect(await startVerification(visit(3))).toEqual({ ok: false, error: 'notAllowed' });
    expect(await unwrap(getAgentPickup(visit(3)))).toMatchObject({
      canStart: false,
      photos: [],
      condition: [],
      agreedOffer: null,
    });
  });
});

describe('starting', () => {
  test('locks the customer out of changing and cancelling', async () => {
    expect((await unwrap(getAgentPickup(visit(3)))).canStart).toBe(true);
    const started = await unwrap(startVerification(visit(3)));
    expect(started).toMatchObject({ canStart: false, stop: { status: 'inProgress' } });
    await logInAs('visit-3');
    const alreadyStarted = { ok: false, error: 'alreadyStarted' };
    expect(await cancelPickup(visit(3))).toEqual(alreadyStarted);
    const { address, area, phone } = read(3).pickup;
    const request = { address, area, phone, date: '2027-01-08', timeWindow: '5–7 pm' } as const;
    expect(await changePickup(visit(3), request)).toEqual(alreadyStarted);
  });

  test('works once, and keeps the first time', async () => {
    await unwrap(startVerification(visit(3)));
    const first = read(3).pickup.verificationStartedAt;
    jest.setSystemTime(new Date('2027-01-04T06:00:00Z'));
    expect(await startVerification(visit(3))).toEqual({ ok: false, error: 'alreadyStarted' });
    expect(read(3).pickup.verificationStartedAt).toBe(first);
  });

  test('a started visit is the next one, even out of order', async () => {
    await unwrap(startVerification(visit(6)));
    const next = (await unwrap(getToday())).stops.find(({ isNext }) => isNext);
    expect(next).toMatchObject({ id: visit(6), status: 'inProgress' });
  });
});

test('a customer who moves the pickup leaves the list', async () => {
  await logInAs('visit-3');
  const { address, area, phone } = read(3).pickup;
  await unwrap(
    changePickup(visit(3), { address, area, phone, date: '2027-01-08', timeWindow: '5–7 pm' }),
  );
  await logInAs('agent');
  expect(await areas()).not.toContain('Johar Town');
});

test('the profile adds up the devices collected today', async () => {
  expect(await unwrap(getAgentProfile())).toEqual({
    fullName: 'Bilal Ahmed',
    agentCode: 'EV-A118',
    phone: '03010000000',
    date: '2027-01-04',
    collectedValue: 5650,
    collectedCount: 2,
    leftCount: 4,
  });
});
