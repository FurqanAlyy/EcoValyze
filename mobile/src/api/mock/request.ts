// Mock only. The steps that requests have in common.
import type { Submission } from '@/types/submission';

import type { MockAccount } from './accounts';
import { updateAssessments } from './assessments';
import { fail, getCurrentAccount, mockDelay } from './server';
import { findSubmission } from './submissions';

type AccountContext = { account: MockAccount; now: Date };
type RequestContext = AccountContext & { submission: Submission };

/** Finds the logged-in user and answers the request. */
export async function withAccount<T>(answer: (context: AccountContext) => T) {
  await mockDelay();
  const account = await getCurrentAccount();
  if (!account) return fail('invalidSession');
  const now = new Date();
  updateAssessments(now);
  return answer({ account, now });
}

/** The server must check the role, whatever the app shows. */
export function withAgent<T>(answer: (context: AccountContext) => T) {
  return withAccount((context) =>
    context.account.role === 'agent' ? answer(context) : fail('invalidSession'),
  );
}

/** Finds the submission of the logged-in user, as it is now, and answers the request. */
export function withSubmission<T>(submissionId: string, answer: (context: RequestContext) => T) {
  return withAccount(({ account, now }) => {
    const submission = findSubmission(account.id, submissionId, now);
    return submission ? answer({ account, submission, now }) : fail('notFound');
  });
}
