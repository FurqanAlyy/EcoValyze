import { tokenStore } from '@/auth/tokenStore';
import type { Submission } from '@/types/submission';

import { logIn, register, verifyEmail } from '../auth';
import { resetMockAccounts } from '../mock/accounts';
import { resetMockSubmissions } from '../mock/submissions';
import { getUnreadCount } from '../notifications';
import { getSubmissions } from '../submissions';

beforeEach(async () => {
  resetMockAccounts();
  resetMockSubmissions();
  await tokenStore.clear();
});

async function logInAs(name: string) {
  const result = await logIn({ email: `${name}@example.com`, password: 'Consumer1' });
  if (!result.ok || result.data.status !== 'loggedIn') throw new Error('Could not log in');
  await tokenStore.save(result.data.session.token);
}

async function load(): Promise<Submission[]> {
  const result = await getSubmissions();
  if (!result.ok) throw new Error(result.error);
  return result.data;
}

test('the main account has one active and six past submissions', async () => {
  await logInAs('consumer');
  const rows = (await load()).map(({ reference, status, offer, payment }) => [
    reference,
    status,
    offer?.amount,
    payment?.transferReference,
  ]);
  expect(rows).toEqual([
    ['EV-20418', 'pickupScheduled', 1250, undefined],
    ['EV-20377', 'paid', 9400, 'EVT-771204'],
    ['EV-20341', 'paid', 980, 'EVT-768930'],
    ['EV-20298', 'declined', 1600, undefined],
    ['EV-20219', 'paid', 2300, 'EVT-754418'],
    ['EV-20106', 'paid', 7800, 'EVT-741052'],
    ['EV-20088', 'declined', 1150, undefined],
  ]);
});

test('no user receives a submission of another user', async () => {
  const seen: string[] = [];
  for (const name of ['consumer', 'empty', 'past', 'several', 'newest']) {
    await logInAs(name);
    seen.push(...(await load()).map(({ id }) => id));
  }
  expect(seen).toHaveLength(13);
  expect(new Set(seen).size).toBe(seen.length);
});

test('sample data adds up and holds no full account number', async () => {
  for (const name of ['consumer', 'past', 'several', 'newest']) {
    await logInAs(name);
    for (const { offer, payment, status, statusHistory } of await load()) {
      if (offer) {
        const parts = Object.values(offer.breakdown);
        expect(parts.every(Number.isInteger)).toBe(true);
        expect(parts.reduce((sum, part) => sum + part, 0)).toBe(offer.amount);
      }
      if (payment) {
        expect(payment.bankName).toBe('Meezan Bank');
        expect(payment.accountLast4).toMatch(/^\d{4}$/);
      }
      expect(statusHistory[statusHistory.length - 1].status).toBe(status);
    }
  }
});

test('every offer is made after submitting, and before it is answered or expires', async () => {
  const time = (value: string) => new Date(value).getTime();
  for (const name of ['consumer', 'past', 'several', 'newest']) {
    await logInAs(name);
    for (const { createdAt, offer, declined } of await load()) {
      if (!offer) continue;
      const madeAt = time(offer.createdAt);
      expect(madeAt).toBeGreaterThan(time(createdAt));
      expect(madeAt).toBeLessThan(time(offer.expiresAt));
      const answeredAt = offer.acceptedAt ?? declined?.at;
      if (answeredAt) expect(madeAt).toBeLessThan(time(answeredAt));
    }
  }
});

test('the server says which offers are expired', async () => {
  const getExpired = async (name: string) => {
    await logInAs(name);
    const result = await getSubmissions();
    if (!result.ok) throw new Error(result.error);
    return result.data.filter(({ offerExpired }) => offerExpired).map(({ reference }) => reference);
  };
  expect(await getExpired('several')).toEqual([]);
  expect(await getExpired('newest')).toEqual(['EV-20417']);
  // Accepted in time, so it does not expire later.
  expect(await getExpired('consumer')).not.toContain('EV-20418');
});

test('a newly registered user starts empty', async () => {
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
  expect(await load()).toEqual([]);
});

test('nothing is returned without a valid session', async () => {
  const failure = { ok: false, error: 'invalidSession' };
  expect(await getSubmissions()).toEqual(failure);
  expect(await getUnreadCount()).toEqual(failure);
  await tokenStore.save('mock-session:someone-else');
  expect(await getSubmissions()).toEqual(failure);
});
