import type { ImageRequireSource } from 'react-native';

import type { Coordinates, LahoreArea } from './pickup';

/** The saved status. What a screen displays comes from `getSubmissionProgress`. */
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
/** A bundled image in the mock API, a web address in the real one. */
export type PhotoSource = ImageRequireSource | { uri: string };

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

export type SubmissionPhoto = {
  type: PhotoType;
  image: PhotoSource;
};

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

export type RevisedOffer = {
  id: string;
  amount: Pkr;
  /** What the agent found, such as "a cracked back". */
  finding: string;
  /** Negative. With the original offer, it adds up to the amount. */
  deduction: { label: string; amount: Pkr };
  /** Written by the agent. */
  reason: string;
  evidencePhoto: PhotoSource;
  decision: 'pending' | 'approved' | 'declined';
  sentAt: IsoDateTime;
  answeredAt?: IsoDateTime;
};

export type PickupWindow = '11 am–1 pm' | '2–4 pm' | '5–7 pm';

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
  offer: 'first' | 'revised';
};

export type Submission = {
  id: string;
  /** Shown to the user, such as "EV-20418". */
  reference: string;
  status: SubmissionStatus;
  createdAt: IsoDateTime;
  updatedAt: IsoDateTime;
  device: Device;
  photos: SubmissionPhoto[];
  /** The customer's own answer. It is kept even when the AI finds damage. */
  noVisibleDamage?: boolean;
  assessment?: Assessment;
  /** Why a person looks at it. `noPrice`: the server could not work out a correct price. */
  reviewReason?: 'requested' | 'noPrice';
  /** What a person confirmed. Every later offer uses it in place of the assessment. */
  review?: Review;
  offer?: Offer;
  revisedOffer?: RevisedOffer;
  pickup?: Pickup;
  payment?: Payment;
  declined?: Declined;
  cancelled?: { at: IsoDateTime };
  /** Every saved status with the time it started, oldest first. */
  statusHistory: { status: SubmissionStatus; at: IsoDateTime }[];
};

/** A submission in the customer's list, as the server sends it. */
export type ListedSubmission = Submission & {
  /** Decided by the server when it answers, because a phone's clock can be wrong. */
  offerExpired: boolean;
};

/** What the customer sends to have a device assessed. */
export type NewSubmission = {
  /** The same for every attempt to send one draft, so the server never creates it twice. */
  draftId: string;
  device: Device;
  photos: SubmissionPhoto[];
  noVisibleDamage: boolean;
};

/** What the customer sends to replace the photos of a submission. */
export type PhotoReplacement = Pick<NewSubmission, 'draftId' | 'photos' | 'noVisibleDamage'> & {
  submissionId: string;
};
