// The same names and rules as mobile/src/types/submission.ts. Both must stay the same: change them
// together. Types that no web page uses yet are added with that page.

import type { Coordinates, LahoreArea } from './pickup';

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

/** One entry in the list of models that a customer can choose from. */
export type DeviceModel = {
  id: string;
  category: DeviceCategory;
  brand: string;
  name: string;
};

/** What the AI service is doing now. The photos are already uploaded. */
export type AssessmentStep = 'identifyingModel' | 'checkingDamage';

export type Assessment = {
  /** New for every check, so a late result for replaced photos can be recognised. */
  id: string;
  /**
   * The outcome is decided by the server, never by the app. `cancelled` means that a person took
   * over before the check finished.
   */
  status: 'running' | 'identified' | 'notIdentified' | 'failed' | 'cancelled';
  /** Only while running. */
  step?: AssessmentStep;
  /** What the AI answered. Kept when the customer chooses another model, to measure accuracy. */
  suggestion?: {
    model: DeviceModel;
    /** 0 to 100. */
    confidence: number;
  };
  /** Used instead of the suggestion when it is set. */
  chosenModel?: DeviceModel;
  visibleDamage: { title: string; detail: string }[];
  /** Parts that were checked and look fine, such as "Back cover". */
  undamagedParts: string[];
  /** 0 to 100. */
  repairabilityScore?: number;
  recommendation?: string;
};

export type Review = Pick<Assessment, 'visibleDamage' | 'undamagedParts'> & {
  model: DeviceModel;
  at: IsoDateTime;
};

/** The first offer. Its amount never changes, even when a revised offer is approved. */
export type Offer = {
  id: string;
  amount: Pkr;
  /** Adds up to the amount. Deductions are negative. */
  breakdown: {
    recoverableMaterials: Pkr;
    condition: Pkr;
    collectionAndProcessing: Pkr;
    platformMargin: Pkr;
  };
  ratesUpdatedAt: IsoDateTime;
  createdAt: IsoDateTime;
  expiresAt: IsoDateTime;
  acceptedAt?: IsoDateTime;
};

export type Pickup = {
  date: IsoDate;
  timeWindow: PickupWindow;
  /** Without the area, such as "House 42, Block G". */
  address: string;
  area: LahoreArea;
  phone: string;
  /** Missing when the server cannot find the address on a map. */
  location?: Coordinates;
  /** These are missing until an agent is assigned. */
  agentId?: string;
  agentName?: string;
  agentPhone?: string;
  /** When the customer last chose another time. */
  changedAt?: IsoDateTime;
  /** From this moment the pickup can no longer be changed or cancelled. */
  verificationStartedAt?: IsoDateTime;
  /** When the agent gave back a device after a declined revised offer. */
  closedAt?: IsoDateTime;
};

/** A visit that ended without an answer or a customer. Removed when a new pickup is booked. */
export type ClosedVisit = {
  at: IsoDateTime;
  reason: 'notAvailable' | 'noReply';
  /** So that the customer does not have to enter the address again. */
  pickup: Pickup;
};

export type Payment = {
  amount: Pkr;
  paidAt: IsoDateTime;
  transferReference: string;
  /** Such as "Meezan Bank". */
  bankName: string;
  /** Never the full account number or IBAN. */
  accountLast4: string;
};

export type Declined = {
  at: IsoDateTime;
  reason?: string;
  /** `none`: we could not make an offer, so the reason is ours and not the customer's. */
  offer: 'first' | 'revised' | 'none';
};

/** A person needs better photos. It is removed when the customer sends them. */
export type PhotoRequest = {
  /** Written by the admin. */
  reason: string;
  at: IsoDateTime;
};
