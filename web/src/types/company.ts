import type { BuyerBlock } from './auction';
import type { DeviceCategory, IsoDate, IsoDateTime } from './submission';

export type CompanyStatus = 'pending' | 'approved' | 'rejected';
export const companyStatusLabels: Record<CompanyStatus, string> = {
  pending: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
};

export const documentTypes = ['registration', 'ntn', 'environmental'] as const;
export type DocumentType = (typeof documentTypes)[number];
export const documentLabels: Record<DocumentType, string> = {
  registration: 'Company registration',
  ntn: 'NTN certificate',
  environmental: 'Environmental approval',
};

export type DocumentStatus = 'inReview' | 'approved' | 'rejected';
export const documentStatusLabels: Record<DocumentStatus, string> = {
  inReview: 'In review',
  approved: 'Approved',
  rejected: 'Rejected',
};

/** What is known about a file. Its content is never kept in the browser. */
export type FileDetails = { name: string; type: string; size: number };

export type CompanyDocument = {
  type: DocumentType;
  file: FileDetails;
  uploadedAt: IsoDateTime;
  status: DocumentStatus;
  /** The last day it is valid. Only for an approved environmental approval. */
  expiresOn?: IsoDate;
  /** Written by the admin. Only for a rejected document. */
  reason?: string;
};

export type Company = {
  name: string;
  contactEmail: string;
  status: CompanyStatus;
  submittedAt: IsoDateTime;
  decidedAt?: IsoDateTime;
  documents: CompanyDocument[];
  /** Why it cannot accept a price now. The server decides and checks it again. */
  blockedBy?: BuyerBlock;
};

export type RegistrationInput = {
  companyName: string;
  registrationNumber: string;
  ntn: string;
  address: string;
  city: string;
  companyPhone: string;
  buys: DeviceCategory[];
  fullName: string;
  jobTitle: string;
  email: string;
  mobile: string;
  password: string;
  /** The IDs that the server gave for the uploaded files. */
  uploads: Record<DocumentType, string>;
};
/** What only one company or account can have. */
export type UniqueField = 'registrationNumber' | 'ntn' | 'email';
