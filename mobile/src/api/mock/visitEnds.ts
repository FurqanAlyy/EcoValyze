// Mock only. The ways in which a visit ends. Each one saves who did it, when and why.
import type { ClosedVisit, PhotoSource, RevisedOffer, Submission } from '@/types/submission';
import type { NoPriceReason } from '@/types/verification';
import { getAgreedPrice } from '@/utils/submissions';

import type { MockAccount } from './accounts';
import { getChecks, type InspectedItem } from './checks';
import type { Visit } from './route';
import { settings } from './settings';
import { saveSubmission } from './submissions';
import { addRecord, type Inspection, type VisitRecord } from './visitRecords';

export function toInspection(
  items: InspectedItem[],
  photos: PhotoSource[],
  notes: string,
): Inspection {
  return { items, photos, notes: notes.trim() || undefined };
}

/** The samples start with a revised offer for a cracked back, so what the agent sent is made up. */
function getSampleInspection(submission: Submission): Inspection {
  return {
    items: getChecks(submission).map(({ id, name, declared }) => ({
      id,
      name,
      declared,
      actual: id === 'back' ? 'Cracked' : null,
    })),
    photos: submission.revisedOffer?.evidencePhotos ?? [],
  };
}

function record(
  { customer, submission }: Visit,
  agent: MockAccount,
  inspection: Inspection | undefined,
  details: Pick<VisitRecord, 'outcome' | 'price'>,
  now: Date,
): void {
  addRecord({
    ...details,
    customerId: customer.id,
    agentId: agent.id,
    agentName: agent.fullName,
    endedAt: now.toISOString(),
    inspection,
    submission,
  });
}

/** The admin sends the payment later. */
export function handOver(
  visit: Visit,
  agent: MockAccount,
  inspection: Inspection | undefined,
  now: Date,
): void {
  const { submission } = visit;
  const at = now.toISOString();
  const found = inspection ?? getSampleInspection(submission);
  record(visit, agent, found, { outcome: 'collected', price: getAgreedPrice(submission) }, now);
  saveSubmission({
    ...submission,
    status: 'deviceVerified',
    updatedAt: at,
    statusHistory: [...submission.statusHistory, { status: 'deviceVerified', at }],
  });
}

/** The status is already Declined, since the customer answered. */
export function returnDevice(
  visit: Visit,
  agent: MockAccount,
  inspection: Inspection | undefined,
  now: Date,
): void {
  const at = now.toISOString();
  const found = inspection ?? getSampleInspection(visit.submission);
  record(visit, agent, found, { outcome: 'returned' }, now);
  saveSubmission({
    ...visit.submission,
    pickup: { ...visit.pickup, closedAt: at },
    updatedAt: at,
  });
}

/** The offer and pickup are cancelled. They stay in the record for the admin. */
export function closeWithoutPrice(
  visit: Visit,
  agent: MockAccount,
  reason: NoPriceReason,
  inspection: Inspection,
  now: Date,
): void {
  const { submission } = visit;
  const at = now.toISOString();
  record(visit, agent, inspection, { outcome: reason }, now);
  saveSubmission({
    ...submission,
    status: 'underReview',
    reviewReason: reason,
    photoRequest: undefined,
    review: undefined,
    offer: undefined,
    revisedOffer: undefined,
    pickup: undefined,
    updatedAt: at,
    statusHistory: [...submission.statusHistory, { status: 'underReview', at }],
  });
}

/** The pickup is over but the accepted offer stays, so the customer can book again. */
function endPickup(
  { submission, pickup }: Visit,
  reason: ClosedVisit['reason'],
  revisedOffer: RevisedOffer | undefined,
  now: Date,
): void {
  const at = now.toISOString();
  saveSubmission({
    ...submission,
    status: 'offerAccepted',
    revisedOffer,
    pickup: undefined,
    closedVisit: { at, reason, pickup },
    updatedAt: at,
    statusHistory: [...submission.statusHistory, { status: 'offerAccepted', at }],
  });
}

/** The customer keeps the device and can still answer the revised offer for a while. */
export function leaveWithoutReply(
  visit: Visit,
  agent: MockAccount,
  revisedOffer: RevisedOffer,
  inspection: Inspection | undefined,
  now: Date,
): void {
  const found = inspection ?? getSampleInspection(visit.submission);
  record(visit, agent, found, { outcome: 'noReply' }, now);
  const expiresAt = new Date(now.getTime() + settings.revisedOfferHours * 60 * 60 * 1000);
  endPickup(visit, 'noReply', { ...revisedOffer, expiresAt: expiresAt.toISOString() }, now);
}

/** Nobody was there, so nothing was checked and the price is what it was. */
export function closeNotAvailable(visit: Visit, agent: MockAccount, now: Date): void {
  record(visit, agent, undefined, { outcome: 'notAvailable' }, now);
  endPickup(visit, 'notAvailable', visit.submission.revisedOffer, now);
}
