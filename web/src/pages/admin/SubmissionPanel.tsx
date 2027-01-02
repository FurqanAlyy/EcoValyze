import { useCallback } from 'react';

import { getSubmission } from '@/api/submissions';
import { DetailList, type Detail } from '@/components/DetailList';
import { Notice } from '@/components/Notice';
import { RecordPanel } from '@/components/RecordPanel';
import { SidePanel } from '@/components/SidePanel';
import { SubmissionStatusLabel } from '@/components/StatusLabel';
import { Timeline } from '@/components/Timeline';
import { useHandled } from '@/hooks/useHandled';
import type { SubmissionRecord } from '@/types/adminSubmission';
import { formatPkr } from '@/utils/formatPkr';
import { formatDay, formatTime } from '@/utils/pakistanTime';

import { Confidence } from './Confidence';
import { DeviceFacts } from './DeviceFacts';
import { ReviewForm } from './ReviewForm';
import styles from './SubmissionsPage.module.css';

type SubmissionPanelProps = {
  reference: string;
  onClose: () => void;
  /** An action succeeded. The text says what was done. */
  onDone: (text: string) => void;
};

/** A form while an admin has to decide, otherwise everything that is known. */
export function SubmissionPanel({ reference, onClose, onDone }: SubmissionPanelProps) {
  return (
    <RecordPanel<SubmissionRecord>
      recordId={reference}
      request={useCallback(() => getSubmission(reference), [reference])}
      noun="submission"
      onClose={onClose}
    >
      {(record, reload) => (
        <LoadedSubmission record={record} reload={reload} onClose={onClose} onDone={onDone} />
      )}
    </RecordPanel>
  );
}

type LoadedSubmissionProps = Omit<SubmissionPanelProps, 'reference'> & {
  record: SubmissionRecord;
  reload: () => void;
};

function LoadedSubmission({ record, reload, onClose, onDone }: LoadedSubmissionProps) {
  const { notice, setNotice } = useHandled(record);
  const shownNotice = notice ? <Notice tone="warning">{notice}</Notice> : null;
  const { review } = record;
  if (review) {
    return (
      <ReviewForm
        key={record.version}
        record={record}
        review={review}
        notice={shownNotice}
        onClose={onClose}
        onDone={onDone}
        onRefused={(text) => {
          setNotice(text);
          reload();
        }}
      />
    );
  }
  return (
    <SidePanel
      recordId={record.reference}
      title={record.reference}
      subtitle={describeSubmission(record)}
      onClose={onClose}
    >
      {shownNotice}
      <ReadOnlyRecord record={record} />
    </SidePanel>
  );
}

/** Such as "Usman Raza, submitted 2 Jan". */
export function describeSubmission({ customerName, createdAt }: SubmissionRecord): string {
  return `${customerName}, submitted ${formatDay(createdAt)}`;
}

function ReadOnlyRecord({ record }: { record: SubmissionRecord }) {
  const { suggestion, confirmed, offer, revisedAmount, differentModel, history } = record;
  const details: Detail[] = [
    { label: 'Device', value: record.deviceName },
    { label: 'Customer', value: record.customerName },
    { label: 'AI confidence', value: <Confidence value={record.confidence} /> },
    { label: 'Offer', value: offer === undefined ? noOfferTexts[record.noOffer] : formatPkr(offer) },
    ...(revisedAmount === undefined
      ? []
      : [{ label: 'New price after pickup', value: formatPkr(revisedAmount) }]),
    { label: 'Status', value: <SubmissionStatusLabel status={record.status} /> },
  ];
  return (
    <>
      <DeviceFacts record={record} differentModel={differentModel} />
      <DetailList items={details} />
      {suggestion && confirmed ? (
        <section className={styles.section}>
          <h3 className={styles.title}>AI and review</h3>
          <DetailList
            items={[
              { label: 'AI suggested', value: `${suggestion.model}, ${suggestion.confidence}%` },
              { label: 'Confirmed model', value: confirmed.model },
              { label: 'Damage the AI saw', value: listDamage(suggestion.damage) },
              { label: 'Confirmed damage', value: listDamage(confirmed.damage) },
              { label: 'Reviewed by', value: confirmed.by },
            ]}
          />
        </section>
      ) : null}
      {record.reasonShown ? (
        <section className={styles.section}>
          <h3 className={styles.title}>Reason shown to the customer</h3>
          <p className={styles.quote}>{record.reasonShown}</p>
        </section>
      ) : null}
      {record.endedBecause ? (
        <section className={styles.section}>
          <h3 className={styles.title}>Why it ended</h3>
          <p className={styles.quote}>{record.endedBecause}</p>
        </section>
      ) : null}
      <section className={styles.section}>
        <h3 className={styles.title}>History</h3>
        <Timeline
          items={history.map(({ title, caption, at }) => ({
            title,
            caption,
            time: `${formatDay(at)}, ${formatTime(at)}`,
            done: true,
          }))}
        />
      </section>
    </>
  );
}

const noOfferTexts = { notSent: 'Not sent', photosAsked: 'Photos asked', declined: 'No offer' };

function listDamage(damage: readonly string[]): string {
  return damage.length > 0 ? damage.join(', ') : 'None';
}
