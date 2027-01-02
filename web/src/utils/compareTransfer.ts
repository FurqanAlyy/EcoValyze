import type { Pkr } from '@/types/submission';

import { normalizeReference } from './transferReference';

type Expected = {
  amount: Pkr;
  reference: string;
  companyName: string;
  /** What the company sent. Missing when it sent nothing yet. */
  sentNumber?: string;
};
type Received = { amount: Pkr; reference: string; sender: string; bankNumber: string };

export type Comparison = Record<'amount' | 'reference' | 'number' | 'sender', boolean>;

const isSame = (a: string, b: string) => normalizeReference(a) === normalizeReference(b);

/** True for what is the same on the invoice and on the bank statement. Capitals and spaces do not count. */
export function compareTransfer(
  { amount, reference, companyName, sentNumber }: Expected,
  transfer: Received,
): Comparison {
  return {
    amount: transfer.amount === amount,
    reference: isSame(transfer.reference, reference),
    number: sentNumber === undefined || isSame(transfer.bankNumber, sentNumber),
    sender: isSame(transfer.sender, companyName),
  };
}

/** Another amount is never accepted. Anything else that differs must be explained. */
export function needsNote({ reference, number, sender }: Comparison): boolean {
  return !(reference && number && sender);
}
