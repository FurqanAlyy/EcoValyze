// Mock implementation. Replace the function bodies with HTTP calls when the backend is ready.
// Only for admins: every function goes through `readAsAdmin` or `changeAsAdmin`. No answer has an
// IBAN or anything about a password.
import type { AdminError, Handled } from '@/types/admin';
import type { ListPage, ListQuery } from '@/types/list';
import type { Result } from '@/types/result';
import {
  agentAreas,
  type NewAgentInput,
  type UserRecord,
  type UserRow,
  type UsersSummary,
} from '@/types/user';
import { checkEmail, checkFullName, checkPhone, normalizePhone } from '@/utils/validation';

import { endSessions, findByEmail, normalizeEmail } from './mock/access';
import { findOpenWork, isLastAdmin, toUserRecord, toUserRow } from './mock/accounts';
import { changeAsAdmin, readAsAdmin, toHandled } from './mock/admin';
import { touch } from './mock/companies';
import type { Database } from './mock/database';
import { queryList } from './mock/queryList';
import { noPassword } from './mock/seedPeople';
import { fail, succeed } from './mock/server';
import { settings } from './mock/settings';
import { logAction, toTime } from './mock/submissions';

type ReadError = AdminError | 'notFound';
type ChangeError = ReadError | 'reasonMissing';

/** The newest customers first. Agents and admins are by name. */
export function getUsers(
  query: ListQuery,
): Promise<Result<ListPage<UserRow> & UsersSummary, AdminError>> {
  return readAsAdmin(({ database, now }) => {
    const people = database.accounts
      .filter(({ role }) => role !== 'recycler')
      .map((account) => toUserRow(database, account, now))
      .sort(
        (a, b) =>
          a.role.localeCompare(b.role) ||
          (a.role === 'consumer'
            ? toTime(b.joinedAt) - toTime(a.joinedAt) || b.id.localeCompare(a.id)
            : a.name.localeCompare(b.name)),
      );
    const page = queryList(people, query, {
      searchIn: ({ id, name, email }) => [name, id, email],
      tabs: {
        customers: ({ role }) => role === 'consumer',
        agents: ({ role }) => role === 'agent',
        admins: ({ role }) => role === 'admin',
      },
      filters: { status: ({ status }, value) => status === value },
    });
    const { customers = 0, agents = 0, admins = 0 } = page.tabCounts;
    return succeed({
      ...page,
      customerCount: customers,
      agentCount: agents,
      adminCount: admins,
      nextAgentId: getNextAgentId(database),
    });
  });
}

/** Not recyclers: their account is on the page of their company. */
export function getUser(id: string): Promise<Result<UserRecord, ReadError>> {
  return readAsAdmin(({ database, stamp, now }) => {
    const account = database.accounts.find((item) => item.id === id && item.role !== 'recycler');
    return account ? succeed(toUserRecord(database, account, stamp, now)) : fail('notFound');
  });
}

export type TakenContact = {
  ok: false;
  error: 'taken';
  fields: ('email' | 'phone')[];
};

/**
 * The agent cannot do anything until they set a password with the link in the email. The backend
 * needs a unique index on the email and the phone, and a counter for the ID.
 */
export function addAgent(
  input: NewAgentInput,
): Promise<Result<{ id: string }, AdminError | 'invalid'> | TakenContact> {
  return changeAsAdmin(({ database, stamp, now }) => {
    const fullName = input.fullName.trim().replace(/\s+/g, ' ');
    const phone = normalizePhone(input.phone);
    const email = normalizeEmail(input.email);
    const isValid = !checkFullName(fullName) && !checkPhone(phone) && !checkEmail(email);
    if (!isValid || !agentAreas.includes(input.area)) return fail('invalid');
    const fields: TakenContact['fields'] = [];
    if (database.accounts.some((account) => account.phone === phone)) fields.push('phone');
    if (findByEmail(database, email)) fields.push('email');
    if (fields.length > 0) return { ok: false as const, error: 'taken' as const, fields };
    const id = getNextAgentId(database);
    database.accounts.push({
      id,
      version: 1,
      lastAction: stamp,
      fullName,
      email,
      phone,
      role: 'agent',
      area: input.area,
      createdAt: stamp.at,
      password: noPassword,
      invited: true,
    });
    invite(database, id, now);
    logAction(database, id, stamp, 'Invitation sent', email);
    return succeed({ id });
  });
}

/** The link before this one stops working. */
export function resendInvitation(
  id: string,
  { version }: { version: number },
): Promise<Result<undefined, ReadError> | Handled> {
  return changeAsAdmin(({ database, stamp, now }) => {
    const account = database.accounts.find((item) => item.id === id);
    if (!account) return fail('notFound');
    if (account.version !== version || !account.invited || account.suspension) {
      return toHandled(account);
    }
    invite(database, id, now);
    touch(account, stamp);
    logAction(database, id, stamp, 'Invitation sent again', account.email);
    return succeed(undefined);
  });
}

/**
 * Also ends every session and invitation of that person, in the same change. `hasPickups`: an agent
 * must first give their pickups to someone else, on any day.
 */
export function suspendAccount(
  id: string,
  { version, reason }: { version: number; reason: string },
): Promise<Result<undefined, ChangeError | 'ownAccount' | 'lastAdmin' | 'hasPickups'> | Handled> {
  return changeAsAdmin(({ database, stamp, now }) => {
    const account = database.accounts.find((item) => item.id === id);
    if (!account) return fail('notFound');
    if (id === stamp.adminId) return fail('ownAccount');
    if (account.version !== version || account.suspension) return toHandled(account);
    const text = reason.trim();
    if (text.length < settings.reasonLength) return fail('reasonMissing');
    if (isLastAdmin(database, account)) return fail('lastAdmin');
    if (account.role === 'agent' && findOpenWork(database, account, now).pickups.length > 0) {
      return fail('hasPickups');
    }
    account.suspension = { ...stamp, reason: text };
    endSessions(database, id);
    endInvitations(database, id);
    touch(account, stamp);
    logAction(database, id, stamp, 'Account suspended', text);
    return succeed(undefined);
  });
}

/** An agent who never set a password is invited again after this, not active. */
export function activateAccount(
  id: string,
  { version, reason }: { version: number; reason: string },
): Promise<Result<undefined, ChangeError> | Handled> {
  return changeAsAdmin(({ database, stamp }) => {
    const account = database.accounts.find((item) => item.id === id);
    if (!account) return fail('notFound');
    if (account.version !== version || !account.suspension) return toHandled(account);
    const text = reason.trim();
    if (text.length < settings.reasonLength) return fail('reasonMissing');
    delete account.suspension;
    touch(account, stamp);
    logAction(database, id, stamp, 'Account active again', text);
    return succeed(undefined);
  });
}

/** No account is ever removed, so an ID is never used again. */
function getNextAgentId({ accounts }: Database): string {
  const numbers = accounts
    .filter(({ role }) => role === 'agent')
    .map(({ id }) => Number(id.slice(4)));
  return `EV-A${1 + Math.max(100, ...numbers)}`;
}

/** Without email, the development page shows the link. */
function invite(database: Database, accountId: string, now: number): void {
  endInvitations(database, accountId);
  database.resets.push({
    token: crypto.randomUUID(),
    accountId,
    isInvitation: true,
    expiresAt: now + settings.invitationDays * 24 * 60 * 60 * 1000,
  });
}

function endInvitations({ resets }: Database, accountId: string): void {
  resets
    .filter((reset) => reset.accountId === accountId && reset.isInvitation)
    .forEach((reset) => (reset.expiresAt = 0));
}
