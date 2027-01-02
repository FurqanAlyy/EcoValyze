import {
  getMyCompany,
  getProfile,
  sendReplacement,
  setNotification,
  updateContactDetails,
} from '@/api/company';
import { decideReplacement } from '@/api/dev/demoPayments';
import { updateDatabase } from '@/api/mock/database';
import { uploadDocument } from '@/api/uploads';
import { tokenStore } from '@/auth/tokenStore';

import { files } from '../../../test/app';

let mockNow = 0;
jest.mock('@/api/mock/clock', () => ({
  clockReady: Promise.resolve(),
  getServerTime: () => mockNow,
}));
jest.mock('@/api/mock/server', () => ({
  ...jest.requireActual<object>('@/api/mock/server'),
  mockDelay: () => Promise.resolve(),
}));

const company = 'REC-0011';
const read = async () => {
  const result = await getProfile();
  if (!result.ok) throw new Error(result.error);
  return result.data;
};
const getDocument = async (type: string) =>
  (await read()).documents.find((document) => document.type === type)!;
const upload = async (name = 'new.pdf') => {
  const result = await uploadDocument(files.pdf(name), {
    signal: new AbortController().signal,
    onProgress: () => undefined,
  });
  return result.ok ? result.data.uploadId : '';
};
const getBlock = async () => {
  const result = await getMyCompany();
  return result.ok ? result.data.blockedBy : result.error;
};

beforeEach(async () => {
  mockNow = new Date('2027-01-02T06:32:46Z').getTime();
  await updateDatabase(({ sessions }) => sessions.push({ token: 't', accountId: 'recycler-11' }));
  tokenStore.save('t');
});

test('contact details change at once, and nothing else can', async () => {
  const input = {
    address: '7 Band Road, Flat 2, Lahore',
    phone: '042 35000000',
    fullName: 'Kamran A. Sheikh',
    jobTitle: 'Owner',
    name: 'Another name',
  };
  expect(await updateContactDetails(input)).toEqual({ ok: true, data: undefined });
  expect(await read()).toMatchObject({
    name: 'Chenab Metal Recovery',
    address: '7 Band Road, Flat 2, Lahore',
    phone: '04235000000',
    contact: { fullName: 'Kamran A. Sheikh', jobTitle: 'Owner' },
  });
});

describe('new company details', () => {
  const details = { companyName: 'Chenab Recycling', registrationNumber: '0099999' };

  test('the old ones stay until the document is approved', async () => {
    await sendReplacement('registration', { uploadId: await upload(), ...details });
    expect(await read()).toMatchObject({
      name: 'Chenab Metal Recovery',
      registrationNumber: '0076531',
    });
    expect(await getDocument('registration')).toMatchObject({
      status: 'approved',
      file: { name: 'chenab-registration.pdf' },
      replacement: { status: 'inReview', file: { name: 'new.pdf' }, changes: details },
    });
    expect(await getBlock()).toBeUndefined();
    await decideReplacement(company, 'registration');
    expect(await read()).toMatchObject({
      name: 'Chenab Recycling',
      registrationNumber: '0099999',
    });
    expect((await getDocument('registration')).replacement).toBeUndefined();
  });

  test('a refused document changes nothing and says why', async () => {
    await sendReplacement('ntn', { uploadId: await upload(), ntn: '11112223' });
    await decideReplacement(company, 'ntn', 'We cannot read it.');
    expect(await read()).toMatchObject({ ntn: '3307142-8' });
    expect(await getDocument('ntn')).toMatchObject({
      status: 'approved',
      replacement: { status: 'rejected', reason: 'We cannot read it.' },
    });
  });

  test('a document only changes what is on it', async () => {
    await sendReplacement('ntn', { uploadId: await upload(), ...details, ntn: '3307142-8' });
    expect((await getDocument('ntn')).replacement?.changes).toEqual({});
  });

  test('a number of another company is refused', async () => {
    const uploadId = await upload();
    expect(
      await sendReplacement('registration', { uploadId, registrationNumber: '0076340' }),
    ).toEqual({ ok: true, data: { status: 'taken', field: 'registrationNumber' } });
    expect(await sendReplacement('ntn', { uploadId, ntn: '3811905-2' })).toEqual({
      ok: true,
      data: { status: 'taken', field: 'ntn' },
    });
    expect((await getDocument('ntn')).replacement).toBeUndefined();
  });
});

describe('expiry', () => {
  const lastMoment = new Date('2027-01-18T18:59:59Z').getTime();

  test('counts the days in Pakistan', async () => {
    expect((await getDocument('environmental')).daysLeft).toBe(16);
    mockNow = lastMoment;
    expect((await getDocument('environmental')).daysLeft).toBe(0);
    mockNow += 1000;
    expect((await getDocument('environmental')).daysLeft).toBe(-1);
  });

  test('the current one counts until it expires, and buying is open again after approval', async () => {
    await sendReplacement('environmental', { uploadId: await upload() });
    mockNow = lastMoment;
    expect(await getBlock()).toBeUndefined();
    mockNow += 1000;
    expect(await getBlock()).toBe('approvalExpired');
    await decideReplacement(company, 'environmental');
    expect(await getBlock()).toBeUndefined();
    expect(await getDocument('environmental')).toMatchObject({
      file: { name: 'new.pdf' },
      daysLeft: 365,
    });
  });
});

test('payments and documents keep email or SMS', async () => {
  const last = { ok: false, error: 'lastChannel' };
  const done = { ok: true, data: undefined };
  expect(await setNotification('documents', 'email', false)).toEqual(last);
  expect(await setNotification('payments', 'sms', false)).toEqual(done);
  expect(await setNotification('payments', 'email', false)).toEqual(last);
  expect(await setNotification('payments', 'sms', true)).toEqual(done);
  expect(await setNotification('payments', 'email', false)).toEqual(done);
  expect(await setNotification('auctions', 'email', false)).toEqual(done);
  expect((await read()).notifications).toEqual({
    auctions: { email: false, sms: false },
    payments: { email: false, sms: true },
    handover: { email: true, sms: true },
    documents: { email: true, sms: false },
  });
});
