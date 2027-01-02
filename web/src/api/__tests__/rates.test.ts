import { updateDatabase } from '@/api/mock/database';
import { getRates, publishRates } from '@/api/rates';
import { getReviewPrice, sendOffer } from '@/api/submissions';
import { tokenStore } from '@/auth/tokenStore';
import type { RateId } from '@/types/rates';
import { isLargeChange } from '@/utils/rates';

import { asAdmin } from '../../../test/admin';
import { readSaved } from '../../../test/storage';

let mockNow = 0;
jest.mock('@/api/mock/clock', () => ({
  clockReady: Promise.resolve(),
  getServerTime: () => mockNow,
}));
jest.mock('@/api/mock/server', () => ({
  ...jest.requireActual<object>('@/api/mock/server'),
  mockDelay: () => Promise.resolve(),
}));

const day = 24 * 60 * 60 * 1000;
const redmi = { modelId: 'redmi-9c', damage: [] };
const publish = (changes: Partial<Record<RateId, number>>, version = readSaved().rates.version) =>
  asAdmin(() => publishRates({ version, changes }));
const getPrice = async () => {
  const answer = await asAdmin(() => getReviewPrice('EV-20424', redmi));
  if (!answer.ok) throw new Error(answer.error);
  return answer.data;
};

beforeEach(async () => {
  mockNow = new Date('2027-01-02T06:32:46Z').getTime();
  await updateDatabase(() => undefined);
});

test('only an admin gets an answer', async () => {
  await updateDatabase(({ sessions }) => sessions.push({ token: 't', accountId: 'recycler-11' }));
  tokenStore.save('t');
  expect((await getRates()).ok).toBe(false);
  expect((await publishRates({ version: 1, changes: { gold: 1 } })).ok).toBe(false);
});

test('all changes are saved together with who and when, and the next price uses them', async () => {
  const before = await getPrice();
  expect((await publish({ gold: 45000, silver: 440, 'margin.smartphone': 0 })).ok).toBe(true);
  const { values, changed, history } = readSaved().rates;
  expect(values).toMatchObject({ gold: 45000, 'margin.smartphone': 0 });
  // Silver did not change, so it has no new line.
  expect(history.slice(0, 2).map(({ rateId }) => rateId)).toEqual(['gold', 'margin.smartphone']);
  const at = new Date(mockNow).toISOString();
  expect(history[0]).toEqual({ rateId: 'gold', from: 38000, to: 45000, at, by: 'Hina Tariq' });
  expect(changed.gold).toEqual({ at, by: 'Hina Tariq' });
  expect(await getPrice()).not.toEqual(before);
});

test.each([
  [{ gold: 0 }],
  [{ gold: 12.5 }],
  [{ gold: -1 }],
  [{ gold: Number.NaN }],
  [{ gold: 41000, offerHours: 0 }],
  [{ unknown: 5 } as object],
])('%j is refused and nothing is saved', async (changes) => {
  const before = readSaved().rates;
  expect(await publish(changes)).toEqual({ ok: false, error: 'invalid' });
  expect(readSaved().rates).toEqual(before);
});

test('an offer that was sent keeps its price and its time', async () => {
  const sent = () => readSaved().submissions.filter(({ offer }) => offer).map(({ offer }) => offer);
  const before = sent();
  expect(before.length).toBeGreaterThan(0);
  await publish({ gold: 60000, offerHours: 12, 'crackedScreen.smartphone': 900 });
  expect(sent()).toEqual(before);
});

test('the offer time is used for the next offer', async () => {
  await publish({ offerHours: 12 });
  const price = await getPrice();
  if (price.status !== 'price') throw new Error(price.reason);
  const answer = await asAdmin(() =>
    sendOffer('EV-20424', { version: 1, choice: redmi, shownAmount: price.amount }),
  );
  expect(answer.ok).toBe(true);
  const offer = readSaved().submissions.find(({ reference }) => reference === 'EV-20424')?.offer;
  expect(JSON.stringify(offer)).toContain(new Date(mockNow + day / 2).toISOString());
});

test('old material rates block offers until they are confirmed', async () => {
  const confirmedAt = new Date(readSaved().rates.confirmedAt).getTime();
  expect(await publish({})).toEqual({ ok: false, error: 'nothingChanged' });
  mockNow = confirmedAt + 7 * day;
  expect((await getPrice()).status).toBe('price');
  mockNow += 1;
  expect(await getPrice()).toEqual({ status: 'noPrice', reason: 'ratesOutdated' });
  expect((await publish({})).ok).toBe(true);
  expect((await getPrice()).status).toBe('price');
});

test('two admins: the second publish changes nothing and names the first', async () => {
  const { version } = readSaved().rates;
  await asAdmin(() => publishRates({ version, changes: { gold: 41000 } }), 'EV-S001');
  expect(await publish({ gold: 50000 }, version)).toMatchObject({
    ok: false,
    error: 'handled',
    by: 'Asad Mehdi',
  });
  expect(readSaved().rates.values.gold).toBe(41000);
});

test('more than 20% is a large change, and 20% is not', () => {
  expect(isLargeChange(100, 120)).toBe(false);
  expect(isLargeChange(100, 121)).toBe(true);
  expect(isLargeChange(100, 79)).toBe(true);
  expect(isLargeChange(0, 50)).toBe(false);
});
