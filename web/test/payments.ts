import { updateDatabase } from '@/api/mock/database';
import { getServerTime } from '@/api/mock/clock';

/** Takes the payment of the newest invoice away, or marks every invoice as paid. */
export function setPaymentOverdue(companyId: string, overdue: boolean): Promise<void> {
  return updateDatabase(({ invoices }) => {
    const now = getServerTime();
    const own = invoices
      .filter((invoice) => invoice.companyId === companyId)
      .sort((a, b) => b.issuedAt - a.issuedAt);
    if (overdue) {
      const [newest] = own;
      if (newest) Object.assign(newest, { payments: [], dueAt: now - 1 });
      return;
    }
    own.forEach((invoice) => {
      invoice.payments = [
        {
          attemptId: invoice.id,
          method: 'card',
          sessionId: invoice.id,
          status: 'verified',
          startedAt: now,
          decidedAt: now,
        },
      ];
    });
  });
}
