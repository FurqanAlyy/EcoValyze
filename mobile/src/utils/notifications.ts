import type { AppNotification, NotificationList } from '@/types/notification';
import type { IsoDate } from '@/types/submission';

import { formatWeekday, toIsoDate } from './pakistanTime';

type NotificationDay = {
  date: IsoDate;
  /** "Today", or such as "Wed 30 Dec". */
  label: string;
  items: AppNotification[];
};

/** Keeps the order. The days are days in Pakistan, and the server says which one is today. */
export function groupByDay({ items, today }: NotificationList): NotificationDay[] {
  const days: NotificationDay[] = [];
  for (const item of items) {
    const date = toIsoDate(new Date(item.at));
    const last = days[days.length - 1];
    if (last?.date === date) last.items.push(item);
    else days.push({ date, label: date === today ? 'Today' : formatWeekday(date), items: [item] });
  }
  return days;
}
