// Mock only. Uses the server's clock, which in the mock is the only clock there is.
import { isLahoreArea, type PickupDay, type PickupRequest } from '@/types/pickup';
import type { Pickup, PickupWindow, Submission } from '@/types/submission';
import { addsUp } from '@/utils/offers';
import { startOfPakistanDay, toIsoDate } from '@/utils/pakistanTime';
import { canChangePickup, isWaitingForApproval } from '@/utils/submissions';
import { checkPhone, normalizePhone } from '@/utils/validation';

import type { MockAccount } from './accounts';
import { locate } from './locations';
import { settings } from './settings';
import { sampleAgent, saveSubmission } from './submissions';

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

export function hasWindowStarted({ date, timeWindow }: Pickup, now: Date): boolean {
  // Midnight in Pakistan at the start of that day.
  const midnight = new Date(`${date}T00:00:00+05:00`).getTime();
  return now.getTime() >= midnight + startHours[timeWindow] * hour;
}

export type PickupRefusal =
  | 'notAllowed'
  | 'invalidDetails'
  | 'timeUnavailable'
  | 'noBankAccount'
  | 'alreadyStarted';

/** Checks everything the customer sent. Returns what to save, without an agent. */
function checkRequest(
  account: MockAccount,
  request: PickupRequest,
  now: Date,
): Pickup | PickupRefusal {
  const address = request.address.trim();
  if (!address || !isLahoreArea(request.area) || checkPhone(request.phone)) return 'invalidDetails';
  const day = findPickupDays(now).find(({ date }) => date === request.date);
  if (!day?.windows.includes(request.timeWindow)) return 'timeUnavailable';
  if (!account.bankAccount) return 'noBankAccount';
  return {
    date: request.date,
    timeWindow: request.timeWindow,
    address,
    area: request.area,
    phone: normalizePhone(request.phone),
    location: locate(address, request.area),
  };
}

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
  // A revised offer that is still open decides the price, so it is answered first.
  if (isWaitingForApproval(submission)) return 'notAllowed';
  const pickup = checkRequest(account, request, now);
  if (typeof pickup === 'string') return pickup;
  const at = now.toISOString();
  return saveSubmission({
    ...submission,
    status: 'pickupScheduled',
    pickup,
    closedVisit: undefined,
    updatedAt: at,
    statusHistory: [...submission.statusHistory, { status: 'pickupScheduled', at }],
  });
}

/** Undefined when the customer may still change or cancel. */
function getRefusal(submission: Submission): PickupRefusal | undefined {
  if (submission.status !== 'pickupScheduled') return 'notAllowed';
  return canChangePickup(submission) ? undefined : 'alreadyStarted';
}

/** A new time or area needs a new agent. Sending the same pickup again changes nothing. */
export function movePickup(
  account: MockAccount,
  submission: Submission,
  request: PickupRequest,
  now: Date,
): Submission | PickupRefusal {
  const refusal = getRefusal(submission);
  const { pickup: current } = submission;
  if (refusal || !current) return refusal ?? 'notAllowed';
  const isSameVisit =
    current.date === request.date &&
    current.timeWindow === request.timeWindow &&
    current.area === request.area;
  const isSame =
    isSameVisit &&
    current.address === request.address.trim() &&
    current.phone === normalizePhone(request.phone);
  if (isSame) return submission;
  const next = checkRequest(account, request, now);
  if (typeof next === 'string') return next;
  const at = now.toISOString();
  return saveSubmission({
    ...submission,
    pickup: isSameVisit ? { ...current, ...next } : { ...next, changedAt: at },
    updatedAt: at,
  });
}

/** Cancelling twice is safe. There is no charge, and the offer closes. */
export function setCancelled(submission: Submission, now: Date): Submission | PickupRefusal {
  if (submission.status === 'cancelled') return submission;
  const refusal = getRefusal(submission);
  if (refusal) return refusal;
  const at = now.toISOString();
  return saveSubmission({
    ...submission,
    status: 'cancelled',
    cancelled: { at },
    updatedAt: at,
    statusHistory: [...submission.statusHistory, { status: 'cancelled', at }],
  });
}

/** A pickup without an agent gets the sample one, for the "Agent has started" test option. */
export function startVerification(submission: Submission, now: Date): Submission {
  const { pickup } = submission;
  if (!pickup || submission.status !== 'pickupScheduled') return submission;
  return saveSubmission({
    ...submission,
    pickup: { ...sampleAgent, ...pickup, verificationStartedAt: now.toISOString() },
  });
}
