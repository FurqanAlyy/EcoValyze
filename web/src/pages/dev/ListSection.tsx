import { useCallback, useState } from 'react';

import { getSample, getSamples, type AnswerMode, type Sample } from '@/api/dev/samples';
import { Button } from '@/components/Button';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { DataTable, type Column, type TableFilter } from '@/components/DataTable';
import { DetailList } from '@/components/DetailList';
import { RecordPanel } from '@/components/RecordPanel';
import { SubmissionStatusLabel } from '@/components/StatusLabel';
import { useApiData } from '@/hooks/useApiData';
import type { useListParams } from '@/hooks/useListParams';
import { formatPkr } from '@/utils/formatPkr';
import { formatDateTime, formatDay } from '@/utils/pakistanTime';

const categories = [
  { value: 'smartphone', label: 'Smartphone' },
  { value: 'laptop', label: 'Laptop' },
  { value: 'tablet', label: 'Tablet' },
];
const filters: TableFilter[] = [
  { id: 'category', label: 'Category', allLabel: 'All categories', options: categories },
];
const tabs = [
  { id: 'all', label: 'All' },
  { id: 'open', label: 'Open' },
  { id: 'closed', label: 'Closed' },
];

export const listOptions = {
  tabs: tabs.map(({ id }) => id),
  filters: { category: categories.map(({ value }) => value) },
};

const columns: Column<Sample>[] = [
  { id: 'device', header: 'Device', width: '24%', render: ({ device }) => device },
  { id: 'customer', header: 'Customer', width: '18%', render: ({ customer }) => customer },
  {
    id: 'offer',
    header: 'Offer',
    width: '13%',
    align: 'right',
    sortable: true,
    hideWhen: 'panelOpen',
    render: ({ offer }) => (offer === null ? 'Not yet' : formatPkr(offer)),
  },
  {
    id: 'status',
    header: 'Status',
    width: '23%',
    render: ({ status }) => <SubmissionStatusLabel status={status} />,
  },
  {
    id: 'date',
    header: 'Date',
    width: '10%',
    align: 'right',
    sortable: true,
    hideWhen: 'small',
    render: ({ submittedAt }) => formatDay(submittedAt),
  },
];

type ListProps = { list: ReturnType<typeof useListParams>; mode: AnswerMode };

export function SampleTable({ list, mode }: ListProps) {
  const { query } = list;
  const response = useApiData(useCallback(() => getSamples(query, mode), [query, mode]));
  return (
    <DataTable
      noun="submissions"
      columns={columns}
      getId={({ reference }) => reference}
      idColumn={{ header: 'Reference', width: '12%', sortable: true }}
      list={list}
      response={response}
      searchPlaceholder="Reference, device or customer"
      filters={filters}
      tabs={{ label: 'Progress', items: tabs }}
      emptyTitle="No submissions yet"
      emptyText="They appear here when customers send their devices."
    />
  );
}

export function SamplePanel({ recordId, list, mode }: ListProps & { recordId: string }) {
  const [isConfirming, setIsConfirming] = useState(false);
  return (
    <>
      <RecordPanel
        recordId={recordId}
        noun="submission"
        request={useCallback(() => getSample(recordId, mode), [recordId, mode])}
        onClose={list.close}
      >
        {(sample) => ({
          title: sample.reference,
          subtitle: `${sample.device}, ${sample.customer}`,
          content: (
            <>
              <div>
                <SubmissionStatusLabel status={sample.status} />
              </div>
              <DetailList
                items={[
                  { label: 'Customer', value: sample.customer },
                  { label: 'Device', value: sample.device },
                  { label: 'Submitted', value: formatDateTime(sample.submittedAt) },
                  {
                    label: 'Offer',
                    value: sample.offer === null ? 'Not yet' : formatPkr(sample.offer),
                    strong: true,
                  },
                ]}
              />
            </>
          ),
          footer: (
            <>
              <Button variant="secondary" onClick={list.close}>
                Close
              </Button>
              <Button onClick={() => setIsConfirming(true)}>Open a dialog</Button>
            </>
          ),
        })}
      </RecordPanel>
      {isConfirming ? (
        <ConfirmDialog
          title="A dialog over a panel"
          text="Escape closes only this dialog. The focus returns to the panel."
          confirmLabel="Done"
          onConfirm={() => setIsConfirming(false)}
          onClose={() => setIsConfirming(false)}
        />
      ) : null}
    </>
  );
}
