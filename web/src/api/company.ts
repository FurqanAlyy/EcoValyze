// Mock implementation. Replace the function bodies with HTTP calls when the backend is ready.
import type { Company, DocumentType } from '@/types/company';
import type { Result } from '@/types/result';

import { findCurrentAccount, findCurrentCompany, getBuyerBlock } from './mock/access';
import { readDatabase, updateDatabase, type Database } from './mock/database';
import { fail, mockDelay, succeed } from './mock/server';

/** The company of the logged in recycler. */
export async function getMyCompany(): Promise<Result<Company, 'notAllowed' | 'network'>> {
  await mockDelay(0);
  const company = toCompany(await readDatabase());
  return company ? succeed(company) : fail('notAllowed');
}

/** `notRejected`: an admin decided again, so this document can no longer be replaced. */
export type ReplaceDocumentError = 'notAllowed' | 'notRejected' | 'uploadMissing' | 'network';

/** Only for a rejected document. After the last one, the company is pending again. */
export async function replaceDocument(
  type: DocumentType,
  uploadId: string,
): Promise<Result<Company, ReplaceDocumentError>> {
  await mockDelay(0);
  return updateDatabase((database) => {
    const company = findCurrentCompany(database);
    if (!company) return fail('notAllowed');
    const index = company.documents.findIndex((document) => document.type === type);
    if (company.documents[index]?.status !== 'rejected') return fail('notRejected');
    const upload = database.uploads.find(({ id }) => id === uploadId);
    if (!upload) return fail('uploadMissing');
    company.documents[index] = {
      type,
      file: upload.file,
      uploadedAt: new Date().toISOString(),
      status: 'inReview',
    };
    database.uploads = database.uploads.filter(({ id }) => id !== uploadId);
    if (company.documents.every(({ status }) => status !== 'rejected')) {
      company.status = 'pending';
      delete company.decidedAt;
    }
    const answer = toCompany(database);
    return answer ? succeed(answer) : fail('notAllowed');
  });
}

function toCompany(database: Database): Company | undefined {
  const company = findCurrentCompany(database);
  const account = findCurrentAccount(database);
  if (!company || !account) return undefined;
  const { name, status, submittedAt, decidedAt, documents } = company;
  return {
    name,
    contactEmail: account.email,
    status,
    submittedAt,
    decidedAt,
    documents,
    blockedBy: getBuyerBlock(database, company),
  };
}
