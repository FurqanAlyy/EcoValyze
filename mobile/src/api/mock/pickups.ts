// Mock only. Uses the server's clock, which in the mock is the only clock there is.
import { isLahoreArea, type PickupDay, type PickupRequest } from '@/types/pickup';
import type { PickupWindow, Submission } from '@/types/submission';
import { addsUp } from '@/utils/offers';
import { startOfPakistanDay, toIsoDate } from '@/utils/pakistanTime';
import { checkPhone, normalizePhone } from '@/utils/validation';

import type { MockAccount } from './accounts';
import { settings } from './settings';
import { saveSubmission } from './submissions';

const hour = 60 * 60 * 1000;
const startHours: Record<PickupWindow, number> = { '11 am–1 pm': 11, '2–4 pm': 14, '5–7 pm': 17 };
const windows = Object.keys(startHours) as PickupWindow[];

const fullWindows = new Set<string>();

export function resetMockPickups(): void {
  fullWindows.clear();
}
export function fillWindow({ date, timeWindow }: Pick<PickupRequest, 'date' | 'timeWindow'>): void {
  fullWindows.add(`${date} ${timeWindow}`);
}

/** The next days with at least one window that is not full, past or too soon. */
export function findPickupDays(now: Date): PickupDay[] {
  const earliest = now.getTime() + settings.pickupNoticeHours * hour;
  const days: PickupDay[] = [];
  const today = startOfPakistanDay(now).getTime();
  for (let offset = 0; offset < 14 && days.length < settings.pickupDayCount; offset += 1) {
    const midnight = today + offset * 24 * hour;
    const date = toIsoDate(new Date(midnight));
    const isSunday = new Date(date).getUTCDay() === 0;
    const free = windows.filter(
      (window) =>
        midnight + startHours[window] * hour >= earliest && !fullWindows.has(`${date} ${window}`),
    );
    if (!isSunday && free.length > 0) days.push({ date, windows: free });
  }
  return days;
}

export type PickupRefusal = 'notAllowed' | 'invalidDetails' | 'timeUnavailable' | 'noBankAccount';

/** Checks everything again. A second request returns the pickup that exists. */
export function addPickup(
  account: MockAccount,
  submission: Submission,
  request: PickupRequest,
  now: Date,
): Submission | PickupRefusal {
  const { status, offer } = submission;
  if (status === 'pickupScheduled') return submission;
  if (status !== 'offerAccepted' || !offer?.acceptedAt || !addsUp(offer)) return 'notAllowed';
  const address = request.address.trim();
  if (!address || !isLahoreArea(request.area) || checkPhone(request.phone)) return 'invalidDetails';
  const day = findPickupDays(now).find(({ date }) => date === request.date);
  if (!day?.windows.includes(request.timeWindow)) return 'timeUnavailable';
  if (!account.bankAccount) return 'noBankAccount';
  const at = now.toISOString();
  return saveSubmission({
    ...submission,
    status: 'pickupScheduled',
    pickup: {
      date: request.date,
      timeWindow: request.timeWindow,
      address,
      area: request.area,
      phone: normalizePhone(request.phone),
    },
    updatedAt: at,
    statusHistory: [...submission.statusHistory, { status: 'pickupScheduled', at }],
  });
}
