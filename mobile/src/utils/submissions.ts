import type {
  Device,
  DeviceModel,
  ListedSubmission,
  Pkr,
  RevisedOffer,
  Submission,
  SubmissionPhoto,
  SubmissionStatus,
} from '@/types/submission';

export const progressStepCount = 5;

export type SubmissionProgress = {
  title: string;
  /** The line under the title. */
  detail: string;
  /** Out of `progressStepCount`: submitted, offer accepted, pickup, device verified, paid. */
  completedSteps: number;
  needsAction: boolean;
};

/**
 * What to display for a submission. It can differ from the saved status: while a revised offer is
 * pending, the saved status stays "pickupScheduled" until the agent confirms the handover.
 */
export function getSubmissionProgress(submission: ListedSubmission): SubmissionProgress {
  const { status, assessment, offer, offerExpired, photoRequest, closedVisit } = submission;
  const visitOffer = getVisitOffer(submission);
  const show = (
    title: string,
    detail: string,
    completedSteps: number,
    needsAction = false,
  ): SubmissionProgress => ({ title, detail, completedSteps, needsAction });

  switch (status) {
    case 'submitted':
    case 'underReview':
      if (offer) {
        return offerExpired
          ? show('Offer expired', 'Next: value it again for a new offer', 1)
          : show('Offer ready', 'Next: accept or decline your offer', 1, true);
      }
      if (photoRequest) return show('New photos needed', 'Next: retake your photos', 1, true);
      if (status === 'underReview') return show('Under review', 'Next: we send you an offer', 1);
      switch (assessment?.status) {
        case 'running':
          return show('Submitted', 'We are checking your photos', 1);
        case 'identified':
          return show('Submitted', 'Next: see your result', 1, true);
        case 'notIdentified':
          return assessment.chosenModel
            ? show('Submitted', 'Next: see your result', 1, true)
            : show('Submitted', 'Next: choose the model', 1, true);
        case 'failed':
          return show('Submitted', 'Next: try the check again', 1, true);
        default:
          return show('Submitted', 'Next: we review your device', 1);
      }
    case 'offerAccepted':
      if (isWaitingForApproval(submission)) {
        return show('Offer accepted', 'Waiting for your decision', 2, true);
      }
      return show(
        submission.revisedOffer?.decision === 'approved' ? 'Revised offer approved' : 'Offer accepted',
        closedVisit ? 'Next: choose a new pickup time' : 'Next: schedule your pickup',
        2,
        true,
      );
    case 'pickupScheduled':
      if (visitOffer?.decision === 'pending') {
        return show('Device verified', 'Waiting for your decision', 4, true);
      }
      if (visitOffer?.decision === 'approved') {
        return show('Revised offer approved', 'Next: the agent collects your device', 4);
      }
      return show(
        'Pickup scheduled',
        submission.pickup?.verificationStartedAt
          ? 'The agent is checking your device'
          : 'Next: the agent checks your device',
        3,
      );
    case 'deviceVerified':
      return show('Device verified', 'Next: we send your payment', 4);
    case 'paid':
      return show('Paid', 'Your payment was sent', 5);
    case 'declined':
      return show('Declined', 'You kept your device', 0);
    case 'cancelled':
      return show(
        submission.cancelled?.reason === 'offerExpired' ? 'Offer expired' : 'Cancelled',
        'You kept your device',
        0,
      );
  }
}

/** The revised price once it is approved, otherwise the original offer. */
export function getAgreedPrice({ offer, revisedOffer }: Submission): Pkr | undefined {
  return revisedOffer?.decision === 'approved' ? revisedOffer.amount : offer?.amount;
}

const finishedStatuses: readonly SubmissionStatus[] = ['paid', 'declined', 'cancelled'];

export function isActive({ status }: Submission): boolean {
  return !finishedStatuses.includes(status);
}

/** Active submissions, most important first: those needing action, then the newest. */
export function sortActiveSubmissions(submissions: ListedSubmission[]): ListedSubmission[] {
  return submissions
    .filter(isActive)
    .sort((a, b) => getUrgency(b) - getUrgency(a) || byNewest(a.createdAt, b.createdAt));
}

/** Paid, declined and cancelled submissions, most recently finished first. */
export function sortPastSubmissions(submissions: Submission[]): Submission[] {
  return submissions
    .filter((submission) => !isActive(submission))
    .sort((a, b) => byNewest(getFinishedAt(a), getFinishedAt(b)));
}

/** When the submission was paid, declined or cancelled. */
export function getFinishedAt({
  payment,
  declined,
  cancelled,
  updatedAt,
}: Submission): string {
  return payment?.paidAt ?? declined?.at ?? cancelled?.at ?? updatedAt;
}

export const submissionFilters = ['All', 'Active', 'Completed', 'Declined'] as const;
export type SubmissionFilter = (typeof submissionFilters)[number];

/** Cancelled devices are listed with the declined ones. */
function matchesFilter(submission: Submission, filter: SubmissionFilter): boolean {
  if (filter === 'All') return true;
  if (filter === 'Active') return isActive(submission);
  if (filter === 'Completed') return submission.status === 'paid';
  return submission.status === 'declined' || submission.status === 'cancelled';
}

/** The date in the list: when it finished, or when it was submitted. */
export function getListDate(submission: Submission): string {
  return isActive(submission) ? submission.createdAt : getFinishedAt(submission);
}

/** The list for a filter and a search by model, newest first. */
export function findInList<Item extends Submission>(
  submissions: Item[],
  filter: SubmissionFilter,
  search: string,
): Item[] {
  const words = search.trim().toLowerCase().replace(/\s+/g, ' ');
  return submissions
    .filter(
      (submission) =>
        matchesFilter(submission, filter) &&
        getSubmissionName(submission).toLowerCase().includes(words),
    )
    .sort((a, b) => byNewest(getListDate(a), getListDate(b)));
}

/** The short status in the list. */
export function getListStatus(submission: ListedSubmission): string {
  return isWaitingForApproval(submission)
    ? 'Approval needed'
    : getSubmissionProgress(submission).title;
}

/**
 * The revised offer of the visit that is going on. One from an earlier visit is left out, because
 * its price was settled and the next agent starts again with the checks.
 */
export function getVisitOffer({ revisedOffer }: Submission): RevisedOffer | undefined {
  return revisedOffer?.expiresAt === undefined ? revisedOffer : undefined;
}

/** True while the customer has to answer a revised offer, also after the agent has left. */
export function isWaitingForApproval({ status, revisedOffer }: Submission): boolean {
  return (
    revisedOffer?.decision === 'pending' &&
    (status === 'pickupScheduled' ||
      (status === 'offerAccepted' && revisedOffer.expiresAt !== undefined))
  );
}

/** Also used by the mock server, which has the last word. */
export function canReplacePhotos({ status, photoRequest }: Submission): boolean {
  return status === 'submitted' || (status === 'underReview' && photoRequest !== undefined);
}

/** Also used by the mock server, which has the last word. */
export function canChangePickup(submission: Submission): boolean {
  const { status, pickup } = submission;
  return (
    status === 'pickupScheduled' &&
    !pickup?.verificationStartedAt &&
    !getVisitOffer(submission)
  );
}

/** For sentences, such as "You keep your phone". */
export const deviceWords: Record<Device['category'], string> = {
  smartphone: 'phone',
  laptop: 'laptop',
  tablet: 'tablet',
};

export const categoryNames: Record<Device['category'], string> = {
  smartphone: 'Smartphone',
  laptop: 'Laptop',
  tablet: 'Tablet',
};

/** Such as "Samsung Galaxy A12", or "Samsung smartphone" when the model is not known. */
export function getDeviceName({ brand, model, category }: Device): string {
  if (model) return brand ? `${brand} ${model}` : model;
  return brand ? `${brand} ${categoryNames[category].toLowerCase()}` : categoryNames[category];
}

/** Confirmed by a person, otherwise chosen by the customer, otherwise suggested by the AI. */
export function getModel({
  assessment,
  review,
}: Pick<Submission, 'assessment' | 'review'>): DeviceModel | undefined {
  return review?.model ?? assessment?.chosenModel ?? assessment?.suggestion?.model;
}

export function getModelName({ brand, name }: DeviceModel): string {
  return `${brand} ${name}`;
}

/** The assessed model once there is one, otherwise what the customer typed. */
export function getSubmissionName(submission: Submission): string {
  const model = getModel(submission);
  return model ? getModelName(model) : getDeviceName(submission.device);
}

/** Such as "64 GB, powers on, cracked screen". Leaves out what is not known. */
export function describeDevice({ device, review, assessment }: Submission): string {
  const damage = (review ?? assessment)?.visibleDamage[0]?.title;
  const power = { yes: 'powers on', no: 'does not power on', notSure: undefined };
  return [
    device.storage === 'notSure' ? undefined : device.storage,
    power[device.powersOn],
    damage?.toLowerCase(),
  ]
    .filter(Boolean)
    .join(', ');
}

/** True when the check has an answer, so there is a result to show. */
export function hasResult({ assessment }: Submission): boolean {
  return assessment?.status === 'identified' || assessment?.status === 'notIdentified';
}

/** Where a submission opens from Home, the list and notifications. */
export function getNextScreen(
  submission: Submission,
): 'checking' | 'result' | 'offer' | 'schedule' | 'revisedOffer' | 'details' {
  const { status, offer } = submission;
  if (isWaitingForApproval(submission)) return 'revisedOffer';
  if (status === 'offerAccepted') return 'schedule';
  if (offer && (status === 'submitted' || status === 'underReview')) return 'offer';
  if (status !== 'submitted') return 'details';
  return hasResult(submission) ? 'result' : 'checking';
}

/** The front photo, or the first one when there is none. */
export function getMainPhoto({ photos }: Submission): SubmissionPhoto | undefined {
  return photos.find(({ type }) => type === 'front') ?? photos[0];
}

/** Such as "3 photos". */
export function countPhotos({ photos }: Submission): string {
  return photos.length === 1 ? '1 photo' : `${photos.length} photos`;
}

/** An agent may be waiting at the door for a revised offer, so it comes before everything else. */
function getUrgency(submission: ListedSubmission): number {
  if (!getSubmissionProgress(submission).needsAction) return 0;
  if (submission.revisedOffer?.decision === 'pending') return 3;
  return submission.offer && submission.status !== 'offerAccepted' ? 2 : 1;
}

function byNewest(a: string, b: string): number {
  return new Date(b).getTime() - new Date(a).getTime();
}
