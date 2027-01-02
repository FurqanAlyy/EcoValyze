// Development only. It does what the admin pages will do later, to try every state by hand.
import { getDemoAdmin } from './demoAdmin';
import { getLiveAuctions, getScheduledAuctions } from './demoAuctions';
import { getDemoInvoices } from './demoPayments';
import { getDemoWarehouse } from './demoWarehouse';
import { endSessions, getBuyerBlock } from '@/api/mock/access';
import { readDatabase, resetDatabase, updateDatabase } from '@/api/mock/database';
import { getDay } from '@/api/mock/dates';
import type { DocumentType } from '@/types/company';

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
      const { id, name, status, documents } = company;
      const block = status === 'approved' ? getBuyerBlock(database, company) : undefined;
      return { id, name, status, documents, block };
    }),
    accounts: accounts.map(({ id, fullName, email, role, suspended = false }) => ({
      id,
      fullName,
      email,
      role,
      suspended,
    })),
    resetLinks: resets.map(({ token, accountId, expiresAt }) => ({
      email: accounts.find(({ id }) => id === accountId)?.email ?? '',
      address: `/reset-password/${token}`,
      expiresAt: new Date(expiresAt).toISOString(),
    })),
  };
}

export const resetDemoData = resetDatabase;

/** Rejects the documents that have a reason and approves the others. */
export function decide(
  companyId: string,
  reasons: Partial<Record<DocumentType, string>>,
): Promise<void> {
  return updateDatabase(({ companies }) => {
    const company = companies.find(({ id }) => id === companyId);
    if (!company) return;
    company.documents = company.documents.map(({ reason: _old, ...document }) => {
      const reason = reasons[document.type];
      return reason
        ? { ...document, status: 'rejected', reason }
        : {
            ...document,
            status: 'approved',
            ...(document.type === 'environmental' && { expiresOn: getDay(new Date(), 365) }),
          };
    });
    company.status = Object.keys(reasons).length > 0 ? 'rejected' : 'approved';
    company.decidedAt = new Date().toISOString();
  });
}

export function setSuspended(accountId: string, suspended: boolean): Promise<void> {
  return updateDatabase((database) => {
    const account = database.accounts.find(({ id }) => id === accountId);
    if (!account) return;
    account.suspended = suspended;
    if (suspended) endSessions(database, accountId);
  });
}

export function expireResetLinks(): Promise<void> {
  return updateDatabase(({ resets }) => resets.forEach((reset) => (reset.expiresAt = 0)));
}
