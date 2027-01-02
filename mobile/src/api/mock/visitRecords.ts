// Mock only. What the agents recorded. It is kept apart from the submission, because the customer
// must not receive the agent's notes.
import type { PhotoSource, Pkr, Submission } from '@/types/submission';

import type { InspectedItem } from './checks';

export type Inspection = { items: InspectedItem[]; photos: PhotoSource[]; notes?: string };

export type VisitRecord = {
  customerId: string;
  agentId: string;
  agentName: string;
  endedAt: string;
  outcome: 'collected' | 'returned' | 'differentModel' | 'noValidPrice' | 'noReply' | 'notAvailable';
  /** Missing when the agent did not see the device. */
  inspection?: Inspection;
  /** What will be paid. Missing when nothing was collected. */
  price?: Pkr;
  /** The submission during the visit, with the offer and pickup that a closed visit cancels. */
  submission: Submission;
};

let records: VisitRecord[] = [];
/** Sent with a revised offer, until the visit ends. */
const inspections = new Map<string, Inspection>();
/** Revised offers that an agent may leave at once, from the Test options screen. */
const skippedWaits = new Set<string>();

export function resetVisitRecords(): void {
  records = [];
  inspections.clear();
  skippedWaits.clear();
}

export function addRecord(record: VisitRecord): void {
  records.push(record);
  inspections.delete(record.submission.id);
}
export function findRecords(submissionId: string): VisitRecord[] {
  return records.filter(({ submission }) => submission.id === submissionId);
}
/** Visits whose submission no longer has the pickup. Only the last one of each device. */
export function findClosedVisits(agentId: string): VisitRecord[] {
  const closed = records.filter(
    (record) =>
      record.agentId === agentId && record.outcome !== 'collected' && record.outcome !== 'returned',
  );
  return [...new Map(closed.map((record) => [record.submission.id, record])).values()];
}

export function skipWait(revisedOfferId: string): void {
  skippedWaits.add(revisedOfferId);
}
export function isWaitSkipped(revisedOfferId: string): boolean {
  return skippedWaits.has(revisedOfferId);
}

export function saveInspection(submissionId: string, inspection: Inspection): void {
  inspections.set(submissionId, inspection);
}
export function findInspection(submissionId: string): Inspection | undefined {
  return inspections.get(submissionId);
}
