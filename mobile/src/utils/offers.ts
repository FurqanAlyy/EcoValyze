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

/** False when the original offer and the deductions do not add up exactly to the revised offer. */
export function revisedAddsUp(offer: Offer | undefined, revised: RevisedOffer): boolean {
  const { amount, deductions } = revised;
  const cuts = deductions.map((deduction) => deduction.amount);
  return (
    offer !== undefined &&
    cuts.length > 0 &&
    [offer.amount, amount, ...cuts].every(Number.isInteger) &&
    amount > 0 &&
    cuts.every((cut) => cut < 0) &&
    offer.amount + getTotalDeduction(revised) === amount
  );
}

/** Negative. */
export function getTotalDeduction({ deductions }: Pick<RevisedOffer, 'deductions'>): number {
  return deductions.reduce((total, { amount }) => total + amount, 0);
}

/** Such as "a cracked back", "a cracked back and a bent frame" or "3 differences". */
export function describeFindings({ deductions }: Pick<RevisedOffer, 'deductions'>): string {
  return deductions.length > 2
    ? `${deductions.length} differences`
    : deductions.map(({ finding }) => finding).join(' and ');
}

/** For the mock server only. Screens use what the API says, never the phone's clock. */
export function isOfferOpen(offer: Offer | undefined, now: Date): boolean {
  return offer !== undefined && !offer.acceptedAt && new Date(offer.expiresAt) > now;
}

/** For the mock server only. An accepted offer no longer expires. */
export function isOfferExpired(offer: Offer | undefined, now: Date): boolean {
  return offer !== undefined && !offer.acceptedAt && !isOfferOpen(offer, now);
}
