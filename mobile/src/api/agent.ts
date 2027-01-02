// Mock implementation. Replace the function bodies with HTTP calls when the backend is ready.
import type { AgentDay, AgentPickup, AgentProfile } from '@/types/agent';
import { isLahoreArea, type LahoreArea } from '@/types/pickup';
import type { Result } from '@/types/result';
import type { Submission } from '@/types/submission';
import { toIsoDate } from '@/utils/pakistanTime';
import { canChangePickup, getAgreedPrice } from '@/utils/submissions';

import type { MockAccount } from './mock/accounts';
import { getKnownDamage } from './mock/checks';
import { locate } from './mock/locations';
import { takeAgentProblem } from './mock/options';
import { hasWindowStarted, startVerification as setStarted } from './mock/pickups';
import { withAgent } from './mock/request';
import { buildDay, findVisitsToday, isCollected } from './mock/route';
import { fail, succeed } from './mock/server';
import { saveSubmission } from './mock/submissions';

export type AgentError = 'invalidSession' | 'network';
/** `notFound`: not assigned to this agent today. */
export type VisitError = AgentError | 'notFound';

/** Today's pickups of the logged-in agent, and of no one else, in route order. */
export function getToday(): Promise<Result<AgentDay, AgentError>> {
  return withAgent(({ account, now }) => {
    if (takeAgentProblem('noConnection')) return fail('network');
    return succeed(buildToday(account, now));
  });
}

/** The same day, for the map. */
export function getRoute(): Promise<Result<AgentDay, AgentError>> {
  return withAgent(({ account, now }) => {
    if (takeAgentProblem('noConnection')) return fail('network');
    const mapFails = takeAgentProblem('mapFails');
    const day = buildToday(account, now);
    if (!mapFails) return succeed(day);
    const broken = { latitude: NaN, longitude: NaN };
    return succeed({
      ...day,
      stops: day.stops.map((stop) => ({ ...stop, location: stop.location && broken })),
    });
  });
}

function buildToday(account: MockAccount, now: Date): AgentDay {
  const visits = takeAgentProblem('noPickups') ? [] : findVisitsToday(account.id, now);
  return buildDay(
    takeAgentProblem('allCollected')
      ? visits.map((visit) => ({
          ...visit,
          submission: { ...visit.submission, status: 'deviceVerified' as const },
        }))
      : visits,
    now,
  );
}

const powerAnswers = { yes: 'Yes', no: 'No', notSure: 'Not sure' } as const;

function describeCondition(submission: Submission): AgentPickup['condition'] {
  const { device, review, assessment } = submission;
  const known = getKnownDamage(submission);
  const isKnown = (part: string) =>
    known.some(({ label }) => label.toLowerCase().includes(part.toLowerCase()));
  const found = review ?? assessment;
  const damage = (found?.visibleDamage ?? []).map(({ title, detail }) =>
    detail ? { label: title, value: detail } : { label: 'Damage', value: title },
  );
  return [
    { label: 'Powers on', value: powerAnswers[device.powersOn] },
    ...(damage.length > 0 ? damage : [{ label: 'Visible damage', value: 'None' }]),
    ...known.map(({ finding }) => ({ label: 'Found at the last visit', value: finding })),
    ...(found?.undamagedParts ?? []).filter((part) => !isKnown(part)).map((part) => ({ label: part, value: 'No damage' })),
  ];
}

/** Undefined unless it is assigned to this agent for today. */
function findPickup(account: MockAccount, id: string, now: Date): AgentPickup | undefined {
  const visits = findVisitsToday(account.id, now);
  const day = buildDay(visits, now);
  const stop = day.stops.find((item) => item.id === id);
  const visit = visits.find(({ submission: { id: submissionId } }) => submissionId === id);
  if (!stop || !visit) return undefined;
  const { submission } = visit;
  const isOff = stop.number === null;
  const { storage } = submission.device;
  return {
    date: day.date,
    stop,
    totalCount: day.totalCount,
    storage: storage === 'notSure' ? undefined : storage,
    photos: isOff ? [] : submission.photos,
    condition: isOff ? [] : describeCondition(submission),
    agreedOffer: isOff ? null : (getAgreedPrice(submission) ?? null),
    canStart: !visit.closed && canChangePickup(submission),
    canReportNotAvailable:
      !visit.closed && canChangePickup(submission) && hasWindowStarted(visit.pickup, now),
  };
}

export function getAgentPickup(id: string): Promise<Result<AgentPickup, VisitError>> {
  return withAgent(({ account, now }) => {
    if (takeAgentProblem('noConnection')) return fail('network');
    const pickup = findPickup(account, id, now);
    return pickup ? succeed(pickup) : fail('notFound');
  });
}

/**
 * From this moment the customer can no longer change or cancel the pickup. Starting twice keeps
 * the first time.
 */
export function startVerification(
  id: string,
): Promise<Result<AgentPickup, VisitError | 'alreadyStarted' | 'notAllowed'>> {
  return withAgent(({ account, now }) => {
    if (takeAgentProblem('noConnection')) return fail('network');
    const visit = findVisitsToday(account.id, now).find(({ submission: { id: own } }) => own === id);
    if (!visit) return fail('notFound');
    const { submission } = visit;
    if (visit.closed) return fail('notAllowed');
    // Starting is possible as long as the customer can still change the pickup.
    if (!canChangePickup(submission)) {
      return fail(
        submission.status === 'pickupScheduled' || isCollected(submission)
          ? 'alreadyStarted'
          : 'notAllowed',
      );
    }
    setStarted(submission, now);
    const started = findPickup(account, id, now);
    return started ? succeed(started) : fail('notFound');
  });
}

export type VisitAddressError = VisitError | 'notAllowed' | 'invalidDetails';

/**
 * Adds the address that the agent got by phone, only when it is missing and only to this pickup.
 * The customer's saved addresses do not change.
 */
export function saveVisitAddress(
  id: string,
  input: { address: string; area: LahoreArea },
): Promise<Result<AgentPickup, VisitAddressError>> {
  return withAgent(({ account, now }) => {
    if (takeAgentProblem('noConnection')) return fail('network');
    const visit = findVisitsToday(account.id, now).find(({ submission }) => submission.id === id);
    if (!visit) return fail('notFound');
    const { submission, pickup } = visit;
    if (visit.closed || submission.status !== 'pickupScheduled' || pickup.location) return fail('notAllowed');
    const address = input.address.trim();
    const location = isLahoreArea(input.area) ? locate(address, input.area) : undefined;
    if (!location) return fail('invalidDetails');
    saveSubmission({
      ...submission,
      pickup: { ...pickup, address, area: input.area, location },
      updatedAt: now.toISOString(),
    });
    const saved = findPickup(account, id, now);
    return saved ? succeed(saved) : fail('notFound');
  });
}

export function getAgentProfile(): Promise<Result<AgentProfile, AgentError>> {
  return withAgent(({ account, now }) => {
    const visits = findVisitsToday(account.id, now);
    const collected = visits.filter(({ submission }) => isCollected(submission));
    const { totalCount } = buildDay(visits, now);
    return succeed({
      fullName: account.fullName,
      agentCode: account.agentCode ?? '',
      phone: account.phone,
      date: toIsoDate(now),
      collectedValue: collected.reduce(
        (sum, { submission }) => sum + (getAgreedPrice(submission) ?? 0),
        0,
      ),
      collectedCount: collected.length,
      leftCount: totalCount - collected.length,
    });
  });
}
