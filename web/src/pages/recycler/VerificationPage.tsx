import { useState, type ReactNode } from 'react';

import { getMyCompany, replaceDocument } from '@/api/company';
import { addresses } from '@/auth/access';
import { PageLayout } from '@/components/AppLayout';
import { Button, ButtonLink } from '@/components/Button';
import { FileButton } from '@/components/FileButton';
import { UploadProgress } from '@/components/FileUpload';
import { Notice } from '@/components/Notice';
import { PageHeader } from '@/components/PageHeader';
import { SimpleTable } from '@/components/SimpleTable';
import { ErrorState, LoadingState } from '@/components/States';
import { StatusLabel } from '@/components/StatusLabel';
import { useLiveData } from '@/hooks/useLiveData';
import { useUploads } from '@/hooks/useUploads';
import {
  companyStatusLabels,
  documentLabels,
  documentStatusLabels,
  type Company,
  type CompanyDocument,
} from '@/types/company';
import { blockMessages } from '@/utils/blockMessages';
import { messages } from '@/utils/messages';
import { formatMoment } from '@/utils/moments';
import { formatDay } from '@/utils/pakistanTime';
import { companyStatusTones, documentStatusTones } from '@/utils/statusTones';

import styles from './VerificationPage.module.css';

export function VerificationPage() {
  const { result, lastResult, reload } = useLiveData(getMyCompany);
  // The page stays while it checks for news.
  const shown = result ?? lastResult;
  return (
    <PageLayout>
      <PageHeader
        title="Verification status"
        description={
          shown?.ok
            ? `${shown.data.name}, submitted ${formatMoment(shown.data.submittedAt)}`
            : undefined
        }
      />
      {!shown ? (
        <LoadingState label="Loading your verification status" />
      ) : shown.ok ? (
        <Verification company={shown.data} />
      ) : (
        <ErrorState onRetry={reload} />
      )}
    </PageLayout>
  );
}

function Verification({ company }: { company: Company }) {
  return (
    <div className={styles.columns}>
      <div className={styles.status}>
        <CompanyState company={company} />
      </div>
      <div className={styles.tables}>
        <section>
          <h2 className={styles.tableTitle}>Documents</h2>
          <SimpleTable
            label="Documents"
            columns={[
              { header: 'Document', width: '32%' },
              { header: 'File', width: '36%' },
              { header: 'Uploaded', width: '16%' },
              { header: 'Status', width: '16%' },
            ]}
            rows={company.documents.map(({ type, file, uploadedAt, status }) => [
              documentLabels[type],
              file.name,
              formatDay(uploadedAt),
              <StatusLabel
                key="status"
                label={documentStatusLabels[status]}
                tone={documentStatusTones[status]}
              />,
            ])}
          />
        </section>
        <section>
          <h2 className={styles.tableTitle}>What you can do now</h2>
          <SimpleTable
            label="What you can do now"
            columns={[
              { header: 'Action', width: '70%' },
              { header: 'Access', width: '30%' },
            ]}
            rows={[
              ['Browse live, upcoming and closed auctions', 'Available'],
              ['See lot contents, photos and custody records', 'Available'],
              ['Accept a price', getBuyingAccess(company)],
              ['Pay invoices and collect lots', getAccess(company)],
            ]}
          />
        </section>
      </div>
    </div>
  );
}

function getAccess({ status }: Company): ReactNode {
  return status === 'approved' ? 'Available' : later('After approval');
}

function getBuyingAccess(company: Company): ReactNode {
  if (company.blockedBy === 'approvalExpired') return later('After a new approval');
  if (company.blockedBy === 'paymentOverdue') return later('After your payment');
  return getAccess(company);
}

function later(text: string): ReactNode {
  return <span className={styles.later}>{text}</span>;
}

function CompanyState({ company }: { company: Company }) {
  const { status, contactEmail, decidedAt, documents } = company;
  const rejected = documents.filter((document) => document.status === 'rejected');
  const browse = <ButtonLink to={addresses.auctions}>Browse auctions</ButtonLink>;
  if (status === 'pending') {
    return (
      <>
        <StateHeading company={company} title="We are checking your documents" />
        <p>We will email {contactEmail} when there is a decision.</p>
        {browse}
      </>
    );
  }
  if (status === 'approved') {
    return (
      <>
        <StateHeading company={company} title="Your company is approved" />
        <p>
          {decidedAt ? `Approved ${formatMoment(decidedAt)}. ` : null}
          {company.blockedBy ? blockMessages[company.blockedBy].text : 'You can accept prices now.'}
        </p>
        {browse}
      </>
    );
  }
  return (
    <>
      <StateHeading
        company={company}
        title={
          rejected.length === 1
            ? 'One document was not accepted'
            : `${rejected.length} documents were not accepted`
        }
      />
      <RejectedDocuments rejected={rejected} />
      <p className={styles.caption}>
        PDF, JPG or PNG, up to 10 MB. {getOthersText(documents.length - rejected.length)}
      </p>
    </>
  );
}

function getOthersText(count: number): string {
  if (count === 0) return 'Replace all of them to send your company for review again.';
  return count === 1
    ? 'The other document stays approved.'
    : 'The other two documents stay approved.';
}

function StateHeading({ company: { status }, title }: { company: Company; title: string }) {
  return (
    // Screen readers hear a decision that arrives while the page is open.
    <div role="status" className={styles.heading}>
      <StatusLabel
        label={companyStatusLabels[status]}
        tone={companyStatusTones[status]}
        icon={status === 'approved' ? 'check' : 'alert'}
      />
      <h2 className={styles.title}>{title}</h2>
    </div>
  );
}

function RejectedDocuments({ rejected }: { rejected: readonly CompanyDocument[] }) {
  const uploads = useUploads();
  const [error, setError] = useState<string>();

  async function replace(type: CompanyDocument['type'], file: File) {
    setError(undefined);
    const uploadId = await uploads.choose(type, file);
    if (!uploadId) return;
    // After this the page loads again by itself and the document is in review.
    const result = await replaceDocument(type, uploadId);
    if (!result.ok) {
      setError(result.error === 'network' ? messages.noConnection : messages.tryAgain);
    }
  }

  return (
    <>
      {rejected.map(({ type, reason }) => {
        const state = uploads.get(type);
        const label = documentLabels[type];
        return (
          <section key={type} aria-label={label} className={styles.rejected}>
            <div>
              <h3 className={styles.documentTitle}>{label}</h3>
              <p>{reason}</p>
            </div>
            {state.problem ? (
              <Notice tone="error" title="Not uploaded.">
                {state.problem.message}
              </Notice>
            ) : null}
            {state.status === 'uploading' ? (
              <>
                <UploadProgress label={label} percent={state.percent} />
                <Button
                  variant="secondary"
                  aria-label={`Cancel upload, ${label}`}
                  onClick={() => uploads.cancel(type)}
                >
                  Cancel upload
                </Button>
              </>
            ) : (
              <FileButton
                label="Replace document"
                document={label}
                primary
                onChoose={(file) => void replace(type, file)}
              />
            )}
          </section>
        );
      })}
      {error ? <Notice tone="error">{error}</Notice> : null}
    </>
  );
}
