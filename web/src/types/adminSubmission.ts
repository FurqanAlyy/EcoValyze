import type { LastAction } from './admin';
import type {
  DeviceCategory,
  DeviceModel,
  IsoDateTime,
  Offer,
  PhotoType,
  Pkr,
  SubmissionStatus,
} from './submission';

export type SubmissionRow = {
  reference: string;
  photo: string;
  deviceName: string;
  customerName: string;
  /** 0 to 100. Missing when the AI has not answered. */
  confidence?: number;
  offer?: Pkr;
  /** Instead of the offer. */
  noOffer: 'notSent' | 'photosAsked' | 'declined';
  status: SubmissionStatus;
  createdAt: IsoDateTime;
};

export type SubmissionsSummary = {
  submissionCount: number;
  reviewCount: number;
  /** The oldest device that waits for an admin. */
  nextReview?: string;
};

export const damageIds = [
  'crackedScreen',
  'scratchedFrame',
  'crackedBack',
  'noPower',
  'worseScreen',
  'keyboard',
] as const;
export type DamageId = (typeof damageIds)[number];

/** What an admin chooses. The price comes from the API. */
export type ReviewChoice = { modelId: string; damage: DamageId[] };

export type ReviewPrice =
  | { status: 'price'; amount: Pkr; breakdown: Offer['breakdown'] }
  /** No offer can be made. */
  | { status: 'noPrice'; reason: 'ratesOutdated' | 'noRate' | 'tooLow' };

export type SubmissionPhotoLink = { type: PhotoType; url: string };

/** What the agent found instead of the customer's device. */
export type DifferentModel = {
  agentName: string;
  at: IsoDateTime;
  note: string;
  photos: SubmissionPhotoLink[];
  customerModel: string;
  foundModel: string;
  /** Before the visit. It is cancelled. */
  agreedAmount?: Pkr;
};

export type HistoryEvent = { title: string; caption?: string; at: IsoDateTime };

export type SubmissionRecord = SubmissionRow & {
  /** Changes with every change. An action sends it back, so two admins cannot both act. */
  version: number;
  lastAction?: LastAction;
  category: DeviceCategory;
  photos: SubmissionPhotoLink[];
  /** What the AI answered. It is kept beside what a person confirmed, to measure accuracy. */
  suggestion?: { model: string; confidence: number; damage: string[] };
  confirmed?: { model: string; damage: string[]; by: string; at: IsoDateTime };
  differentModel?: DifferentModel;
  /** The price the customer approved after the visit of an agent. */
  revisedAmount?: Pkr;
  /** What the customer sees: why there is no offer, or which photos are needed. */
  reasonShown?: string;
  /** Written by the customer or about the visit. */
  endedBecause?: string;
  history: HistoryEvent[];
  /** Only while an admin has to decide. */
  review?: {
    models: DeviceModel[];
    damage: { id: DamageId; label: string; amount: Pkr }[];
    initial: ReviewChoice;
  };
};
