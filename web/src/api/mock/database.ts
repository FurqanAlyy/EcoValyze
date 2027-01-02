// Mock only. One small database in the browser, so a refresh keeps changes and all tabs share it.
// It never holds a readable password or the content of a file.
import type {
  CompanyDocument,
  CompanyStatus,
  FileDetails,
  NotificationSettings,
} from '@/types/company';
import type { LahoreArea } from '@/types/pickup';
import type { RateChange, RateId, RateValues } from '@/types/rates';
import type { AgentArea } from '@/types/user';
import type { AuctionPlan } from '@/utils/auctionPlan';
import type { VisitOutcome } from '@/types/adminPickup';
import type { DeviceCondition } from '@/types/auction';
import type { DamageId } from '@/types/adminSubmission';
import type {
  Assessment,
  Declined,
  DeviceCategory,
  DeviceModel,
  IsoDate,
  IsoDateTime,
  Offer,
  Payment,
  PhotoRequest,
  PhotoType,
  Pickup,
  Pkr,
  SubmissionStatus,
} from '@/types/submission';

import { getServerTime } from './clock';
import type { PasswordHash } from './passwords';
import type { LotPhotoId } from './lots';
import type { PhotoId } from './photos';
import { createSampleData } from './seed';
import { change, load, watchOtherTabs } from './storage';

export type StoredAccount = {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: 'admin' | 'recycler' | 'agent' | 'consumer';
  password: PasswordHash;
  createdAt: IsoDateTime;
  /** Missing while the account may be used. */
  suspension?: AdminStamp & { reason: string };
  /** An agent who has not set a password yet. */
  invited?: boolean;
  /** Only for agents. */
  area?: AgentArea;
  /** Only for recyclers. */
  companyId?: string;
  jobTitle?: string;
} & Versioned;

export type StoredDocument = CompanyDocument & {
  /** What the sample paper says, because the file itself is not stored. Otherwise a year from now. */
  sampleValidUntil?: IsoDate;
};

export type StoredCompany = {
  id: string;
  name: string;
  registrationNumber: string;
  ntn: string;
  address: string;
  city: string;
  phone: string;
  buys: DeviceCategory[];
  status: CompanyStatus;
  submittedAt: IsoDateTime;
  decidedAt?: IsoDateTime;
  documents: StoredDocument[];
  notifications: NotificationSettings;
  /** From the browser that registered, so sending the same form again creates nothing new. */
  registrationId?: string;
} & Versioned;

/** Records that admins change. An action sends the version it saw. */
type Versioned = {
  /** One higher after every change. */
  version: number;
  /** Only when the last change was made by an admin. */
  lastAction?: AdminStamp;
};

/**
 * A lot can be in several auctions after each other, each with its own ID. The minimum in the plan is
 * secret: it must never be in an answer to a recycler.
 */
export type StoredAuction = AuctionPlan & Versioned & {
  /** Such as "AUC-0012", and "AUC-0012-2" for the second one of that lot. */
  id: string;
  lot: string;
  /** The number of the seal on the lot. Its devices, weight and dates come from the lot. */
  seal: string;
  /** One of the three that are always there. */
  demo?: 'phones50A' | 'laptops20A' | 'phones40B';
  /** Saved, and not scheduled. No recycler sees it. */
  isDraft?: boolean;
  /** Before it started. No recycler sees it any more. */
  cancelled?: AdminStamp;
  sale?: { companyId: string; price: Pkr; at: number };
  /** Recyclers see the reason, and not who wrote it. */
  stopped?: { reason: string; at: number; by: string };
};

export type StoredInvoice = Versioned & {
  /** Such as "INV-0012", and "INV-0012-2" for the second sale of that lot. */
  id: string;
  lot: string;
  auctionId: string;
  /**
   * What the company writes on its transfer: "LOT-0012", and "LOT-0012-2" for the second sale. So
   * late money for a cancelled sale is never taken for the next one. Each sale has another one.
   */
  reference: string;
  companyId: string;
  /** As it was when the lot was sold. */
  buyer: { name: string; address: string; ntn: string };
  amount: Pkr;
  issuedAt: number;
  /** Before EcoValyze extended it. */
  firstDueAt: number;
  dueAt: number;
  cancelledAt?: number;
  cancelledBy?: string;
  /** Every try, the last one at the end. The state of the invoice is worked out from them. */
  payments: StoredPayment[];
};

export type StoredPayment = {
  /** From the page that sent it, so sending the same one again never pays twice. */
  attemptId: string;
  startedAt: number;
  decidedAt?: number;
  reason?: string;
} & (
  | {
      method: 'card';
      /** In the address of the provider's page. */
      sessionId: string;
      /** `replaced`: the company chose a bank transfer. `abandoned`: the user left the page. */
      status: 'open' | 'confirming' | 'verified' | 'declined' | 'abandoned' | 'replaced';
      /** When the provider confirms it. Missing while that is held back on the demo page. */
      confirmAt?: number;
    }
  | {
      method: 'bank';
      status: 'checking' | 'verified' | 'refused';
      transferReference: string;
      /** Missing when the money arrived before the company sent the details. */
      receipt?: FileDetails;
      /** Who verified or refused it. */
      decidedBy?: string;
      /** The bank transfer that paid it. */
      transferId?: string;
      /** Why it was accepted although something differed. */
      note?: string;
    }
);

/** What the bank statement says. */
export type TransferFacts = {
  amount: Pkr;
  sender: string;
  reference: string;
  /** The transaction number of the bank. Each one is there once. */
  bankNumber: string;
  receivedOn: IsoDate;
};

/** Money on the bank account of EcoValyze. An admin writes it down, and the app moves no money. */
export type StoredTransfer = TransferFacts & Versioned & {
  /** Such as "BT-0001". */
  id: string;
  recorded: AdminStamp;
  /** What it said before each correction. */
  corrections: (AdminStamp & { before: TransferFacts })[];
  /** The one invoice that it paid. It is saved together with the payment. */
  invoiceId?: string;
  /** An admin decided that it belongs to no invoice. */
  refund?: AdminStamp & { reason: string };
};

/** Each one belongs to one invoice. */
export type StoredPurchase = {
  invoiceId: string;
  lot: string;
  companyId: string;
  price: Pkr;
  boughtAt: number;
  /** Only when the lot was sealed again after the sale, because its seal was broken. */
  seal?: string;
  collected?: {
    /** The day that the lot left. */
    at: number;
    by: string;
    vehicle: string;
    /** The seal that was intact then. */
    seal: string;
    /** The line that the collector drew, as the path of an SVG. Older ones are on paper. */
    signature?: string;
    recorded: AdminStamp;
  };
  /** The document of the company. Only its name, type and size are kept. */
  disposal?: { file: FileDetails; at: number };
};

/** Who did something, and when. It is saved with every action of an admin. */
export type AdminStamp = { adminId: string; adminName: string; at: IsoDateTime };

export type StoredPhoto = { type: PhotoType; image: PhotoId };

/** What a person confirmed. Every one is kept, to compare them with what the AI suggested. */
export type StoredReview = AdminStamp & {
  model: DeviceModel;
  damage: DamageId[];
  suggestion?: Assessment['suggestion'];
};

/** As `Submission` in the mobile app, with what only an admin sees. */
export type StoredSubmission = {
  reference: string;
  /** One higher after every change, whoever made it. */
  version: number;
  /** Only when the last change was made by an admin. */
  lastAction?: AdminStamp;
  customer: { id: string; name: string; phone: string };
  device: { category: DeviceCategory; name: string };
  photos: StoredPhoto[];
  /** What the AI answered. Nothing changes it later. */
  assessment?: Pick<Assessment, 'suggestion'> & { damage: DamageId[] };
  status: SubmissionStatus;
  createdAt: IsoDateTime;
  reviewReason?: 'requested' | 'noPrice' | 'differentModel' | 'noValidPrice';
  photoRequest?: PhotoRequest;
  /** Every review. The last one counts, unless an agent found another model after it. */
  reviews: StoredReview[];
  offer?: Offer;
  /** A new price after the visit of an agent. */
  revisedOffer?: { amount: Pkr; decision: 'pending' | 'approved' | 'declined' };
  pickup?: Pickup & { locationAskedAt?: IsoDateTime };
  /** What the agent found. Missing when it is the same as what was declared. */
  agentCondition?: DeviceCondition;
  payment?: Payment & { by: AdminStamp };
  declined?: Declined;
  cancelled?: { at: IsoDateTime; reason?: string };
  statusHistory: { status: SubmissionStatus; at: IsoDateTime }[];
};

/** A visit that ended without the device. The submission no longer has its pickup. */
export type StoredVisit = {
  id: string;
  reference: string;
  outcome: VisitOutcome;
  /** As it was during the visit. */
  pickup: Pickup;
  agentName: string;
  deviceName: string;
  customerName: string;
  closedAt: IsoDateTime;
  note?: string;
  agreedAmount?: Pkr;
  /** Only for a different model. */
  found?: { model: DeviceModel; photos: StoredPhoto[]; damage: DamageId[] };
};

export type StoredLot = {
  lot: string;
  category: DeviceCategory;
  /** When its first device was received. */
  openedAt: IsoDateTime;
  version: number;
  lastAction?: AdminStamp;
  /** The sample photo that recyclers see. */
  photo: LotPhotoId;
  /** Each one is kept. The lot is sealed when the last one was not opened. */
  seals: StoredSeal[];
};

export type StoredSeal = AdminStamp & {
  number: string;
  weightGrams: number;
  expectedGrams: number;
  photos: FileDetails[];
  note?: string;
  /** With a photo when it was found broken at the release. */
  opened?: AdminStamp & { reason: string; photo?: FileDetails };
};

export type StoredDevice = {
  tag: string;
  reference: string;
  lot: string;
  category: DeviceCategory;
  model: string;
  /** What the warehouse confirmed. */
  condition: DeviceCondition;
  weightGrams: number;
  /** What was paid. For a device with a submission, that one has the price and the payment. */
  price: Pkr;
  collectedAt: IsoDateTime;
  received: AdminStamp;
  requestId?: string;
  /** Only for the older sample devices, which have no submission. The heatmap counts them too. */
  origin?: { area: LahoreArea; submittedAt: IsoDateTime };
  flag?: {
    agentCondition: DeviceCondition;
    note: string;
    photo: FileDetails;
    checked?: AdminStamp;
  };
};

export type StoredCustody = {
  tag: string;
  at: IsoDateTime;
  title: string;
  by?: string;
  note?: string;
};

export type StoredBankAccount = {
  customerId: string;
  accountTitle: string;
  bankName: string;
  /** Never in a list, an address or a log message. `api/payouts.ts` records who sees it. */
  iban: string;
  /** One higher when the customer replaces it. */
  version: number;
  /** When it was last replaced. Missing for the first one. */
  changedAt?: IsoDateTime;
};

export type StoredRates = Versioned & {
  values: RateValues;
  changed: Record<RateId, { at: IsoDateTime; by: string }>;
  /** When an admin last published, and so confirmed every material rate. */
  confirmedAt: IsoDateTime;
  /** The newest first. Nothing is ever removed. */
  history: RateChange[];
};

export type Database = {
  accounts: StoredAccount[];
  companies: StoredCompany[];
  sessions: { token: string; accountId: string }[];
  /** Links to set a password. An invitation stays after it was used or replaced, as expired. */
  resets: { token: string; accountId: string; expiresAt: number; isInvitation?: true }[];
  /** Uploaded, but not yet part of a company. */
  uploads: { id: string; file: FileDetails }[];
  auctions: StoredAuction[];
  invoices: StoredInvoice[];
  transfers: StoredTransfer[];
  purchases: StoredPurchase[];
  submissions: StoredSubmission[];
  visits: StoredVisit[];
  bankAccounts: StoredBankAccount[];
  /** Who saw which IBAN. */
  ibanViews: (AdminStamp & { reference: string })[];
  /** What admins did, for the history of a record. */
  actions: (AdminStamp & { reference: string; title: string; caption?: string })[];
  lots: StoredLot[];
  /** Every device that was ever received. None is removed, so a device is always in one lot. */
  devices: StoredDevice[];
  /** Who had a device, and when. Only `addCustody` writes it, and nothing changes or removes it. */
  custody: StoredCustody[];
  /** Counts up with every device, so a tag is never used again. */
  nextTag: number;
  /** What every new offer is made from. Publishing is the only way to change it. */
  rates: StoredRates;
  /** Set on the demo page, to see why there is no price. Publishing rates ends it. */
  ratesProblem?: 'outdated' | 'missing' | 'low';
  /** Set on the demo page, to see an invoice that waits for the card provider. */
  holdsCardConfirmations?: boolean;
};

const lockName = 'ecovalyze.demo';
const listeners = new Set<() => void>();

export async function readDatabase(): Promise<Database> {
  const saved = await load();
  return isDatabase(saved) ? saved : updateDatabase((database) => database);
}

/**
 * Every change goes through here. The browser lock and one transaction let one tab at a time read,
 * change and save, so two tabs can never both sell a lot or overwrite each other. Everything that
 * takes time, such as hashing a password, comes before it.
 *
 * The backend needs the same: accepting a price must be one atomic update in the database, such as
 * MongoDB's `findOneAndUpdate` that only matches an auction without a sale. Starting a payment too:
 * it may only match an invoice that is not paid and has no payment being checked.
 */
export async function updateDatabase<Answer>(
  update: (database: Database) => Answer,
): Promise<Answer> {
  const answer = (await navigator.locks.request(lockName, () =>
    change((saved) => {
      const next = isDatabase(saved) ? saved : createSampleData(new Date(getServerTime()));
      return { next, answer: update(next) };
    }),
  )) as Answer;
  listeners.forEach((listener) => listener());
  return answer;
}

export function resetDatabase(): Promise<void> {
  return updateDatabase((database) => {
    Object.assign(database, createSampleData(new Date(getServerTime())));
  });
}

/** Calls the listener after a change in this tab or another one. */
export function watchDatabase(listener: () => void): () => void {
  listeners.add(listener);
  const stop = watchOtherTabs(listener);
  return () => {
    listeners.delete(listener);
    stop();
  };
}

/** False for data that is missing or damaged. It is then replaced with the sample data. */
function isDatabase(saved: unknown): saved is Database {
  const lists: (keyof Database)[] = [
    'accounts',
    'companies',
    'sessions',
    'resets',
    'uploads',
    'auctions',
    'invoices',
    'transfers',
    'purchases',
    'submissions',
    'visits',
    'bankAccounts',
    'ibanViews',
    'actions',
    'lots',
    'devices',
    'custody',
  ];
  return (
    typeof saved === 'object' &&
    saved !== null &&
    lists.every((list) => Array.isArray((saved as Partial<Database>)[list]))
  );
}
