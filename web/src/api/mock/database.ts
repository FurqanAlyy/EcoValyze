// Mock only. One small database in local storage, so a refresh keeps changes and all tabs share it.
// It never holds a readable password or the content of a file.
import type { CompanyDocument, CompanyStatus, FileDetails } from '@/types/company';
import type { DeviceCategory, IsoDateTime } from '@/types/submission';

import type { PasswordHash } from './passwords';
import { createSampleData } from './seed';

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
  /** From the browser that registered, so sending the same form again creates nothing new. */
  registrationId?: string;
};

export type Database = {
  accounts: StoredAccount[];
  companies: StoredCompany[];
  sessions: { token: string; accountId: string }[];
  resets: { token: string; accountId: string; expiresAt: number }[];
  /** Uploaded, but not yet part of a company. */
  uploads: { id: string; file: FileDetails }[];
};

/** Change the number when the shape changes. Saved data of an older version is then replaced. */
const key = 'ecovalyze.demo.v1';
const listeners = new Set<() => void>();

export function readDatabase(): Database {
  const saved = parse(localStorage.getItem(key));
  if (saved) return saved;
  const sample = createSampleData(new Date());
  localStorage.setItem(key, JSON.stringify(sample));
  return sample;
}

/**
 * Reads, changes and saves without waiting in between, so two requests cannot overwrite each other.
 * Everything that takes time, such as hashing a password, comes before it.
 */
export function updateDatabase<Answer>(change: (database: Database) => Answer): Answer {
  const database = readDatabase();
  const answer = change(database);
  localStorage.setItem(key, JSON.stringify(database));
  listeners.forEach((listener) => listener());
  return answer;
}

export function resetDatabase(): void {
  localStorage.removeItem(key);
  updateDatabase(() => undefined);
}

/** Calls the listener after a change in this tab or another one. */
export function watchDatabase(listener: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    // The key is null when all storage was cleared.
    if (event.key === key || event.key === null) listener();
  };
  listeners.add(listener);
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

/** Undefined for data that is missing or damaged. */
function parse(saved: string | null): Database | undefined {
  if (!saved) return undefined;
  try {
    const data = JSON.parse(saved) as Partial<Record<keyof Database, unknown>> | null;
    const lists: (keyof Database)[] = ['accounts', 'companies', 'sessions', 'resets', 'uploads'];
    return data && lists.every((list) => Array.isArray(data[list])) ? (data as Database) : undefined;
  } catch {
    return undefined;
  }
}
