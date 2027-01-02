import type { LastAction } from './admin';
import type { RecordedAction } from './adminAuction';
import type { IsoDate, IsoDateTime, PickupWindow, Pkr } from './submission';

export type AccountStatus = 'active' | 'invited' | 'suspended';
export const accountStatusLabels: Record<AccountStatus, string> = {
  active: 'Active',
  invited: 'Invited',
  suspended: 'Suspended',
};

export const agentAreas = ['South Lahore', 'North Lahore'] as const;
export type AgentArea = (typeof agentAreas)[number];

export type AccountRole = 'consumer' | 'agent' | 'admin' | 'recycler';

/** Never an IBAN or anything about a password. */
export type UserRow = {
  id: string;
  name: string;
  email: string;
  role: AccountRole;
  status: AccountStatus;
  joinedAt: IsoDateTime;
  /** What a customer submitted. */
  deviceCount: number;
  /** Only for an agent. */
  area?: AgentArea;
  pickupsToday: number;
};

export type UsersSummary = {
  customerCount: number;
  agentCount: number;
  adminCount: number;
  /** What the next agent gets, unless another admin adds one first. */
  nextAgentId: string;
};

/** What is not finished yet for this person. Suspending an account does not change it. */
export type OpenWork = {
  pickups: {
    reference: string;
    date: IsoDate;
    timeWindow: PickupWindow;
    deviceName: string;
    /** The agent is already checking the device, so it cannot be given to another one. */
    isStarted: boolean;
  }[];
  payouts: { reference: string; deviceName: string; amount: Pkr }[];
  /** Lots that the company bought and did not pay yet. */
  invoices: { id: string; lot: string; amount: Pkr; isOverdue: boolean }[];
};

export type UserRecord = UserRow & {
  version: number;
  lastAction?: LastAction;
  phone: string;
  /** The logged in admin. */
  isMe: boolean;
  /** Someone has to be able to change accounts. */
  isLastAdmin: boolean;
  suspension?: { reason: string; by: string; at: IsoDateTime };
  /** False for an agent who was invited and never set one. */
  hasPassword: boolean;
  /** When the last invitation stops working. Missing when it was used or replaced. */
  invitationEndsAt?: IsoDateTime;
  open: OpenWork;
  history: RecordedAction[];
};

export type NewAgentInput = { fullName: string; phone: string; email: string; area: AgentArea };
