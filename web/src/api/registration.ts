// Mock implementation. Replace the function bodies with HTTP calls when the backend is ready.
import type { Session } from '@/types/auth';
import { documentTypes, type RegistrationInput, type UniqueField } from '@/types/company';
import type { Result } from '@/types/result';
import { normalizeNtn } from '@/utils/companyValidation';
import { normalizePhone } from '@/utils/validation';

import { createSession, findByEmail, normalizeEmail, offlineEmail } from './mock/access';
import { readDatabase, updateDatabase, type Database } from './mock/database';
import { hashPassword } from './mock/passwords';
import { createNotifications } from './mock/notifications';
import { fail, mockDelay, succeed } from './mock/server';

type UniqueValues = Partial<Record<UniqueField, string>>;

export type RegistrationAnswer =
  | { status: 'created'; session: Session }
  /** Someone else registered with these since they were checked. */
  | { status: 'taken'; fields: UniqueField[] };
/** `uploadMissing`: the server no longer has one of the files. */
export type RegistrationError = 'uploadMissing' | 'network';

/** Returns the values that another company or account already has. */
export async function findTaken(values: UniqueValues): Promise<Result<UniqueField[], 'network'>> {
  await mockDelay();
  if (values.email !== undefined && normalizeEmail(values.email) === offlineEmail) {
    return fail('network');
  }
  return succeed(getTaken(await readDatabase(), values));
}

/**
 * Creates the company, its account and a session. Sending the same registration ID again, such as
 * after a double click or a lost answer, returns the company that exists.
 */
export async function submitRegistration(
  registrationId: string,
  input: RegistrationInput,
): Promise<Result<RegistrationAnswer, RegistrationError>> {
  await mockDelay();
  const password = await hashPassword(input.password);
  return updateDatabase((database) => {
    const existing = database.companies.find((item) => item.registrationId === registrationId);
    if (existing) {
      const owner = database.accounts.find(({ companyId }) => companyId === existing.id);
      const session = owner && createSession(database, owner);
      return session ? succeed({ status: 'created', session }) : fail('network');
    }
    const fields = getTaken(database, input);
    if (fields.length > 0) return succeed({ status: 'taken', fields });

    const files = documentTypes.flatMap((type) => {
      const upload = database.uploads.find(({ id }) => id === input.uploads[type]);
      return upload ? [{ type, file: upload.file }] : [];
    });
    if (files.length < documentTypes.length) return fail('uploadMissing');

    const now = new Date().toISOString();
    const number = Math.max(0, ...database.companies.map(({ id }) => Number(id.slice(4)))) + 1;
    const companyId = `REC-${String(number).padStart(4, '0')}`;
    database.companies.push({
      id: companyId,
      version: 1,
      registrationId,
      name: input.companyName.trim(),
      registrationNumber: input.registrationNumber.trim(),
      ntn: normalizeNtn(input.ntn),
      address: input.address.trim(),
      city: input.city.trim(),
      phone: normalizePhone(input.companyPhone),
      buys: input.buys,
      status: 'pending',
      submittedAt: now,
      notifications: createNotifications(),
      documents: files.map((file) => ({ ...file, uploadedAt: now, status: 'inReview' })),
    });
    const account = {
      id: `recycler-${number}`,
      version: 1,
      createdAt: now,
      fullName: input.fullName.trim(),
      email: normalizeEmail(input.email),
      phone: normalizePhone(input.mobile),
      role: 'recycler' as const,
      password,
      companyId,
      jobTitle: input.jobTitle.trim(),
    };
    database.accounts.push(account);
    const used = new Set(Object.values(input.uploads));
    database.uploads = database.uploads.filter(({ id }) => !used.has(id));
    const session = createSession(database, account);
    return session ? succeed({ status: 'created', session }) : fail('network');
  });
}

function getTaken(database: Database, { registrationNumber, ntn, email }: UniqueValues) {
  const { companies } = database;
  const taken: UniqueField[] = [];
  if (companies.some((company) => company.registrationNumber === registrationNumber?.trim())) {
    taken.push('registrationNumber');
  }
  if (ntn !== undefined && companies.some((company) => company.ntn === normalizeNtn(ntn))) {
    taken.push('ntn');
  }
  if (email !== undefined && findByEmail(database, email)) taken.push('email');
  return taken;
}
