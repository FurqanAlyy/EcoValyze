import type { IsoDate, IsoDateTime } from './submission';

/** Never holds an address, a phone number or a full account number. */
export type AppNotification = {
  id: string;
  /** Missing when it is about the user's bank account. */
  submissionId?: string;
  title: string;
  text: string;
  at: IsoDateTime;
  read: boolean;
};

export type NotificationList = {
  /** Newest first. */
  items: AppNotification[];
  /** The server's day in Pakistan, because a phone's clock can be wrong. */
  today: IsoDate;
};
