import type { TransferFields } from '@/types/recyclerPayment';
import type { IsoDate } from '@/types/submission';

import { normalizeReference } from './transferReference';

/** What is wrong with a transfer from the bank statement. The form and the API use the same rules. */
export function checkTransferFields(
  { amount, sender, reference, bankNumber, receivedOn }: TransferFields,
  today: IsoDate,
): Partial<Record<keyof TransferFields, string>> {
  const errors: Partial<Record<keyof TransferFields, string>> = {};
  if (!Number.isSafeInteger(amount) || amount <= 0) errors.amount = 'Enter a whole amount in PKR.';
  if (!sender.trim()) errors.sender = 'Enter the name of the sender.';
  if (!reference.trim()) errors.reference = 'Enter the reference. Write “None” if there is none.';
  if (!normalizeReference(bankNumber)) {
    errors.bankNumber = 'Enter the transaction number of the bank.';
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(receivedOn) || Number.isNaN(Date.parse(receivedOn))) {
    errors.receivedOn = 'Choose the date on the bank statement.';
  } else if (receivedOn > today) errors.receivedOn = 'The date cannot be in the future.';
  return errors;
}

export function cleanTransferFields(fields: TransferFields): TransferFields {
  return {
    amount: fields.amount,
    sender: fields.sender.trim(),
    reference: fields.reference.trim(),
    bankNumber: fields.bankNumber.trim().toUpperCase(),
    receivedOn: fields.receivedOn,
  };
}
