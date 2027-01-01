import * as SecureStore from 'expo-secure-store';

import { tokenStore } from '@/auth/tokenStore';
import type { PickupRequest } from '@/types/pickup';
import type { Submission } from '@/types/submission';

import { register, verifyEmail } from '../auth';
import { getBankAccount, saveBankAccount } from '../bankAccounts';
import { findById, resetMockAccounts } from '../mock/accounts';
import { resetMockAssessments } from '../mock/assessments';
import { setNextPickup } from '../mock/options';
import { fillWindow, findPickupDays, resetMockPickups } from '../mock/pickups';
import {
  addSubmission,
  findSubmission,
  resetMockSubmissions,
  saveSubmission,
} from '../mock/submissions';
import { confirmPickup, getPickupDetails } from '../pickups';

/** Saturday, 10 am in Pakistan. */
const start = '2027-01-02T10:00:00+05:00';
/** Test only. "TEST" is not a real bank code. */
const testIban = 'PK65TEST0000000000000000';
const request: PickupRequest = {
  address: 'House 42, Block G',
  area: 'Johar Town',
  phone: '03030000000',
  date: '2027-01-04',
  timeWindow: '2–4 pm',
};
const at = (time: string) => findPickupDays(new Date(`2027-01-02T${time}+05:00`));
const read = (id: string) => findSubmission('mock-empty', id, new Date()) as Submission;

function createAccepted(accountId = 'mock-empty'): string {
  const submission = addSubmission(
    accountId,
    {
      draftId: 'draft',
      device: { category: 'smartphone', storage: 'notSure', powersOn: 'yes' },
      photos: [],
      noVisibleDamage: false,
    },
    new Date(),
  );
  saveSubmission({
    ...submission,
    status: 'offerAccepted',
    offer: {
      id: 'offer',
      amount: 1250,
      breakdown: {
        recoverableMaterials: 1900,
        condition: -220,
        collectionAndProcessing: -310,
        platformMargin: -120,
      },
      ratesUpdatedAt: start,
      createdAt: start,
      expiresAt: '2027-01-04T10:00:00+05:00',
      acceptedAt: start,
    },
  });
  return submission.id;
}

beforeEach(async () => {
  jest.useFakeTimers({
    now: new Date(start),
    doNotFake: ['setTimeout', 'clearTimeout', 'setImmediate', 'nextTick'],
  });
  resetMockAccounts();
  resetMockSubmissions();
  resetMockAssessments();
  resetMockPickups();
  setNextPickup('works');
  await tokenStore.save('mock-session:mock-empty');
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('available times', () => {
  test('five days, without Sunday', () => {
    expect(at('07:00:00').map(({ date }) => date)).toEqual([
      '2027-01-02',
      '2027-01-04',
      '2027-01-05',
      '2027-01-06',
      '2027-01-07',
    ]);
  });

  test.each([
    ['08:00:00', ['11 am–1 pm', '2–4 pm', '5–7 pm']],
    ['08:00:01', ['2–4 pm', '5–7 pm']],
    ['11:00:00', ['2–4 pm', '5–7 pm']],
    ['11:00:01', ['5–7 pm']],
    ['14:00:00', ['5–7 pm']],
  ])('at %s, windows need 3 hours of notice', (time, windows) => {
    expect(at(time)[0]).toEqual({ date: '2027-01-02', windows });
  });

  test('a day without free times is left out', () => {
    expect(at('14:00:01')[0].date).toBe('2027-01-04');
    for (const timeWindow of ['11 am–1 pm', '2–4 pm', '5–7 pm'] as const) {
      fillWindow({ date: '2027-01-04', timeWindow });
    }
    expect(at('14:00:01')[0].date).toBe('2027-01-05');
  });

  test('a full window is left out', () => {
    fillWindow({ date: '2027-01-04', timeWindow: '2–4 pm' });
    expect(at('10:00:00')[1].windows).toEqual(['11 am–1 pm', '5–7 pm']);
  });

  test('the day is the one in Pakistan, whatever the time zone', () => {
    // Still Friday in UTC.
    expect(findPickupDays(new Date('2027-01-01T20:00:00Z'))[0].date).toBe('2027-01-02');
  });
});

describe('confirming', () => {
  test('creates one pickup, also when it is sent twice', async () => {
    const id = createAccepted();
    const first = await confirmPickup(id, { ...request, phone: '+92 303 0000000' });
    expect(first).toMatchObject({
      ok: true,
      data: { status: 'pickupScheduled', pickup: { ...request } },
    });
    const second = await confirmPickup(id, { ...request, timeWindow: '5–7 pm' });
    expect(second).toEqual(first);
    expect(read(id).statusHistory.filter(({ status }) => status === 'pickupScheduled')).toHaveLength(1);
  });

  test.each([
    ['offer not accepted', { status: 'submitted' }],
    ['declined', { status: 'declined' }],
    ['no offer', { offer: undefined }],
  ] as const)('the offer is checked again: %s', async (_name, changes) => {
    const id = createAccepted();
    saveSubmission({ ...read(id), ...changes });
    expect(await confirmPickup(id, request)).toEqual({ ok: false, error: 'notAllowed' });
  });

  test.each([
    ['area', { area: 'Karachi' as PickupRequest['area'] }, 'invalidDetails'],
    ['address', { address: '  ' }, 'invalidDetails'],
    ['phone', { phone: '123' }, 'invalidDetails'],
    ['a past day', { date: '2027-01-01' }, 'timeUnavailable'],
    ['too soon', { date: '2027-01-02', timeWindow: '11 am–1 pm' }, 'timeUnavailable'],
    ['a Sunday', { date: '2027-01-03' }, 'timeUnavailable'],
    ['too far ahead', { date: '2027-02-01' }, 'timeUnavailable'],
  ] as const)('%s is checked again', async (_name, changes, error) => {
    const id = createAccepted();
    expect(await confirmPickup(id, { ...request, ...changes })).toEqual({ ok: false, error });
    expect(read(id).pickup).toBeUndefined();
  });

  test('a window that became full or too soon is refused', async () => {
    const id = createAccepted();
    fillWindow(request);
    expect(await confirmPickup(id, request)).toEqual({ ok: false, error: 'timeUnavailable' });
    const today = { ...request, date: '2027-01-02' };
    jest.setSystemTime(new Date('2027-01-02T11:00:01+05:00'));
    expect(await confirmPickup(id, today)).toEqual({ ok: false, error: 'timeUnavailable' });
  });

  test('a bank account is required', async () => {
    const id = createAccepted();
    setNextPickup('noBankAccount');
    expect(await getBankAccount()).toEqual({ ok: true, data: null });
    expect(await confirmPickup(id, request)).toEqual({ ok: false, error: 'noBankAccount' });
  });

  test('another user’s submission cannot be scheduled', async () => {
    const id = createAccepted();
    await tokenStore.save('mock-session:mock-past');
    expect(await confirmPickup(id, request)).toEqual({ ok: false, error: 'notFound' });
    expect(await getPickupDetails(id)).toEqual({ ok: false, error: 'notFound' });
  });

  test('the edited address and phone do not change the saved ones', async () => {
    const id = createAccepted();
    await confirmPickup(id, { ...request, address: 'House 1', area: 'DHA', phone: '03111111111' });
    expect(await getPickupDetails(id)).toMatchObject({
      data: { contact: { address: 'House 42, Block G', area: 'Johar Town', phone: '03030000000' } },
    });
  });
});

test('a new user has only the phone number from registration', async () => {
  const registered = await register({
    fullName: 'Sana Malik',
    email: 'sana@example.com',
    phone: '03001111111',
    password: 'Lahore2026',
  });
  if (!registered.ok) throw new Error(registered.error);
  const { verificationId } = registered.data;
  const verified = await verifyEmail({ verificationId, code: '123456' });
  if (!verified.ok) throw new Error(verified.error);
  await tokenStore.save(verified.data.token);
  expect(await getPickupDetails(createAccepted(verified.data.user.id))).toMatchObject({
    data: { contact: { address: '', area: null, phone: '03001111111' } },
  });
  expect(await getBankAccount()).toEqual({ ok: true, data: null });
});

describe('bank account', () => {
  const input = { accountTitle: 'Hira Aslam', bankName: 'HBL', iban: testIban, password: 'Consumer1' };

  test('returns and keeps only the bank and the last 4 digits', async () => {
    const logs = (['log', 'info', 'warn', 'error', 'debug'] as const).map((name) =>
      jest.spyOn(console, name).mockImplementation(() => {}),
    );
    const store = jest.mocked(SecureStore.setItemAsync);
    store.mockClear();
    expect(await saveBankAccount({ ...input, iban: 'pk65 test 0000 0000 0000 0000' })).toEqual({
      ok: true,
      data: { accountTitle: 'Hira Aslam', bankName: 'HBL', last4: '0000' },
    });
    expect(await getBankAccount()).toEqual({
      ok: true,
      data: { accountTitle: 'Hira Aslam', bankName: 'HBL', last4: '0000' },
    });
    expect(store).not.toHaveBeenCalled();
    for (const log of logs) expect(log).not.toHaveBeenCalled();
    expect(JSON.stringify(findById('mock-empty'))).not.toMatch(/TEST0000/i);
  });

  test.each([
    ['IBAN', { iban: 'PK66TEST0000000000000000' }],
    ['bank', { bankName: 'Other' }],
    ['title', { accountTitle: ' ' }],
  ])('the server refuses a wrong %s', async (_name, changes) => {
    expect(await saveBankAccount({ ...input, ...changes })).toEqual({
      ok: false,
      error: 'invalidDetails',
    });
    expect(await getBankAccount()).toMatchObject({ data: { last4: '3316' } });
  });
});
