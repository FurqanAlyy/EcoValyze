import { useCallback, useState, type ReactNode } from 'react';

import { getPaymentRecord, getRecyclerPayments } from '@/api/recyclerPayments';
import { PageLayout } from '@/components/AppLayout';
import { Button } from '@/components/Button';
import { DataTable, type Column } from '@/components/DataTable';
import { PageHeader } from '@/components/PageHeader';
import { RecordPanel } from '@/components/RecordPanel';
import { StatusLabel } from '@/components/StatusLabel';
import { useReloadOnReturn } from '@/hooks/useConnection';
import { useListParams } from '@/hooks/useListParams';
import { useLiveData } from '@/hooks/useLiveData';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useReloadAt } from '@/hooks/useServerTime';
import { panelBesideWidth } from '@/theme/breakpoints';
import { invoiceStatusLabels } from '@/types/invoice';
import {
  releaseLabels,
  type PaymentRecord,
  type PaymentRow,
  type PaymentsRow,
  type PaymentsSummary,
  type TransferRecord,
  type TransferRow,
} from '@/types/recyclerPayment';
import { formatPkr } from '@/utils/formatPkr';
import { formatDay, toIsoDate } from '@/utils/pakistanTime';
import { withClock } from '@/utils/serverClock';
import { releaseTones } from '@/utils/statusTones';

import { PaymentPanel } from './PaymentPanel';
import { paymentTones } from './paymentTexts';
import styles from './RecyclerPaymentsPage.module.css';
import { AddTransferPanel, TransferPanel } from './TransferPanel';

const tabs = [
  { id: 'all', label: 'All' },
  { id: 'verify', label: 'To verify' },
  { id: 'due', label: 'Payment due' },
  { id: 'overdue', label: 'Overdue' },
  { id: 'release', label: 'To release' },
  { id: 'collected', label: 'Collected' },
  { id: 'transfers', label: 'Unmatched transfers' },
];
/** Only there when something is in them. */
const hiddenWhenEmpty = ['due', 'overdue'];
const listOptions = { tabs: tabs.map(({ id }) => id) };

export function RecyclerPaymentsPage() {
  const list = useListParams(listOptions);
  const { query, openId } = list;
  const response = useLiveData(useCallback(() => withClock(getRecyclerPayments(query)), [query]));
  const { lastResult, reload } = response;
  const data = lastResult?.ok ? lastResult.data : undefined;
  useReloadOnReturn(reload);
  useReloadAt(data?.clock, data?.nextChangeAt, reload);
  const [added, setAdded] = useState<string>();
  const isWide = useMediaQuery(`(min-width: ${panelBesideWidth}px)`);
  const isBeside = openId !== null && isWide;
  // The rows of the tab before stay until the new ones are there, with their own columns.
  const isTransfers = (data?.rows[0]?.kind ?? (query.tab === 'transfers' ? 'transfer' : '')) === 'transfer';
  return (
    <PageLayout
      panel={
        openId === null ? null : openId === 'new' ? (
          data ? (
            <AddTransferPanel
              today={toIsoDate(new Date(data.serverTime))}
              onClose={list.close}
              onDone={(id) => {
                setAdded(id);
                list.open(id);
              }}
            />
          ) : null
        ) : (
          <OpenRecord
            key={openId}
            id={openId}
            note={added === openId ? `${openId} is added. Match it to an invoice.` : undefined}
            onClose={list.close}
            onOpen={list.open}
          />
        )
      }
    >
      <PageHeader
        title="Recycler payments"
        description={data && describe(data)}
        actions={
          <Button variant="secondary" onClick={() => list.open('new')}>
            Add bank transfer
          </Button>
        }
      />
      <DataTable<PaymentsRow>
        noun={isTransfers ? 'transfers' : 'payments'}
        idColumn={{
          header: isTransfers ? 'Transfer' : 'Lot',
          width: isBeside ? '16%' : '11%',
          smallWidth: '11%',
        }}
        getId={({ id }) => id}
        getName={(row) => (row.kind === 'invoice' ? row.lot : row.id)}
        columns={
          isTransfers
            ? isBeside
              ? besideTransferColumns
              : transferColumns
            : isBeside
              ? besideColumns
              : paymentColumns
        }
        list={list}
        response={response}
        searchPlaceholder={isTransfers ? 'Sender, reference or number' : 'Lot, company or invoice'}
        tabs={{
          label: 'Payment stage',
          items: tabs.filter(
            ({ id }) =>
              !hiddenWhenEmpty.includes(id) || id === query.tab || (data?.tabCounts?.[id] ?? 0) > 0,
          ),
        }}
        emptyTitle={isTransfers ? 'No unmatched transfers' : 'No payments yet'}
        emptyText={
          isTransfers
            ? 'Money that belongs to no invoice appears here.'
            : 'A payment appears here when a recycler accepts a price.'
        }
      />
    </PageLayout>
  );
}

function describe({ overdueCount, verifyCount, readyCount, refundCount }: PaymentsSummary): string {
  const count = (amount: number, one: string, more: string) =>
    amount > 0 ? [`${amount} ${amount === 1 ? one : more}`] : [];
  const parts = [
    count(overdueCount, 'overdue payment', 'overdue payments'),
    count(verifyCount, 'transfer to verify', 'transfers to verify'),
    count(readyCount, 'lot ready to release', 'lots ready to release'),
    count(refundCount, 'transfer needs a refund', 'transfers need a refund'),
  ].flat();
  return parts.join(', ') || 'Nothing is waiting';
}

type OpenRecordProps = {
  id: string;
  note?: string;
  onClose: () => void;
  onOpen: (id: string) => void;
};

function OpenRecord({ id, note, onClose, onOpen }: OpenRecordProps) {
  return (
    <RecordPanel<PaymentRecord | TransferRecord>
      recordId={id}
      request={useCallback(() => getPaymentRecord(id), [id])}
      noun="payment"
      onClose={onClose}
    >
      {(record, reload) => {
        const shared = { reload, onClose, onOpen };
        return record.kind === 'invoice' ? (
          <PaymentPanel payment={record} {...shared} />
        ) : (
          <TransferPanel transfer={record} note={note} {...shared} />
        );
      }}
    </RecordPanel>
  );
}

type Look = Omit<Column<PaymentsRow>, 'render'>;
const forPayment = (look: Look, render: (row: PaymentRow) => ReactNode): Column<PaymentsRow> => ({
  ...look,
  render: (row) => (row.kind === 'invoice' ? render(row) : null),
});
const forTransfer = (look: Look, render: (row: TransferRow) => ReactNode): Column<PaymentsRow> => ({
  ...look,
  render: (row) => (row.kind === 'transfer' ? render(row) : null),
});

const renderAmount = ({ amount }: { amount: number }) => (
  <span className={styles.amount}>{formatPkr(amount)}</span>
);
const renderStatus = ({ status }: PaymentRow) => (
  <StatusLabel label={invoiceStatusLabels[status]} tone={paymentTones[status]} />
);

const paymentColumns: Column<PaymentsRow>[] = [
  forPayment(
    { id: 'company', header: 'Company', width: '22%', smallWidth: '25%' },
    ({ companyName }) => companyName,
  ),
  forPayment({ id: 'invoice', header: 'Invoice', width: '11%', hideWhen: 'small' }, ({ id }) => id),
  forPayment(
    { id: 'amount', header: 'Amount', width: '13%', smallWidth: '16%', align: 'right' },
    renderAmount,
  ),
  forPayment({ id: 'payment', header: 'Payment', width: '18%', smallWidth: '25%' }, renderStatus),
  forPayment(
    { id: 'release', header: 'Lot release', width: '17%', smallWidth: '23%' },
    ({ release }) => <StatusLabel label={releaseLabels[release]} tone={releaseTones[release]} />,
  ),
  forPayment({ id: 'sold', header: 'Sold', width: '8%', hideWhen: 'small' }, ({ soldAt }) =>
    formatDay(soldAt),
  ),
];
const besideColumns: Column<PaymentsRow>[] = [
  forPayment({ id: 'company', header: 'Company', width: '33%' }, ({ companyName }) => companyName),
  forPayment({ id: 'amount', header: 'Amount', width: '20%', align: 'right' }, renderAmount),
  forPayment({ id: 'payment', header: 'Payment', width: '31%' }, renderStatus),
];

const renderTransferStatus = ({ needsRefund }: TransferRow) => (
  <StatusLabel label={needsRefund ? 'Needs a refund' : 'Unmatched'} tone="warning" />
);
const transferColumns: Column<PaymentsRow>[] = [
  forTransfer(
    { id: 'sender', header: 'Sender', width: '22%', smallWidth: '24%' },
    ({ sender }) => sender,
  ),
  forTransfer(
    { id: 'reference', header: 'Reference', width: '16%', smallWidth: '16%' },
    ({ reference }) => reference,
  ),
  forTransfer(
    { id: 'number', header: 'Bank transaction', width: '16%', hideWhen: 'small' },
    ({ bankNumber }) => bankNumber,
  ),
  forTransfer(
    { id: 'amount', header: 'Amount', width: '12%', smallWidth: '15%', align: 'right' },
    renderAmount,
  ),
  forTransfer(
    { id: 'received', header: 'Received', width: '9%', smallWidth: '12%' },
    ({ receivedOn }) => formatDay(receivedOn),
  ),
  forTransfer(
    { id: 'status', header: 'Status', width: '14%', smallWidth: '21%' },
    renderTransferStatus,
  ),
];
const besideTransferColumns: Column<PaymentsRow>[] = [
  forTransfer({ id: 'sender', header: 'Sender', width: '33%' }, ({ sender }) => sender),
  forTransfer({ id: 'amount', header: 'Amount', width: '20%', align: 'right' }, renderAmount),
  forTransfer({ id: 'status', header: 'Status', width: '31%' }, renderTransferStatus),
];
