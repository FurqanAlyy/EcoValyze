import type { Offer, RevisedOffer } from '@/types/submission';

/** False when the parts are not whole rupees that add up exactly to the offer. */
export function addsUp({ amount, breakdown }: Offer): boolean {
  const parts = Object.values(breakdown);
  return (
    [amount, ...parts].every(Number.isInteger) &&
    amount > 0 &&
    parts.reduce((total, part) => total + part, 0) === amount
  );
}

/** False when the original offer and the deduction do not add up exactly to the revised offer. */
export function revisedAddsUp(offer: Offer | undefined, revised: RevisedOffer): boolean {
  const { amount, deduction } = revised;
  return (
    offer !== undefined &&
    [offer.amount, amount, deduction.amount].every(Number.isInteger) &&
    amount > 0 &&
    deduction.amount < 0 &&
    offer.amount + deduction.amount === amount
  );
}

/** For the mock server only. Screens use what the API says, never the phone's clock. */
export function isOfferOpen(offer: Offer | undefined, now: Date): boolean {
  return offer !== undefined && !offer.acceptedAt && new Date(offer.expiresAt) > now;
}

/** For the mock server only. An accepted offer no longer expires. */
export function isOfferExpired(offer: Offer | undefined, now: Date): boolean {
  return offer !== undefined && !offer.acceptedAt && !isOfferOpen(offer, now);
}
