import type { TransferError } from '@/api/invoices';
import { messages } from '@/utils/messages';

export const paymentErrors: Record<TransferError, string> = {
  notFound: 'This invoice was not found.',
  notAllowed: messages.tryAgain,
  alreadyPaid: 'This invoice is already paid. Nothing was sent.',
  saleCancelled: 'EcoValyze cancelled this sale. Do not pay for this lot.',
  beingChecked: 'Another payment for this invoice is being checked. Nothing was sent.',
  referenceInvalid: 'Enter the reference from your bank receipt.',
  referenceUsed: 'This reference was already used. Enter the one for this transfer.',
  uploadMissing: 'Choose the receipt again.',
  network:
    'The connection was lost, so we do not know if this was sent. Try again. You cannot pay twice.',
};
