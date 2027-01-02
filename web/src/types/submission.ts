// The same names and rules as mobile/src/types/submission.ts. Both must stay the same: change them
// together. Types that no web page uses yet are added with that page.

/** The saved status. */
export type SubmissionStatus =
  | 'submitted'
  | 'underReview'
  | 'offerAccepted'
  | 'pickupScheduled'
  | 'deviceVerified'
  | 'paid'
  | 'declined'
  | 'cancelled';

export const submissionStatusLabels: Record<SubmissionStatus, string> = {
  submitted: 'Submitted',
  underReview: 'Under review',
  offerAccepted: 'Offer accepted',
  pickupScheduled: 'Pickup scheduled',
  deviceVerified: 'Device verified',
  paid: 'Paid',
  declined: 'Declined',
  cancelled: 'Cancelled',
};

/** A moment in time, such as "2026-12-30T18:10:00+05:00". */
export type IsoDateTime = string;
/** A day in Pakistan, such as "2027-01-02". */
export type IsoDate = string;
/** A whole number of Pakistani rupees. */
export type Pkr = number;

export type DeviceCategory = 'smartphone' | 'laptop' | 'tablet';
export type StorageSize =
  | '16 GB'
  | '32 GB'
  | '64 GB'
  | '128 GB'
  | '256 GB'
  | '512 GB'
  | '1 TB'
  | '2 TB'
  | 'notSure';

export type Device = {
  category: DeviceCategory;
  brand?: string;
  model?: string;
  storage: StorageSize;
  powersOn: 'yes' | 'no' | 'notSure';
};

export type PhotoType = 'front' | 'back' | 'sides' | 'damage';

export type PickupWindow = '11 am–1 pm' | '2–4 pm' | '5–7 pm';
