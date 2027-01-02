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
  /** A newer one. This document stays valid until the newer one is approved, or until it expires. */
  replacement?: DocumentReplacement;
};

/** The details that come from documents, so changing them needs a new document. */
export type DocumentDetails = { companyName?: string; registrationNumber?: string; ntn?: string };

export type DocumentReplacement = {
  file: FileDetails;
  uploadedAt: IsoDateTime;
  status: 'inReview' | 'rejected';
  reason?: string;
  /** What changes when it is approved. */
  changes: DocumentDetails;
};

export const notificationTopics = ['auctions', 'payments', 'handover', 'documents'] as const;
export type NotificationTopic = (typeof notificationTopics)[number];
export type NotificationChannel = 'email' | 'sms';
export type NotificationSettings = Record<NotificationTopic, Record<NotificationChannel, boolean>>;
/** These always need email or SMS. */
export const requiredTopics: readonly NotificationTopic[] = ['payments', 'documents'];

export type ProfileDocument = CompanyDocument & {
  /** 0 on its last day, and negative after it. Only when it expires. */
  daysLeft?: number;
};

export type CompanyProfile = {
  name: string;
  registrationNumber: string;
  ntn: string;
  /** With the city at the end. */
  address: string;
  phone: string;
  approvedAt?: IsoDateTime;
  contact: { fullName: string; jobTitle: string; email: string; mobile: string };
  documents: ProfileDocument[];
  notifications: NotificationSettings;
};

export type ContactDetailsInput = {
  address: string;
  phone: string;
  fullName: string;
  jobTitle: string;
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
