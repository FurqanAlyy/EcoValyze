// Mock only. No messages are sent.
import type { NotificationSettings } from '@/types/company';

/** As in the designs, for a new company too. */
export function createNotifications(): NotificationSettings {
  return {
    auctions: { email: true, sms: false },
    payments: { email: true, sms: true },
    handover: { email: true, sms: true },
    documents: { email: true, sms: false },
  };
}
