import type { LastAction } from './admin';
import type { Coordinates, LahoreArea } from './pickup';
import type { IsoDate, IsoDateTime, PickupWindow, Pkr, SubmissionStatus } from './submission';

export type Agent = {
  id: string;
  name: string;
  /** Only an active agent can get a pickup. */
  status: 'active' | 'invited' | 'suspended';
};

export type PickupStop = {
  /** Also the ID of its record. */
  reference: string;
  version: number;
  lastAction?: LastAction;
  /** The place in the order of the agent's day. */
  number: number;
  timeWindow: PickupWindow;
  area: LahoreArea;
  address: string;
  /** Missing when the address cannot be found on a map. */
  location?: Coordinates;
  /** The middle of the area, to draw a stop without a location. */
  areaLocation: Coordinates;
  deviceName: string;
  customerName: string;
  phone: string;
  status: SubmissionStatus;
  isCollected: boolean;
  isNext: boolean;
  /** Why the agent and address cannot be changed any more. */
  locked?: 'started' | 'collected';
  agentId?: string;
  agentName?: string;
  /** When the customer was last asked for a better address. */
  locationAskedAt?: IsoDateTime;
};

export type PickupGroup = {
  /** Missing for the pickups without an agent. */
  agentId?: string;
  agentName?: string;
  stops: PickupStop[];
  /** An estimate. The stops without a location are left out. */
  kilometres: number;
  notOnRoute: number;
  left: number;
};

export type VisitOutcome = 'notAvailable' | 'noReply' | 'differentModel' | 'declined';

export const visitOutcomeLabels: Record<VisitOutcome, string> = {
  notAvailable: 'Customer not available',
  noReply: 'No reply to the new price',
  differentModel: 'Different model',
  declined: 'New price declined',
};

/** A visit that ended without the device. */
export type ClosedVisit = {
  id: string;
  reference: string;
  outcome: VisitOutcome;
  timeWindow: PickupWindow;
  area: LahoreArea;
  address: string;
  deviceName: string;
  customerName: string;
  agentName: string;
  closedAt: IsoDateTime;
  /** Written by the agent, or the reason of the customer. */
  note?: string;
  agreedAmount?: Pkr;
  /** What the submission is now. */
  status: SubmissionStatus;
};

export type PickupDay = {
  date: IsoDate;
  today: IsoDate;
  total: number;
  collected: number;
  agents: Agent[];
  /** The pickups without an agent first, then one group for each agent. */
  groups: PickupGroup[];
  closed: ClosedVisit[];
};
