// Mock only. These accounts live in memory, so new ones are lost when the app reloads.
import type { UserRole } from '@/types/auth';
import type { BankAccount } from '@/types/bankAccount';
import type { LahoreArea } from '@/types/pickup';

export type MockAccount = {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  password: string;
  role: UserRole;
  verified: boolean;
  /** A new user has no address, area or bank account. */
  address?: string;
  area?: LahoreArea;
  bankAccount?: BankAccount;
};

/** The saved details of every sample customer, from the design. */
const sampleDetails = {
  address: 'House 42, Block G',
  area: 'Johar Town',
  bankAccount: { bankName: 'Meezan Bank', last4: '3316' },
} as const;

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
  {
    id: 'mock-empty',
    fullName: 'Hira Aslam',
    email: 'empty@example.com',
    phone: '03030000000',
    password: 'Consumer1',
    role: 'consumer',
    verified: true,
  },
  {
    id: 'mock-past',
    fullName: 'Zain Malik',
    email: 'past@example.com',
    phone: '03040000000',
    password: 'Consumer1',
    role: 'consumer',
    verified: true,
  },
  {
    id: 'mock-several',
    fullName: 'Maryam Iqbal',
    email: 'several@example.com',
    phone: '03050000000',
    password: 'Consumer1',
    role: 'consumer',
    verified: true,
  },
  {
    id: 'mock-newest',
    fullName: 'Hamza Butt',
    email: 'newest@example.com',
    phone: '03060000000',
    password: 'Consumer1',
    role: 'consumer',
    verified: true,
  },
  {
    id: 'mock-statuses',
    fullName: 'Sana Yousaf',
    email: 'statuses@example.com',
    phone: '03080000000',
    password: 'Consumer1',
    role: 'consumer',
    verified: true,
  },
  {
    id: 'mock-homeerror',
    fullName: 'Noor Fatima',
    email: 'homeerror@example.com',
    phone: '03070000000',
    password: 'Consumer1',
    role: 'consumer',
    verified: true,
  },
];

/** Calls that start with this email fail as if there were no connection. */
export const offlineEmail = 'offline@example.com';
export const validCode = '123456';
export const expiredCode = '000000';

let accounts: MockAccount[] = [];

/** Also used by tests, to start each one from the same accounts. */
export function resetMockAccounts(): void {
  accounts = seedAccounts.map((account) =>
    account.role === 'consumer' ? { ...account, ...sampleDetails } : { ...account },
  );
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
