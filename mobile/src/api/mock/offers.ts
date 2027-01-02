// Mock only. Sample rates and prices, not real ones. The real server calculates offers.
import type {
  Assessment,
  DeviceCategory,
  DeviceModel,
  Offer,
  Pkr,
  Submission,
} from '@/types/submission';
import { addsUp, isOfferOpen } from '@/utils/offers';
import { startOfPakistanDay } from '@/utils/pakistanTime';
import { getModel } from '@/utils/submissions';

import { sendToReview } from './assessments';
import { findModels } from './models';
import { takeOfferProblem } from './options';
import { settings } from './settings';
import { saveSubmission } from './submissions';

const hour = 60 * 60 * 1000;

type DeviceRates = { materials: number; damage: number; collection: number; margin: number };
export type MockRates = { updatedAt: string; devices: Record<DeviceCategory, DeviceRates> };

/** With two kinds of damage, a phone is the PKR 1,250 of the design. */
const sampleRates: MockRates['devices'] = {
  smartphone: { materials: 1900, damage: 110, collection: 310, margin: 120 },
  tablet: { materials: 3300, damage: 200, collection: 420, margin: 180 },
  laptop: { materials: 12200, damage: 500, collection: 1300, margin: 500 },
};

/** Undefined: today's sample rates. Null: no rates at all. */
let testRates: MockRates | null | undefined;
let offerCount = 0;

/** Used by tests. */
export function setMockRates(rates: MockRates | null | undefined): void {
  testRates = rates;
}
export function resetMockOffers(): void {
  testRates = undefined;
  offerCount = 0;
}

/** The sample rates are updated every day at 9 am in Pakistan. */
export function getSampleRates(now: Date): MockRates {
  const nineToday = startOfPakistanDay(now).getTime() + 9 * hour;
  const updatedAt = nineToday > now.getTime() ? nineToday - 24 * hour : nineToday;
  return { updatedAt: new Date(updatedAt).toISOString(), devices: sampleRates };
}

/** Undefined when the rates are missing or out of date. */
function getCurrentRates(now: Date): MockRates | undefined {
  if (takeOfferProblem('noRates')) return undefined;
  const rates = testRates === undefined ? getSampleRates(now) : testRates;
  const maxAge = settings.ratesMaxAgeDays * 24 * hour;
  return rates && now.getTime() - new Date(rates.updatedAt).getTime() <= maxAge ? rates : undefined;
}

/** What a person confirmed comes before the customer's choice and the AI. */
function getPricedDevice({ review, ...submission }: Submission) {
  return review
    ? { model: review.model, visibleDamage: review.visibleDamage }
    : {
        model: getModel(submission),
        visibleDamage: submission.assessment?.visibleDamage ?? [],
      };
}

/** Undefined when no correct price can be made. */
function calculateOffer(submission: Submission, now: Date): Offer | undefined {
  const { model, visibleDamage } = getPricedDevice(submission);
  const rates = getCurrentRates(now);
  if (!model || !rates) return undefined;
  const device = rates.devices[model.category];
  // Other models are worth a little less, so that a new model gives a new price.
  const position = findModels(model.category).findIndex(({ id }) => id === model.id);
  const breakdown = {
    recoverableMaterials: (device.materials * (50 - Math.max(0, position))) / 50,
    condition: -device.damage * visibleDamage.length,
    collectionAndProcessing: -device.collection,
    platformMargin: -device.margin,
  };
  const total = Object.values(breakdown).reduce((sum, part) => sum + part, 0);
  const offer: Offer = {
    id: `mock-offer-${++offerCount}`,
    amount: Math.round(total),
    breakdown,
    ratesUpdatedAt: rates.updatedAt,
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + settings.offerHours * hour).toISOString(),
  };
  return addsUp(offer) ? offer : undefined;
}

/** A person works out the price when the server cannot. */
export function sendForPrice(submission: Submission, now: Date): Submission {
  return sendToReview({ ...submission, offer: undefined }, 'noPrice', now);
}

function makeOffer(submission: Submission, now: Date): Submission {
  const offer = calculateOffer(submission, now);
  if (!offer) return sendForPrice(submission, now);
  return saveSubmission({ ...submission, offer, updatedAt: now.toISOString() });
}

/** True while there is no answer yet, by the customer or about the first price. */
function isUnanswered({ status }: Submission): boolean {
  return status === 'submitted' || status === 'underReview';
}

/** The existing offer, or the first one. Undefined when the device has no known model yet. */
export function findOrMakeOffer(submission: Submission, now: Date): Submission | undefined {
  const { offer, status } = submission;
  if (!isUnanswered(submission)) return submission;
  if (offer) {
    if (!addsUp(offer)) return sendForPrice(submission, now);
    return takeOfferProblem('expired') ? expireOffer(submission, now) : submission;
  }
  if (status === 'underReview') return submission;
  if (!getModel(submission)) return undefined;
  const made = makeOffer(submission, now);
  return made.offer && takeOfferProblem('expired') ? expireOffer(made, now) : made;
}

/** Only an expired offer is replaced. It is never reviewed again if the rates are in order. */
export function renewOffer(submission: Submission, now: Date): Submission {
  const canRenew =
    isUnanswered(submission) && submission.offer && !isOfferOpen(submission.offer, now);
  return canRenew ? makeOffer(submission, now) : submission;
}

/** Mock only. Makes the offer look two days old. */
export function expireOffer(submission: Submission, now: Date): Submission {
  if (!submission.offer) return submission;
  const expiresAt = now.getTime() - hour;
  return saveSubmission({
    ...submission,
    offer: {
      ...submission.offer,
      createdAt: new Date(expiresAt - settings.offerHours * hour).toISOString(),
      expiresAt: new Date(expiresAt).toISOString(),
    },
  });
}

/** Keeps the offer as it is, so later rate changes do not affect it. */
export function setAccepted(
  submission: Submission,
  offerId: string,
  now: Date,
): Submission | 'notAllowed' | 'offerExpired' {
  const { offer } = submission;
  if (offer?.id !== offerId) return 'notAllowed';
  if (submission.status === 'offerAccepted') return submission;
  if (!isUnanswered(submission) || !addsUp(offer)) return 'notAllowed';
  if (!isOfferOpen(offer, now)) return 'offerExpired';
  const at = now.toISOString();
  return saveSubmission({
    ...submission,
    status: 'offerAccepted',
    offer: { ...offer, acceptedAt: at },
    updatedAt: at,
    statusHistory: [...submission.statusHistory, { status: 'offerAccepted', at }],
  });
}

export function setDeclined(
  submission: Submission,
  offerId: string,
  reason: string | undefined,
  now: Date,
): Submission | undefined {
  if (submission.offer?.id !== offerId) return undefined;
  if (submission.status === 'declined') return submission;
  if (!isUnanswered(submission)) return undefined;
  const at = now.toISOString();
  return saveSubmission({
    ...submission,
    status: 'declined',
    declined: { at, reason, offer: 'first' },
    updatedAt: at,
    statusHistory: [...submission.statusHistory, { status: 'declined', at }],
  });
}

/**
 * Stands in for the admin, who has no screen yet. The offer is made and sent now, so its time
 * starts now. Without usable rates the device waits for a price.
 */
export function completeReview(
  submission: Submission,
  confirmed: { model: DeviceModel } & Pick<Assessment, 'visibleDamage' | 'undamagedParts'>,
  now: Date,
): Submission {
  if (submission.status !== 'underReview') return submission;
  const review = { ...confirmed, at: now.toISOString() };
  return makeOffer({ ...submission, photoRequest: undefined, review }, now);
}

export function getOpenAmount({ offer }: Submission, now: Date): Pkr | undefined {
  return offer && isOfferOpen(offer, now) ? offer.amount : undefined;
}
