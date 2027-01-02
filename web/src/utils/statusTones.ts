import type { AdminAuctionStatus } from '@/types/adminAuction';
import type { CompanyStatus, DocumentStatus } from '@/types/company';
import type { InvoiceStatus } from '@/types/invoice';
import type { LotStage } from '@/types/lot';
import type { HandoverStage } from '@/types/purchase';
import type { ReleaseState } from '@/types/recyclerPayment';
import type { SubmissionStatus } from '@/types/submission';
import type { AccountStatus } from '@/types/user';

/** How a status looks. `StatusLabel` always shows the text too, so colour is never the only signal. */
export type StatusTone = 'default' | 'neutral' | 'success' | 'warning' | 'error';

/**
 * The colours of every status in the web app are in this file. The statuses of lots, auctions and
 * payments are added here with their pages. As in the designs, amber needs attention, green is
 * finished, and grey ended without a sale. They differ from the colours in the mobile app.
 */
export const submissionStatusTones: Record<SubmissionStatus, StatusTone> = {
  submitted: 'default',
  underReview: 'warning',
  offerAccepted: 'default',
  pickupScheduled: 'default',
  deviceVerified: 'default',
  paid: 'success',
  declined: 'neutral',
  cancelled: 'neutral',
};

export const companyStatusTones: Record<CompanyStatus, StatusTone> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'error',
};

export const accountStatusTones: Record<AccountStatus, StatusTone> = {
  active: 'success',
  invited: 'warning',
  suspended: 'error',
};

export const documentStatusTones: Record<DocumentStatus, StatusTone> = {
  inReview: 'warning',
  approved: 'success',
  rejected: 'error',
};

export const invoiceStatusTones: Record<InvoiceStatus, StatusTone> = {
  due: 'warning',
  overdue: 'error',
  verifying: 'warning',
  confirming: 'warning',
  paid: 'success',
  failed: 'error',
  refused: 'error',
  cancelled: 'neutral',
};

export const adminAuctionTones: Record<AdminAuctionStatus, StatusTone> = {
  draft: 'neutral',
  scheduled: 'default',
  live: 'default',
  sold: 'success',
  unsold: 'warning',
  saleCancelled: 'warning',
  cancelled: 'neutral',
};

/** As in the design, only what an admin can do something with stands out. */
export const releaseTones: Record<ReleaseState, StatusTone> = {
  overdue: 'neutral',
  notPaid: 'neutral',
  notVerified: 'neutral',
  sealBroken: 'warning',
  ready: 'default',
  collected: 'default',
  cancelled: 'neutral',
};

export const handoverTones: Record<HandoverStage, StatusTone> = {
  afterPayment: 'neutral',
  ready: 'default',
  collected: 'default',
  recycled: 'default',
  none: 'neutral',
};

export const lotStageTones: Record<LotStage, StatusTone> = {
  open: 'default',
  ready: 'warning',
  sealed: 'success',
  scheduled: 'default',
  live: 'default',
  sold: 'default',
  handedOver: 'neutral',
};

/** On the day of the pickup a collected device is finished, as in the designs. */
export function getPickupTone(status: SubmissionStatus): StatusTone {
  return status === 'deviceVerified' ? 'success' : submissionStatusTones[status];
}
