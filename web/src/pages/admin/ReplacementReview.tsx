import { useState } from 'react';

import { decideReplacement } from '@/api/recyclers';
import { Button } from '@/components/Button';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { SimpleTable } from '@/components/SimpleTable';
import { useForm } from '@/hooks/useForm';
import { useRequest } from '@/hooks/useRequest';
import { documentLabels, type DocumentType } from '@/types/company';
import type { Decision, RecyclerRecord, ReviewDocument } from '@/types/recycler';
import type { IsoDate } from '@/types/submission';
import { describeHandled, messages } from '@/utils/messages';
import { formatMoment } from '@/utils/moments';
import { formatDate } from '@/utils/pakistanTime';

import { checkReason, DecisionRow, RejectReason, ValidUntilField } from './DecisionFields';
import styles from './RecyclerPage.module.css';

type ReplacementReviewProps = {
  company: RecyclerRecord;
  document: ReviewDocument;
  replacement: NonNullable<ReviewDocument['replacement']>;
  today: IsoDate;
  onView: (type: DocumentType) => void;
  onDone: (text: string) => void;
  onRefused: (text: string) => void;
};

const takenTexts = {
  registrationNumber: 'Another company has this registration number now.',
  ntn: 'Another company has this NTN now.',
  email: messages.tryAgain,
};

/** A newer document of an approved company. Until it is accepted, the old one and its details count. */
export function ReplacementReview({
  company,
  document,
  replacement,
  today,
  onView,
  onDone,
  onRefused,
}: ReplacementReviewProps) {
  const { id, version, name, contact } = company;
  const { type, expiresOn } = document;
  const { changes, uploadedAt } = replacement;
  const label = documentLabels[type];
  const isApproval = type === 'environmental';
  const [isConfirming, setIsConfirming] = useState(false);
  const [error, setError] = useState<string>();
  const request = useRequest();
  const { values, field, submit } = useForm({
    initialValues: { decision: '', validUntil: '', reason: '' },
    validate: (current) => ({
      decision: current.decision ? undefined : 'Choose accept or reject.',
      validUntil:
        current.decision !== 'accept' || !isApproval
          ? undefined
          : !current.validUntil
            ? 'Enter the last day it is valid.'
            : current.validUntil < today
              ? 'This document has expired. Reject it instead.'
              : undefined,
      reason: current.decision === 'reject' ? checkReason(current.reason) : undefined,
    }),
  });
  const { error: decisionError, onChange: setDecision, ref: decisionRef } = field('decision');
  const { ref: dateRef, ...date } = field('validUntil');
  const { ref: reasonRef, ...reason } = field('reason');
  const decision: Decision | undefined =
    values.decision === 'accept' || values.decision === 'reject' ? values.decision : undefined;
  const isReject = decision === 'reject';

  function save() {
    if (!decision) return;
    setError(undefined);
    void request.run(
      () =>
        decideReplacement(id, {
          version,
          type,
          decision,
          validUntil: isApproval && !isReject ? values.validUntil : undefined,
          reason: isReject ? values.reason : undefined,
        }),
      (answer) => {
        if (!answer.ok && answer.error === 'network') return setError(messages.noConnection);
        setIsConfirming(false);
        if (answer.ok) {
          return onDone(
            `The new document (${label}) is ${isReject ? 'rejected' : 'accepted'}. ${contact.name} has been told.`,
          );
        }
        onRefused(
          answer.error === 'handled'
            ? describeHandled(answer.by, 'The recycler')
            : answer.error === 'taken'
              ? `${takenTexts[answer.field]} This document cannot be accepted.`
              : messages.tryAgain,
        );
      },
    );
  }

  return (
    <form
      noValidate
      className={styles.section}
      onSubmit={(event) => {
        event.preventDefault();
        setError(undefined);
        void submit(
          () => Promise.resolve(),
          () => setIsConfirming(true),
        );
      }}
    >
      <h2 className={styles.title}>New document to check</h2>
      <p>
        {label}, sent {formatMoment(uploadedAt)}. The current one and its details stay valid until
        you accept this one{expiresOn ? `, or until it ends on ${formatDate(expiresOn)}` : ''}.
      </p>
      {changes.length > 0 ? (
        <SimpleTable
          label={`What changes with the new ${label}`}
          rowHeight={44}
          columns={[
            { header: 'Detail', width: '34%' },
            { header: 'Now', width: '33%', spaced: true },
            { header: 'New', width: '33%', spaced: true },
          ]}
          rows={changes.map((change) => [change.label, change.from, change.to])}
        />
      ) : isApproval ? null : (
        <p>The details on it are the same as now.</p>
      )}
      <div className={styles.decisions}>
        <DecisionRow
          ref={decisionRef}
          name={`New ${label}`}
          value={decision}
          onChange={(value) => {
            setDecision(value);
            onView(type);
          }}
        >
          {isApproval && decision === 'accept' ? <ValidUntilField {...date} ref={dateRef} /> : null}
        </DecisionRow>
      </div>
      {decisionError ? (
        <p role="alert" className={styles.error}>
          {decisionError}
        </p>
      ) : null}
      {isReject ? (
        <RejectReason {...reason} ref={reasonRef} label={`New ${label}`} companyName={name} />
      ) : null}
      <div className={styles.start}>
        <Button type="submit">Save decision</Button>
      </div>
      {isConfirming ? (
        <ConfirmDialog
          title={isReject ? 'Reject this document?' : 'Accept this document?'}
          text={
            isReject
              ? `${contact.name} sees this reason. The current document and its details stay as they are.`
              : 'It replaces the current document, and the new details count from now on.'
          }
          details={[
            { label: 'Company', value: name },
            { label: 'Document', value: label },
            ...(isReject
              ? [{ label: 'Reason', value: values.reason.trim() }]
              : [
                  ...changes.map((change) => ({
                    label: change.label,
                    value: `${change.from} to ${change.to}`,
                  })),
                  ...(isApproval
                    ? [{ label: 'Valid until', value: formatDate(values.validUntil) }]
                    : []),
                ]),
          ]}
          confirmLabel={isReject ? 'Reject document' : 'Accept document'}
          error={error}
          loading={request.loading}
          onConfirm={save}
          onClose={() => setIsConfirming(false)}
        />
      ) : null}
    </form>
  );
}
