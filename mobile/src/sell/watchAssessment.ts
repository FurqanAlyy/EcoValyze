import { AppState } from 'react-native';

import {
  getAssessmentProgress,
  startAssessment,
  type AssessmentResult,
} from '@/api/assessments';
import type { Submission } from '@/types/submission';
import { hasResult } from '@/utils/submissions';
import { withTimeout } from '@/utils/withTimeout';

const pollInterval = 2_000;
/** How long the user waits, without the time that the app is in the background. */
const timeLimit = 30_000;
const maxFailuresInARow = 3;
const requestLimit = { longest: 10_000, shortest: 3_000 };

export type WatchEnd =
  | 'finished'
  | 'failed'
  /** The server answers, but the check is slow. */
  | 'timedOut'
  | 'noConnection'
  /** The submission has moved on or no longer exists, so there is nothing to wait for. */
  | 'left'
  | 'invalidSession';

type WatchOptions = {
  submissionId: string;
  /** Try again after a failed check starts a new one. Otherwise a failed check is only shown. */
  restartFailed: boolean;
  onUpdate: (submission: Submission) => void;
  onEnd: (reason: WatchEnd) => void;
};

/**
 * Starts the check if the submission has none, then asks for its progress until there is an
 * answer. Pauses in the background, and asks again on return before deciding anything.
 * Returns a function that stops it.
 */
export function watchAssessment({
  submissionId,
  restartFailed,
  onUpdate,
  onEnd,
}: WatchOptions): () => void {
  let stopped = false;
  /** A reply is ignored when its round is not the latest. */
  let round = 0;
  let failures = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let earlierTime = 0;
  let activeSince = AppState.currentState === 'background' ? null : Date.now();

  const getRemainingTime = () =>
    timeLimit - earlierTime - (activeSince === null ? 0 : Date.now() - activeSince);

  function stop() {
    stopped = true;
    clearTimeout(timer);
    subscription.remove();
  }

  function end(reason: WatchEnd) {
    stop();
    onEnd(reason);
  }

  function checkAgainOrEnd() {
    const remaining = getRemainingTime();
    if (failures >= maxFailuresInARow) end('noConnection');
    else if (remaining <= 0) end(failures > 0 ? 'noConnection' : 'timedOut');
    else timer = setTimeout(check, Math.min(pollInterval, remaining));
  }

  function ask(request: (id: string) => Promise<AssessmentResult>) {
    const { longest, shortest } = requestLimit;
    const limit = Math.max(shortest, Math.min(longest, getRemainingTime()));
    return withTimeout(() => request(submissionId), limit);
  }

  async function check() {
    const thisRound = ++round;
    const isOld = () => stopped || thisRound !== round;

    let result = await ask(getAssessmentProgress);
    if (isOld()) return;
    if (result.ok && needsStart(result.data, restartFailed)) {
      onUpdate(result.data);
      result = await ask(startAssessment);
      if (isOld()) return;
      // Nothing is running, so there is no reason to keep waiting.
      if (!result.ok && result.error === 'network') return end('noConnection');
      restartFailed = false;
    }

    if (!result.ok) {
      if (result.error === 'invalidSession') return end('invalidSession');
      if (result.error !== 'network') return end('left');
      failures += 1;
      return checkAgainOrEnd();
    }
    failures = 0;
    const submission = result.data;
    onUpdate(submission);
    if (submission.status !== 'submitted') return end('left');
    if (hasResult(submission)) return end('finished');
    if (submission.assessment?.status === 'failed') return end('failed');
    checkAgainOrEnd();
  }

  const subscription = AppState.addEventListener('change', (state) => {
    if (state === 'background' && activeSince !== null) {
      earlierTime += Date.now() - activeSince;
      activeSince = null;
      round += 1;
      clearTimeout(timer);
    } else if (state === 'active' && activeSince === null) {
      activeSince = Date.now();
      failures = 0;
      check();
    }
  });

  if (activeSince !== null) check();
  return stop;
}

function needsStart({ status, assessment }: Submission, restartFailed: boolean): boolean {
  if (status !== 'submitted') return false;
  return !assessment || (restartFailed && assessment.status === 'failed');
}
