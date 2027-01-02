// Mock only. Every function for admins goes through one of these two, so none can forget the check.
import { tokenStore } from '@/auth/tokenStore';
import type { AdminError, Handled, LastAction } from '@/types/admin';

import { findCurrentAccount } from './access';
import { getServerTime } from './clock';
import {
  readDatabase,
  updateDatabase,
  type AdminStamp,
  type Database,
  type StoredSubmission,
} from './database';
import { fail, isOffline, mockDelay } from './server';

type Refused = { ok: false; error: AdminError };
type AdminRequest = {
  database: Database;
  /** Who makes the request, and the time of the server. It is saved with what they do. */
  stamp: AdminStamp;
  now: number;
};

/** For reading. Recyclers and everyone else are refused here, whatever the page shows. */
export async function readAsAdmin<Answer>(
  answer: (request: AdminRequest) => Answer,
): Promise<Answer | Refused> {
  const token = tokenStore.read();
  await mockDelay(200);
  if (isOffline()) return fail('network');
  return handle(await readDatabase(), token, answer);
}

/** For changes. The check and the change are one step, so two admins can never both succeed. */
export async function changeAsAdmin<Answer>(
  answer: (request: AdminRequest) => Answer,
): Promise<Answer | Refused> {
  const token = tokenStore.read();
  await mockDelay(200);
  if (isOffline()) return fail('network');
  return updateDatabase((database) => handle(database, token, answer));
}

function handle<Answer>(
  database: Database,
  token: string | null,
  answer: (request: AdminRequest) => Answer,
): Answer | Refused {
  const account = findCurrentAccount(database, token);
  if (account?.role !== 'admin') return fail('notAllowed');
  const now = getServerTime();
  const at = new Date(now).toISOString();
  return answer({
    database,
    now,
    stamp: { adminId: account.id, adminName: account.fullName, at },
  });
}

/** The record, if it is still as the admin saw it. */
export function findUnchanged(
  { submissions }: Database,
  reference: string,
  version: number,
): { ok: true; submission: StoredSubmission } | Handled | { ok: false; error: 'notFound' } {
  const submission = submissions.find((item) => item.reference === reference);
  if (!submission) return fail('notFound');
  return submission.version === version
    ? { ok: true, submission }
    : toHandled(submission);
}

/** Submissions and lots have both of these. */
type Versioned = { lastAction?: AdminStamp };

export function toHandled({ lastAction }: Versioned): Handled {
  return { ok: false, error: 'handled', by: lastAction?.adminName };
}

export function toLastAction(
  { lastAction }: Versioned,
  { adminId }: AdminStamp,
): LastAction | undefined {
  if (!lastAction) return undefined;
  const { adminName, at } = lastAction;
  return { by: adminName, isMe: lastAction.adminId === adminId, at };
}
