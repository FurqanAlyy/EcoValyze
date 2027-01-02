// Mock implementation. Replace the function bodies with HTTP calls when the backend is ready.
// Only for admins: every function goes through `readAsAdmin` or `changeAsAdmin`.
import type { AdminError, Handled } from '@/types/admin';
import type { Agent, PickupDay } from '@/types/adminPickup';
import { lahoreAreas, type LahoreArea } from '@/types/pickup';
import type { Result } from '@/types/result';
import type { IsoDate } from '@/types/submission';
import { toIsoDate } from '@/utils/pakistanTime';

import { getAccountStatus } from './mock/accounts';
import { changeAsAdmin, findUnchanged, readAsAdmin, toHandled } from './mock/admin';
import type { Database, StoredAccount } from './mock/database';
import { locate } from './mock/locations';
import { countStops, findPickups, toGroup } from './mock/pickupDay';
import { fail, succeed } from './mock/server';
import { settings } from './mock/settings';
import { isCollected, logAction, saveChange } from './mock/submissions';

type ChangeError = AdminError | 'notFound' | 'started';

/** One day, grouped and in order. Without a date it is today in Pakistan. */
export function getPickupDay(date?: IsoDate): Promise<Result<PickupDay, AdminError>> {
  return readAsAdmin(({ database, stamp, now }) => {
    const today = toIsoDate(new Date(now));
    const shown = date ?? today;
    const pickups = findPickups(database, shown);
    const agents = database.accounts.filter(({ role }) => role === 'agent').map(toAgent);
    const busy = agents.filter(({ id }) => pickups.some(({ pickup }) => pickup.agentId === id));
    return succeed({
      date: shown,
      today,
      total: pickups.length,
      collected: pickups.filter(({ status }) => isCollected(status)).length,
      agents,
      groups: [
        toGroup(pickups, undefined, stamp),
        ...busy.map(({ id, name }) => toGroup(pickups, { agentId: id, agentName: name }, stamp)),
      ],
      closed: database.visits
        .filter(({ pickup }) => pickup.date === shown)
        .map(({ pickup, found: _found, ...visit }) => ({
          ...visit,
          timeWindow: pickup.timeWindow,
          area: pickup.area,
          address: pickup.address,
          status:
            database.submissions.find(({ reference }) => reference === visit.reference)?.status ??
            'cancelled',
        })),
    });
  });
}

/**
 * Without an agent the pickup waits for one again. With too many stops in the time window the admin
 * is asked first, and sends the same request with `evenIfBusy`.
 */
export function assignAgent(
  reference: string,
  { version, agentId, evenIfBusy }: { version: number; agentId?: string; evenIfBusy?: boolean },
): Promise<
  | Result<undefined, ChangeError | 'agentNotActive'>
  | Handled
  | { ok: false; error: 'tooManyStops'; stopCount: number }
> {
  return changeAsAdmin(({ database, stamp }) => {
    const found = findOpenPickup(database, reference, version);
    if (!found.ok) return found;
    const { submission, pickup } = found;
    if (pickup.agentId === agentId) return succeed(undefined);
    if (agentId === undefined) {
      saveChange(submission, { pickup: { ...pickup, ...toPickupAgent(undefined) } }, stamp);
      logAction(database, reference, stamp, 'Agent removed', pickup.agentName);
      return succeed(undefined);
    }
    const agent = database.accounts.find(({ id, role }) => id === agentId && role === 'agent');
    if (!agent || toAgent(agent).status !== 'active') return fail('agentNotActive');
    const stopCount = countStops(database, agentId, pickup);
    if (stopCount >= settings.stopsPerWindow && !evenIfBusy) {
      return { ok: false as const, error: 'tooManyStops' as const, stopCount };
    }
    saveChange(
      submission,
      { pickup: { ...pickup, ...toPickupAgent(agent) } },
      stamp,
    );
    logAction(database, reference, stamp, 'Agent assigned', agent.fullName);
    return succeed(undefined);
  });
}

/** The customer gets a message. The address stays as it is until they answer. */
export function askForLocation(
  reference: string,
  { version }: { version: number },
): Promise<Result<undefined, ChangeError> | Handled> {
  return changeAsAdmin(({ database, stamp }) => {
    const found = findOpenPickup(database, reference, version);
    if (!found.ok) return found;
    const { submission, pickup } = found;
    saveChange(submission, { pickup: { ...pickup, locationAskedAt: stamp.at } }, stamp);
    logAction(database, reference, stamp, 'Location asked');
    return succeed(undefined);
  });
}

/** What the customer said on the phone. `isFound` is false when it is still not on the map. */
export function saveLocation(
  reference: string,
  { version, address, area }: { version: number; address: string; area: LahoreArea },
): Promise<Result<{ isFound: boolean }, ChangeError | 'addressMissing'> | Handled> {
  return changeAsAdmin(({ database, stamp }) => {
    const found = findOpenPickup(database, reference, version);
    if (!found.ok) return found;
    const { submission, pickup } = found;
    const text = address.trim().replace(/\s+/g, ' ');
    if (!text || !lahoreAreas.includes(area)) return fail('addressMissing');
    const location = locate(text, area);
    saveChange(submission, { pickup: { ...pickup, address: text, area, location } }, stamp);
    logAction(database, reference, stamp, 'Address changed', `${text}, ${area}`);
    return succeed({ isFound: Boolean(location) });
  });
}

/** Nothing can be changed once the agent has started to verify the device. */
function findOpenPickup(database: Database, reference: string, version: number) {
  const found = findUnchanged(database, reference, version);
  if (!found.ok) return found;
  const { submission } = found;
  const { pickup, status } = submission;
  if (!pickup || status !== 'pickupScheduled') return toHandled(submission);
  return pickup.verificationStartedAt
    ? fail('started')
    : { ok: true as const, submission, pickup };
}

function toPickupAgent(agent: StoredAccount | undefined) {
  return { agentId: agent?.id, agentName: agent?.fullName, agentPhone: agent?.phone };
}

function toAgent(account: StoredAccount): Agent {
  return { id: account.id, name: account.fullName, status: getAccountStatus(account) };
}
