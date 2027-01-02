import type { StatusTone } from '@/components/StatusLabel';
import type { AgentDay, AgentStop, StopStatus } from '@/types/agent';

/** Always shown as text, so colour is never the only signal. */
export const stopStatuses: Record<StopStatus, { label: string; tone: StatusTone }> = {
  next: { label: 'Next', tone: 'default' },
  scheduled: { label: 'Scheduled', tone: 'default' },
  locationMissing: { label: 'Location missing', tone: 'warning' },
  inProgress: { label: 'In progress', tone: 'default' },
  waiting: { label: 'Waiting for customer', tone: 'warning' },
  approved: { label: 'Approved by customer', tone: 'success' },
  returnDevice: { label: 'Return the device', tone: 'error' },
  collected: { label: 'Collected', tone: 'success' },
  declined: { label: 'Declined by customer', tone: 'neutral' },
  noPrice: { label: 'Closed, no price', tone: 'neutral' },
  noReply: { label: 'Left without a reply', tone: 'neutral' },
  notAvailable: { label: 'Customer not available', tone: 'neutral' },
  cancelled: { label: 'Cancelled by customer', tone: 'neutral' },
};

/** Nothing is left to do, so its row is grey. */
export function isFinished({ status }: AgentStop): boolean {
  return ['collected', 'declined', 'noPrice', 'noReply', 'notAvailable', 'cancelled'].includes(
    status,
  );
}

/** The agent has started and still has to finish it. */
export function isStarted({ status }: AgentStop): boolean {
  return status === 'inProgress' || isAnswerStep(status);
}

/** A revised offer was sent, so the visit opens on the answer and not on the details. */
export function isAnswerStep(status: StopStatus): boolean {
  return status === 'waiting' || status === 'approved' || status === 'returnDevice';
}

/** Such as "3.2 km, about 12 min" for the next stop and "4.1 km after stop 3" for a later one. */
export function describeLeg({ leg, isNext }: AgentStop): string | undefined {
  if (!leg) return undefined;
  if (isNext) return `${leg.kilometres} km, about ${leg.minutes} min`;
  return leg.after === null
    ? `${leg.kilometres} km from the start`
    : `${leg.kilometres} km after stop ${leg.after}`;
}

/** Such as "Stop 5 not included". Undefined when every stop is part of the route. */
export function describeNotIncluded({ notIncluded }: AgentDay): string | undefined {
  if (notIncluded.length === 0) return undefined;
  if (notIncluded.length === 1) return `Stop ${notIncluded[0]} not included`;
  const last = notIncluded[notIncluded.length - 1];
  return `Stops ${notIncluded.slice(0, -1).join(', ')} and ${last} not included`;
}
