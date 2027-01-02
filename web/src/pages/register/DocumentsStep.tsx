import { useRef, useState } from 'react';
import { useNavigate } from 'react-router';

import { submitRegistration } from '@/api/registration';
import { addresses } from '@/auth/access';
import { useAuth } from '@/auth/AuthProvider';
import { Button, ButtonLink } from '@/components/Button';
import { FileUpload } from '@/components/FileUpload';
import { useRequest } from '@/hooks/useRequest';
import type { UploadState } from '@/hooks/useUploads';
import { documentLabels, documentTypes, type DocumentType } from '@/types/company';
import { messages } from '@/utils/messages';

import {
  getTakenErrors,
  hasErrors,
  validateCompany,
  validateContact,
  type FieldErrors,
} from './answers';
import styles from './Register.module.css';
import { useRegistration } from './RegistrationContext';
import { StepPage } from './StepPage';

const aside = {
  title: 'What we check',
  items: [
    ['Names match', 'All three documents show your company name'],
    ['Dates are valid', 'The environmental approval has not expired'],
    ['Pages are readable', 'Upload every page, with nothing cut off'],
  ],
} as const;

export function DocumentsStep() {
  const { id, company, contact, uploads, setErrors } = useRegistration();
  const { startSession } = useAuth();
  const navigate = useNavigate();
  const { loading, run } = useRequest();
  const [submitted, setSubmitted] = useState(false);
  const [formError, setFormError] = useState<string>();
  const inputs = useRef<Partial<Record<DocumentType, HTMLInputElement | null>>>({});
  const ready = documentTypes.filter((type) => uploads.get(type).status === 'uploaded');

  /** Opens the step that has the field, with the error on it. */
  function goToErrors(errors: FieldErrors) {
    setErrors(errors);
    const isOnFirstStep = Object.entries(errors).some(([name, error]) => error && name in company);
    void navigate(isOnFirstStep ? addresses.register : addresses.registerContact);
  }

  async function submit() {
    setSubmitted(true);
    setFormError(undefined);
    const missing = documentTypes.find((type) => uploads.get(type).status !== 'uploaded');
    if (missing) return inputs.current[missing]?.focus();
    // An earlier step can be changed without pressing Continue there.
    const errors: FieldErrors = { ...validateCompany(company), ...validateContact(contact) };
    if (hasErrors(errors)) return goToErrors(errors);

    await run(
      () =>
        submitRegistration(id, {
          ...company,
          ...contact,
          buys: [...company.buys],
          uploads: {
            registration: getUploadId(uploads.get('registration')),
            ntn: getUploadId(uploads.get('ntn')),
            environmental: getUploadId(uploads.get('environmental')),
          },
        }),
      (result) => {
        if (!result.ok) {
          if (result.error === 'uploadMissing') uploads.clear();
          setFormError(
            result.error === 'uploadMissing'
              ? 'Your files are no longer on the server. Choose all three again.'
              : messages.noConnection,
          );
        } else if (result.data.status === 'taken') {
          goToErrors(getTakenErrors(result.data.fields));
        } else {
          // `LoggedOutOnly` then opens the verification status.
          startSession(result.data.session);
        }
      },
    );
  }

  return (
    <StepPage
      step={3}
      description="PDF, JPG or PNG, up to 10 MB each."
      aside={aside}
      error={formError}
      onSubmit={() => void submit()}
      back={
        <ButtonLink to={addresses.registerContact} variant="secondary">
          Back
        </ButtonLink>
      }
      next={
        <>
          <span role="status">
            {ready.length} of {documentTypes.length} uploaded
          </span>
          <Button type="submit" loading={loading}>
            Submit for review
          </Button>
        </>
      }
    >
      <div className={styles.documents}>
        {documentTypes.map((type) => {
          const state = uploads.get(type);
          return (
            <FileUpload
              key={type}
              ref={(input) => {
                inputs.current[type] = input;
              }}
              label={documentLabels[type]}
              state={state}
              error={submitted ? getMissingError(state) : undefined}
              onChoose={(file) => void uploads.choose(type, file)}
              onCancel={() => uploads.cancel(type)}
            />
          );
        })}
      </div>
    </StepPage>
  );
}

function getMissingError({ status }: UploadState): string | undefined {
  if (status === 'empty') return 'Upload this document.';
  return status === 'uploading' ? 'Wait until this upload is finished.' : undefined;
}

function getUploadId(state: UploadState): string {
  return state.status === 'uploaded' ? state.uploadId : '';
}
