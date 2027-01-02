import { getAuctions, getLotDevices } from '@/api/auctions';
import { updateDatabase } from '@/api/mock/database';
import { tokenStore } from '@/auth/tokenStore';

import { readSaved } from '../../../test/storage';

jest.mock('@/api/mock/server', () => ({
  ...jest.requireActual<object>('@/api/mock/server'),
  mockDelay: () => Promise.resolve(),
}));

test('a recycler never gets the area a device came from', async () => {
  await updateDatabase(({ sessions }) => sessions.push({ token: 't', accountId: 'recycler-11' }));
  tokenStore.save('t');
  const { auctions, devices } = readSaved();
  expect(devices.some(({ origin }) => origin)).toBe(true);
  const answers = await Promise.all([
    getAuctions({ search: '', tab: '', filters: {}, page: 1 }),
    ...auctions.map(({ id }) => getLotDevices(id)),
  ]);
  expect(answers.some(({ ok }) => ok)).toBe(true);
  expect(JSON.stringify(answers)).not.toMatch(/origin|submittedAt|Johar Town|Model Town|Gulberg/);
});
