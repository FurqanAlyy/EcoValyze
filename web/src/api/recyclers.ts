// Mock implementation. Replace the function bodies with HTTP calls when the backend is ready.
// Only for admins: every function goes through `readAsAdmin` or `changeAsAdmin`.
import type { AdminError, Handled } from '@/types/admin';
import { documentLabels, documentTypes, type DocumentDetails } from '@/types/company';
import type { ListPage, ListQuery } from '@/types/list';
import type {
  CompanyDecision,
  RecyclerRecord,
  RecyclerRow,
  RecyclersSummary,
  ReplacementDecision,
  ReviewDocument,
  TakenDetail,
} from '@/types/recycler';
import type { Result } from '@/types/result';
import { getDaysLeft } from '@/utils/documentExpiry';
import { formatDate, toIsoDate } from '@/utils/pakistanTime';

import { toUserRecord } from './mock/accounts';
import { changeAsAdmin, readAsAdmin, toHandled, toLastAction } from './mock/admin';
import { countWaiting, createPaper, findDocument, findTakenField, touch } from './mock/companies';
import type { Database, StoredCompany, StoredDocument } from './mock/database';
import { getHistory } from './mock/history';
import { queryList } from './mock/queryList';
import { fail, succeed } from './mock/server';
import { settings } from './mock/settings';
import { logAction, toTime } from './mock/submissions';

type ReadError = AdminError | 'notFound';
/** `dateMissing` and `expired` are about the environmental approval. */
type DecisionError = ReadError | 'dateMissing' | 'expired' | 'reasonMissing';

/** First what waits for an admin, and then the approval that ends first. */
export function getRecyclers(
  query: ListQuery,
): Promise<Result<ListPage<RecyclerRow> & RecyclersSummary, AdminError>> {
  return readAsAdmin(({ database, now }) => {
    const order = { pending: 0, approved: 1, rejected: 2 };
    const pending = database.companies
      .filter(({ status }) => status === 'pending')
      .sort((a, b) => toTime(a.submittedAt) - toTime(b.submittedAt));
    const rows = database.companies
      .map((company) => toRow(database, company, now))
      .sort(
        (a, b) =>
          order[a.status] - order[b.status] ||
          Number(b.waitingCount > 0) - Number(a.waitingCount > 0) ||
          getEnd(a).localeCompare(getEnd(b)) ||
          toTime(a.registeredAt) - toTime(b.registeredAt),
      );
    const page = queryList(rows, query, {
      searchIn: ({ id, name, contactName }) => [name, id, contactName],
      tabs: {
        all: () => true,
        pending: ({ status }) => status === 'pending',
        approved: ({ status }) => status === 'approved',
        rejected: ({ status }) => status === 'rejected',
      },
    });
    const [next] = pending;
    return succeed({
      ...page,
      pendingCount: pending.length,
      next: next && { id: next.id, name: next.name },
      changedCount: rows.filter((row) => row.status === 'approved' && row.waitingCount > 0).length,
    });
  });
}

export function getRecycler(id: string): Promise<Result<RecyclerRecord, ReadError>> {
  return readAsAdmin(({ database, stamp, now }) => {
    const company = database.companies.find((item) => item.id === id);
    const contact = database.accounts.find(({ companyId }) => companyId === id);
    if (!company || !contact) return fail('notFound');
    const { version, name, registrationNumber, ntn, address, city, phone, buys } = company;
    const { status, submittedAt, decidedAt, documents } = company;
    return succeed({
      id,
      version,
      lastAction: toLastAction(company, stamp),
      today: toIsoDate(new Date(now)),
      name,
      registrationNumber,
      ntn,
      address: `${address}, ${city}`,
      phone,
      buys,
      status,
      submittedAt,
      decidedAt,
      documents: documents.map((document) => toReviewDocument(company, document, now)),
      contact: toUserRecord(database, contact, stamp, now),
      history: getHistory(database, id),
    });
  });
}

/**
 * Decides about all three documents of a new company at once. It is approved only when all of them
 * are accepted and the environmental approval is valid today.
 */
export function decideCompany(
  id: string,
  { version, decisions, validUntil, reason = '' }: CompanyDecision,
): Promise<Result<{ status: 'approved' | 'rejected' }, DecisionError> | Handled> {
  return changeAsAdmin(({ database, stamp, now }) => {
    const company = database.companies.find((item) => item.id === id);
    if (!company) return fail('notFound');
    if (company.version !== version || company.status !== 'pending') return toHandled(company);
    const isAnswered = documentTypes.every((type) =>
      ['accept', 'reject'].includes(decisions[type]),
    );
    if (!isAnswered) return fail('reasonMissing');
    if (decisions.environmental === 'accept') {
      const problem = checkValidUntil(validUntil, now);
      if (problem) return fail(problem);
    }
    const rejected = documentTypes.filter((type) => decisions[type] === 'reject');
    const text = reason.trim();
    if (rejected.length > 0 && text.length < settings.reasonLength) return fail('reasonMissing');
    company.documents = company.documents.map(
      ({ reason: _old, expiresOn: _before, ...document }): StoredDocument =>
        rejected.includes(document.type)
          ? { ...document, status: 'rejected', reason: text }
          : {
              ...document,
              status: 'approved',
              ...(document.type === 'environmental' && { expiresOn: validUntil }),
            },
    );
    const status = rejected.length > 0 ? 'rejected' : 'approved';
    company.status = status;
    company.decidedAt = stamp.at;
    touch(company, stamp);
    if (status === 'approved') {
      logAction(database, id, stamp, 'Company approved', describeEnd(validUntil));
    } else {
      const names = rejected.map((type) => documentLabels[type]).join(', ');
      logAction(database, id, stamp, 'Company rejected', `${names}: ${text}`);
    }
    return succeed({ status });
  });
}

/** Accepting it replaces the document and the details on it. Rejecting it changes neither. */
export function decideReplacement(
  id: string,
  { version, type, decision, validUntil, reason = '' }: ReplacementDecision,
): Promise<Result<undefined, DecisionError> | TakenDetail | Handled> {
  return changeAsAdmin(({ database, stamp, now }) => {
    const company = database.companies.find((item) => item.id === id);
    if (!company) return fail('notFound');
    const { replacement } = findDocument(company, type);
    if (company.version !== version || replacement?.status !== 'inReview') {
      return toHandled(company);
    }
    const name = documentLabels[type];
    if (decision === 'reject') {
      const text = reason.trim();
      if (text.length < settings.reasonLength) return fail('reasonMissing');
      replacement.status = 'rejected';
      replacement.reason = text;
      touch(company, stamp);
      logAction(database, id, stamp, `New document rejected: ${name}`, text);
      return succeed(undefined);
    }
    const isApproval = type === 'environmental';
    const problem = isApproval ? checkValidUntil(validUntil, now) : undefined;
    if (problem) return fail(problem);
    const { file, uploadedAt, changes } = replacement;
    // Another company can have taken it since it was sent.
    const field = findTakenField(database, company, changes);
    if (field) return { ok: false as const, error: 'taken' as const, field };
    company.documents = company.documents.map((document) =>
      document.type === type
        ? { type, file, uploadedAt, status: 'approved', ...(isApproval && { expiresOn: validUntil }) }
        : document,
    );
    const changed = describeChanges(company, changes);
    company.name = changes.companyName ?? company.name;
    company.registrationNumber = changes.registrationNumber ?? company.registrationNumber;
    company.ntn = changes.ntn ?? company.ntn;
    touch(company, stamp);
    const caption = isApproval
      ? describeEnd(validUntil)
      : changed.map(({ label, from, to }) => `${label}: ${from} to ${to}`).join(', ');
    logAction(database, id, stamp, `New document accepted: ${name}`, caption || undefined);
    return succeed(undefined);
  });
}

function checkValidUntil(value: string | undefined, now: number) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value))) {
    return 'dateMissing' as const;
  }
  // It is still valid on its last day.
  return value < toIsoDate(new Date(now)) ? ('expired' as const) : undefined;
}

const describeEnd = (day: string | undefined) =>
  day && `Environmental approval valid until ${formatDate(day)}`;

function toRow(database: Database, company: StoredCompany, now: number): RecyclerRow {
  const { id, name, submittedAt, status } = company;
  const { expiresOn, status: checked } = findDocument(company, 'environmental');
  return {
    id,
    name,
    contactName: database.accounts.find(({ companyId }) => companyId === id)?.fullName ?? '',
    registeredAt: submittedAt,
    approval:
      checked === 'approved' && expiresOn
        ? { status: 'valid', expiresOn, daysLeft: getDaysLeft(expiresOn, now) }
        : { status: checked === 'rejected' ? 'notAccepted' : 'notChecked' },
    lotCount: database.invoices.filter(
      ({ companyId, cancelledAt }) => companyId === id && cancelledAt === undefined,
    ).length,
    status,
    waitingCount: countWaiting(company),
  };
}

const getEnd = ({ approval }: RecyclerRow) =>
  approval.status === 'valid' ? approval.expiresOn : '9999';

function toReviewDocument(
  company: StoredCompany,
  document: StoredDocument,
  now: number,
): ReviewDocument {
  const { type, file, uploadedAt, status, reason, expiresOn, replacement } = document;
  return {
    type,
    file,
    uploadedAt,
    status,
    reason,
    expiresOn,
    daysLeft: expiresOn ? getDaysLeft(expiresOn, now) : undefined,
    paper: createPaper({
      company,
      type,
      uploadedAt,
      validUntil: expiresOn ?? document.sampleValidUntil,
    }),
    replacement: replacement && {
      file: replacement.file,
      uploadedAt: replacement.uploadedAt,
      status: replacement.status,
      reason: replacement.reason,
      changes: describeChanges(company, replacement.changes),
      paper: createPaper({
        company,
        type,
        changes: replacement.changes,
        uploadedAt: replacement.uploadedAt,
      }),
    },
  };
}

function describeChanges(company: StoredCompany, changes: DocumentDetails) {
  const all = [
    { label: 'Registered name', from: company.name, to: changes.companyName },
    {
      label: 'Registration number',
      from: company.registrationNumber,
      to: changes.registrationNumber,
    },
    { label: 'NTN', from: company.ntn, to: changes.ntn },
  ];
  return all.flatMap(({ label, from, to }) => (to ? [{ label, from, to }] : []));
}
