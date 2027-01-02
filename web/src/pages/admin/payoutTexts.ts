import type { PayoutRow } from '@/types/payout';
import { formatMoment } from '@/utils/moments';
import { formatTime } from '@/utils/pakistanTime';

/** Such as "•••• 7215". */
export function maskAccount(last4: string): string {
  return `•••• ${last4}`;
}

/** Such as "Today, 11:08 am" or "Fri 1 Jan, 2:40 pm". */
export function describeVerified({ verifiedAt, isVerifiedToday }: PayoutRow): string {
  return isVerifiedToday ? `Today, ${formatTime(verifiedAt)}` : formatMoment(verifiedAt);
}
