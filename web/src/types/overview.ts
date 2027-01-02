import type { DeviceCategory, IsoDate, IsoDateTime, PickupWindow, Pkr, SubmissionStatus } from './submission';

/** Everything is counted by the API when it answers. */
export type Overview = {
  reviews: { count: number; oldest?: { reference: string; at: IsoDateTime } };
  recyclers: { count: number; name?: string; at?: IsoDateTime };
  /** Newer documents of approved companies. */
  newDocuments: { count: number; companyId?: string; name?: string };
  /** Environmental approvals that end within 30 days, or ended. The first one that ends. */
  approvals: { count: number; companyId?: string; name?: string; daysLeft?: number };
  /** `days`: the days on which the devices were verified, oldest first. */
  payouts: { count: number; amount: Pkr; days: IsoDate[] };
  transfers: PaymentSummary;
  overdue: PaymentSummary;
  pickups: {
    total: number;
    collected: number;
    /** The first ones of the day. */
    rows: {
      reference: string;
      timeWindow: PickupWindow;
      area: string;
      locationMissing: boolean;
      deviceName: string;
      customerName: string;
      status: SubmissionStatus;
    }[];
  };
  auction?: {
    lot: string;
    deviceCount: number;
    category: DeviceCategory;
  } & (
    | { stage: 'live'; liveCount: number; price: Pkr; next?: { price: Pkr; at: IsoDateTime }; closesAt: IsoDateTime }
    | { stage: 'next'; price: Pkr; startsAt: IsoDateTime }
  );
  /** Devices whose condition differs from the agent's record. The first one when there is only one. */
  flagged: { count: number; tag?: string; deviceName?: string };
  /** The open lot for smartphones. Without `lot` the next smartphone starts a new one. */
  warehouse: { lot?: string; smartphones: number; lotSize: number };
  today: IsoDate;
};

/** The company and lot of the first one, when there is only one. */
export type PaymentSummary = { count: number; amount: Pkr; companyName?: string; lot?: string };
