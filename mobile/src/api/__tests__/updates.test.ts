import { tokenStore } from '@/auth/tokenStore';
import type { PickupRequest } from '@/types/pickup';
import type { Submission } from '@/types/submission';

import { resetMockAccounts } from '../mock/accounts';
import { setNextUpdate } from '../mock/options';
import { fillWindow, resetMockPickups, startVerification } from '../mock/pickups';
import { findSubmission, resetMockSubmissions, saveSubmission } from '../mock/submissions';
import {
  getNotifications,
  getUnreadCount,
  markAllAsRead,
  openNotification,
} from '../notifications';
import { answerRevisedOffer } from '../offers';
import { cancelPickup, changePickup, confirmPickup } from '../pickups';
import { getSubmission, getSubmissionDetails, getSubmissions } from '../submissions';

const galaxyId = 'mock-submission-20418';
const revisedId = 'mock-revised-20418';
/** In the "statuses" account. */
const withoutAgent = 'mock-submission-20400';
const withAgent = 'mock-submission-20399';
const started = 'mock-submission-20398';
const approved = 'mock-submission-20397';
const notFound = { ok: false, error: 'notFound' };
const notAllowed = { ok: false, error: 'notAllowed' };
const alreadyStarted = { ok: false, error: 'alreadyStarted' };
const approve = { decision: 'approved' } as const;
const decline = { decision: 'declined', reason: 'Price is too low' } as const;

const logInAs = (name: string) => tokenStore.save(`mock-session:mock-${name}`);
const read = (id: string, account = 'statuses') =>
  findSubmission(`mock-${account}`, id, new Date()) as Submission;
async function unwrap<T>(result: Promise<{ ok: true; data: T } | { ok: false; error: string }>) {
  const value = await result;
  if (!value.ok) throw new Error(value.error);
  return value.data;
}
const makeRequest = (id: string, changes: Partial<PickupRequest> = {}): PickupRequest => {
  const { pickup } = read(id);
  if (!pickup) throw new Error('No pickup');
  const { address, area, phone } = pickup;
  return { address, area, phone, date: '2027-01-08', timeWindow: '5–7 pm', ...changes };
};

beforeEach(async () => {
  jest.useFakeTimers({
    // Monday, 10 am in Pakistan.
    now: new Date('2027-01-04T05:00:00Z'),
    doNotFake: ['setTimeout', 'clearTimeout', 'setImmediate', 'nextTick'],
  });
  resetMockAccounts();
  resetMockSubmissions();
  resetMockPickups();
  setNextUpdate('works');
  await logInAs('statuses');
});
afterEach(() => jest.useRealTimers());

describe('revised offer', () => {
  beforeEach(() => logInAs('consumer'));

  test('approving keeps the status, because the handover verifies the device', async () => {
    const result = await unwrap(answerRevisedOffer(galaxyId, revisedId, approve));
    expect(result.status).toBe('pickupScheduled');
    expect(result.revisedOffer?.decision).toBe('approved');
    expect(result.statusHistory.map(({ status }) => status)).not.toContain('deviceVerified');
  });

  test('declining saves Declined with the reason', async () => {
    const result = await unwrap(answerRevisedOffer(galaxyId, revisedId, decline));
    expect(result).toMatchObject({
      status: 'declined',
      declined: { offer: 'revised', reason: 'Price is too low' },
    });
  });

  test.each([
    ['approve, then decline', approve, decline, 'approved'],
    ['decline, then approve', decline, approve, 'declined'],
  ] as const)('only the first answer counts: %s', async (_name, first, second, saved) => {
    const [one, two] = await Promise.all([
      unwrap(answerRevisedOffer(galaxyId, revisedId, first)),
      unwrap(answerRevisedOffer(galaxyId, revisedId, second)),
    ]);
    expect(one.revisedOffer?.decision).toBe(saved);
    expect(two).toEqual(one);
  });

  test('a wrong price, another offer and another user are refused', async () => {
    expect(await answerRevisedOffer(galaxyId, 'other', approve)).toEqual(notAllowed);
    const galaxy = read(galaxyId, 'consumer');
    if (!galaxy.revisedOffer) throw new Error('No revised offer');
    saveSubmission({ ...galaxy, revisedOffer: { ...galaxy.revisedOffer, amount: 1049 } });
    expect(await answerRevisedOffer(galaxyId, revisedId, approve)).toEqual(notAllowed);
    await logInAs('past');
    expect(await answerRevisedOffer(galaxyId, revisedId, approve)).toEqual(notFound);
  });
});

describe('changing a pickup', () => {
  test('saves the new time and removes the agent', async () => {
    const before = read(withAgent);
    const result = await unwrap(changePickup(withAgent, makeRequest(withAgent)));
    expect(result.pickup).toMatchObject({ date: '2027-01-08', timeWindow: '5–7 pm' });
    expect(result.pickup?.agentName).toBeUndefined();
    expect(result.pickup?.agentPhone).toBeUndefined();
    expect(result.status).toBe('pickupScheduled');
    expect(result.statusHistory).toEqual(before.statusHistory);
  });

  test('a new address for the same visit keeps the agent', async () => {
    const pickup = read(withAgent).pickup;
    const request = makeRequest(withAgent, {
      date: pickup?.date,
      timeWindow: pickup?.timeWindow,
      address: 'House 7',
    });
    const result = await unwrap(changePickup(withAgent, request));
    expect(result.pickup).toMatchObject({ address: 'House 7', agentName: 'Bilal Ahmed' });
  });

  test('the same rules as a new pickup apply', async () => {
    const send = (changes: Partial<PickupRequest>) =>
      changePickup(withAgent, makeRequest(withAgent, changes));
    const unavailable = { ok: false, error: 'timeUnavailable' };
    expect(await send({ date: '2027-01-10' })).toEqual(unavailable);
    expect(await send({ date: '2027-01-04', timeWindow: '11 am–1 pm' })).toEqual(unavailable);
    fillWindow({ date: '2027-01-08', timeWindow: '5–7 pm' });
    expect(await send({})).toEqual(unavailable);
    expect(await send({ timeWindow: '2–4 pm', address: ' ' })).toEqual({
      ok: false,
      error: 'invalidDetails',
    });
    expect(read(withAgent).pickup?.agentName).toBe('Bilal Ahmed');
  });
});

describe('cancelling a pickup', () => {
  test.each([withAgent, withoutAgent])('%s is cancelled once', async (id) => {
    const result = await unwrap(cancelPickup(id));
    expect(result.status).toBe('cancelled');
    expect(result.payment).toBeUndefined();
    expect(await unwrap(cancelPickup(id))).toEqual(result);
    expect(result.statusHistory.filter(({ status }) => status === 'cancelled')).toHaveLength(1);
    expect(await changePickup(id, makeRequest(id))).toEqual(notAllowed);
    expect(await confirmPickup(id, makeRequest(id))).toEqual(notAllowed);
  });
});

describe('once the agent has started', () => {
  test.each([started, approved])('%s cannot be changed or cancelled', async (id) => {
    const before = read(id);
    expect(await changePickup(id, makeRequest(id))).toEqual(alreadyStarted);
    expect(await cancelPickup(id)).toEqual(alreadyStarted);
    expect(read(id)).toEqual(before);
  });

  test('it is refused even if the screen still showed the buttons', async () => {
    startVerification(read(withAgent), new Date());
    expect(await cancelPickup(withAgent)).toEqual(alreadyStarted);
    setNextUpdate('agentStarted');
    expect(await changePickup(withoutAgent, makeRequest(withoutAgent))).toEqual(alreadyStarted);
  });

  test.each(['mock-submission-20396', 'mock-submission-20395', 'mock-submission-20394'])(
    '%s has no pickup to change',
    async (id) => {
      expect(await cancelPickup(id)).toEqual(notAllowed);
    },
  );
});

describe('one user never sees or changes the records of another', () => {
  test('submissions', async () => {
    const own = (await unwrap(getSubmissions())).map(({ id }) => id);
    await logInAs('consumer');
    const other = (await unwrap(getSubmissions())).map(({ id }) => id);
    expect(own.filter((id) => other.includes(id))).toEqual([]);
    for (const id of own) {
      expect(await getSubmission(id)).toEqual(notFound);
      expect(await getSubmissionDetails(id)).toEqual(notFound);
      expect(await cancelPickup(id)).toEqual(notFound);
    }
    expect(await changePickup(withAgent, makeRequest(withAgent))).toEqual(notFound);
    expect(read(withAgent).status).toBe('pickupScheduled');
  });

  test('notifications', async () => {
    await logInAs('consumer');
    const { items } = await unwrap(getNotifications());
    expect(items.length).toBeGreaterThan(0);
    await logInAs('empty');
    expect(await unwrap(getNotifications())).toMatchObject({ items: [] });
    expect(await openNotification(items[0].id)).toEqual(notFound);
    await unwrap(markAllAsRead());
    await logInAs('consumer');
    expect(await unwrap(getUnreadCount())).toBe(1);
  });
});

describe('notifications', () => {
  test('the unread count goes down when one is opened, and to 0 for all', async () => {
    await unwrap(cancelPickup(withAgent));
    await logInAs('consumer');
    expect(await unwrap(getUnreadCount())).toBe(1);
    const [revised] = (await unwrap(getNotifications())).items;
    expect(revised).toMatchObject({ title: 'Revised offer: PKR 1,050', read: false });
    await unwrap(openNotification(revised.id));
    await unwrap(openNotification(revised.id));
    expect(await unwrap(getUnreadCount())).toBe(0);
  });

  test('a change adds one notification and keeps the old text', async () => {
    const before = (await unwrap(getNotifications())).items;
    await unwrap(changePickup(withAgent, makeRequest(withAgent)));
    const { items } = await unwrap(getNotifications());
    expect(items.slice(-before.length)).toEqual(before);
    expect(items.slice(0, items.length - before.length).map(({ title }) => title).sort()).toEqual([
      'Get your laptop ready',
      'Pickup time changed',
    ]);
    expect(items.find(({ title }) => title === 'Pickup time changed')?.text).toBe(
      'We will collect your HP Pavilion 15 on Fri 8 Jan, 5 to 7 pm.',
    );
    expect(await unwrap(getUnreadCount())).toBe(1);
    await unwrap(markAllAsRead());
    expect(await unwrap(getUnreadCount())).toBe(0);
  });

  test.each([
    [
      'statuses',
      withoutAgent,
      'Get your tablet ready',
      'Back up your files, sign out of your accounts and remove the SIM and memory card, if it has them, before Thursday.',
    ],
    [
      'statuses',
      withAgent,
      'Get your laptop ready',
      'Back up your files and sign out of your accounts before Wednesday.',
    ],
    [
      'consumer',
      galaxyId,
      'Get your phone ready',
      'Back up your files, sign out of your accounts and remove your SIM before Saturday.',
    ],
  ])('%s %s: %s', async (account, id, title, text) => {
    await logInAs(account);
    const { items } = await unwrap(getNotifications());
    const own = items.filter((item) => item.submissionId === id);
    expect(own.find((item) => item.title === title)?.text).toBe(text);
  });

  test('opening one returns the submission as it is now', async () => {
    await logInAs('consumer');
    const [revised] = (await unwrap(getNotifications())).items;
    await unwrap(answerRevisedOffer(galaxyId, revisedId, decline));
    expect((await unwrap(openNotification(revised.id)))?.status).toBe('declined');
  });

  test('none holds an address, a phone number or a full account number', async () => {
    await unwrap(changePickup(withAgent, makeRequest(withAgent, { address: 'House 99' })));
    await unwrap(cancelPickup(withoutAgent));
    let count = 0;
    for (const name of ['statuses', 'consumer', 'several', 'newest', 'past']) {
      await logInAs(name);
      for (const { title, text } of (await unwrap(getNotifications())).items) {
        count += 1;
        expect(`${title} ${text}`).not.toMatch(/House|Block|Johar Town|PK\d\d|\+92|03\d{2}|\d{5,}/);
      }
    }
    expect(count).toBeGreaterThan(20);
  });

  test('today is the day in Pakistan', async () => {
    jest.setSystemTime(new Date('2027-01-04T20:00:00Z'));
    expect((await unwrap(getNotifications())).today).toBe('2027-01-05');
  });
});
