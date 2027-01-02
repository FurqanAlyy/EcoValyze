// Mock only. One small database in the browser, so a refresh keeps changes and all tabs share it.
// It never holds a readable password or the content of a file.
import type {
  CompanyDocument,
  CompanyStatus,
  FileDetails,
  NotificationSettings,
} from '@/types/company';
import type { DeviceCategory, IsoDate, IsoDateTime, Pkr } from '@/types/submission';

import { getServerTime } from './clock';
import type { PasswordHash } from './passwords';
import type { SampleLotId } from './lots';
import { createSampleData } from './seed';
import { change, load, watchOtherTabs } from './storage';

export type StoredAccount = {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: 'admin' | 'recycler' | 'agent' | 'consumer';
  password: PasswordHash;
  suspended?: boolean;
  /** Only for recyclers. */
  companyId?: string;
  jobTitle?: string;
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
  documents: CompanyDocument[];
  notifications: NotificationSettings;
  /** From the browser that registered, so sending the same form again creates nothing new. */
  registrationId?: string;
};

/** Times are in milliseconds, for working out the price. */
export type StoredAuction = {
  lot: string;
  /** Which sample lot has its devices, weight and photos. */
  sample: SampleLotId;
  sealedOn: IsoDate;
  startsAt: number;
  closesAt: number;
  startingPrice: Pkr;
  drop: Pkr;
  /** The time between two drops. */
  interval: number;
  /** Secret. It must never be in an answer to a recycler. */
  minimum: Pkr;
  sale?: { companyId: string; price: Pkr; at: number };
  stopped?: { reason: string; at: number };
};

export type StoredInvoice = {
  id: string;
  lot: string;
  companyId: string;
  /** As it was when the lot was sold. */
  buyer: { name: string; address: string; ntn: string };
  amount: Pkr;
  issuedAt: number;
  /** Before EcoValyze extended it. */
  firstDueAt: number;
  dueAt: number;
  cancelledAt?: number;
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
      receipt: FileDetails;
    }
);

export type StoredPurchase = {
  lot: string;
  companyId: string;
  price: Pkr;
  boughtAt: number;
  collected?: { at: number; by: string; vehicle: string };
  /** The document of the company. Only its name, type and size are kept. */
  disposal?: { file: FileDetails; at: number };
};

export type Database = {
  accounts: StoredAccount[];
  companies: StoredCompany[];
  sessions: { token: string; accountId: string }[];
  resets: { token: string; accountId: string; expiresAt: number }[];
  /** Uploaded, but not yet part of a company. */
  uploads: { id: string; file: FileDetails }[];
  auctions: StoredAuction[];
  invoices: StoredInvoice[];
  purchases: StoredPurchase[];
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
    'purchases',
  ];
  return (
    typeof saved === 'object' &&
    saved !== null &&
    lists.every((list) => Array.isArray((saved as Partial<Database>)[list]))
  );
}
