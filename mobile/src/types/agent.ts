import type { Coordinates, LahoreArea } from './pickup';
import type { IsoDate, PickupWindow, Pkr, SubmissionPhoto } from './submission';

/**
 * `waiting`: the customer has not answered a revised offer yet. `returnDevice`: the customer
 * declined it and the agent has not closed the visit. `noPrice`: closed without a price.
 * `noReply`: the agent left before the customer answered.
 */
export type StopStatus =
  | 'next'
  | 'scheduled'
  | 'locationMissing'
  | 'inProgress'
  | 'waiting'
  | 'approved'
  | 'returnDevice'
  | 'collected'
  | 'declined'
  | 'noPrice'
  | 'noReply'
  | 'notAvailable'
  | 'cancelled';

/**
 * One visit, with only what the agent needs for it. The server never sends the customer's email,
 * bank details or other submissions.
 */
export type AgentStop = {
  id: string;
  /** The place in today's order. Null when there is nothing left to visit. */
  number: number | null;
  status: StopStatus;
  /** The one to do now. */
  isNext: boolean;
  area: LahoreArea;
  timeWindow: PickupWindow;
  deviceName: string;
  customerName: string;
  /** Without the area. Null when the visit was cancelled, like the phone. */
  address: string | null;
  phone: string | null;
  /** Null when the address could not be found. It is then not part of the route. */
  location: Coordinates | null;
  /** The middle of the area, to show roughly where a missing address is. */
  areaLocation: Coordinates;
  /** From the stop before it, or from the start of the day when `after` is null. */
  leg: { kilometres: number; minutes: number; after: number | null } | null;
};

export type AgentDay = {
  /** Today in Pakistan, from the server. */
  date: IsoDate;
  /** In route order, decided by the server. Cancelled, declined and closed visits are last. */
  stops: AgentStop[];
  collectedCount: number;
  /** Without cancelled, declined and closed visits. */
  totalCount: number;
  /** Without the stops in `notIncluded`. */
  totalKilometres: number;
  /** The numbers of the stops without a location. */
  notIncluded: number[];
};

export type AgentPickup = {
  date: IsoDate;
  stop: AgentStop;
  totalCount: number;
  /** Missing when the customer was not sure. */
  storage?: string;
  photos: SubmissionPhoto[];
  /** What was known before the visit, such as "Powers on" and "Yes". */
  condition: { label: string; value: string }[];
  agreedOffer: Pkr | null;
  /** True only for today, and only once. */
  canStart: boolean;
  /** True before verification starts, once the time window has begun. */
  canReportNotAvailable: boolean;
};

export type AgentProfile = {
  fullName: string;
  /** Such as "EV-A118". */
  agentCode: string;
  phone: string;
  date: IsoDate;
  /** The agreed offers of the devices collected today. */
  collectedValue: Pkr;
  collectedCount: number;
  leftCount: number;
};
