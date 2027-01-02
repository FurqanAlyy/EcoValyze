// Mock only. No AI runs here. Every result is sample data chosen on the Test options screen, and
// the delays only imitate a slow server.
import type {
  Assessment,
  DeviceCategory,
  PhotoReplacement,
  Submission,
} from '@/types/submission';
import { canReplacePhotos, deviceWords } from '@/utils/submissions';

import { findModels } from './models';
import { takeNextAssessment, type NextAssessment } from './options';
import { findSubmission, saveSubmission } from './submissions';

const normalDuration = 8_000;
/** Longer than the app waits before it shows the timeout. */
const slowDuration = 40_000;

/** A check that is still running on the pretend AI service. */
type Job = {
  assessmentId: string;
  accountId: string;
  submissionId: string;
  outcome: NextAssessment;
  startedAt: number;
  /** How many more progress requests get no reply. */
  lostReplies: number;
};

let jobs: Job[] = [];
let jobCount = 0;
/** The last photo replacement of each submission, so sending it twice changes nothing. */
const replacements = new Map<string, string>();

/** Used by tests, to start each one from the same state. */
export function resetMockAssessments(): void {
  jobs = [];
  jobCount = 0;
  replacements.clear();
}

/** The model can change only before an offer is accepted or a person takes over. */
function canChange({ status }: Submission): boolean {
  return status === 'submitted';
}

/** Moves every check forward to the given time. Runs before each request is answered. */
export function updateAssessments(now: Date): void {
  for (const job of [...jobs]) {
    const elapsed = now.getTime() - job.startedAt;
    const duration = job.outcome === 'slow' ? slowDuration : normalDuration;
    if (elapsed >= duration) {
      jobs = jobs.filter((other) => other !== job);
      saveResult(job, now);
    } else if (elapsed >= duration / 2) {
      saveIfCurrent(job, { step: 'checkingDamage' }, now);
    }
  }
}

/**
 * Saves what the AI service reports. It is ignored when the photos were replaced since, or when
 * the submission has moved on, such as to Under review.
 */
function saveIfCurrent(job: Job, changes: Partial<Assessment>, now: Date): void {
  const submission = findSubmission(job.accountId, job.submissionId, now);
  const assessment = submission?.assessment;
  if (!submission || !assessment || !canChange(submission)) return;
  if (assessment.id !== job.assessmentId || assessment.status !== 'running') return;
  saveSubmission({ ...submission, assessment: { ...assessment, ...changes } });
}

function saveResult(job: Job, now: Date): void {
  const submission = findSubmission(job.accountId, job.submissionId, now);
  if (!submission) return;
  if (job.outcome === 'fails') {
    saveIfCurrent(job, { status: 'failed', step: undefined }, now);
    return;
  }
  const { category } = submission.device;
  const damage: Pick<Assessment, 'visibleDamage' | 'undamagedParts'> =
    job.outcome === 'noDamage'
      ? { visibleDamage: [], undamagedParts: [] }
      : {
          visibleDamage: [
            { title: 'Cracked screen', detail: 'Lower left corner' },
            { title: 'Light scratches', detail: 'Frame, right side' },
          ],
          undamagedParts: [category === 'laptop' ? 'Keyboard' : 'Back cover'],
        };
  const result: Partial<Assessment> =
    job.outcome === 'notIdentified'
      ? { status: 'notIdentified' }
      : {
          status: 'identified',
          suggestion: { model: findModels(category)[0], confidence: 91 },
        };
  const advice = getAdvice(category, damage.visibleDamage.length > 0);
  saveIfCurrent(job, { ...result, ...damage, ...advice, step: undefined }, now);
}

const repairScores: Record<DeviceCategory, number> = { smartphone: 62, tablet: 55, laptop: 71 };

function getAdvice(
  category: DeviceCategory,
  isDamaged: boolean,
): Pick<Assessment, 'repairabilityScore' | 'recommendation'> {
  const device = deviceWords[category];
  return isDamaged
    ? {
        repairabilityScore: repairScores[category],
        recommendation: `This ${device} can be repaired. A new screen would fix the main damage, so compare a repair quote before you sell.`,
      }
    : {
        repairabilityScore: 90,
        recommendation: `This ${device} shows no damage in your photos, so compare its resale price before you sell.`,
      };
}

/** True when this progress request gets no reply. */
export function takeLostReply(submissionId: string): boolean {
  const job = jobs.find((item) => item.submissionId === submissionId && item.lostReplies > 0);
  if (!job) return false;
  job.lostReplies -= 1;
  return true;
}

/** Each submission has one check. Only a failed check is replaced by a new one. */
export function startCheck(
  accountId: string,
  submission: Submission,
  now: Date,
): Submission | undefined {
  if (!canChange(submission)) return undefined;
  if (submission.assessment && submission.assessment.status !== 'failed') return submission;
  const id = `mock-assessment-${++jobCount}`;
  const outcome = takeNextAssessment();
  jobs.push({
    assessmentId: id,
    accountId,
    submissionId: submission.id,
    outcome,
    startedAt: now.getTime(),
    lostReplies: outcome === 'noConnection' ? 3 : 0,
  });
  return saveSubmission({
    ...submission,
    assessment: {
      id,
      status: 'running',
      step: 'identifyingModel',
      visibleDamage: [],
      undamagedParts: [],
    },
  });
}

/** True when the customer already has this model, so choosing it changes nothing. */
export function hasModel({ assessment }: Submission, modelId: string): boolean {
  return (assessment?.chosenModel ?? assessment?.suggestion?.model)?.id === modelId;
}

/** Keeps the AI's suggestion. A new model cancels the offer, because its price no longer applies. */
export function setModel(
  submission: Submission,
  modelId: string,
  now: Date,
): Submission | undefined {
  const { assessment, device } = submission;
  const model = findModels(device.category).find(({ id }) => id === modelId);
  if (!canChange(submission) || !assessment || !model) return undefined;
  if (assessment.status !== 'identified' && assessment.status !== 'notIdentified') return undefined;
  if (hasModel(submission, modelId)) return submission;
  return saveSubmission({
    ...submission,
    assessment: { ...assessment, chosenModel: model },
    offer: undefined,
    updatedAt: now.toISOString(),
  });
}

/** Asking again changes nothing. */
export function requestReview(submission: Submission, now: Date): Submission | undefined {
  if (submission.status === 'underReview') return submission;
  return canChange(submission) ? sendToReview(submission, 'requested', now) : undefined;
}

/** Any offer is cancelled. What a person confirmed earlier is kept. */
export function sendToReview(
  submission: Submission,
  reviewReason: NonNullable<Submission['reviewReason']>,
  now: Date,
): Submission {
  const { assessment } = submission;
  const at = now.toISOString();
  return saveSubmission({
    ...submission,
    status: 'underReview',
    reviewReason,
    assessment:
      assessment?.status === 'running'
        ? { ...assessment, status: 'cancelled', step: undefined }
        : assessment,
    offer: undefined,
    updatedAt: at,
    statusHistory:
      submission.status === 'underReview'
        ? submission.statusHistory
        : [...submission.statusHistory, { status: 'underReview', at }],
  });
}

/**
 * Clears the old assessment and any offer made from it. The reference stays the same. During a
 * review no new check runs: a person looks at the photos, and the chosen model is kept for them.
 */
export function setPhotos(
  submission: Submission,
  { draftId, photos, noVisibleDamage }: PhotoReplacement,
  now: Date,
): Submission | undefined {
  if (replacements.get(submission.id) === draftId) return submission;
  if (!canReplacePhotos(submission)) return undefined;
  replacements.set(submission.id, draftId);
  return saveSubmission({
    ...submission,
    photos,
    noVisibleDamage,
    photoRequest: undefined,
    assessment: canChange(submission) ? undefined : submission.assessment,
    offer: undefined,
    updatedAt: now.toISOString(),
  });
}
