import { getHeatmap } from '@/api/heatmap';
import { updateDatabase } from '@/api/mock/database';
import { tokenStore } from '@/auth/tokenStore';
import type { HeatmapQuery } from '@/types/heatmap';
import { lahoreAreas, type LahoreArea } from '@/types/pickup';
import type { DeviceCategory } from '@/types/submission';

import { asAdmin } from '../../../test/admin';
import { readSaved } from '../../../test/storage';

const mockNow = new Date('2027-01-02T06:32:46Z').getTime();
jest.mock('@/api/mock/clock', () => ({
  clockReady: Promise.resolve(),
  getServerTime: () => mockNow,
}));
jest.mock('@/api/mock/server', () => ({
  ...jest.requireActual<object>('@/api/mock/server'),
  mockDelay: () => Promise.resolve(),
}));

const read = async (query: HeatmapQuery = { days: 30 }) => {
  const answer = await asAdmin(() => getHeatmap(query));
  if (!answer.ok) throw new Error(answer.error);
  return answer.data;
};
/** Only these devices, as [area, how many, category, when]. */
const setDevices = (
  ...groups: [area: LahoreArea, count: number, category?: DeviceCategory, at?: string][]
) =>
  updateDatabase((database) => {
    const [sample] = database.devices;
    if (!sample) throw new Error('There is no sample device.');
    database.submissions = [];
    database.devices = groups.flatMap(([area, count, category = 'smartphone', at], index) =>
      Array.from({ length: count }, (_, number) => ({
        ...sample,
        reference: `EV-${index}${number}`,
        category,
        origin: { area, submittedAt: at ?? '2027-01-01T05:00:00Z' },
      })),
    );
  });

test('only an admin gets an answer', async () => {
  await updateDatabase(({ sessions }) => sessions.push({ token: 't', accountId: 'recycler-11' }));
  tokenStore.save('t');
  expect((await getHeatmap({ days: 30 })).ok).toBe(false);
});

test('an area needs 5 devices, and the others are only named', async () => {
  await setDevices(['Gulberg', 5], ['Cantt', 4], ['DHA', 7]);
  const answer = await read();
  expect(answer.areas).toEqual([
    { area: 'DHA', count: 7 },
    { area: 'Gulberg', count: 5 },
  ]);
  expect(answer.hidden).toContain('Cantt');
  expect(answer.hidden).toHaveLength(lahoreAreas.length - 2);
  // No number and no total that would give them away. The names have no digits.
  expect(JSON.stringify(answer.hidden)).not.toMatch(/\d/);
  expect(Object.keys(answer).sort()).toEqual(['areas', 'hidden', 'smallest']);
});

test('the category and the days count', async () => {
  await setDevices(
    ['Gulberg', 5, 'smartphone'],
    ['Gulberg', 6, 'laptop'],
    // The first moment of the last 7 days in Pakistan, and the last one before it.
    ['DHA', 5, 'tablet', '2026-12-26T19:00:00Z'],
    ['Cantt', 5, 'tablet', '2026-12-26T18:59:59Z'],
  );
  expect((await read({ days: 7 })).areas).toEqual([
    { area: 'Gulberg', count: 11 },
    { area: 'DHA', count: 5 },
  ]);
  expect((await read({ days: 30 })).areas).toHaveLength(3);
  expect((await read({ days: 30, category: 'laptop' })).areas).toEqual([
    { area: 'Gulberg', count: 6 },
  ]);
});

test('each sample reference is counted once', async () => {
  await read();
  const { submissions, devices } = readSaved();
  const counted = [
    ...submissions.map(({ reference }) => reference),
    ...devices.flatMap(({ origin, reference }) => (origin ? [reference] : [])),
  ];
  expect(new Set(counted).size).toBe(counted.length);
  const { areas } = await read({ days: 90 });
  expect(areas.length).toBeGreaterThan(5);
});
