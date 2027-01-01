// Mock only. These accounts live in memory, so new ones are lost when the app reloads.
import type { UserRole } from '@/types/auth';

export type MockAccount = {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  password: string;
  role: UserRole;
  verified: boolean;
};

const seedAccounts: readonly MockAccount[] = [
  {
    id: 'mock-consumer',
    fullName: 'Ayesha Khan',
    email: 'consumer@example.com',
    phone: '03000000000',
    password: 'Consumer1',
    role: 'consumer',
    verified: true,
  },
  {
    id: 'mock-agent',
    fullName: 'Bilal Ahmed',
    email: 'agent@example.com',
    phone: '03010000000',
    password: 'Agent1234',
    role: 'agent',
    verified: true,
  },
  {
    id: 'mock-unverified',
    fullName: 'Usman Tariq',
    email: 'unverified@example.com',
    phone: '03020000000',
    password: 'Unverified1',
    role: 'consumer',
    verified: false,
  },
];

/** Calls that start with this email fail as if there were no connection. */
export const offlineEmail = 'offline@example.com';
export const validCode = '123456';
export const expiredCode = '000000';

let accounts: MockAccount[] = [];

/** Also used by tests, to start each one from the same accounts. */
export function resetMockAccounts(): void {
  accounts = seedAccounts.map((account) => ({ ...account }));
}
resetMockAccounts();

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function findByEmail(email: string): MockAccount | undefined {
  return accounts.find((account) => account.email === normalizeEmail(email));
}

export function findById(id: string): MockAccount | undefined {
  return accounts.find((account) => account.id === id);
}

export function addAccount(account: MockAccount): void {
  accounts.push(account);
}
