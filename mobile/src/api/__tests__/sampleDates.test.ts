// The demo must work on any day, so the main sample data runs on three different dates.
import { tokenStore } from '@/auth/tokenStore';
import type { Submission } from '@/types/submission';
import { formatWeekday, startOfPakistanDay, toIsoDate } from '@/utils/pakistanTime';

import { getAgentPickup, getAgentProfile, getRoute, getToday, startVerification } from '../agent';
import { getAccounts, resetMockAccounts } from '../mock/accounts';
import { setNextAgent } from '../mock/options';
import { resetMockPickups } from '../mock/pickups';
import { resetMockSubmissions } from '../mock/submissions';
import { getNotifications, getUnreadCount, openNotification } from '../notifications';
import { acceptOffer, answerRevisedOffer } from '../offers';
import { cancelPickup, confirmPickup, getPickupDetails } from '../pickups';
import { getSubmission, getSubmissions } from '../submissions';

const dates = [
  ['a Sunday just after midnight, in a new year', '2028-01-02T00:00:30+05:00', '2028-01-02'],
  ['the last evening of a year', '2027-12-31T23:30:00+05:00', '2027-12-31'],
  ['a leap day, before the time of the design', '2028-02-29T11:35:00+05:00', '2028-02-29'],
] as const;

const galaxyId = 'mock-submission-20418';
const nadiaId = 'mock-submission-20503';
const logInAs = (name: string) => tokenStore.save(`mock-session:mock-${name}`);
async function unwrap<T>(result: Promise<{ ok: true; data: T } | { ok: false; error: string }>) {
  const value = await result;
  if (!value.ok) throw new Error(value.error);
  return value.data;
}
const toTime = (value: string) => new Date(value).getTime();
/** How many days ago it was in Pakistan. */
const daysAgo = (value: string) =>
  Math.round(
    (startOfPakistanDay(new Date()).getTime() - startOfPakistanDay(new Date(value)).getTime()) /
      (24 * 60 * 60 * 1000),
  );
const isSunday = (date: string) => new Date(date).getUTCDay() === 0;

/** Every moment of a submission that has already happened, in the order it must have. */
function getMoments({ offer, pickup, revisedOffer, statusHistory, payment }: Submission) {
  const findTime = (status: Submission['status']) =>
    statusHistory.find((step) => step.status === status)?.at;
  return [
    findTime('submitted'),
    findTime('underReview'),
    offer?.createdAt,
    offer?.acceptedAt,
    findTime('pickupScheduled'),
    findTime('cancelled'),
    pickup?.verificationStartedAt,
    revisedOffer?.sentAt,
    revisedOffer?.answeredAt,
    findTime('deviceVerified'),
    payment?.paidAt,
  ].filter((value) => value !== undefined);
}

function startAt(now: string) {
  jest.useFakeTimers({
    now: new Date(now),
    doNotFake: ['setTimeout', 'clearTimeout', 'setImmediate', 'nextTick'],
  });
}
beforeEach(() => {
  resetMockAccounts();
  resetMockSubmissions();
  resetMockPickups();
  setNextAgent('works');
});
afterEach(() => jest.useRealTimers());

describe.each(dates)('on %s', (_name, now, today) => {
  beforeEach(() => startAt(now));

  test('every sample of every account happened in order, and nothing in the future', async () => {
    let count = 0;
    for (const { id, role } of getAccounts()) {
      if (role !== 'consumer' || id === 'mock-homeerror') continue;
      await tokenStore.save(`mock-session:${id}`);
      for (const submission of await unwrap(getSubmissions())) {
        count += 1;
        const moments = getMoments(submission).map(toTime);
        expect([submission.reference, moments]).toEqual([
          submission.reference,
          [...moments].sort((a, b) => a - b),
        ]);
        expect(Math.max(...moments, toTime(submission.updatedAt))).toBeLessThanOrEqual(Date.now());
        const { offer, pickup, payment } = submission;
        if (offer) {
          expect(toTime(offer.expiresAt) - toTime(offer.createdAt)).toBe(48 * 60 * 60 * 1000);
          expect(toTime(offer.ratesUpdatedAt)).toBeLessThanOrEqual(toTime(offer.createdAt));
        }
        if (pickup && pickup.date !== today) expect(isSunday(pickup.date)).toBe(false);
        // The agent checks the device on the day of the pickup.
        if (pickup?.verificationStartedAt) {
          expect(toIsoDate(new Date(pickup.verificationStartedAt))).toBe(pickup.date);
        }
        if (payment) expect(toIsoDate(new Date(payment.paidAt))).toBe(pickup?.date);
      }
      const { items } = await unwrap(getNotifications());
      for (const { at } of items) expect(toTime(at)).toBeLessThanOrEqual(Date.now());
    }
    expect(count).toBeGreaterThan(25);
  });

  test('the Galaxy A12 waits for an answer today, with its history and notifications', async () => {
    await logInAs('consumer');
    const galaxy = await unwrap(getSubmission(galaxyId));
    expect(galaxy.pickup?.date).toBe(today);
    expect(daysAgo(galaxy.createdAt)).toBe(3);
    expect(galaxy.statusHistory.map(({ at }) => daysAgo(at))).toEqual([3, 3, 3]);
    expect(daysAgo(galaxy.offer?.acceptedAt ?? '')).toBe(3);
    expect(daysAgo(galaxy.revisedOffer?.sentAt ?? '')).toBe(0);

    const list = await unwrap(getNotifications());
    expect(list.today).toBe(today);
    expect(list.items[0]).toMatchObject({ title: 'Revised offer: PKR 1,050', read: false });
    expect(daysAgo(list.items[0].at)).toBe(0);
    expect(await unwrap(getUnreadCount())).toBe(1);
    const scheduled = list.items.find(
      ({ submissionId, title }) => submissionId === galaxyId && title === 'Pickup scheduled',
    );
    expect(scheduled?.text).toContain(`on ${formatWeekday(today)}, 11 am to 1 pm`);
    expect(daysAgo(scheduled?.at ?? '')).toBe(3);

    const approve = { decision: 'approved' } as const;
    const answered = await unwrap(answerRevisedOffer(galaxyId, 'mock-revised-20418', approve));
    expect(answered.revisedOffer?.decision).toBe('approved');
  });

  test('both agents have their pickups, and can start one', async () => {
    await logInAs('agent');
    const day = await unwrap(getToday());
    expect(day).toMatchObject({ date: today, collectedCount: 2, totalCount: 6, notIncluded: [5] });
    expect((await unwrap(getRoute())).stops.map(({ area }) => area)).toEqual([
      'Model Town',
      'Garden Town',
      'Johar Town',
      'Wapda Town',
      'Township',
      'Gulberg',
    ]);
    expect(await unwrap(getAgentProfile())).toMatchObject({ date: today, collectedValue: 5650 });
    expect((await unwrap(getAgentPickup(nadiaId))).canStart).toBe(true);
    await unwrap(startVerification(nadiaId));
    await logInAs('visit-3');
    expect(await cancelPickup(nadiaId)).toEqual({ ok: false, error: 'alreadyStarted' });

    await logInAs('agent-2');
    const other = await unwrap(getToday());
    expect(other).toMatchObject({ date: today, totalCount: 4 });
    expect(other.stops.find(({ id }) => id === galaxyId)?.status).toBe('waiting');
  });

  test('an open offer can be accepted and its pickup booked', async () => {
    await logInAs('several');
    const id = 'mock-submission-20421';
    const { offer } = await unwrap(getSubmission(id));
    await unwrap(acceptOffer(id, offer?.id ?? ''));
    const { contact, days } = await unwrap(getPickupDetails(id));
    expect(days.length).toBeGreaterThan(0);
    for (const { date } of days) {
      expect(date >= today).toBe(true);
      expect(isSunday(date)).toBe(false);
    }
    const [{ date, windows }] = days;
    const booked = await unwrap(
      confirmPickup(id, {
        address: 'House 9, Block B',
        area: contact.area ?? 'DHA',
        phone: '03001234567',
        date,
        timeWindow: windows[0],
      }),
    );
    expect(booked).toMatchObject({ status: 'pickupScheduled', pickup: { date } });
  });
});

test('when midnight passes, the samples move to the new day and changes are kept', async () => {
  startAt('2027-12-31T23:59:30+05:00');
  await logInAs('visit-3');
  await unwrap(cancelPickup(nadiaId));
  await logInAs('consumer');
  const before = await unwrap(getSubmission(galaxyId));
  const [revised] = (await unwrap(getNotifications())).items;
  await unwrap(openNotification(revised.id));
  const count = (await unwrap(getNotifications())).items.length;

  jest.setSystemTime(new Date('2028-01-01T00:00:30+05:00'));
  const after = await unwrap(getSubmission(galaxyId));
  expect([before.pickup?.date, after.pickup?.date]).toEqual(['2027-12-31', '2028-01-01']);
  const { items, today } = await unwrap(getNotifications());
  expect(today).toBe('2028-01-01');
  expect(items).toHaveLength(count);
  expect(items[0]).toMatchObject({ id: revised.id, read: true });
  expect(toIsoDate(new Date(items[0].at))).toBe(today);
  await logInAs('agent');
  expect(await unwrap(getToday())).toMatchObject({ date: '2028-01-01', totalCount: 5 });
  await logInAs('visit-3');
  expect((await unwrap(getSubmission(nadiaId))).status).toBe('cancelled');
});

test('times do not move while the app is open', async () => {
  startAt('2028-02-29T11:35:00+05:00');
  await logInAs('consumer');
  const before = await unwrap(getSubmission(galaxyId));
  jest.setSystemTime(new Date('2028-02-29T15:00:00+05:00'));
  expect(await unwrap(getSubmission(galaxyId))).toEqual(before);
});
