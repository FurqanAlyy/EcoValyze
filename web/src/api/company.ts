// Mock implementation. Replace the function bodies with HTTP calls when the backend is ready.
import {
  requiredTopics,
  type Company,
  type CompanyProfile,
  type ContactDetailsInput,
  type DocumentDetails,
  type DocumentType,
  type NotificationChannel,
  type NotificationTopic,
  type UniqueField,
} from '@/types/company';
import type { Result } from '@/types/result';

import { tokenStore } from '@/auth/tokenStore';
import { normalizeNtn, splitAddress } from '@/utils/companyValidation';
import { getDaysLeft } from '@/utils/documentExpiry';
import { normalizePhone } from '@/utils/validation';

import { findCurrentAccount, findCurrentCompany, getBuyerBlock } from './mock/access';
import { getServerTime } from './mock/clock';
import { readDatabase, updateDatabase, type Database, type StoredCompany } from './mock/database';
import { fail, isOffline, mockDelay, succeed } from './mock/server';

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

type ProfileError = 'notAllowed' | 'network';

export async function getProfile(): Promise<Result<CompanyProfile, ProfileError>> {
  await mockDelay(200);
  if (isOffline()) return fail('network');
  const database = await readDatabase();
  const company = findCurrentCompany(database);
  const account = findCurrentAccount(database);
  if (!company || !account) return fail('notAllowed');
  const { name, registrationNumber, ntn, address, city, phone, decidedAt, notifications } = company;
  return succeed({
    name,
    registrationNumber,
    ntn,
    address: [address, city].filter(Boolean).join(', '),
    phone,
    approvedAt: company.status === 'approved' ? decidedAt : undefined,
    contact: {
      fullName: account.fullName,
      jobTitle: account.jobTitle ?? '',
      email: account.email,
      mobile: account.phone,
    },
    documents: company.documents.map((document) => ({
      ...document,
      daysLeft: document.expiresOn ? getDaysLeft(document.expiresOn, getServerTime()) : undefined,
    })),
    notifications,
  });
}

/** Only the contact details. The name and numbers of the company come from its documents. */
export async function updateContactDetails(
  input: ContactDetailsInput,
): Promise<Result<undefined, ProfileError>> {
  return changeCompany(400, (database, company, token) => {
    const account = findCurrentAccount(database, token);
    if (!account) return fail('notAllowed');
    const { address, city } = splitAddress(input.address);
    company.address = address;
    company.city = city;
    company.phone = normalizePhone(input.phone);
    account.fullName = input.fullName.trim();
    account.jobTitle = input.jobTitle.trim();
    return succeed(undefined);
  });
}

export type ReplacementInput = { uploadId: string } & DocumentDetails;
export type ReplacementAnswer =
  | { status: 'sent' }
  /** Another company has this number. Nothing was sent. */
  | { status: 'taken'; field: UniqueField };

/**
 * Sends a newer document for review. The current one and the details on it stay valid until an admin
 * approves it. A document that is already in review is replaced.
 */
export async function sendReplacement(
  type: DocumentType,
  input: ReplacementInput,
): Promise<Result<ReplacementAnswer, ProfileError | 'uploadMissing'>> {
  return changeCompany<ReplacementAnswer, 'uploadMissing'>(400, (database, company) => {
    const document = company.documents.find((item) => item.type === type);
    if (!document) return fail('notAllowed');
    const changes = getChanges(company, type, input);
    const field = findTakenField(database, company, changes);
    if (field) return succeed({ status: 'taken', field });
    const upload = database.uploads.find(({ id }) => id === input.uploadId);
    if (!upload) return fail('uploadMissing');
    document.replacement = {
      file: upload.file,
      uploadedAt: new Date(getServerTime()).toISOString(),
      status: 'inReview',
      changes,
    };
    database.uploads = database.uploads.filter((item) => item !== upload);
    return succeed({ status: 'sent' });
  });
}

/** `lastChannel`: messages about payments and documents always need email or SMS. */
export async function setNotification(
  topic: NotificationTopic,
  channel: NotificationChannel,
  isOn: boolean,
): Promise<Result<undefined, ProfileError | 'lastChannel'>> {
  return changeCompany<undefined, 'lastChannel'>(0, (_database, company) => {
    const next = { ...company.notifications[topic], [channel]: isOn };
    if (requiredTopics.includes(topic) && !next.email && !next.sms) return fail('lastChannel');
    company.notifications[topic] = next;
    return succeed(undefined);
  });
}

async function changeCompany<Data, Failure extends string = never>(
  delay: number,
  change: (
    database: Database,
    company: StoredCompany,
    token: string | null,
  ) => Result<Data, Failure | ProfileError>,
): Promise<Result<Data, Failure | ProfileError>> {
  const token = tokenStore.read();
  await mockDelay(delay);
  if (isOffline()) return fail('network');
  return updateDatabase<Result<Data, Failure | ProfileError>>((database) => {
    const company = findCurrentCompany(database, token);
    return company ? change(database, company, token) : fail('notAllowed');
  });
}

/** Only the details that this document shows, and only when they are new. */
function getChanges(
  company: StoredCompany,
  type: DocumentType,
  input: DocumentDetails,
): DocumentDetails {
  const name = input.companyName?.trim();
  const registrationNumber = input.registrationNumber?.trim();
  const ntn = input.ntn && normalizeNtn(input.ntn);
  return {
    ...(type === 'registration' && name && name !== company.name && { companyName: name }),
    ...(type === 'registration' &&
      registrationNumber &&
      registrationNumber !== company.registrationNumber && { registrationNumber }),
    ...(type === 'ntn' && ntn && ntn !== company.ntn && { ntn }),
  };
}

function findTakenField(
  { companies }: Database,
  company: StoredCompany,
  { registrationNumber, ntn }: DocumentDetails,
): UniqueField | undefined {
  const others = companies.filter(({ id }) => id !== company.id);
  if (others.some((other) => other.registrationNumber === registrationNumber)) {
    return 'registrationNumber';
  }
  return others.some((other) => other.ntn === ntn) ? 'ntn' : undefined;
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
