import { tokenStore } from '@/auth/tokenStore';

import { getBankAccount, saveBankAccount } from '../bankAccounts';
import { findById, resetMockAccounts } from '../mock/accounts';
import { resetMockPickups } from '../mock/pickups';
import { findSubmission, resetMockSubmissions, saveSubmission } from '../mock/submissions';
import { getNotifications, openNotification } from '../notifications';
import { getPickupDetails } from '../pickups';
import {
  deleteAddress,
  getNotificationSettings,
  getProfile,
  saveAddress,
  setNotificationSetting,
  updateDetails,
} from '../profile';
import { getSubmissionDetails } from '../submissions';

const home = 'mock-address-home';
const office = 'mock-address-office';
const cafe = { label: 'Cafe', address: '1 Test Road', area: 'DHA', isDefault: false } as const;
const newAccount = {
  accountTitle: 'Hira Aslam',
  bankName: 'HBL',
  iban: 'PK65TEST0000000000000000',
  password: 'Consumer1',
};
const withAgent = 'mock-submission-20399';
async function unwrap<T>(result: Promise<{ ok: true; data: T } | { ok: false; error: string }>) {
  const value = await result;
  if (!value.ok) throw new Error(value.error);
  return value.data;
}
const logInAs = (name: string) => tokenStore.save(`mock-session:mock-${name}`);
const list = async () => (await unwrap(getNotifications())).items;
const addresses = async () => (await unwrap(getProfile())).addresses;
const defaults = async () =>
  (await addresses()).filter(({ isDefault }) => isDefault).map(({ label }) => label);

beforeEach(async () => {
  jest.useFakeTimers({
    now: new Date('2027-01-04T05:00:00Z'),
    doNotFake: ['setTimeout', 'clearTimeout', 'setImmediate', 'nextTick'],
  });
  resetMockAccounts();
  resetMockSubmissions();
  resetMockPickups();
  await logInAs('statuses');
});
afterEach(() => jest.useRealTimers());

describe('details', () => {
  test('saves a clean name and phone, and never the email', async () => {
    const { email } = await unwrap(getProfile());
    const input = { fullName: '  Sana Malik ', phone: '+92 311 1111111', email: 'x@example.com' };
    expect(await unwrap(updateDetails(input))).toMatchObject({ fullName: 'Sana Malik', email });
    expect(await unwrap(getProfile())).toMatchObject({
      fullName: 'Sana Malik',
      phone: '03111111111',
      email,
    });
  });

  test('refuses a wrong name or phone', async () => {
    const invalid = { ok: false, error: 'invalidDetails' };
    expect(await updateDetails({ fullName: ' ', phone: '03111111111' })).toEqual(invalid);
    expect(await updateDetails({ fullName: 'Sana Malik', phone: '0311' })).toEqual(invalid);
  });
});

describe('addresses', () => {
  test('there is always exactly one default', async () => {
    expect(await defaults()).toEqual(['Home']);
    await unwrap(saveAddress({ ...cafe, isDefault: true }));
    expect(await defaults()).toEqual(['Cafe']);
    await unwrap(saveAddress({ ...cafe, id: office, label: 'Work', isDefault: true }));
    expect(await defaults()).toEqual(['Work']);
    await unwrap(saveAddress({ ...cafe, id: office, label: 'Work', isDefault: false }));
    expect(await defaults()).toEqual(['Work']);
    await unwrap(deleteAddress(office));
    expect(await defaults()).toEqual(['Home']);
  });

  test('the first address is the default, even if that was not chosen', async () => {
    await unwrap(deleteAddress(home));
    await unwrap(deleteAddress(office));
    expect(await addresses()).toEqual([]);
    await unwrap(saveAddress(cafe));
    expect(await defaults()).toEqual(['Cafe']);
  });

  test('refuses missing details, another city and an unknown address', async () => {
    const invalid = { ok: false, error: 'invalidDetails' };
    expect(await saveAddress({ ...cafe, label: ' ' })).toEqual(invalid);
    expect(await saveAddress({ ...cafe, address: '' })).toEqual(invalid);
    expect(await saveAddress({ ...cafe, area: 'Karachi' as 'DHA' })).toEqual(invalid);
    expect(await saveAddress({ ...cafe, id: 'x' })).toEqual({ ok: false, error: 'notFound' });
    expect(await deleteAddress('x')).toEqual({ ok: false, error: 'notFound' });
  });

  test('stops at the limit', async () => {
    for (let count = 2; count < 10; count += 1) await unwrap(saveAddress(cafe));
    expect(await saveAddress(cafe)).toEqual({ ok: false, error: 'tooMany' });
  });

  test('a booked pickup keeps its address, and a new one uses the default', async () => {
    const before = (await unwrap(getSubmissionDetails(withAgent))).submission.pickup;
    await unwrap(saveAddress({ ...cafe, isDefault: true }));
    await unwrap(deleteAddress(home));
    expect((await unwrap(getSubmissionDetails(withAgent))).submission.pickup).toEqual(before);
    expect((await unwrap(getPickupDetails(withAgent))).contact).toMatchObject({
      address: '1 Test Road',
      area: 'DHA',
    });
  });

  test('one user never sees or changes the addresses of another', async () => {
    const mine = await unwrap(saveAddress(cafe));
    const added = mine[mine.length - 1];
    await logInAs('past');
    expect((await addresses()).map(({ id }) => id)).not.toContain(added.id);
    expect(await deleteAddress(added.id)).toEqual({ ok: false, error: 'notFound' });
  });
});

describe('notification settings', () => {
  test('offers and bank account changes cannot be turned off', async () => {
    for (const group of ['offers', 'account'] as const) {
      expect(await setNotificationSetting(group, false)).toEqual({
        ok: false,
        error: 'notAllowed',
      });
    }
    const settings = await unwrap(getNotificationSettings());
    expect(settings.filter(({ locked }) => locked).map(({ group }) => group)).toEqual([
      'offers',
      'account',
    ]);
    expect(settings.every(({ enabled }) => enabled)).toBe(true);
  });

  test('offer and account notifications still arrive if the saved setting says off', async () => {
    const account = findById('mock-statuses');
    if (account) account.turnedOff = ['offers', 'account'];
    await unwrap(saveBankAccount(newAccount));
    const submission = findSubmission('mock-statuses', withAgent, new Date());
    const revisedOffer = findSubmission('mock-consumer', 'mock-submission-20418', new Date())
      ?.revisedOffer;
    if (!submission || !revisedOffer) throw new Error('Not found');
    const before = (await list()).length;
    saveSubmission({ ...submission, revisedOffer: { ...revisedOffer, id: 'new-revised' } });
    expect(await list()).toHaveLength(before + 1);
    expect((await list()).map(({ title }) => title)).toContain('Bank account changed');
  });

  test('turning pickups off stops new ones for good and keeps old ones', async () => {
    const before = (await list()).map(({ id }) => id);
    await unwrap(setNotificationSetting('pickups', false));
    const submission = findSubmission('mock-statuses', withAgent, new Date());
    if (!submission?.pickup) throw new Error('No pickup');
    saveSubmission({ ...submission, pickup: { ...submission.pickup, date: '2027-01-09' } });
    expect((await list()).map(({ id }) => id)).toEqual(before);
    await unwrap(setNotificationSetting('pickups', true));
    expect((await list()).map(({ id }) => id)).toEqual(before);
    const later = findSubmission('mock-statuses', withAgent, new Date());
    if (!later?.pickup) throw new Error('No pickup');
    saveSubmission({ ...later, pickup: { ...later.pickup, date: '2027-01-11' } });
    expect((await list()).length).toBeGreaterThan(before.length);
  });
});

describe('changing the bank account', () => {
  test('needs the right password, and a wrong one changes nothing', async () => {
    const wrong = { ok: false, error: 'wrongPassword' };
    expect(await saveBankAccount({ ...newAccount, password: undefined })).toEqual(wrong);
    expect(await saveBankAccount({ ...newAccount, password: 'consumer1' })).toEqual(wrong);
    expect(await unwrap(getBankAccount())).toMatchObject({ last4: '3316' });
    const titles = (await list()).map(({ title }) => title);
    expect(titles).not.toContain('Bank account changed');
  });

  test('creates one private notification that opens no submission', async () => {
    await unwrap(saveBankAccount(newAccount));
    const changed = (await list()).filter(
      ({ title }) => title === 'Bank account changed',
    );
    expect(changed).toHaveLength(1);
    expect(changed[0].text).toMatch(/HBL, ending 0000/);
    expect(JSON.stringify(changed)).not.toMatch(/TEST|PK65|Hira|mock-statuses"/);
    expect(await unwrap(openNotification(changed[0].id))).toBeNull();
    await logInAs('past');
    const others = (await list()).map(({ title }) => title);
    expect(others).not.toContain('Bank account changed');
    expect(await openNotification(changed[0].id)).toEqual({ ok: false, error: 'notFound' });
  });

  test('a first account needs no password and creates no notification', async () => {
    const account = findById('mock-statuses');
    if (account) account.bankAccount = undefined;
    await unwrap(saveBankAccount({ ...newAccount, password: undefined }));
    const titles = (await list()).map(({ title }) => title);
    expect(titles).not.toContain('Bank account changed');
  });

  test('unsent payments use the new account, and paid records keep the old one', async () => {
    const list = ['mock-submission-20396', 'mock-submission-20395'];
    const before = await Promise.all(list.map((id) => unwrap(getSubmissionDetails(id))));
    expect(before.map(({ submission }) => submission.status)).toEqual(['deviceVerified', 'paid']);
    await unwrap(saveBankAccount(newAccount));
    const [verified, paid] = await Promise.all(list.map((id) => unwrap(getSubmissionDetails(id))));
    expect(verified.submission.payment).toBeUndefined();
    expect(verified.bankAccount).toMatchObject({ bankName: 'HBL', last4: '0000' });
    expect(paid.submission.payment).toEqual(before[1].submission.payment);
    expect(paid.submission.payment?.accountLast4).toBe('3316');
  });
});
