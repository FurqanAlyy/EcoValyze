// Mock only. The steps that every request about one submission has in common.
import type { Submission } from '@/types/submission';

import type { MockAccount } from './accounts';
import { updateAssessments } from './assessments';
import { fail, getCurrentAccount, mockDelay } from './server';
import { findSubmission } from './submissions';

type RequestContext = { account: MockAccount; submission: Submission; now: Date };

/** Finds the submission of the logged-in user, as it is now, and answers the request. */
export async function withSubmission<T>(
  submissionId: string,
  answer: (context: RequestContext) => T,
) {
  await mockDelay();
  const account = await getCurrentAccount();
  if (!account) return fail('invalidSession');
  const now = new Date();
  updateAssessments(now);
  const submission = findSubmission(account.id, submissionId, now);
  return submission ? answer({ account, submission, now }) : fail('notFound');
}
