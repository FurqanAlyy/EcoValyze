// Mock only. No AI runs here. Each known question has an answer built from the saved submission.
import type { AssistantAnswer } from '@/types/assistant';
import type { Submission } from '@/types/submission';
import { formatAmount, formatPkr } from '@/utils/formatPkr';
import {
  addsUp,
  describeFindings,
  getTotalDeduction,
  isOfferExpired,
  revisedAddsUp,
} from '@/utils/offers';
import { formatDate, formatDateTime } from '@/utils/pakistanTime';
import {
  deviceWords,
  getAgreedPrice,
  getSubmissionName,
  isActive,
  isWaitingForApproval,
} from '@/utils/submissions';
import { formatPickup } from '@/utils/timeline';

const unknownAnswer =
  'I don’t have a reliable answer to that. Try one of the suggested questions, or call support.';
const needsDevice =
  'I don’t know which device you mean. Open it in My submissions and tap Ask a question.';

const suggestions = {
  repair: 'Should I repair it instead?',
  prepare: 'What do I do before pickup?',
  battery: 'What happens to the battery?',
  recycling: 'How are devices recycled?',
} as const;

export function getSuggestions(submission?: Submission): string[] {
  if (!submission) return [suggestions.prepare, suggestions.battery, suggestions.recycling];
  const { offer } = submission;
  const condition = offer && addsUp(offer) ? offer.breakdown.condition : 0;
  return [
    ...(condition < 0 ? [`Why was ${formatPkr(-condition)} taken off?`] : []),
    ...(isActive(submission) ? [suggestions.repair, suggestions.prepare] : []),
    suggestions.battery,
  ];
}

type Topic = {
  matches: RegExp;
  answer: (submission: Submission | undefined, now: Date) => string;
};

/** The first match answers, so the cautious ones come first. */
const topics: Topic[] = [
  {
    matches: /next (week|month|year)|(go|going) (up|down)|worth more|increase|in (the )?future|forecast|price.*\b(rise|drop|fall)/i,
    answer: (submission) => {
      const price = submission && getAgreedPrice(submission);
      const offer = price === undefined ? 'an offer' : `your offer of ${formatPkr(price)}`;
      return `I can’t answer that. Material rates change and I don’t have a forecast. I can explain what set ${offer}.`;
    },
  },
  {
    matches: /batter/i,
    answer: () =>
      'It is taken out and handled separately, because damaged batteries can catch fire. Do not try to remove it yourself.',
  },
  {
    matches: /before (the )?(pickup|agent)|prepare|ready|back ?up|erase|\bsim\b|my (data|files|photos)/i,
    answer: (submission) => {
      const device = submission && deviceWords[submission.device.category];
      if (device === 'laptop') {
        return 'Back up your files, sign out of your accounts and erase the laptop.';
      }
      return device === 'phone'
        ? 'Back up your files, sign out of your accounts, erase the phone and remove your SIM and memory card.'
        : `Back up your files, sign out of your accounts and erase the ${device ?? 'device'}. Remove the SIM and memory card, if it has them.`;
    },
  },
  {
    matches: /(how|steps|guide|myself|yourself).*(repair|fix|replace|open (it|up)|remove|take (it )?apart|disassemble)/i,
    answer: () =>
      'I can’t give repair or removal steps, because opening a device can be unsafe. A repair shop can look at it.',
  },
  {
    matches: /repair|\bfix/i,
    answer: (submission) => {
      if (!submission) return needsDevice;
      const score = submission.assessment?.repairabilityScore;
      const advice = submission.assessment?.recommendation;
      return score === undefined
        ? `There is no repairability score for your ${getSubmissionName(submission)}. Get a repair quote and compare it with your offer.`
        : `It scored ${score} out of 100 for repairability. ${advice ?? 'Get a repair quote and compare it with your offer.'}`;
    },
  },
  { matches: /taken off|take off|deduct|condition|damage/i, answer: explainCondition },
  { matches: /\bpaid\b|payment|payout|money|transfer/i, answer: explainPayment },
  { matches: /pick ?up|collect|agent|\bwhen\b/i, answer: explainPickup },
  { matches: /price|offer|worth|value|how much|\bpkr\b/i, answer: explainPrice },
  {
    matches: /recycl|e-?waste|environment|what happens to/i,
    answer: () =>
      'Devices are grouped into lots and sold to recyclers that we have approved. They recover the useful materials and handle the hazardous ones separately.',
  },
];

export function answerQuestion(
  question: string,
  submission: Submission | undefined,
  now: Date,
): AssistantAnswer {
  const topic = topics.find(({ matches }) => matches.test(question));
  return topic
    ? { text: topic.answer(submission, now), reliable: true }
    : { text: unknownAnswer, reliable: false };
}

function explainCondition(submission?: Submission): string {
  if (!submission) return needsDevice;
  const { offer, review, assessment, revisedOffer, declined } = submission;
  if (declined?.offer === 'none') return explainClosed(submission);
  if (!offer || !addsUp(offer)) return `There is no offer for your ${getSubmissionName(submission)} yet.`;
  const found = (review ?? assessment)?.visibleDamage.map(({ title }) => title.toLowerCase()) ?? [];
  const reason = found.length > 0 ? ` We found: ${found.join(', ')}.` : '';
  const revised =
    revisedOffer && revisedAddsUp(offer, revisedOffer)
      ? ` At pickup, the agent also found ${describeFindings(revisedOffer)}, which takes off ${formatPkr(-getTotalDeduction(revisedOffer))}.`
      : '';
  return offer.breakdown.condition === 0
    ? `Nothing was taken off for condition in your first offer.${revised}`
    : `${formatPkr(-offer.breakdown.condition)} was taken off for the condition of your ${getSubmissionName(submission)}.${reason} Damage lowers what its parts are worth.${revised}`;
}

function explainPayment(submission?: Submission): string {
  if (submission?.payment) {
    const { amount, paidAt, accountLast4 } = submission.payment;
    return `${formatPkr(amount)} was sent on ${formatDate(paidAt)} to the account ending ${accountLast4}.`;
  }
  if (submission && !isActive(submission)) return explainClosed(submission);
  return 'We pay by bank transfer after the agent has verified the device. You can check your account in Payout details.';
}

function explainPickup(submission?: Submission): string {
  if (!submission) return needsDevice;
  if (!isActive(submission)) return explainClosed(submission);
  const name = getSubmissionName(submission);
  const { status, pickup } = submission;
  if (status === 'deviceVerified') return `The agent has already collected your ${name}.`;
  if (status !== 'pickupScheduled' || !pickup) {
    if (isWaitingForApproval(submission)) {
      return `The agent left your ${name} with you. Answer the revised offer first, then choose a new pickup time.`;
    }
    return status === 'offerAccepted'
      ? `The pickup for your ${name} is not booked yet. Choose a time from My submissions.`
      : `You can book a pickup for your ${name} after you accept an offer.`;
  }
  const agent = pickup.agentName
    ? `${pickup.agentName} will collect it.`
    : 'No agent is assigned yet.';
  return `The pickup for your ${name} is ${formatPickup(pickup)}. ${agent}`;
}

function explainPrice(submission: Submission | undefined, now: Date): string {
  if (!submission) {
    return `Each offer starts with what the materials are worth, then takes off the condition, collection and our margin. ${needsDevice}`;
  }
  if (!isActive(submission)) return explainClosed(submission);
  const name = getSubmissionName(submission);
  const { offer, revisedOffer } = submission;
  if (!offer || !addsUp(offer)) return `There is no offer for your ${name} yet.`;
  if (isOfferExpired(offer, now)) {
    return `The offer for your ${name} has expired. Open it in My submissions to get a new one.`;
  }
  if (revisedOffer && revisedAddsUp(offer, revisedOffer)) {
    const parts = `${formatAmount(offer.amount)} minus ${formatAmount(-getTotalDeduction(revisedOffer))} for ${describeFindings(revisedOffer)}`;
    return isWaitingForApproval(submission)
      ? `The revised offer for your ${name} is ${formatPkr(revisedOffer.amount)}: ${parts}. It needs your answer.`
      : `The agreed price for your ${name} is ${formatPkr(revisedOffer.amount)}: ${parts}.`;
  }
  const { recoverableMaterials, condition, collectionAndProcessing, platformMargin } =
    offer.breakdown;
  const limit = offer.acceptedAt ? '' : ` It is valid until ${formatDateTime(offer.expiresAt)}.`;
  return `The offer for your ${name} is ${formatPkr(offer.amount)}: materials ${formatAmount(recoverableMaterials)}, condition ${formatAmount(condition)}, collection and processing ${formatAmount(collectionAndProcessing)}, and platform margin ${formatAmount(platformMargin)}.${limit} The final price is confirmed at pickup.`;
}

function explainClosed(submission: Submission): string {
  const name = getSubmissionName(submission);
  if (submission.payment) return explainPayment(submission);
  if (submission.declined?.offer === 'none') {
    return `We could not make an offer for your ${name}, so it is closed. Open it in My submissions to see why.`;
  }
  if (submission.cancelled?.reason === 'offerExpired') {
    return `The revised offer for your ${name} was not answered in time, so it is closed. You can value it again.`;
  }
  return submission.status === 'cancelled'
    ? `You cancelled the pickup for your ${name}, so its offer is closed. You can value it again.`
    : `You declined the offer for your ${name}, so it is closed. You can value it again.`;
}
