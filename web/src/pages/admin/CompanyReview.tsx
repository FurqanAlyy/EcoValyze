import { useRef, useState, type ReactNode } from 'react';

import { decideCompany } from '@/api/recyclers';
import { Button } from '@/components/Button';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { useRequest } from '@/hooks/useRequest';
import { documentLabels, documentTypes, type DocumentType } from '@/types/company';
import type { Decision, RecyclerRecord } from '@/types/recycler';
import type { IsoDate } from '@/types/submission';
import { describeHandled, messages } from '@/utils/messages';
import { formatDate } from '@/utils/pakistanTime';

import {
  checkReason,
  DecisionRow,
  describeExpired,
  RejectReason,
  ValidUntilField,
} from './DecisionFields';
import styles from './RecyclerPage.module.css';

type CompanyReviewProps = {
  company: RecyclerRecord;
  today: IsoDate;
  onView: (type: DocumentType) => void;
  onDone: (text: string) => void;
  onRefused: (text: string) => void;
  /** The page puts the buttons in its header and the questions beside the viewer. */
  children: (parts: { actions: ReactNode; questions: ReactNode }) => ReactNode;
};

/** The three documents of a new company, decided together. Give it `key={version}`. */
export function CompanyReview({
  company,
  today,
  onView,
  onDone,
  onRefused,
  children,
}: CompanyReviewProps) {
  const { id, version, name, documents, contact } = company;
  // What was accepted in an earlier review stays accepted. Nothing else is chosen.
  const [picks, setPicks] = useState<Partial<Record<DocumentType, Decision>>>(() =>
    Object.fromEntries(
      documents.flatMap(({ type, status }) => (status === 'approved' ? [[type, 'accept']] : [])),
    ),
  );
  const [validUntil, setValidUntil] = useState(
    documents.find(({ type }) => type === 'environmental')?.expiresOn ?? '',
  );
  const [reason, setReason] = useState('');
  const [wasTried, setWasTried] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [error, setError] = useState<string>();
  const reasonField = useRef<HTMLTextAreaElement>(null);
  const request = useRequest();

  const checkedCount = documentTypes.filter((type) => picks[type]).length;
  const rejected = documentTypes.filter((type) => picks[type] === 'reject');
  const acceptsApproval = picks.environmental === 'accept';
  const hasExpired = validUntil !== '' && validUntil < today;
  const isReject = rejected.length > 0;
  const names = rejected.map((type) => documentLabels[type]).join(', ');
  const reasonError = checkReason(reason);
  const missing =
    acceptsApproval && hasExpired
      ? 'The environmental approval has expired. Reject it to continue.'
      : checkedCount < documentTypes.length
        ? `${checkedCount} of 3 documents checked`
        : acceptsApproval && !validUntil
          ? 'Enter until when the environmental approval is valid.'
          : undefined;
  const label = isReject ? 'Reject with reason' : 'Approve company';

  function ask() {
    setError(undefined);
    setWasTried(true);
    if (isReject && reasonError) reasonField.current?.focus();
    else setIsConfirming(true);
  }
  function decide() {
    const { registration, ntn, environmental } = picks;
    if (!registration || !ntn || !environmental) return;
    setError(undefined);
    void request.run(
      () =>
        decideCompany(id, {
          version,
          decisions: { registration, ntn, environmental },
          validUntil: acceptsApproval ? validUntil : undefined,
          reason: isReject ? reason : undefined,
        }),
      (answer) => {
        if (!answer.ok && answer.error === 'network') return setError(messages.noConnection);
        setIsConfirming(false);
        if (answer.ok) {
          return onDone(
            answer.data.status === 'approved'
              ? `${name} is approved. ${contact.name} has been told.`
              : `${name} is rejected. ${contact.name} has been told why.`,
          );
        }
        onRefused(
          answer.error === 'handled'
            ? describeHandled(answer.by, 'The recycler')
            : messages.tryAgain,
        );
      },
    );
  }

  return children({
    actions: (
      <div className={styles.waiting}>
        {missing ? <span role="status">{missing}</span> : null}
        <Button aria-disabled={missing !== undefined} onClick={ask}>
          {label}
        </Button>
      </div>
    ),
    questions: (
      <>
        <section className={styles.section}>
          <h2 className={styles.title}>Do the documents match?</h2>
          <div className={styles.decisions}>
            {documentTypes.map((type) => (
              <DecisionRow
                key={type}
                name={documentLabels[type]}
                value={picks[type]}
                warning={
                  type === 'environmental' && hasExpired ? describeExpired(validUntil) : undefined
                }
                onChange={(decision) => {
                  setPicks({ ...picks, [type]: decision });
                  setWasTried(false);
                  onView(type);
                }}
              >
                {type === 'environmental' && acceptsApproval ? (
                  <ValidUntilField value={validUntil} onChange={setValidUntil} />
                ) : null}
              </DecisionRow>
            ))}
          </div>
        </section>
        {isReject ? (
          <RejectReason
            ref={reasonField}
            label={names}
            companyName={name}
            validUntil={hasExpired ? validUntil : undefined}
            value={reason}
            error={wasTried ? reasonError : undefined}
            onChange={setReason}
          />
        ) : null}
        {isConfirming ? (
          <ConfirmDialog
            title={isReject ? 'Reject this company?' : 'Approve this company?'}
            text={
              isReject
                ? `${contact.name} sees this reason and can replace the ${rejected.length === 1 ? 'document' : 'documents'}.`
                : 'It can accept prices straight away.'
            }
            details={[
              { label: 'Company', value: name },
              { label: 'Reference', value: id },
              ...(isReject
                ? [
                    { label: rejected.length === 1 ? 'Document' : 'Documents', value: names },
                    { label: 'Reason', value: reason.trim() },
                  ]
                : [
                    { label: 'Recipient', value: contact.name },
                    { label: 'Approval ends', value: formatDate(validUntil) },
                  ]),
            ]}
            confirmLabel={label}
            error={error}
            loading={request.loading}
            onConfirm={decide}
            onClose={() => setIsConfirming(false)}
          />
        ) : null}
      </>
    ),
  });
}
