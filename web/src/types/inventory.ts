import type { AdminError } from './admin';
import type { DeviceCondition } from './auction';
import type { DeviceCategory, IsoDateTime, Pkr, SubmissionStatus } from './submission';

/** Who has the device now. */
export type CustodyStatus = 'withAgent' | 'inWarehouse' | 'sealed' | 'handedOver';
export const custodyStatusLabels: Record<CustodyStatus, string> = {
  withAgent: 'With agent',
  inWarehouse: 'In warehouse',
  sealed: 'Sealed',
  handedOver: 'Handed over',
};

export type InventoryRow = {
  /** The tag, or the reference while an agent has the device. */
  id: string;
  reference: string;
  deviceName: string;
  category: DeviceCategory;
  status: CustodyStatus;
  /** Only when an agent has it. */
  agentName?: string;
  /** Only after it was received. */
  received?: { at: IsoDateTime; condition: DeviceCondition; lot: string };
};

export type InventorySummary = {
  inWarehouse: number;
  /** Devices whose condition differs from the agent's record, and nobody checked it yet. */
  flagged: number;
  /** What the next received device gets, unless another admin is faster. */
  nextTag: string;
};

/** Without a time it has not happened yet. */
export type CustodyStep = { title: string; by?: string; note?: string; at?: IsoDateTime };

/** What was different when the device was received. */
export type ConditionFlag = {
  agentCondition: DeviceCondition;
  note: string;
  photoName: string;
  by: string;
  checked?: { by: string; at: IsoDateTime };
};

export type DeviceRecord = {
  tag: string;
  reference: string;
  deviceName: string;
  category: DeviceCategory;
  condition: DeviceCondition;
  status: CustodyStatus;
  weightGrams: number;
  lot: string;
  /** What the customer was promised. Receiving the device never changes it. */
  price: Pkr;
  isPaid: boolean;
  flag?: ConditionFlag;
  history: CustodyStep[];
};

export const erasures = ['erased', 'destroyed'] as const;
/** The data of the customer on the device. */
export type Erasure = (typeof erasures)[number];
export const erasureLabels: Record<Erasure, string> = {
  erased: 'Erased',
  destroyed: 'Cannot be erased, storage will be destroyed',
};

/** A device that the warehouse can take now. */
export type ReceivableDevice = {
  reference: string;
  deviceName: string;
  category: DeviceCategory;
  agentName: string;
  verifiedAt: IsoDateTime;
  agentCondition: DeviceCondition;
  price: Pkr;
  isPaid: boolean;
  /** Only a preview. The real ones are in the answer after it was received. */
  nextTag: string;
  lot: { lot: string; isNew: boolean };
  /** What a device of this kind can weigh. */
  weightLimits: { min: number; max: number };
};

/** Why a device cannot be received. */
export type ReceiveRefusal =
  | { ok: false; error: 'unknown' }
  | { ok: false; error: 'notVerified'; status: SubmissionStatus }
  | { ok: false; error: 'ended'; status: 'declined' | 'cancelled' }
  | { ok: false; error: 'received'; reference: string; tag: string; at: IsoDateTime; by: string };

export type ReceiveInput = {
  /** From the open form, so sending it again never receives the device twice. */
  requestId: string;
  condition: DeviceCondition;
  weightGrams: number;
  erasure: Erasure;
  /** Both only when the condition differs from the agent's record. */
  note?: string;
  uploadId?: string;
};

export type ReceiveError = AdminError | 'weightInvalid' | 'noteMissing' | 'photoMissing';
export type ReceivedDevice = { tag: string; lot: string };
