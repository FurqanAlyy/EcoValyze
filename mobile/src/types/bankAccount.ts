export const bankNames = [
  'Meezan Bank',
  'HBL',
  'UBL',
  'MCB Bank',
  'Allied Bank',
  'Bank Alfalah',
] as const;

/** All that the app ever receives about a saved account. */
export type BankAccount = { accountTitle: string; bankName: string; last4: string };

/** Sent once. The full IBAN is never returned, stored on the phone or logged. */
export type NewBankAccount = {
  accountTitle: string;
  bankName: string;
  iban: string;
  /** The EcoValyze password. Required only to replace a saved account. */
  password?: string;
};
