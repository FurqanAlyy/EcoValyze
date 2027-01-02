import { useCallback, useState } from 'react';

import { getPayouts } from '@/api/payouts';
import { PageLayout } from '@/components/AppLayout';
import { DataTable, type Column } from '@/components/DataTable';
import { Notice } from '@/components/Notice';
import { PageHeader } from '@/components/PageHeader';
import { useReloadOnReturn } from '@/hooks/useConnection';
import { useListParams } from '@/hooks/useListParams';
import { useLiveData } from '@/hooks/useLiveData';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { panelBesideWidth } from '@/theme/breakpoints';
import type { PayoutRow } from '@/types/payout';
import { formatPkr } from '@/utils/formatPkr';
import { formatDay } from '@/utils/pakistanTime';

import { describeVerified, maskAccount } from './payoutTexts';
import { PayoutPanel } from './PayoutPanel';
import styles from './PayoutsPage.module.css';

const tabs = [
  { id: 'ready', label: 'Ready to pay' },
  { id: 'paid', label: 'Paid' },
];
const listOptions = { tabs: tabs.map(({ id }) => id) };

export function PayoutsPage() {
  const list = useListParams(listOptions);
  const { query, openId } = list;
  const response = useLiveData(useCallback(() => getPayouts(query), [query]));
  const { lastResult, reload } = response;
  const data = lastResult?.ok ? lastResult.data : undefined;
  useReloadOnReturn(reload);
  const [note, setNote] = useState<string>();
  const isWide = useMediaQuery(`(min-width: ${panelBesideWidth}px)`);
  const isBeside = openId !== null && isWide;
  const isPaid = query.tab === 'paid';
  const columns = isBeside ? panelColumns : isPaid ? paidColumns : readyColumns;
  return (
    <PageLayout
      panel={
        openId === null ? null : (
          <PayoutPanel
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
        title="Payouts"
        description={
          data
            ? data.readyCount > 0
              ? `${data.readyCount} ready to pay, ${formatPkr(data.readyAmount)}`
              : 'No payouts waiting'
            : undefined
        }
      />
      {note ? <Notice tone="success">{note}</Notice> : null}
      <DataTable<PayoutRow>
        noun="payouts"
        idColumn={{ header: 'Reference', width: isBeside ? '19%' : '11%', smallWidth: '13%' }}
        columns={columns}
        getId={({ reference }) => reference}
        list={{
          ...list,
          open: (reference) => {
            setNote(undefined);
            list.open(reference);
          },
        }}
        response={response}
        tabs={{ label: 'Payouts', items: tabs }}
        emptyTitle="Nothing to pay"
        emptyText="Devices appear here once an agent verifies them."
        noMatch={<p className={styles.noMatch}>Nothing was paid yet.</p>}
      />
    </PageLayout>
  );
}

const customer: Omit<Column<PayoutRow>, 'width'> = {
  id: 'customer',
  header: 'Customer',
  render: ({ customerName }) => customerName,
};
const device: Omit<Column<PayoutRow>, 'width'> = {
  id: 'device',
  header: 'Device',
  render: ({ deviceName }) => deviceName,
};
const account: Omit<Column<PayoutRow>, 'width'> = {
  id: 'account',
  header: 'Account',
  render: ({ bankName, last4 }) => `${bankName} ${maskAccount(last4)}`,
};
const amount: Omit<Column<PayoutRow>, 'width'> = {
  id: 'amount',
  header: 'Amount',
  align: 'right',
  render: (row) => <span className={styles.amount}>{formatPkr(row.amount)}</span>,
};

const readyColumns: Column<PayoutRow>[] = [
  { ...customer, width: '17%', smallWidth: '19%' },
  { ...device, width: '21%', hideWhen: 'small' },
  { ...account, width: '23%', smallWidth: '29%' },
  {
    id: 'verified',
    header: 'Verified',
    width: '16%',
    smallWidth: '24%',
    render: describeVerified,
  },
  { ...amount, width: '12%', smallWidth: '15%' },
];
const paidColumns: Column<PayoutRow>[] = [
  { ...customer, width: '14%', smallWidth: '18%' },
  { ...device, width: '17%', hideWhen: 'small' },
  { ...account, width: '20%', smallWidth: '28%' },
  {
    id: 'transfer',
    header: 'Transfer reference',
    width: '15%',
    smallWidth: '18%',
    render: ({ paid }) => paid?.transferReference,
  },
  {
    id: 'paid',
    header: 'Paid',
    width: '8%',
    smallWidth: '10%',
    render: ({ paid }) => (paid ? formatDay(paid.at) : null),
  },
  { id: 'by', header: 'Paid by', width: '11%', hideWhen: 'small', render: ({ paid }) => paid?.by },
  { ...amount, width: '10%', smallWidth: '13%' },
];
const panelColumns: Column<PayoutRow>[] = [
  { ...customer, width: '27%' },
  { ...device, width: '33%' },
  { ...amount, width: '21%' },
];
