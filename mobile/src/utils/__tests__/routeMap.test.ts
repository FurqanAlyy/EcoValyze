import type { AgentStop } from '@/types/agent';

import { describeLeg, describeNotIncluded } from '../agentStops';
import { placeStops } from '../routeMap';

const size = { width: 360, height: 300 };
const makeStop = (number: number | null, latitude: number, longitude: number): AgentStop => ({
  id: `stop-${number}`,
  number,
  status: 'scheduled',
  isNext: false,
  area: 'DHA',
  timeWindow: '2–4 pm',
  deviceName: 'Oppo A54',
  customerName: 'Test',
  address: 'House 1',
  phone: '03000000000',
  location: { latitude, longitude },
  areaLocation: { latitude: 31.5, longitude: 74.3 },
  leg: null,
});

test('north is up, east is right and every stop is inside the map', () => {
  const points = placeStops([makeStop(1, 31.4, 74.2), makeStop(2, 31.6, 74.4)], size);
  if (!points) throw new Error('No map');
  const [southWest, northEast] = points;
  expect(northEast.y).toBeLessThan(southWest.y);
  expect(northEast.x).toBeGreaterThan(southWest.x);
  for (const { x, y } of points) {
    expect(x).toBeGreaterThanOrEqual(28);
    expect(x).toBeLessThanOrEqual(size.width - 28);
    expect(y).toBeGreaterThanOrEqual(28);
    expect(y).toBeLessThanOrEqual(size.height - 28);
  }
});

test('stops at the same address can each be tapped', () => {
  const same = [1, 2, 3, 4].map((number) => makeStop(number, 31.47, 74.27));
  const points = placeStops(same, size) ?? [];
  expect(points).toHaveLength(4);
  points.forEach((a, index) => {
    for (const b of points.slice(index + 1)) {
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(44);
    }
  });
});

test('a location that is not valid gives no map, and a cancelled stop is not drawn', () => {
  expect(placeStops([makeStop(1, NaN, 74.3)], size)).toBeNull();
  expect(placeStops([makeStop(1, 200, 74.3)], size)).toBeNull();
  expect(placeStops([makeStop(null, 31.4, 74.3)], size)).toEqual([]);
});

test('describes distances and what is not included', () => {
  const stop = makeStop(4, 31.4, 74.3);
  const leg = { kilometres: 4.1, minutes: 15, after: 3 };
  expect(describeLeg({ ...stop, leg })).toBe('4.1 km after stop 3');
  expect(describeLeg({ ...stop, leg, isNext: true })).toBe('4.1 km, about 15 min');
  expect(describeLeg({ ...stop, leg: { ...leg, after: null } })).toBe('4.1 km from the start');
  const day = { date: '', stops: [], collectedCount: 0, totalCount: 6, totalKilometres: 0 };
  expect(describeNotIncluded({ ...day, notIncluded: [] })).toBeUndefined();
  expect(describeNotIncluded({ ...day, notIncluded: [5] })).toBe('Stop 5 not included');
  expect(describeNotIncluded({ ...day, notIncluded: [1, 2, 5] })).toBe(
    'Stops 1, 2 and 5 not included',
  );
});
