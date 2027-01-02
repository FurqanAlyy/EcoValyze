// Mock implementation. Replace the function bodies with HTTP calls when the backend is ready.
import type { Result } from '@/types/result';
import type { PhotoSource } from '@/types/submission';
import type {
  CheckAnswers,
  InspectionInput,
  PricePreview,
  VisitProgress,
  VisitStep,
} from '@/types/verification';
import { getTotalDeduction } from '@/utils/offers';
import { getAgreedPrice, getVisitOffer, isWaitingForApproval } from '@/utils/submissions';

import type { VisitError } from './agent';
import type { MockAccount } from './mock/accounts';
import { evaluateAnswers, getChecks, getKnownDamage } from './mock/checks';
import { takeAgentProblem, takeNextReply, takeWaitOption } from './mock/options';
import { hasWindowStarted } from './mock/pickups';
import { withAgent } from './mock/request';
import { addRevisedOffer, setAnswer } from './mock/revisedOffers';
import { buildDay, findVisitsToday, isCollected, type Visit } from './mock/route';
import { fail, succeed } from './mock/server';
import { settings } from './mock/settings';
import { uploadPhoto } from './mock/uploads';
import { findInspection, isWaitSkipped, saveInspection, skipWait } from './mock/visitRecords';
import {
  closeNotAvailable,
  closeWithoutPrice,
  handOver,
  leaveWithoutReply as leave,
  returnDevice,
  toInspection,
} from './mock/visitEnds';

/**
 * `notAllowed`: the visit is at another step, so load it again. `invalidDetails`: an answer, photo,
 * reason or confirmation is missing.
 */
export type VerificationError = VisitError | 'notAllowed' | 'invalidDetails';
type Answer = Promise<Result<VisitProgress, VerificationError>>;

const maxPhotos = 4;
const maxTextLength = 300;

type Context = { visit: Visit; step: VisitStep; account: MockAccount; now: Date };
type Refusal = 'notAllowed' | 'invalidDetails';

function findVisit(account: MockAccount, id: string, now: Date): Visit | undefined {
  return findVisitsToday(account.id, now).find(({ submission }) => submission.id === id);
}

const closedSteps = {
  noPrice: 'leftWithCustomer',
  noReply: 'leftWithoutReply',
  notAvailable: 'notAvailable',
} as const;

function getStep({ submission, pickup, closed }: Visit): VisitStep {
  if (closed) return closedSteps[closed];
  if (isCollected(submission)) return 'collected';
  if (submission.status === 'declined') return pickup.closedAt ? 'returned' : 'returnDevice';
  if (submission.status !== 'pickupScheduled') return 'notStarted';
  if (isWaitingForApproval(submission)) return 'waiting';
  if (getVisitOffer(submission)?.decision === 'approved') return 'approved';
  return pickup.verificationStartedAt ? 'checking' : 'notStarted';
}

/** Only after the agent has waited long enough, counted by the server's clock. */
function canLeave({ submission }: Visit, now: Date): boolean {
  const { revisedOffer } = submission;
  if (!revisedOffer || !isWaitingForApproval(submission)) return false;
  const waited = now.getTime() - new Date(revisedOffer.sentAt).getTime();
  return waited >= settings.replyWaitMinutes * 60 * 1000 || isWaitSkipped(revisedOffer.id);
}

function toProgress(account: MockAccount, id: string, now: Date): VisitProgress | undefined {
  const visit = findVisit(account, id, now);
  const day = buildDay(findVisitsToday(account.id, now), now);
  const stop = day.stops.find((item) => item.id === id);
  if (!visit || !stop) return undefined;
  const { submission } = visit;
  const { offer } = submission;
  const revisedOffer = getVisitOffer(submission);
  const step = getStep(visit);
  return {
    date: day.date,
    stop,
    step,
    checks: step === 'checking' ? getChecks(submission) : [],
    agreedPrice: getAgreedPrice(submission) ?? null,
    revisedOffer:
      offer && revisedOffer
        ? {
            amount: revisedOffer.amount,
            agreedOffer: revisedOffer.previousAmount ?? offer.amount,
            sentAt: revisedOffer.sentAt,
            photo: revisedOffer.evidencePhotos[0],
          }
        : null,
    canLeave: step === 'waiting' && canLeave(visit, now),
    answerHours: settings.revisedOfferHours,
    next: day.stops.find(({ isNext }) => isNext) ?? null,
    totalCount: day.totalCount,
  };
}

/** Finds today's visit of this agent, makes the change and answers with how the visit is now. */
function change<Refused extends Refusal = never>(
  id: string,
  apply: (context: Context) => Refused | undefined | void,
): Promise<Result<VisitProgress, VisitError | Refused>> {
  return withAgent(({ account, now }) => {
    if (takeAgentProblem('noConnection')) return fail('network');
    const visit = findVisit(account, id, now);
    if (!visit) return fail('notFound');
    const refusal = apply({ visit, step: getStep(visit), account, now });
    if (refusal) return fail(refusal);
    const progress = toProgress(account, id, now);
    return progress ? succeed(progress) : fail('notFound');
  });
}

export function getVisit(id: string): Promise<Result<VisitProgress, VisitError>> {
  return change<never>(id, () => {});
}

/** The same as `getVisit`, asked regularly while the agent waits for the customer. */
export function checkForReply(id: string): Promise<Result<VisitProgress, VisitError>> {
  return change<never>(id, ({ visit: { submission }, step, now }) => {
    const { revisedOffer } = submission;
    if (step !== 'waiting' || !revisedOffer) return;
    if (takeWaitOption('skip')) skipWait(revisedOffer.id);
    const reply = takeNextReply();
    if (reply === 'waits') return;
    const decision = reply === 'approves' ? 'approved' : 'declined';
    setAnswer(submission, revisedOffer.id, { decision }, now);
  });
}

/** What the answers would do to the price. Nothing is saved. */
export function previewPrice(
  id: string,
  answers: CheckAnswers,
): Promise<Result<PricePreview, VerificationError>> {
  return withAgent(({ account, now }) => {
    if (takeAgentProblem('noConnection')) return fail('network');
    const visit = findVisit(account, id, now);
    if (!visit) return fail('notFound');
    if (getStep(visit) !== 'checking') return fail('notAllowed');
    const evaluation = evaluateAnswers(visit.submission, answers);
    switch (evaluation.outcome) {
      case 'incomplete':
        return fail('invalidDetails');
      case 'unchanged':
        return succeed({ outcome: 'unchanged' });
      case 'noPrice':
        return succeed({ outcome: 'noPrice', reason: evaluation.reason });
      case 'revised': {
        const { deductions, items, amount } = evaluation;
        const change = getTotalDeduction({ deductions });
        return succeed({
          outcome: 'revised',
          differences: items.flatMap(({ actual, ...item }) =>
            actual !== null && deductions.some((deduction) => deduction.id === item.id)
              ? [{ ...item, actual }]
              : [],
          ),
          agreedOffer: amount - change,
          change,
          amount,
        });
      }
    }
  });
}

function hasPhotos(photos: PhotoSource[]): boolean {
  return photos.length > 0 && photos.length <= maxPhotos;
}
function isText(text: string): boolean {
  return text.trim() !== '' && text.length <= maxTextLength;
}

/**
 * Sends the price that the server calculates again from the answers. Sending the same request again
 * is safe. Another one is refused, because a visit has one revised offer.
 */
export function sendRevisedOffer(
  id: string,
  input: InspectionInput & { requestId: string; reason: string },
): Answer {
  return change(id, ({ visit: { submission }, step, now }) => {
    const revisedId = `mock-revised-${input.requestId}`;
    if (submission.revisedOffer?.id === revisedId) return;
    if (step !== 'checking') return 'notAllowed';
    const evaluation = evaluateAnswers(submission, input.answers);
    if (!hasPhotos(input.photos) || !isText(input.reason)) return 'invalidDetails';
    if (evaluation.outcome !== 'revised') return 'invalidDetails';
    const photos = input.photos.map(uploadPhoto);
    // With what an earlier visit found, they add up from the first offer.
    const known = getKnownDamage(submission);
    saveInspection(id, toInspection(evaluation.items, photos, input.notes));
    addRevisedOffer(
      submission,
      {
        id: revisedId,
        amount: evaluation.amount,
        previousAmount: known.length > 0 ? getAgreedPrice(submission) : undefined,
        deductions: [
          ...known,
          ...evaluation.deductions.map(({ id: _check, ...deduction }) => deduction),
        ],
        reason: input.reason.trim(),
        evidencePhotos: photos,
      },
      now,
    );
  });
}

/** What the agent saw the customer do. Both are needed. */
export type HandoverConfirmation = { accountsSignedOut: boolean; cardsRemoved: boolean };

/**
 * The agent takes the device at the agreed price. Without a revised offer, everything must match.
 * After an approved one, the answers that were sent with it count. Confirming twice is safe.
 */
export function confirmHandover(
  id: string,
  confirmation: HandoverConfirmation,
  input?: InspectionInput,
): Answer {
  return change(id, ({ visit, step, account, now }) => {
    if (step === 'collected') return;
    if (step !== 'checking' && step !== 'approved') return 'notAllowed';
    if (!confirmation.accountsSignedOut || !confirmation.cardsRemoved) return 'invalidDetails';
    if (step === 'approved') {
      handOver(visit, account, findInspection(id), now);
      return;
    }
    if (!input || !hasPhotos(input.photos)) return 'invalidDetails';
    const evaluation = evaluateAnswers(visit.submission, input.answers);
    if (evaluation.outcome !== 'unchanged') return 'invalidDetails';
    const photos = input.photos.map(uploadPhoto);
    handOver(visit, account, toInspection(evaluation.items, photos, input.notes), now);
  });
}

/** For a different model, or when nothing is left of the price. The notes are required. */
export function closeVisitWithoutPrice(id: string, input: InspectionInput): Answer {
  return change(id, ({ visit, step, account, now }) => {
    if (step === 'leftWithCustomer') return;
    if (step !== 'checking') return 'notAllowed';
    const evaluation = evaluateAnswers(visit.submission, input.answers);
    if (evaluation.outcome !== 'noPrice') return 'invalidDetails';
    if (!hasPhotos(input.photos) || !isText(input.notes)) return 'invalidDetails';
    const photos = input.photos.map(uploadPhoto);
    const inspection = toInspection(evaluation.items, photos, input.notes);
    closeWithoutPrice(visit, account, evaluation.reason, inspection, now);
  });
}

/** After a declined revised offer, when the customer has the device back. Closing twice is safe. */
export function closePickup(id: string): Answer {
  return change(id, ({ visit, step, account, now }) => {
    if (step === 'returned') return;
    if (step !== 'returnDevice') return 'notAllowed';
    returnDevice(visit, account, findInspection(id), now);
  });
}

/**
 * The customer has not answered in time. The device stays with them, the visit closes and the
 * revised price stays open for a while. Taking the device then needs a new visit. Leaving twice is
 * safe, and an answer that came first counts.
 */
export function leaveWithoutReply(id: string): Answer {
  return change(id, ({ visit, step, account, now }) => {
    if (step === 'leftWithoutReply') return;
    const { revisedOffer } = visit.submission;
    if (step !== 'waiting' || !revisedOffer || !canLeave(visit, now)) return 'notAllowed';
    leave(visit, account, revisedOffer, findInspection(id), now);
  });
}

/**
 * Nobody is at the address. Only before verification starts and after the time window has begun.
 * The accepted offer stays and the customer chooses a new time. Sending it twice is safe.
 */
export function reportNotAvailable(id: string): Answer {
  return change(id, ({ visit, step, account, now }) => {
    if (step === 'notAvailable') return;
    const { submission, pickup } = visit;
    if (step !== 'notStarted' || submission.status !== 'pickupScheduled') return 'notAllowed';
    if (!hasWindowStarted(pickup, now)) return 'notAllowed';
    closeNotAvailable(visit, account, now);
  });
}
