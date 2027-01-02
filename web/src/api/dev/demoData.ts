// Development only. It does what the admin pages will do later, to try every state by hand.
import { endSessions } from '@/api/mock/access';
import { readDatabase, resetDatabase, updateDatabase } from '@/api/mock/database';
import type { DocumentType } from '@/types/company';

export function getDemoData() {
  const { accounts, companies, resets } = readDatabase();
  return {
    companies: companies.map(({ id, name, status, documents }) => ({ id, name, status, documents })),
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
export function decide(companyId: string, reasons: Partial<Record<DocumentType, string>>): void {
  updateDatabase(({ companies }) => {
    const company = companies.find(({ id }) => id === companyId);
    if (!company) return;
    company.documents = company.documents.map(({ reason: _old, ...document }) => {
      const reason = reasons[document.type];
      return reason
        ? { ...document, status: 'rejected', reason }
        : { ...document, status: 'approved' };
    });
    company.status = Object.keys(reasons).length > 0 ? 'rejected' : 'approved';
    company.decidedAt = new Date().toISOString();
  });
}

export function setSuspended(accountId: string, suspended: boolean): void {
  updateDatabase((database) => {
    const account = database.accounts.find(({ id }) => id === accountId);
    if (!account) return;
    account.suspended = suspended;
    if (suspended) endSessions(database, accountId);
  });
}

export function expireResetLinks(): void {
  updateDatabase(({ resets }) => resets.forEach((reset) => (reset.expiresAt = 0)));
}
