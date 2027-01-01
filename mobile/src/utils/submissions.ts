import type {
  Device,
  DeviceModel,
  ListedSubmission,
  Pkr,
  Submission,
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
  const { status, assessment, offer, offerExpired, revisedOffer } = submission;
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
      return show('Offer accepted', 'Next: schedule your pickup', 2, true);
    case 'pickupScheduled':
      if (revisedOffer?.decision === 'pending') {
        return show('Device verified', 'Waiting for your decision', 4, true);
      }
      if (revisedOffer?.decision === 'approved') {
        return show('Revised offer approved', 'Next: the agent collects your device', 4);
      }
      return show('Pickup scheduled', 'Next: the agent checks your device', 3);
    case 'deviceVerified':
      return show('Device verified', 'Next: we send your payment', 4);
    case 'paid':
      return show('Paid', 'Your payment was sent', 5);
    case 'declined':
      return show('Declined', 'You kept your device', 0);
  }
}

/** The revised price once it is approved, otherwise the original offer. */
export function getAgreedPrice({ offer, revisedOffer }: Submission): Pkr | undefined {
  return revisedOffer?.decision === 'approved' ? revisedOffer.amount : offer?.amount;
}

const finishedStatuses: readonly SubmissionStatus[] = ['paid', 'declined'];

export function isActive({ status }: Submission): boolean {
  return !finishedStatuses.includes(status);
}

/** Active submissions, most important first: those needing action, then the newest. */
export function sortActiveSubmissions(submissions: ListedSubmission[]): ListedSubmission[] {
  return submissions
    .filter(isActive)
    .sort((a, b) => getUrgency(b) - getUrgency(a) || byNewest(a.createdAt, b.createdAt));
}

/** Paid and declined submissions, most recently finished first. */
export function sortPastSubmissions(submissions: Submission[]): Submission[] {
  return submissions
    .filter((submission) => !isActive(submission))
    .sort((a, b) => byNewest(getFinishedAt(a), getFinishedAt(b)));
}

/** When the submission was paid or declined. */
export function getFinishedAt({ payment, declined, updatedAt }: Submission): string {
  return payment?.paidAt ?? declined?.at ?? updatedAt;
}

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

/** True when the check has an answer, so there is a result to show. */
export function hasResult({ assessment }: Submission): boolean {
  return assessment?.status === 'identified' || assessment?.status === 'notIdentified';
}

/** Where an active submission opens from Home. */
export function getNextScreen(
  submission: Submission,
): 'checking' | 'result' | 'offer' | 'schedule' | 'details' {
  const { status, offer } = submission;
  if (status === 'offerAccepted') return 'schedule';
  if (offer && (status === 'submitted' || status === 'underReview')) return 'offer';
  if (status !== 'submitted') return 'details';
  return hasResult(submission) ? 'result' : 'checking';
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
