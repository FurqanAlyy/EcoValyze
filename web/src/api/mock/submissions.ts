// Mock only. The rules for submissions, the same as in mobile/src/api/mock.
import type { Pkr, SubmissionStatus } from '@/types/submission';

import type {
  AdminStamp,
  Database,
  StoredSubmission,
  StoredVisit,
} from './database';
import { getModelName } from './rates';

/** Saves what changed. Without a stamp it was done by a customer or an agent. */
export function saveChange(
  submission: StoredSubmission,
  changes: Partial<StoredSubmission>,
  by: AdminStamp | { at: string },
): void {
  const { status } = changes;
  Object.assign(submission, changes, {
    version: submission.version + 1,
    lastAction: 'adminId' in by ? by : undefined,
    ...(status && { statusHistory: [...submission.statusHistory, { status, at: by.at }] }),
  });
}

/** For the history of the record. */
export function logAction(
  { actions }: Database,
  reference: string,
  stamp: AdminStamp,
  title: string,
  caption?: string,
): void {
  actions.push({ ...stamp, reference, title, caption });
}

/** An admin has to decide. Not while the customer has an offer or takes new photos. */
export function needsReview({ status, offer, photoRequest }: StoredSubmission): boolean {
  return status === 'underReview' && !offer && !photoRequest;
}

/** The visit that sent the device back to review. */
export function findDifferentModel(
  { visits }: Database,
  { reference, reviewReason }: StoredSubmission,
): StoredVisit | undefined {
  return reviewReason === 'differentModel'
    ? visits.findLast((visit) => visit.reference === reference && visit.found)
    : undefined;
}

/** What a person confirmed, otherwise what the AI or the customer said. */
export function getDeviceName({ reviews, device, offer }: StoredSubmission): string {
  const confirmed = offer && reviews.at(-1)?.model;
  return confirmed ? getModelName(confirmed) : device.name;
}

export function isCollected(status: SubmissionStatus): boolean {
  return status === 'deviceVerified' || status === 'paid';
}

/** The price of a new visit once it is approved, otherwise the first offer. */
export function getAgreedPrice({ offer, revisedOffer }: StoredSubmission): Pkr | undefined {
  return revisedOffer?.decision === 'approved' ? revisedOffer.amount : offer?.amount;
}

export function getVerifiedAt({ statusHistory, createdAt }: StoredSubmission): string {
  return statusHistory.findLast(({ status }) => status === 'deviceVerified')?.at ?? createdAt;
}

/** Oldest first. */
export function findReviews({ submissions }: Database): StoredSubmission[] {
  return submissions
    .filter(needsReview)
    .sort((a, b) => toTime(a.createdAt) - toTime(b.createdAt));
}

/** Verified by an agent and not paid. Oldest first. */
export function findPayouts({ submissions }: Database): StoredSubmission[] {
  return submissions
    .filter(({ status }) => status === 'deviceVerified')
    .sort((a, b) => toTime(getVerifiedAt(a)) - toTime(getVerifiedAt(b)));
}

/** As in the mobile app: the offer and the pickup are over, and a person looks at it again. */
export function closeAsDifferentModel(
  { visits }: Database,
  submission: StoredSubmission,
  { note, ...found }: NonNullable<StoredVisit['found']> & { note: string },
  at: string,
): void {
  const { pickup, reference, customer } = submission;
  if (!pickup) return;
  visits.push({
    id: `visit-${reference}-${visits.length}`,
    reference,
    outcome: 'differentModel',
    pickup,
    agentName: pickup.agentName ?? '',
    deviceName: getDeviceName(submission),
    customerName: customer.name,
    closedAt: at,
    note,
    agreedAmount: getAgreedPrice(submission),
    found,
  });
  saveChange(
    submission,
    {
      status: 'underReview',
      reviewReason: 'differentModel',
      offer: undefined,
      revisedOffer: undefined,
      pickup: undefined,
    },
    { at },
  );
}

export function toTime(value: string): number {
  return new Date(value).getTime();
}
