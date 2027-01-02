import { createContext, use } from 'react';

import type { useUploads } from '@/hooks/useUploads';
import type { DocumentType } from '@/types/company';

import type { CompanyAnswers, ContactAnswers, FieldErrors } from './answers';

export type Registration = {
  /** Sent with the form, so that the same form cannot create two companies. */
  id: string;
  company: CompanyAnswers;
  setCompany: (answers: CompanyAnswers) => void;
  contact: ContactAnswers;
  setContact: (answers: ContactAnswers) => void;
  uploads: ReturnType<typeof useUploads<DocumentType>>;
  /** The step that was reached: 1, 2 or 3. */
  reached: number;
  setReached: (step: number) => void;
  /** Errors that were found on a later step, for the step that has the field. */
  errors: FieldErrors;
  setErrors: (errors: FieldErrors) => void;
};

export const RegistrationContext = createContext<Registration | null>(null);

export function useRegistration(): Registration {
  const value = use(RegistrationContext);
  if (!value) throw new Error('useRegistration must be used inside RegisterLayout');
  return value;
}
