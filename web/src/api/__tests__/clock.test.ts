import { getServerTime } from '@/api/mock/clock';
import { getServerNow } from '@/utils/serverClock';

afterEach(() => jest.restoreAllMocks());

test('changing the clock of the computer does not change the time of the server', () => {
  const before = getServerTime();
  jest.spyOn(Date, 'now').mockReturnValue(before + 24 * 60 * 60 * 1000);
  expect(getServerTime() - before).toBeLessThan(1000);
});

test('the page counts on from the time of the server', () => {
  const receivedAt = performance.now();
  jest.spyOn(performance, 'now').mockReturnValue(receivedAt + 1500);
  jest.spyOn(Date, 'now').mockReturnValue(0);
  expect(getServerNow({ serverTime: 10_000, receivedAt })).toBe(11_500);
});
