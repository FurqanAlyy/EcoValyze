// Mock only. The rules for companies and their documents, which the backend needs too.
import type { DocumentDetails, DocumentType, UniqueField } from '@/types/company';
import type { IsoDate } from '@/types/submission';
import type { SampleDocument } from '@/types/recycler';
import { categoryLabels } from '@/utils/categories';
import { getDaysLeft } from '@/utils/documentExpiry';
import { formatDate } from '@/utils/pakistanTime';

import type { AdminStamp, Database, StoredCompany, StoredDocument } from './database';
import { getDay } from './dates';
import { settings } from './settings';

/** One higher after every change. Without a stamp, the company changed it itself. */
export function touch(record: { version: number; lastAction?: AdminStamp }, stamp?: AdminStamp): void {
  record.version += 1;
  record.lastAction = stamp;
}

/** What another company already has. The backend needs a unique index on both. */
export function findTakenField(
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

export function findDocument({ documents }: StoredCompany, type: DocumentType): StoredDocument {
  const document = documents.find((item) => item.type === type);
  if (!document) throw new Error(`A company has no ${type}.`);
  return document;
}

/** Documents that wait for an admin: all of a new company, or newer ones of an approved company. */
export function countWaiting({ status, documents }: StoredCompany): number {
  return status === 'pending'
    ? documents.filter((item) => item.status === 'inReview').length
    : documents.filter(({ replacement }) => replacement?.status === 'inReview').length;
}

/** Undefined while the approval is fine, or when the company is not approved. */
export function getEndingApproval(company: StoredCompany, now: number): number | undefined {
  const { expiresOn } = findDocument(company, 'environmental');
  if (company.status !== 'approved' || !expiresOn) return undefined;
  const daysLeft = getDaysLeft(expiresOn, now);
  return daysLeft <= settings.documentWarningDays ? daysLeft : undefined;
}

type PaperInput = {
  company: StoredCompany;
  type: DocumentType;
  /** What a newer document changes. */
  changes?: DocumentDetails;
  uploadedAt: string;
  validUntil?: IsoDate;
};

/** The mock stores no files, so this paper is made from what the company wrote. */
export function createPaper({
  company,
  type,
  changes = {},
  uploadedAt,
  validUntil,
}: PaperInput): SampleDocument {
  const name = changes.companyName ?? company.name;
  const buys = company.buys.map((category) => categoryLabels[category].toLowerCase()).join(', ');
  if (type === 'registration') {
    return {
      title: 'Certificate of incorporation',
      lines: [
        ['Company', name],
        ['Registration number', changes.registrationNumber ?? company.registrationNumber],
        ['Registered address', `${company.address}, ${company.city}`],
      ],
    };
  }
  if (type === 'ntn') {
    return {
      title: 'Tax registration certificate',
      lines: [
        ['Company', name],
        ['National Tax Number', changes.ntn ?? company.ntn],
      ],
    };
  }
  return {
    title: 'Environmental approval',
    lines: [
      ['Company', name],
      ['Activity', `Recycling of electronic waste: ${buys}`],
      ['Valid until', formatDate(validUntil ?? getDay(new Date(uploadedAt), 365))],
    ],
  };
}
