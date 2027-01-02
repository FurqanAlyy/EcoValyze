import { useState } from 'react';

import { sendReplacement } from '@/api/company';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { FileField } from '@/components/FileField';
import { NoticeBox } from '@/components/Notice';
import { SimpleTable } from '@/components/SimpleTable';
import { StatusLabel } from '@/components/StatusLabel';
import { TextField } from '@/components/TextField';
import { TextButton } from '@/components/TextLink';
import { useForm } from '@/hooks/useForm';
import { useUploads } from '@/hooks/useUploads';
import {
  documentLabels,
  documentStatusLabels,
  type CompanyProfile,
  type DocumentDetails,
  type ProfileDocument,
  type UniqueField,
} from '@/types/company';
import { checkNtn, checkRegistrationNumber, checkRequired } from '@/utils/companyValidation';
import { describeExpiry } from '@/utils/documentExpiry';
import { messages } from '@/utils/messages';
import { formatMomentDay } from '@/utils/moments';
import { formatDate } from '@/utils/pakistanTime';
import { documentStatusTones } from '@/utils/statusTones';

import styles from './CompanyPage.module.css';

const changeLabels: Record<keyof DocumentDetails, string> = {
  companyName: 'Company name',
  registrationNumber: 'Registration number',
  ntn: 'NTN',
};

/** The documents, with a newer one below the one that is still valid. */
export function CompanyDocuments({ profile }: { profile: CompanyProfile }) {
  const [replacing, setReplacing] = useState<ProfileDocument>();
  const { documents } = profile;
  return (
    <section>
      <h2 className={styles.title}>Documents</h2>
      <SimpleTable
        label="Documents"
        columns={[
          { header: 'Document', width: '24%' },
          { header: 'File', width: '27%' },
          { header: 'Expires', width: '19%' },
          { header: 'Status', width: '21%' },
          { header: 'Replace', width: '9%', align: 'right', hideHeader: true },
        ]}
        rows={documents.flatMap((document) => {
          const { type, file, expiresOn, replacement } = document;
          const label = documentLabels[type];
          return [
            [
              label,
              file.name,
              expiresOn
                ? `${formatMomentDay(expiresOn)} ${formatDate(expiresOn).slice(-4)}`
                : 'No expiry',
              <DocumentStatus key="status" document={document} />,
              <TextButton
                key="replace"
                aria-label={`Replace ${label}`}
                onClick={() => setReplacing(document)}
              >
                Replace
              </TextButton>,
            ] as const,
            ...(replacement
              ? [
                  [
                    'New version',
                    replacement.file.name,
                    replacement.status === 'inReview' ? 'After review' : '',
                    <StatusLabel
                      key="status"
                      label={documentStatusLabels[replacement.status]}
                      tone={documentStatusTones[replacement.status]}
                    />,
                    '',
                  ] as const,
                ]
              : []),
          ];
        })}
      />
      <div role="status" className={styles.notes}>
        {documents.map((document) => (
          <ReplacementNote key={document.type} document={document} />
        ))}
      </div>
      {replacing ? (
        <ReplaceDialog
          profile={profile}
          document={replacing}
          onClose={() => setReplacing(undefined)}
        />
      ) : null}
    </section>
  );
}

function DocumentStatus({ document: { status, daysLeft } }: { document: ProfileDocument }) {
  const expiry = status === 'approved' ? describeExpiry(daysLeft) : undefined;
  if (!expiry) {
    return <StatusLabel label={documentStatusLabels[status]} tone={documentStatusTones[status]} />;
  }
  return <StatusLabel label={expiry} tone={(daysLeft ?? 0) < 0 ? 'error' : 'warning'} />;
}

function ReplacementNote({ document }: { document: ProfileDocument }) {
  const { type, replacement, daysLeft = 0 } = document;
  if (!replacement) return null;
  const label = lowerFirst(documentLabels[type]);
  const hasExpired = daysLeft < 0;
  if (replacement.status === 'rejected') {
    return (
      <NoticeBox title={`We could not accept the new ${label}`} tone="error">
        {replacement.reason}{' '}
        {hasExpired ? 'The old one has expired.' : 'The approved one and its details stay valid.'}
      </NoticeBox>
    );
  }
  const changes = (Object.keys(changeLabels) as (keyof DocumentDetails)[]).flatMap((name) => {
    const value = replacement.changes[name];
    return value ? [`${changeLabels[name]}: ${value}`] : [];
  });
  return (
    <NoticeBox title={`We are checking the new ${label}`}>
      {changes.length > 0 ? `${changes.join('. ')}. ` : null}
      {hasExpired
        ? 'The old one has expired, so you can buy again when we approve this one.'
        : 'The approved one and its details stay valid until then.'}
    </NoticeBox>
  );
}

type ReplaceDialogProps = {
  profile: CompanyProfile;
  document: ProfileDocument;
  onClose: () => void;
};

const takenMessages: Partial<Record<UniqueField, string>> = {
  registrationNumber: 'Another company has this registration number.',
  ntn: 'Another company has this NTN.',
};

/** Asks for the file and for the details that are on it. */
function ReplaceDialog({ profile, document, onClose }: ReplaceDialogProps) {
  const { type, expiresOn } = document;
  const label = documentLabels[type];
  const uploads = useUploads();
  const upload = uploads.get(type);
  const form = useForm({
    initialValues: {
      uploadId: '',
      companyName: profile.name,
      registrationNumber: profile.registrationNumber,
      ntn: profile.ntn,
    },
    validate: (values) => ({
      uploadId:
        upload.status === 'uploading'
          ? 'Wait until the file is uploaded.'
          : values.uploadId
            ? undefined
            : 'Choose the new document.',
      // Only the details that this document shows.
      ...(type === 'registration' && {
        companyName: checkRequired(values.companyName, 'Enter the registered company name.'),
        registrationNumber: checkRegistrationNumber(values.registrationNumber),
      }),
      ...(type === 'ntn' && { ntn: checkNtn(values.ntn) }),
    }),
  });
  const { ref: fileRef, error: fileError, onChange: setUploadId } = form.field('uploadId');

  const send = () =>
    form.submit(
      ({ uploadId, companyName, registrationNumber, ntn }) =>
        sendReplacement(type, {
          uploadId,
          ...(type === 'registration' && { companyName, registrationNumber }),
          ...(type === 'ntn' && { ntn }),
        }),
      (result) => {
        if (result.ok && result.data.status === 'sent') return onClose();
        if (result.ok) {
          if (result.data.status !== 'taken') return;
          const { field } = result.data;
          return form.setFieldErrors({ [field]: takenMessages[field] });
        }
        if (result.error === 'uploadMissing') {
          uploads.clear();
          setUploadId('');
          return form.setFieldErrors({ uploadId: 'Choose the file again.' });
        }
        form.setFormError(result.error === 'network' ? messages.noConnection : messages.tryAgain);
      },
    );

  return (
    <ConfirmDialog
      title={`Replace ${lowerFirst(label)}`}
      text={
        expiresOn && (document.daysLeft ?? 0) >= 0
          ? `The current one stays valid until we approve the new one, or until it expires on ${formatMomentDay(expiresOn)}.`
          : expiresOn
            ? 'The current one has expired. You can buy again when we approve the new one.'
            : 'The current one and its details stay valid until we approve the new one.'
      }
      confirmLabel="Send for review"
      error={form.formError}
      loading={form.loading}
      onConfirm={() => void send()}
      onClose={onClose}
    >
      <div className={styles.dialog}>
        <FileField
          label="New document"
          state={upload}
          error={fileError}
          ref={fileRef}
          onChoose={(chosen) => {
            void uploads.choose(type, chosen).then((done) => {
              if (done) setUploadId(done);
            });
          }}
          onCancel={() => uploads.cancel(type)}
        />
        {type === 'registration' ? (
          <>
            <TextField
              {...form.field('companyName')}
              label="Company name on the document"
              autoComplete="organization"
            />
            <TextField
              {...form.field('registrationNumber')}
              label="Registration number on the document"
              inputMode="numeric"
              autoComplete="off"
            />
          </>
        ) : null}
        {type === 'ntn' ? (
          <TextField {...form.field('ntn')} label="NTN on the document" autoComplete="off" />
        ) : null}
      </div>
    </ConfirmDialog>
  );
}

/** Such as "company registration", but "NTN certificate" stays as it is. */
function lowerFirst(label: string): string {
  return label.startsWith('NTN') ? label : label.charAt(0).toLowerCase() + label.slice(1);
}
