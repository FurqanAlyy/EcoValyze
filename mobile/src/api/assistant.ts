// Mock implementation. Replace the function bodies with HTTP calls when the backend is ready.
import type { AssistantAnswer, AssistantInfo } from '@/types/assistant';
import type { Result } from '@/types/result';
import type { Submission } from '@/types/submission';
import { looksSensitive, maxQuestionLength } from '@/utils/sensitive';
import { getSubmissionName } from '@/utils/submissions';

import { answerQuestion, getSuggestions } from './mock/assistant';
import { takeNextAnswer } from './mock/options';
import { withAccount } from './mock/request';
import { fail, succeed } from './mock/server';
import { settings } from './mock/settings';
import { findSubmission } from './mock/submissions';

export type AssistantError = 'invalidSession' | 'network' | 'notFound';

/** Longer than a normal mock reply, but shorter than the app waits. */
const slowAnswer = 5000;

/** What the chat can be about. With an ID, only if the submission belongs to the user. */
export function getAssistantInfo(
  submissionId?: string,
): Promise<Result<AssistantInfo, AssistantError>> {
  return withAccount(({ account, now }) => {
    const submission = submissionId ? findSubmission(account.id, submissionId, now) : undefined;
    if (submissionId && !submission) return fail('notFound');
    return succeed({
      device: submission
        ? { name: getSubmissionName(submission), reference: submission.reference }
        : null,
      suggestions: getSuggestions(submission),
      supportPhone: settings.supportPhone,
    });
  });
}

/**
 * Prices and dates in the answer come from the saved submission. Text that looks sensitive is
 * refused here too, because the app's own check can be skipped. Never log the question.
 */
export async function askAssistant(input: {
  question: string;
  submissionId?: string;
}): Promise<Result<AssistantAnswer, AssistantError | 'notAllowed'>> {
  const outcome = takeNextAnswer();
  if (outcome === 'slow') await new Promise((resolve) => setTimeout(resolve, slowAnswer));
  return withAccount(({ account, now }) => {
    if (outcome === 'noConnection') return fail('network');
    const question = input.question.trim();
    if (!question || question.length > maxQuestionLength || looksSensitive(question)) {
      return fail('notAllowed');
    }
    let submission: Submission | undefined;
    if (input.submissionId) {
      submission = findSubmission(account.id, input.submissionId, now);
      if (!submission) return fail('notFound');
    }
    return succeed(answerQuestion(question, submission, now));
  });
}
