// Mock only. Sample rates and who changed them, as in the designs. Dates are counted from today.
import type { RateChange, RateId, RateValues } from '@/types/rates';
import { rateIds } from '@/utils/rates';

import type { StoredRates } from './database';
import { atTime, getDay } from './dates';

const values: RateValues = {
  gold: 38000,
  palladium: 33000,
  silver: 440,
  cobalt: 7250,
  copper: 2600,
  aluminium: 600,
  // Collection, margin and deductions are those of the mobile app.
  'collection.smartphone': 310,
  'collection.laptop': 1300,
  'collection.tablet': 420,
  'margin.smartphone': 120,
  'margin.laptop': 500,
  'margin.tablet': 180,
  'crackedScreen.smartphone': 180,
  'crackedScreen.laptop': 900,
  'crackedScreen.tablet': 320,
  'worseScreen.smartphone': 100,
  'worseScreen.laptop': 600,
  'worseScreen.tablet': 160,
  'scratchedFrame.smartphone': 40,
  'scratchedFrame.laptop': 120,
  'scratchedFrame.tablet': 60,
  'bentFrame.smartphone': 150,
  'bentFrame.laptop': 450,
  'bentFrame.tablet': 220,
  'crackedBack.smartphone': 200,
  'crackedBack.laptop': 250,
  'crackedBack.tablet': 240,
  'noPower.smartphone': 380,
  'noPower.laptop': 1400,
  'noPower.tablet': 520,
  'battery.smartphone': 120,
  'battery.laptop': 500,
  'battery.tablet': 180,
  'chargingPort.smartphone': 80,
  'chargingPort.laptop': 250,
  'chargingPort.tablet': 90,
  'speakers.smartphone': 60,
  'speakers.laptop': 150,
  'speakers.tablet': 70,
  'keyboard.smartphone': 0,
  'keyboard.laptop': 450,
  'keyboard.tablet': 0,
  offerHours: 48,
  ratesMaxAgeDays: 7,
  pickupNoticeHours: 3,
};

const hina = 'Hina Tariq';
const asad = 'Asad Mehdi';
const changes: [days: number, time: string, rateId: RateId, from: number, by: string][] = [
  [3, '09:00', 'gold', 37200, hina],
  [3, '09:00', 'palladium', 33600, hina],
  [3, '09:00', 'silver', 425, hina],
  [11, '16:15', 'copper', 2540, asad],
  [18, '10:30', 'cobalt', 7400, asad],
  [18, '10:30', 'aluminium', 580, asad],
  [32, '09:05', 'collection.smartphone', 290, asad],
  [32, '09:00', 'crackedScreen.smartphone', 170, hina],
  [32, '09:00', 'noPower.smartphone', 360, hina],
  [32, '08:55', 'offerHours', 24, asad],
  [62, '09:00', 'margin.smartphone', 100, asad],
];

export function createRates(now: Date): StoredRates {
  const history = changes.map(([days, time, rateId, from, by]): RateChange => ({
    at: atTime(getDay(now, -days), time),
    rateId,
    from,
    to: values[rateId],
    by,
  }));
  const first = atTime(getDay(now, -32), '09:00');
  const changed = Object.fromEntries(
    rateIds.map((id) => {
      const last = history.find(({ rateId }) => rateId === id);
      const by = last?.by ?? (id.startsWith('collection') || id.startsWith('margin') ? asad : hina);
      return [id, { at: last?.at ?? first, by }];
    }),
  ) as StoredRates['changed'];
  return {
    version: 1,
    values,
    changed,
    confirmedAt: history[0]?.at ?? first,
    history,
  };
}
