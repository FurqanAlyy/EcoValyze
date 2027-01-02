// Development only. What takes time or an email, to try every state by hand.
import { getDemoAdmin } from './demoAdmin';
import { getLiveAuctions, getScheduledAuctions } from './demoAuctions';
import { getDemoInvoices } from './demoPayments';
import { getDemoWarehouse } from './demoWarehouse';
import { getServerTime } from '@/api/mock/clock';
import { getEndingApproval } from '@/api/mock/companies';
import { readDatabase, resetDatabase, updateDatabase } from '@/api/mock/database';

export type DemoData = Awaited<ReturnType<typeof getDemoData>>;

export async function getDemoData() {
  const database = await readDatabase();
  const { accounts, companies, resets, holdsCardConfirmations = false } = database;
  return {
    admin: getDemoAdmin(database),
    warehouse: getDemoWarehouse(database),
    liveAuctions: getLiveAuctions(database),
    scheduledAuctions: getScheduledAuctions(database),
    invoices: getDemoInvoices(database),
    holdsCardConfirmations,
    companies: companies.map((company) => {
      const { id, name, status } = company;
      const isExpired = (getEndingApproval(company, getServerTime()) ?? 0) < 0;
      return { id, name, status, isExpired };
    }),
    // Invitations that were used or replaced are not listed.
    links: resets.filter(({ expiresAt }) => expiresAt > 0).map(({ token, accountId, expiresAt, isInvitation = false }) => ({
      isInvitation,
      email: accounts.find(({ id }) => id === accountId)?.email ?? '',
      address: `/reset-password/${token}`,
      expiresAt: new Date(expiresAt).toISOString(),
    })),
  };
}

export const resetDemoData = resetDatabase;

export function expireResetLinks(): Promise<void> {
  return updateDatabase(({ resets }) =>
    resets
      .filter(({ expiresAt }) => expiresAt > 0)
      .forEach((reset) => (reset.expiresAt = getServerTime() - 1)),
  );
}
