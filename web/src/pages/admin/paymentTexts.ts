import type { PaymentRecord } from '@/types/recyclerPayment';
import type { InvoiceStatus } from '@/types/invoice';
import { formatPkr } from '@/utils/formatPkr';
import { formatDeadline } from '@/utils/moments';
import type { StatusTone } from '@/utils/statusTones';

/** As in the design, only what needs an admin has a colour. */
export const paymentTones: Record<InvoiceStatus, StatusTone> = {
  due: 'default',
  overdue: 'error',
  verifying: 'warning',
  confirming: 'default',
  paid: 'default',
  failed: 'default',
  refused: 'default',
  cancelled: 'neutral',
};

/** Why the lot cannot leave. */
export function describeLock({ companyName, amount, dueAt, status }: PaymentRecord): string {
  const money = formatPkr(amount);
  if (status === 'overdue') {
    return `${companyName} missed the deadline of ${formatDeadline(dueAt)}. ${money} has not been paid.`;
  }
  if (status === 'verifying') {
    return `The transfer of ${money} is not verified yet. Verify the payment first.`;
  }
  if (status === 'confirming') return `The card provider has not confirmed ${money} yet.`;
  return `${companyName} has not paid ${money} yet. Payment is due ${formatDeadline(dueAt)}.`;
}
