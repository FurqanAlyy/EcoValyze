export type SubmissionStatus =
  | 'submitted'
  | 'underReview'
  | 'offerAccepted'
  | 'pickupScheduled'
  | 'deviceVerified'
  | 'paid'
  | 'declined';

export const submissionStatusLabels: Record<SubmissionStatus, string> = {
  submitted: 'Submitted',
  underReview: 'Under review',
  offerAccepted: 'Offer accepted',
  pickupScheduled: 'Pickup scheduled',
  deviceVerified: 'Device verified',
  paid: 'Paid',
  declined: 'Declined',
};
