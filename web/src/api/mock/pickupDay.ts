// Mock only. The order, distance and total of a day, with the same rules as in the mobile app.
import type { PickupGroup, PickupStop } from '@/types/adminPickup';
import type { Coordinates } from '@/types/pickup';
import type { IsoDate, PickupWindow } from '@/types/submission';

import { toLastAction } from './admin';
import type { AdminStamp, Database, StoredSubmission } from './database';
import { estimateLeg, getAreaCentre, startOfDay } from './locations';
import { getDeviceName, isCollected } from './submissions';

export const windowOrder: PickupWindow[] = ['11 am–1 pm', '2–4 pm', '5–7 pm'];

type Planned = StoredSubmission & { pickup: NonNullable<StoredSubmission['pickup']> };

/** Not the closed visits: their submissions have no pickup any more. */
export function findPickups({ submissions }: Database, date: IsoDate): Planned[] {
  return submissions.filter(
    (submission): submission is Planned =>
      submission.pickup?.date === date &&
      (submission.status === 'pickupScheduled' || isCollected(submission.status)),
  );
}

/** What the agent still has to do in that time window. */
export function countStops(
  database: Database,
  agentId: string,
  { date, timeWindow }: Pick<Planned['pickup'], 'date' | 'timeWindow'>,
): number {
  return findPickups(database, date).filter(
    ({ pickup, status }) =>
      pickup.agentId === agentId && pickup.timeWindow === timeWindow && !isCollected(status),
  ).length;
}

/**
 * Time windows first. Inside a window, the nearest stop to the one before. Stops without a location
 * come last in their window, because their distance is not known.
 */
function orderStops(all: readonly Planned[]): Planned[] {
  const ordered: Planned[] = [];
  let position = startOfDay;
  for (const window of windowOrder) {
    const inWindow = all.filter(({ pickup }) => pickup.timeWindow === window);
    const located = inWindow.filter(({ pickup }) => pickup.location);
    while (located.length > 0) {
      const from = position;
      const distances = located.map(({ pickup }) => getDistance(from, pickup.location));
      const [nearest] = located.splice(distances.indexOf(Math.min(...distances)), 1);
      if (!nearest) break;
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

export function toGroup(
  all: readonly Planned[],
  agent: { agentId: string; agentName: string } | undefined,
  stamp: AdminStamp,
): PickupGroup {
  const own = all.filter(({ pickup }) => pickup.agentId === agent?.agentId);
  // Without an agent there is no route, only the time.
  const ordered = agent
    ? orderStops(own)
    : [...own].sort(
        (a, b) =>
          windowOrder.indexOf(a.pickup.timeWindow) - windowOrder.indexOf(b.pickup.timeWindow),
      );
  const left = ordered.filter(({ status }) => !isCollected(status));
  // A visit that has started is finished first, even out of order.
  const next = agent && (left.find(({ pickup }) => pickup.verificationStartedAt) ?? left[0]);
  let position = startOfDay;
  let kilometres = 0;
  for (const { location } of ordered.map(({ pickup }) => pickup)) {
    if (!agent || !location) continue;
    kilometres += estimateLeg(position, location).kilometres;
    position = location;
  }
  return {
    ...agent,
    stops: ordered.map((item, index) => toStop(item, index + 1, item === next, stamp)),
    kilometres: Math.round(kilometres * 10) / 10,
    notOnRoute: agent ? ordered.filter(({ pickup }) => !pickup.location).length : 0,
    left: left.length,
  };
}

function toStop(
  submission: Planned,
  number: number,
  isNext: boolean,
  stamp: AdminStamp,
): PickupStop {
  const { reference, version, customer, status, pickup } = submission;
  const collected = isCollected(status);
  return {
    reference,
    version,
    lastAction: toLastAction(submission, stamp),
    number,
    timeWindow: pickup.timeWindow,
    area: pickup.area,
    address: pickup.address,
    location: pickup.location ?? undefined,
    areaLocation: getAreaCentre(pickup.area),
    deviceName: getDeviceName(submission),
    customerName: customer.name,
    phone: pickup.phone,
    status,
    isCollected: collected,
    isNext,
    locked: collected ? 'collected' : pickup.verificationStartedAt ? 'started' : undefined,
    agentId: pickup.agentId,
    agentName: pickup.agentName,
    locationAskedAt: pickup.locationAskedAt,
  };
}
