import type { LotDevice, ServerMoment } from './auction';
import type { InvoiceStatus, PaymentDetails } from './invoice';
import type { DeviceCategory, IsoDateTime, Pkr } from './submission';

/** Each one is only possible after the one before. `none` is for a cancelled sale. */
export type HandoverStage = 'afterPayment' | 'ready' | 'collected' | 'recycled' | 'none';
export const handoverLabels: Record<HandoverStage, string> = {
  afterPayment: 'After payment',
  ready: 'Ready to collect',
  collected: 'Collected',
  recycled: 'Recycled',
  none: 'None',
};

export type PurchaseRow = {
  /** The payment reference, such as "LOT-0012", and "LOT-0012-2" for a later sale of that lot. */
  reference: string;
  lot: string;
  invoiceId: string;
  category: DeviceCategory;
  photo: string;
  deviceCount: number;
  weightKg: number;
  price: Pkr;
  payment: InvoiceStatus;
  handover: HandoverStage;
  boughtAt: IsoDateTime;
};

export type PurchasesSummary = {
  lotCount: number;
  dueCount: number;
  /** The one with the first deadline. */
  nextPayment?: { invoiceId: string; amount: Pkr };
};

/** Nothing about customers: no name, address or price paid to them. */
export type PurchaseDetails = ServerMoment &
  PurchaseRow & {
    companyName: string;
    payBy: IsoDateTime;
    seal: string;
    receivedAt: IsoDateTime;
    sealedAt: IsoDateTime;
    paidAt?: IsoDateTime;
    cancelledAt?: IsoDateTime;
    collectedAt?: IsoDateTime;
    /** It was found broken at the release, and the lot is sealed again. */
    isSealBroken: boolean;
    disposal?: { fileName: string; sentAt: IsoDateTime };
    devices: LotDevice[];
  };

export const printableKinds = ['invoice', 'receipt', 'handover'] as const;
export type PrintableKind = (typeof printableKinds)[number];
export const printableTitles: Record<PrintableKind, string> = {
  invoice: 'Invoice',
  receipt: 'Payment receipt',
  handover: 'Handover record',
};

export type PrintableDocument = {
  kind: PrintableKind;
  reference: string;
  lot: string;
  invoiceId: string;
  category: DeviceCategory;
  deviceCount: number;
  weightKg: number;
  seal: string;
  amount: Pkr;
  /** As it was when the lot was sold. */
  buyer: { name: string; address: string; ntn: string };
  issuedAt: IsoDateTime;
  dueAt: IsoDateTime;
  status: InvoiceStatus;
  payment?: PaymentDetails;
  /** The signature is the path of an SVG. */
  collected?: { at: IsoDateTime; by: string; vehicle: string; signature?: string };
};
