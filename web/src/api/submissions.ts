// Mock implementation. Replace the function bodies with HTTP calls when the backend is ready.
// Only for admins: every function goes through `readAsAdmin` or `changeAsAdmin`.
import type { AdminError, Handled } from '@/types/admin';
import {
  damageIds,
  type DifferentModel,
  type HistoryEvent,
  type ReviewChoice,
  type ReviewPrice,
  type SubmissionRecord,
  type SubmissionRow,
  type SubmissionsSummary,
} from '@/types/adminSubmission';
import { visitOutcomeLabels } from '@/types/adminPickup';
import type { ListPage, ListQuery } from '@/types/list';
import type { Result } from '@/types/result';
import { submissionStatusLabels, type Pkr } from '@/types/submission';
import { formatPkr } from '@/utils/formatPkr';
import { startOfPakistanDay } from '@/utils/pakistanTime';

import {
  changeAsAdmin,
  findUnchanged,
  readAsAdmin,
  toHandled,
  toLastAction,
} from './mock/admin';
import type { AdminStamp, Database, StoredSubmission } from './mock/database';
import { getMainPhoto, toPhotoLinks } from './mock/photos';
import { queryList } from './mock/queryList';
import {
  calculatePrice,
  findModels,
  getDamageLabel,
  getDamageOptions,
  getModelName,
  getRates,
} from './mock/rates';
import { fail, succeed } from './mock/server';
import { settings } from './mock/settings';
import {
  findDifferentModel,
  findReviews,
  getDeviceName,
  logAction,
  needsReview,
  saveChange,
  toTime,
} from './mock/submissions';

type ReadError = AdminError | 'notFound';
const day = 24 * 60 * 60 * 1000;

/** The ways to choose by date. Without one it is the last 30 days. */
const periods: Record<string, number> = { today: 1, week: 7 };

export function getSubmissions(
  query: ListQuery,
): Promise<Result<ListPage<SubmissionRow> & SubmissionsSummary, AdminError>> {
  return readAsAdmin(({ database, now }) => {
    const { date } = query.filters;
    const midnight = startOfPakistanDay(new Date(now)).getTime();
    const from = date === 'all' ? 0 : midnight - ((periods[date ?? ''] ?? 30) - 1) * day;
    const inPeriod = database.submissions
      .filter(({ createdAt }) => toTime(createdAt) >= from)
      .sort((a, b) => toTime(b.createdAt) - toTime(a.createdAt));
    const waiting = new Set(findReviews(database).map(({ reference }) => reference));
    const page = queryList(inPeriod.map(toRow), query, {
      searchIn: ({ reference, deviceName, customerName }) => [reference, deviceName, customerName],
      // The other tab shows everything, and as in the design without a number.
      tabs: { review: ({ reference }) => waiting.has(reference) },
      filters: { status: ({ status }, value) => status === value },
    });
    return succeed({ ...page, ...summarize(database) });
  });
}

function summarize(database: Database): SubmissionsSummary {
  const reviews = findReviews(database);
  return {
    submissionCount: database.submissions.length,
    reviewCount: reviews.length,
    nextReview: reviews[0]?.reference,
  };
}

export function getSubmission(reference: string): Promise<Result<SubmissionRecord, ReadError>> {
  return readAsAdmin(({ database, stamp }) => {
    const submission = database.submissions.find((item) => item.reference === reference);
    return submission ? succeed(toRecord(database, submission, stamp)) : fail('notFound');
  });
}

/** Calculated from the rates, every time the model or the damage changes. */
export function getReviewPrice(
  reference: string,
  choice: ReviewChoice,
): Promise<Result<ReviewPrice, ReadError>> {
  return readAsAdmin(({ database, now }) => {
    const submission = database.submissions.find((item) => item.reference === reference);
    if (!submission) return fail('notFound');
    return succeed(getPrice(database, submission, choice, now));
  });
}

/**
 * The price is calculated again here. `shownAmount` is only compared with it, so the customer never
 * gets another price than the admin confirmed.
 */
export function sendOffer(
  reference: string,
  { version, choice, shownAmount }: { version: number; choice: ReviewChoice; shownAmount: Pkr },
): Promise<Result<undefined, ReadError | 'priceChanged'> | Handled> {
  return changeAsAdmin(({ database, stamp, now }) => {
    const found = findReview(database, reference, version);
    if (!found.ok) return found;
    const { submission } = found;
    const price = getPrice(database, submission, choice, now);
    const model = findModels(submission.device.category).find(({ id }) => id === choice.modelId);
    if (price.status === 'noPrice' || !model || price.amount !== shownAmount) {
      return fail('priceChanged');
    }
    const { amount, breakdown } = price;
    saveChange(
      submission,
      {
        reviews: [
          ...submission.reviews,
          {
            ...stamp,
            model,
            damage: toKnownDamage(submission, database, choice),
            // A copy, so what the AI said stays beside what was confirmed.
            suggestion: submission.assessment?.suggestion,
          },
        ],
        offer: {
          id: `offer-${reference}-${submission.version}`,
          amount,
          breakdown,
          ratesUpdatedAt: database.rates.confirmedAt,
          createdAt: stamp.at,
          expiresAt: new Date(now + database.rates.values.offerHours * 60 * 60 * 1000).toISOString(),
        },
      },
      stamp,
    );
    logAction(database, reference, stamp, 'Offer sent', `${formatPkr(amount)}, ${getModelName(model)}`);
    return succeed(undefined);
  });
}

/** The device stays under review until the customer sends them. */
export function askForPhotos(
  reference: string,
  { version, reason }: { version: number; reason: string },
): Promise<Result<undefined, ReadError | 'reasonMissing'> | Handled> {
  return changeAsAdmin(({ database, stamp }) => {
    const found = findReview(database, reference, version);
    if (!found.ok) return found;
    const text = reason.trim();
    if (text.length < settings.reasonLength) return fail('reasonMissing');
    saveChange(found.submission, { photoRequest: { reason: text, at: stamp.at } }, stamp);
    logAction(database, reference, stamp, 'New photos asked', text);
    return succeed(undefined);
  });
}

/** Closes the submission. */
export function declineSubmission(
  reference: string,
  { version, reason }: { version: number; reason: string },
): Promise<Result<undefined, ReadError | 'reasonMissing'> | Handled> {
  return changeAsAdmin(({ database, stamp }) => {
    const found = findReview(database, reference, version);
    if (!found.ok) return found;
    const text = reason.trim();
    if (text.length < settings.reasonLength) return fail('reasonMissing');
    saveChange(
      found.submission,
      { status: 'declined', declined: { at: stamp.at, reason: text, offer: 'none' } },
      stamp,
    );
    logAction(database, reference, stamp, submissionStatusLabels.declined, text);
    return succeed(undefined);
  });
}

/** Only when it still waits for an admin, and nobody changed it since it was opened. */
function findReview(database: Database, reference: string, version: number) {
  const found = findUnchanged(database, reference, version);
  return found.ok && !needsReview(found.submission) ? toHandled(found.submission) : found;
}

function getPrice(
  database: Database,
  submission: StoredSubmission,
  { modelId, damage }: ReviewChoice,
  now: number,
): ReviewPrice {
  const known = toKnownDamage(submission, database, { modelId, damage });
  const rates = getRates(database, now);
  return calculatePrice(submission.device.category, { modelId, damage: known }, rates, now);
}

/** Only what can be chosen for this device. */
function toKnownDamage(
  submission: StoredSubmission,
  database: Database,
  { damage }: ReviewChoice,
): ReviewChoice['damage'] {
  const wasVisited = findDifferentModel(database, submission) !== undefined;
  const allowed = getDamageOptions(database.rates, submission.device.category, wasVisited).map(({ id }) => id);
  return damageIds.filter((id) => damage.includes(id) && allowed.includes(id));
}

function toRow(submission: StoredSubmission): SubmissionRow {
  const { reference, photos, customer, assessment, offer, status, createdAt } = submission;
  return {
    reference,
    photo: getMainPhoto(photos),
    deviceName: getDeviceName(submission),
    customerName: customer.name,
    confidence: assessment?.suggestion?.confidence,
    offer: offer?.amount,
    noOffer:
      status === 'declined' ? 'declined' : submission.photoRequest ? 'photosAsked' : 'notSent',
    status,
    createdAt,
  };
}

function toRecord(
  database: Database,
  submission: StoredSubmission,
  stamp: AdminStamp,
): SubmissionRecord {
  const { version, device, photos, assessment, reviews, revisedOffer, declined } = submission;
  const { photoRequest, cancelled, offer } = submission;
  const suggestion = assessment?.suggestion;
  const review = reviews.at(-1);
  const differentModel = toDifferentModel(database, submission);
  const isOpen = needsReview(submission);
  const visit = findDifferentModel(database, submission);
  const byCustomer = declined && declined.offer !== 'none';
  return {
    ...toRow(submission),
    version,
    lastAction: toLastAction(submission, stamp),
    category: device.category,
    photos: toPhotoLinks(photos),
    suggestion: suggestion && {
      model: getModelName(suggestion.model),
      confidence: suggestion.confidence,
      damage: assessment.damage.map(getDamageLabel),
    },
    confirmed: review && {
      model: getModelName(review.model),
      damage: review.damage.map(getDamageLabel),
      by: review.adminName,
      at: review.at,
    },
    differentModel: isOpen || (offer && review) ? differentModel : undefined,
    revisedAmount: revisedOffer?.decision === 'approved' ? revisedOffer.amount : undefined,
    reasonShown: byCustomer ? undefined : (declined?.reason ?? photoRequest?.reason),
    endedBecause: byCustomer
      ? `The customer declined the ${declined.offer === 'revised' ? 'new price' : 'offer'}. ${declined.reason ?? ''}`.trim()
      : cancelled?.reason,
    history: createHistory(database, submission),
    review: isOpen
      ? {
          models: findModels(device.category),
          damage: getDamageOptions(database.rates, device.category, visit !== undefined),
          initial: {
            modelId: (visit?.found?.model ?? suggestion?.model)?.id ?? '',
            damage: [...new Set([...(assessment?.damage ?? []), ...(visit?.found?.damage ?? [])])],
          },
        }
      : undefined,
  };
}

function toDifferentModel(
  database: Database,
  submission: StoredSubmission,
): DifferentModel | undefined {
  const visit = findDifferentModel(database, submission);
  if (!visit?.found) return undefined;
  return {
    agentName: visit.agentName,
    at: visit.closedAt,
    note: visit.note ?? '',
    photos: toPhotoLinks(visit.found.photos),
    customerModel: visit.deviceName,
    foundModel: getModelName(visit.found.model),
    agreedAmount: visit.agreedAmount,
  };
}

/** Everything that happened, from the customer, the agent and the admins. Newest first. */
function createHistory(
  { actions, visits, ibanViews }: Database,
  submission: StoredSubmission,
): HistoryEvent[] {
  const { reference, statusHistory, offer, payment } = submission;
  const isOwn = (item: { reference: string }) => item.reference === reference;
  const own = actions.filter(isOwn);
  const captions: Partial<Record<StoredSubmission['status'], string>> = {
    offerAccepted: offer && formatPkr(offer.amount),
    paid:
      payment &&
      `${formatPkr(payment.amount)}, ${payment.transferReference}, by ${payment.by.adminName}`,
  };
  const events: HistoryEvent[] = [
    ...statusHistory
      // An action of an admin says the same, and who did it.
      .filter(({ at }) => !own.some((action) => action.at === at))
      .map(({ status, at }) => ({
        title: submissionStatusLabels[status],
        caption: captions[status],
        at,
      })),
    ...own.map(({ title, caption, adminName, at }) => ({
      title,
      caption: caption ? `${caption.replace(/\.$/, '')}, by ${adminName}` : `By ${adminName}`,
      at,
    })),
    ...visits.filter(isOwn).map(({ outcome, agentName, note, closedAt }) => ({
      title: `Visit closed: ${visitOutcomeLabels[outcome].toLowerCase()}`,
      caption: note ? `${agentName}: ${note}` : agentName,
      at: closedAt,
    })),
    ...ibanViews
      .filter(isOwn)
      .map(({ adminName, at }) => ({ title: 'IBAN viewed', caption: `By ${adminName}`, at })),
  ];
  // The sort keeps the order of events with the same time.
  return events.reverse().sort((a, b) => toTime(b.at) - toTime(a.at));
}
