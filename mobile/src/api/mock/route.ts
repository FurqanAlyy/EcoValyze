// Mock only. The server decides the order of the day. The app only displays it.
import type { AgentDay, AgentStop, StopStatus } from '@/types/agent';
import type { Coordinates } from '@/types/pickup';
import type { Pickup, PickupWindow, Submission } from '@/types/submission';
import { toIsoDate } from '@/utils/pakistanTime';
import { getSubmissionName, getVisitOffer, isWaitingForApproval } from '@/utils/submissions';

import { findById, type MockAccount } from './accounts';
import { estimateLeg, getAreaCentre, startOfDay } from './locations';
import { findVisitsOf } from './submissions';
import { findClosedVisits } from './visitRecords';

const windowOrder: PickupWindow[] = ['11 am–1 pm', '2–4 pm', '5–7 pm'];

export type Visit = {
  customer: MockAccount;
  /** As it was during the visit, when `closed` is set. */
  submission: Submission;
  pickup: Pickup;
  /** How a visit ended that removed the pickup from the submission. */
  closed?: 'noPrice' | 'noReply' | 'notAvailable';
};

/** The agent's visits today. A visit that was moved to another day or agent is not here. */
export function findVisitsToday(agentId: string, now: Date): Visit[] {
  const today = toIsoDate(now);
  const visits = findVisitsOf(agentId, now).flatMap(({ customer, submission }): Visit[] => {
    const { pickup } = submission;
    return pickup?.date === today ? [{ customer, submission, pickup }] : [];
  });
  // Their pickup is gone, but the agent still sees that the visit was made.
  const closed = findClosedVisits(agentId).flatMap(({ customerId, submission, outcome }): Visit[] => {
    const customer = findById(customerId);
    const { pickup } = submission;
    const isReplaced = visits.some((visit) => visit.submission.id === submission.id);
    return customer && pickup?.date === today && !isReplaced
      ? [
          {
            customer,
            submission,
            pickup,
            closed: outcome === 'noReply' || outcome === 'notAvailable' ? outcome : 'noPrice',
          },
        ]
      : [];
  });
  return [...visits, ...closed];
}

export function isCollected({ status }: Submission): boolean {
  return status === 'deviceVerified' || status === 'paid';
}

/** Nothing is left to do. A declined device keeps its place until the agent has returned it. */
function isOff({ submission, pickup, closed }: Visit): boolean {
  return (
    closed !== undefined ||
    submission.status === 'cancelled' ||
    (submission.status === 'declined' && pickup.closedAt !== undefined)
  );
}

/**
 * Time windows first. Inside a window, the nearest stop to the one before. Stops without a
 * location come last in their window, because their distance is not known.
 */
export function orderVisits(visits: Visit[]): Visit[] {
  const ordered: Visit[] = [];
  let position = startOfDay;
  for (const window of windowOrder) {
    const inWindow = visits.filter(({ pickup }) => pickup.timeWindow === window);
    const located = inWindow.filter(({ pickup }) => pickup.location);
    while (located.length > 0) {
      const from = position;
      const distances = located.map(({ pickup }) => getDistance(from, pickup.location));
      const [nearest] = located.splice(distances.indexOf(Math.min(...distances)), 1);
      ordered.push(nearest);
      position = nearest.pickup.location ?? position;
    }
    ordered.push(...inWindow.filter(({ pickup }) => !pickup.location));
  }
  return ordered;
}

function getDistance(from: Coordinates, to: Coordinates | undefined): number {
  return to ? estimateLeg(from, to).kilometres : Infinity;
}

export function buildDay(visits: Visit[], now: Date): AgentDay {
  const planned = orderVisits(visits.filter((visit) => !isOff(visit)));
  const left = planned.filter(({ submission }) => !isCollected(submission));
  // A visit that has started is finished first, even out of order.
  const next = left.find(({ pickup }) => pickup.verificationStartedAt) ?? left[0];

  let previous: { location: Coordinates; number: number | null } = {
    location: startOfDay,
    number: null,
  };
  const stops = planned.map((visit, index): AgentStop => {
    const number = index + 1;
    const { location } = visit.pickup;
    const leg = location
      ? { ...estimateLeg(previous.location, location), after: previous.number }
      : null;
    if (location) previous = { location, number };
    return toStop(visit, { number, leg, isNext: visit === next });
  });
  return {
    date: toIsoDate(now),
    stops: [
      ...stops,
      ...visits
        .filter(isOff)
        .map((visit) => toStop(visit, { number: null, leg: null, isNext: false })),
    ],
    collectedCount: planned.length - left.length,
    totalCount: planned.length,
    totalKilometres:
      Math.round(stops.reduce((sum, { leg }) => sum + (leg?.kilometres ?? 0), 0) * 10) / 10,
    notIncluded: stops.flatMap(({ number, location }) =>
      location || number === null ? [] : [number],
    ),
  };
}

function getStatus({ submission, pickup, closed }: Visit, isNext: boolean): StopStatus {
  if (closed) return closed;
  if (submission.status === 'cancelled') return 'cancelled';
  if (submission.status === 'declined') return pickup.closedAt ? 'declined' : 'returnDevice';
  if (isCollected(submission)) return 'collected';
  if (isWaitingForApproval(submission)) return 'waiting';
  if (getVisitOffer(submission)?.decision === 'approved') return 'approved';
  if (pickup.verificationStartedAt) return 'inProgress';
  if (!pickup.location) return 'locationMissing';
  return isNext ? 'next' : 'scheduled';
}

/** Picks each field by name, so nothing else about the customer can reach the agent. */
function toStop(
  visit: Visit,
  { number, leg, isNext }: Pick<AgentStop, 'number' | 'leg' | 'isNext'>,
): AgentStop {
  const { customer, submission, pickup } = visit;
  const off = isOff(visit);
  return {
    id: submission.id,
    number,
    status: getStatus(visit, isNext),
    isNext,
    area: pickup.area,
    timeWindow: pickup.timeWindow,
    deviceName: getSubmissionName(submission),
    customerName: customer.fullName,
    address: off ? null : pickup.address,
    phone: off ? null : pickup.phone,
    location: off ? null : (pickup.location ?? null),
    areaLocation: getAreaCentre(pickup.area),
    leg,
  };
}
