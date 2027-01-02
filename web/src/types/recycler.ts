import type { LastAction } from './admin';
import type { RecordedAction } from './adminAuction';
import type {
  CompanyStatus,
  DocumentStatus,
  DocumentType,
  FileDetails,
  UniqueField,
} from './company';
import type { DeviceCategory, IsoDate, IsoDateTime } from './submission';
import type { UserRecord } from './user';

export type RecyclerRow = {
  id: string;
  name: string;
  contactName: string;
  registeredAt: IsoDateTime;
  /** The environmental approval. */
  approval:
    | { status: 'valid'; expiresOn: IsoDate; daysLeft: number }
    | { status: 'notChecked' }
    | { status: 'notAccepted' };
  /** Bought, without cancelled sales. */
  lotCount: number;
  status: CompanyStatus;
  /** Documents that wait for an admin. */
  waitingCount: number;
};

export type RecyclersSummary = {
  pendingCount: number;
  /** The one that waits longest. */
  next?: { id: string; name: string };
  /** Approved companies with a newer document. */
  changedCount: number;
};

/** The mock stores no files, so it makes a paper from what the company wrote. */
export type SampleDocument = { title: string; lines: [label: string, value: string][] };

export type ReviewDocument = {
  type: DocumentType;
  file: FileDetails;
  uploadedAt: IsoDateTime;
  status: DocumentStatus;
  reason?: string;
  expiresOn?: IsoDate;
  daysLeft?: number;
  paper: SampleDocument;
  /** A newer one. The current one and its details stay valid until this one is accepted. */
  replacement?: {
    file: FileDetails;
    uploadedAt: IsoDateTime;
    status: 'inReview' | 'rejected';
    reason?: string;
    changes: { label: string; from: string; to: string }[];
    paper: SampleDocument;
  };
};

export type RecyclerRecord = {
  id: string;
  version: number;
  lastAction?: LastAction;
  /** The day of the server, for the last day of a document. */
  today: IsoDate;
  name: string;
  registrationNumber: string;
  ntn: string;
  address: string;
  phone: string;
  buys: DeviceCategory[];
  status: CompanyStatus;
  submittedAt: IsoDateTime;
  decidedAt?: IsoDateTime;
  documents: ReviewDocument[];
  /** The person who logs in for the company. */
  contact: UserRecord;
  history: RecordedAction[];
};

export type Decision = 'accept' | 'reject';
export type CompanyDecision = {
  version: number;
  decisions: Record<DocumentType, Decision>;
  /** Read from the environmental approval. Required when it is accepted. */
  validUntil?: IsoDate;
  /** Required when something is rejected. The recycler sees it. */
  reason?: string;
};
export type ReplacementDecision = {
  version: number;
  type: DocumentType;
  decision: Decision;
  validUntil?: IsoDate;
  reason?: string;
};

export type TakenDetail = { ok: false; error: 'taken'; field: UniqueField };
