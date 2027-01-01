// Mock only. Builds sample submissions. None of the prices are real.
import type {
  Assessment,
  Device,
  IsoDate,
  IsoDateTime,
  Offer,
  PhotoSource,
  Pkr,
  Submission,
  SubmissionStatus,
} from '@/types/submission';
import { startOfPakistanDay, toIsoDate } from '@/utils/pakistanTime';

const minute = 60 * 1000;
const day = 24 * 60 * minute;

/** A day in Pakistan, counted from today. */
export function getDay(now: Date, daysFromNow: number): IsoDate {
  return toIsoDate(new Date(startOfPakistanDay(now).getTime() + daysFromNow * day));
}

/** A time in Pakistan, such as "14:40". */
export function atTime(date: IsoDate, time: string): IsoDateTime {
  return `${date}T${time}:00+05:00`;
}

/**
 * A few minutes ago (up to 120), but never yesterday. Just after midnight the minutes shrink, so
 * that the order stays the same.
 */
export function minutesAgo(now: Date, minutes: number): IsoDateTime {
  const sinceMidnight = now.getTime() - startOfPakistanDay(now).getTime();
  const scale = Math.min(1, sinceMidnight / (120 * minute));
  return new Date(now.getTime() - minutes * minute * scale).toISOString();
}

/** A day for a pickup. On a Sunday it moves one day away from today. Today is never moved. */
export function getPickupDate(now: Date, daysFromNow: number): IsoDate {
  const date = getDay(now, daysFromNow);
  const isSunday = new Date(date).getUTCDay() === 0;
  return isSunday && daysFromNow !== 0
    ? getDay(now, daysFromNow + Math.sign(daysFromNow))
    : date;
}

/** Only the damage, for the line that describes the device. */
export function createAssessment(number: number, damage?: string): Assessment {
  return {
    id: `mock-assessment-${number}`,
    status: 'identified',
    visibleDamage: damage ? [{ title: damage, detail: '' }] : [],
    undamagedParts: [],
  };
}

export function activeSubmission(
  number: number,
  device: Device,
  photo: PhotoSource,
  history: (readonly [SubmissionStatus, IsoDateTime])[],
): Submission {
  const [, createdAt] = history[0];
  const [status, updatedAt] = history[history.length - 1];
  return {
    id: `mock-submission-${number}`,
    reference: `EV-${number}`,
    status,
    createdAt,
    updatedAt,
    device,
    photos: [{ type: 'front', image: photo }],
    statusHistory: history.map(([step, at]) => ({ status: step, at })),
  };
}

/** The designs give a breakdown only for the Galaxy A12, so the others use made-up shares. */
export function createOffer(number: number, amount: Pkr, createdAt: IsoDateTime): Offer {
  const condition = -Math.round(amount * 0.15);
  const collectionAndProcessing = -Math.round(amount * 0.2);
  const platformMargin = -Math.round(amount * 0.1);
  return {
    id: `mock-offer-${number}`,
    amount,
    breakdown: {
      recoverableMaterials: amount - condition - collectionAndProcessing - platformMargin,
      condition,
      collectionAndProcessing,
      platformMargin,
    },
    ratesUpdatedAt: createdAt,
    createdAt,
    expiresAt: hoursFrom(new Date(createdAt), 48),
  };
}

export function hoursFrom(date: Date, hours: number): IsoDateTime {
  return new Date(date.getTime() + hours * 60 * 60 * 1000).toISOString();
}
