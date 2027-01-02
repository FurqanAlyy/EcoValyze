import { addresses } from '@/auth/access';
import type { BuyerBlock } from '@/types/auction';

/** Why a company cannot accept a price, and where it can do something about it. */
export const blockMessages: Record<BuyerBlock, { text: string; link: string; to: string }> = {
  pending: {
    text: 'You can accept a price once your company is approved.',
    link: 'Check status',
    to: addresses.verification,
  },
  rejected: {
    text: 'You can accept a price after you replace the rejected documents and we approve them.',
    link: 'Check status',
    to: addresses.verification,
  },
  approvalExpired: {
    text: 'Your environmental approval has expired. You can accept a price after we approve a new one.',
    link: 'Company profile',
    to: addresses.company,
  },
  paymentOverdue: {
    text: 'You have an overdue payment. Pay it before you accept another price.',
    link: 'Purchases',
    to: addresses.purchases,
  },
};
