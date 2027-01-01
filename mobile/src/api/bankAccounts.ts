// Mock implementation. Replace the function bodies with HTTP calls when the backend is ready.
import { bankNames, type BankAccount, type NewBankAccount } from '@/types/bankAccount';
import type { Result } from '@/types/result';
import { checkIban, normalizeIban } from '@/utils/iban';

import { recordAccountChange } from './mock/notifications';
import { takePickupProblem, takeSaveProblem } from './mock/options';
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

/**
 * Saves the account for every payment that was not sent yet. Paid records keep the old one.
 * Replacing an account needs the password again and creates a notification. Never log the input:
 * it holds the full IBAN and the password.
 */
export async function saveBankAccount(
  input: NewBankAccount,
): Promise<Result<BankAccount, 'invalidSession' | 'network' | 'invalidDetails' | 'wrongPassword'>> {
  await mockDelay();
  const account = await getCurrentAccount();
  if (!account) return fail('invalidSession');
  if (takePickupProblem('noConnection') || takeSaveProblem('noConnection')) return fail('network');
  const isReplacing = account.bankAccount !== undefined;
  if (isReplacing && input.password !== account.password) return fail('wrongPassword');
  const isValid =
    input.accountTitle.trim() !== '' &&
    bankNames.some((name) => name === input.bankName) &&
    checkIban(input.iban) === undefined;
  if (!isValid) return fail('invalidDetails');
  // Even the mock keeps no more than the app may see.
  account.bankAccount = {
    accountTitle: input.accountTitle.trim(),
    bankName: input.bankName,
    last4: normalizeIban(input.iban).slice(-4),
  };
  if (isReplacing) recordAccountChange(account.id, account.bankAccount, new Date());
  return succeed(account.bankAccount);
}
