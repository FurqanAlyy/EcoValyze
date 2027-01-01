// Mock implementation. Replace the function bodies with HTTP calls when the backend is ready.
import { bankNames, type BankAccount, type NewBankAccount } from '@/types/bankAccount';
import type { Result } from '@/types/result';
import { checkIban, normalizeIban } from '@/utils/iban';

import { takePickupProblem } from './mock/options';
import { fail, getCurrentAccount, mockDelay, succeed } from './mock/server';

/** Null when the user has not added one. */
export async function getBankAccount(): Promise<
  Result<BankAccount | null, 'invalidSession' | 'network'>
> {
  await mockDelay();
  const account = await getCurrentAccount();
  if (!account) return fail('invalidSession');
  if (takePickupProblem('noBankAccount')) account.bankAccount = undefined;
  return succeed(account.bankAccount ?? null);
}

/** Replaces the saved account. Never log the input: it holds the full IBAN. */
export async function saveBankAccount(
  input: NewBankAccount,
): Promise<Result<BankAccount, 'invalidSession' | 'network' | 'invalidDetails'>> {
  await mockDelay();
  const account = await getCurrentAccount();
  if (!account) return fail('invalidSession');
  if (takePickupProblem('noConnection')) return fail('network');
  const isValid =
    input.accountTitle.trim() !== '' &&
    bankNames.some((name) => name === input.bankName) &&
    checkIban(input.iban) === undefined;
  if (!isValid) return fail('invalidDetails');
  // Even the mock keeps no more than the app may see.
  account.bankAccount = { bankName: input.bankName, last4: normalizeIban(input.iban).slice(-4) };
  return succeed(account.bankAccount);
}
