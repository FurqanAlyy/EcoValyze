import { useCallback, useId, useState, type ReactNode } from 'react';
import { useParams } from 'react-router';

import { getRecycler } from '@/api/recyclers';
import { addresses } from '@/auth/access';
import { PageLayout } from '@/components/AppLayout';
import { Button, ButtonLink } from '@/components/Button';
import { DetailList } from '@/components/DetailList';
import { Notice } from '@/components/Notice';
import { PageHeader } from '@/components/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '@/components/States';
import { StatusLabel } from '@/components/StatusLabel';
import { useReloadOnReturn } from '@/hooks/useConnection';
import { useHandled } from '@/hooks/useHandled';
import { useLiveData } from '@/hooks/useLiveData';
import {
  companyStatusLabels,
  documentLabels,
  documentStatusLabels,
  type DocumentType,
} from '@/types/company';
import type { RecyclerRecord, ReviewDocument } from '@/types/recycler';
import { accountStatusLabels, type UserRecord } from '@/types/user';
import { categoryLabels } from '@/utils/categories';
import { describeExpiry } from '@/utils/documentExpiry';
import { formatPhone } from '@/utils/formatPhone';
import { formatMoment, formatMomentDay } from '@/utils/moments';
import { formatDate } from '@/utils/pakistanTime';
import { accountStatusTones, companyStatusTones, documentStatusTones } from '@/utils/statusTones';

import {
  ActivateButton,
  OpenWorkNotice,
  SuspendForm,
  SuspensionReason,
} from './AccountParts';
import { ActionHistory } from './ActionHistory';
import { CompanyReview } from './CompanyReview';
import { DocumentViewer, type ViewedDocument } from './DocumentViewer';
import styles from './RecyclerPage.module.css';
import { ReplacementReview } from './ReplacementReview';

export function RecyclerPage() {
  const { id = '' } = useParams();
  return <LoadedRecyclerPage key={id} id={id} />;
}

function LoadedRecyclerPage({ id }: { id: string }) {
  const { lastResult, reload } = useLiveData(useCallback(() => getRecycler(id), [id]));
  useReloadOnReturn(reload);
  if (lastResult?.ok) return <Recycler company={lastResult.data} reload={reload} />;
  return (
    <PageLayout>
      <PageHeader title={id} />
      {!lastResult ? (
        <LoadingState label="Loading this company" />
      ) : lastResult.error === 'notFound' ? (
        <EmptyState
          title="This company was not found"
          text={`There is no company with the reference ${id}. The link may be wrong.`}
          action={
            <ButtonLink variant="secondary" to={addresses.recyclers}>
              Back to recyclers
            </ButtonLink>
          }
        />
      ) : (
        <ErrorState onRetry={reload} />
      )}
    </PageLayout>
  );
}

type RecyclerProps = { company: RecyclerRecord; reload: () => void };

function Recycler({ company, reload }: RecyclerProps) {
  const { id, version, today, name, status, submittedAt, decidedAt, documents, contact } = company;
  const { notice, setNotice } = useHandled(company, 'The recycler');
  const account = useHandled(contact, 'This person');
  const [note, setNote] = useState<string>();
  const waiting = documents.find(({ replacement }) => replacement?.status === 'inReview');
  const [viewed, setViewed] = useState<string>(
    waiting ? toNewId(waiting.type) : 'registration',
  );
  const actions = {
    onDone: (text: string) => {
      setNotice(undefined);
      account.setNotice(undefined);
      setNote(text);
    },
    onRefused: (text: string) => {
      setNote(undefined);
      setNotice(text);
      reload();
    },
  };
  const warning = notice ?? account.notice;
  const description =
    status === 'pending' || !decidedAt
      ? `${id}, submitted ${formatMoment(submittedAt)}`
      : `${id}, ${companyStatusLabels[status].toLowerCase()} ${formatMomentDay(decidedAt)}`;

  function renderPage({ actions: buttons, questions }: { actions: ReactNode; questions: ReactNode }) {
    return (
      <PageLayout>
        <PageHeader title={name} description={description} actions={buttons} />
        {note ? <Notice tone="success">{note}</Notice> : null}
        {warning ? <Notice tone="warning">{warning}</Notice> : null}
        <div className={styles.columns}>
          <DocumentViewer
            documents={toViewed(documents)}
            value={viewed}
            onChange={setViewed}
          />
          <div className={styles.side}>
            <CompanyDetails company={company} />
            {questions}
            <Account key={contact.version} user={contact} {...actions} />
            <ActionHistory items={company.history} />
          </div>
        </div>
      </PageLayout>
    );
  }

  if (status === 'pending') {
    return (
      <CompanyReview
        key={version}
        company={company}
        today={today}
        onView={setViewed}
        {...actions}
      >
        {renderPage}
      </CompanyReview>
    );
  }
  return renderPage({
    actions: <ButtonLink variant="secondary" to={addresses.recyclers}>Back to recyclers</ButtonLink>,
    questions: (
      <>
        {documents.map((document) =>
          document.replacement?.status === 'inReview' ? (
            <ReplacementReview
              key={`${document.type} ${version}`}
              company={company}
              document={document}
              replacement={document.replacement}
              today={today}
              onView={(type) => setViewed(toNewId(type))}
              {...actions}
            />
          ) : null,
        )}
        <Documents documents={documents} isRejected={status === 'rejected'} />
      </>
    ),
  });
}

/** In the viewer, a newer document is beside the current one. */
const toNewId = (type: DocumentType) => `new-${type}`;

function toViewed(documents: readonly ReviewDocument[]): ViewedDocument[] {
  return documents.flatMap(({ type, file, paper, replacement }) => [
    { id: type, label: documentLabels[type], fileName: file.name, paper },
    ...(replacement
      ? [
          {
            id: toNewId(type),
            label: `New ${documentLabels[type]}`,
            fileName: replacement.file.name,
            paper: replacement.paper,
          },
        ]
      : []),
  ]);
}

function CompanyDetails({ company }: { company: RecyclerRecord }) {
  const { name, registrationNumber, ntn, address, phone, buys, status, contact } = company;
  return (
    <section className={styles.section}>
      <h2 className={styles.title}>Company details</h2>
      <DetailList
        items={[
          {
            label: 'Status',
            value: (
              <StatusLabel label={companyStatusLabels[status]} tone={companyStatusTones[status]} />
            ),
          },
          { label: 'Registered name', value: name },
          { label: 'Registration number', value: registrationNumber },
          { label: 'NTN', value: ntn },
          { label: 'Address', value: address },
          { label: 'Phone', value: formatPhone(phone) },
          { label: 'Buys', value: buys.map((category) => categoryLabels[category]).join(', ') },
          { label: 'Contact', value: `${contact.name}, ${formatPhone(contact.phone)}` },
        ]}
      />
    </section>
  );
}

type DocumentsProps = { documents: readonly ReviewDocument[]; isRejected: boolean };

/** What was decided. */
function Documents({ documents, isRejected }: DocumentsProps) {
  return (
    <section className={styles.section}>
      <h2 className={styles.title}>Documents</h2>
      {isRejected ? (
        <p>You can review this company again when it has replaced every rejected document.</p>
      ) : null}
      <ul className={styles.documents}>
        {documents.map(({ type, status, reason, expiresOn, daysLeft, replacement }) => {
          const expiry = status === 'approved' ? describeExpiry(daysLeft) : undefined;
          return (
            <li key={type}>
              <div className={styles.document}>
                <span>{documentLabels[type]}</span>
                {expiry ? (
                  <StatusLabel label={expiry} tone={(daysLeft ?? 0) < 0 ? 'error' : 'warning'} />
                ) : (
                  <StatusLabel
                    label={documentStatusLabels[status]}
                    tone={documentStatusTones[status]}
                  />
                )}
              </div>
              {expiresOn ? (
                <p className={styles.caption}>Valid until {formatDate(expiresOn)}</p>
              ) : null}
              {reason ? <p>{reason}</p> : null}
              {replacement?.status === 'rejected' ? (
                <p className={styles.caption}>Newer document rejected: {replacement.reason}</p>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

type AccountProps = {
  user: UserRecord;
  onDone: (text: string) => void;
  onRefused: (text: string) => void;
};

/** The login of the contact person. It is separate from the approval of the company. */
function Account({ user, onDone, onRefused }: AccountProps) {
  const formId = useId();
  const [isSuspending, setIsSuspending] = useState(false);
  const { status, email, suspension } = user;
  const actions = { user, onDone, onRefused };
  return (
    <section className={styles.section}>
      <h2 className={styles.title}>Login of {user.name}</h2>
      <DetailList
        items={[
          {
            label: 'Account status',
            value: (
              <StatusLabel label={accountStatusLabels[status]} tone={accountStatusTones[status]} />
            ),
          },
          { label: 'Email', value: email },
        ]}
      />
      <OpenWorkNotice user={user} />
      {suspension ? (
        <>
          <SuspensionReason suspension={suspension} />
          <div className={styles.start}>
            <ActivateButton {...actions} />
          </div>
        </>
      ) : isSuspending ? (
        <>
          <SuspendForm id={formId} {...actions} />
          <div className={styles.presets}>
            <Button variant="secondary" onClick={() => setIsSuspending(false)}>
              Cancel
            </Button>
            <Button type="submit" form={formId} variant="danger">
              Suspend account
            </Button>
          </div>
        </>
      ) : (
        <div className={styles.start}>
          <Button variant="secondary" onClick={() => setIsSuspending(true)}>
            Suspend this login
          </Button>
        </div>
      )}
      <ActionHistory items={user.history} />
    </section>
  );
}
