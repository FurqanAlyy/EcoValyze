import type { LastAction } from './admin';
import type { DeviceCategory, IsoDateTime } from './submission';

export const materialIds = ['gold', 'palladium', 'silver', 'cobalt', 'copper', 'aluminium'] as const;
export type MaterialId = (typeof materialIds)[number];

/** In the order of the design. */
export const deductionIds = [
  'crackedScreen',
  'worseScreen',
  'scratchedFrame',
  'bentFrame',
  'crackedBack',
  'noPower',
  'battery',
  'chargingPort',
  'speakers',
  'keyboard',
] as const;
export type DeductionId = (typeof deductionIds)[number];

export const ruleIds = ['offerHours', 'ratesMaxAgeDays', 'pickupNoticeHours'] as const;
export type RuleId = (typeof ruleIds)[number];

export type RateId =
  | MaterialId
  | `${'collection' | 'margin' | DeductionId}.${DeviceCategory}`
  | RuleId;

/** Whole numbers. A deduction that a kind of device does not have is always 0. */
export type RateValues = Record<RateId, number>;

/** One amount that was published. */
export type RateChange = { at: IsoDateTime; rateId: RateId; from: number; to: number; by: string };

export type RatesRecord = {
  version: number;
  lastAction?: LastAction;
  values: RateValues;
  changed: Record<RateId, { at: IsoDateTime; by: string }>;
  confirmedAt: IsoDateTime;
  /** Older than the rule allows, so no offer can be made from them. */
  isOutdated: boolean;
  history: RateChange[];
};
