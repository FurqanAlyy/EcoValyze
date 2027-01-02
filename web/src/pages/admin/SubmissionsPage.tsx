import { useCallback, useState } from 'react';

import { getSubmissions } from '@/api/submissions';
import { PageLayout } from '@/components/AppLayout';
import { Button } from '@/components/Button';
import { DataTable, type Column } from '@/components/DataTable';
import { Notice } from '@/components/Notice';
import { PageHeader } from '@/components/PageHeader';
import { SubmissionStatusLabel } from '@/components/StatusLabel';
import { useReloadOnReturn } from '@/hooks/useConnection';
import { useListParams } from '@/hooks/useListParams';
import { useLiveData } from '@/hooks/useLiveData';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { panelBesideWidth } from '@/theme/breakpoints';
import type { SubmissionRow } from '@/types/adminSubmission';
import { submissionStatusLabels, type SubmissionStatus } from '@/types/submission';
import { formatPkr } from '@/utils/formatPkr';
import { formatDay } from '@/utils/pakistanTime';

import { Confidence } from './Confidence';
import { SubmissionPanel } from './SubmissionPanel';
import styles from './SubmissionsPage.module.css';

const statusOptions = (Object.keys(submissionStatusLabels) as SubmissionStatus[]).map((value) => ({
  value,
  label: submissionStatusLabels[value],
}));
const dateOptions = [
  { value: 'week', label: 'Last 7 days' },
  { value: 'today', label: 'Today' },
  { value: 'all', label: 'All dates' },
];
const tabs = [
  { id: 'all', label: 'All' },
  { id: 'review', label: 'Waiting for review' },
];
const listOptions = {
  tabs: tabs.map(({ id }) => id),
  filters: {
    status: statusOptions.map(({ value }) => value),
    date: dateOptions.map(({ value }) => value),
  },
};

export function SubmissionsPage() {
  const list = useListParams(listOptions);
  const { query, openId } = list;
  const response = useLiveData(useCallback(() => getSubmissions(query), [query]));
  const { lastResult, reload } = response;
  const data = lastResult?.ok ? lastResult.data : undefined;
  useReloadOnReturn(reload);
  const [note, setNote] = useState<string>();
  const isWide = useMediaQuery(`(min-width: ${panelBesideWidth}px)`);
  const isBeside = openId !== null && isWide;
  const nextReview = openId === null ? data?.nextReview : undefined;

  function open(reference: string) {
    setNote(undefined);
    list.open(reference);
  }
  return (
    <PageLayout
      panel={
        openId === null ? null : (
          <SubmissionPanel
            key={openId}
            reference={openId}
            onClose={list.close}
            onDone={(text) => {
              setNote(text);
              list.close();
            }}
          />
        )
      }
    >
      <PageHeader
        title="Submissions"
        description={
          data
            ? `${data.submissionCount} ${data.submissionCount === 1 ? 'submission' : 'submissions'}, ${data.reviewCount} waiting for review`
            : undefined
        }
        actions={
          nextReview ? <Button onClick={() => open(nextReview)}>Review next device</Button> : null
        }
      />
      {note ? <Notice tone="success">{note}</Notice> : null}
      <DataTable<SubmissionRow>
        noun="submissions"
        idColumn={{ header: 'Reference', width: isBeside ? '16%' : '10%', smallWidth: '11.5%' }}
        columns={isBeside ? panelColumns : columns}
        getId={({ reference }) => reference}
        list={{ ...list, open }}
        response={response}
        searchPlaceholder="Reference, device or customer"
        filters={[
          { id: 'status', label: 'Status', allLabel: 'All statuses', options: statusOptions },
          { id: 'date', label: 'Date', allLabel: 'Last 30 days', options: dateOptions },
        ]}
        tabs={{ label: 'Submissions', items: tabs }}
        emptyTitle="There are no submissions yet"
        noMatch={
          <p className={styles.noMatch}>
            {query.tab === 'review' && !query.search && !query.filters.status
              ? 'No device is waiting for review.'
              : 'No submissions match. Clear the search or choose another filter.'}
          </p>
        }
      />
    </PageLayout>
  );
}

const noOfferTexts = { notSent: 'Not sent', photosAsked: 'Photos asked', declined: 'No offer' };

const columns: Column<SubmissionRow>[] = [
  {
    id: 'photo',
    header: 'Photo',
    width: '6%', smallWidth: '8%',
    render: ({ photo }) => <img src={photo} alt="" className={styles.photo} />,
  },
  { id: 'device', header: 'Device', width: '19%', smallWidth: '22%', render: ({ deviceName }) => deviceName },
  { id: 'customer', header: 'Customer', width: '15%', smallWidth: '17%', render: ({ customerName }) => customerName },
  {
    id: 'confidence',
    header: 'AI confidence',
    width: '12%',
    hideWhen: 'small',
    render: ({ confidence }) => <Confidence value={confidence} />,
  },
  {
    id: 'offer',
    header: 'Offer',
    width: '13%', smallWidth: '13.5%',
    align: 'right',
    hideWhen: 'panelOpen',
    render: ({ offer, noOffer }) =>
      offer === undefined ? (
        <span className={styles.quiet}>{noOfferTexts[noOffer]}</span>
      ) : (
        formatPkr(offer)
      ),
  },
  {
    id: 'status',
    header: 'Status',
    width: '17%', smallWidth: '21%',
    hideWhen: 'panelOpen',
    render: ({ status }) => <SubmissionStatusLabel status={status} />,
  },
  {
    id: 'date',
    header: 'Date',
    width: '8%', smallWidth: '7%',
    align: 'right',
    hideWhen: 'panelOpen',
    render: ({ createdAt }) => formatDay(createdAt),
  },
];

/** As in the designs. `hideWhen: 'small'` would hide the confidence beside the panel too. */
const panelWidths: Record<string, string> = {
  photo: '9%',
  device: '28%',
  customer: '22%',
  confidence: '25%',
};
const panelColumns = columns
  .filter(({ id }) => panelWidths[id])
  .map((column) => ({ ...column, hideWhen: undefined, width: panelWidths[column.id] ?? '' }));
