import { useCallback } from 'react';

import { getPurchases } from '@/api/purchases';
import { getInvoiceAddress } from '@/auth/access';
import { PageLayout } from '@/components/AppLayout';
import { ButtonLink } from '@/components/Button';
import { DataTable, type Column } from '@/components/DataTable';
import { PageHeader } from '@/components/PageHeader';
import { panelBesideWidth } from '@/theme/breakpoints';
import { StatusLabel } from '@/components/StatusLabel';
import { useReloadOnReturn } from '@/hooks/useConnection';
import { useListParams } from '@/hooks/useListParams';
import { useLiveData } from '@/hooks/useLiveData';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useReloadAt } from '@/hooks/useServerTime';
import { invoiceStatusLabels } from '@/types/invoice';
import { handoverLabels, type PurchaseRow } from '@/types/purchase';
import { categoryLabels, formatWeight } from '@/utils/categories';
import { formatPkr } from '@/utils/formatPkr';
import { formatDay } from '@/utils/pakistanTime';
import { withClock } from '@/utils/serverClock';
import { handoverTones, invoiceStatusTones } from '@/utils/statusTones';

import { PurchaseRecord } from './PurchaseRecord';
import styles from './PurchasesPage.module.css';

const paymentOptions = (['due', 'verifying', 'paid', 'failed', 'overdue', 'cancelled'] as const).map(
  (value) => ({ value, label: invoiceStatusLabels[value] }),
);
const handoverOptions = (['afterPayment', 'ready', 'collected', 'recycled'] as const).map(
  (value) => ({ value, label: handoverLabels[value] }),
);
const listOptions = {
  filters: {
    payment: paymentOptions.map(({ value }) => value),
    handover: handoverOptions.map(({ value }) => value),
  },
};

export function PurchasesPage() {
  const list = useListParams(listOptions);
  const { query, openId } = list;
  const response = useLiveData(useCallback(() => withClock(getPurchases(query)), [query]));
  const { lastResult, reload } = response;
  const data = lastResult?.ok ? lastResult.data : undefined;
  useReloadOnReturn(reload);
  useReloadAt(data?.clock, data?.nextChangeAt, reload);

  const isWide = useMediaQuery(`(min-width: ${panelBesideWidth}px)`);
  const isBeside = openId !== null && isWide;
  const nextPayment = openId === null ? data?.nextPayment : undefined;
  return (
    <PageLayout
      panel={
        openId === null ? null : <PurchaseRecord key={openId} reference={openId} onClose={list.close} />
      }
    >
      <PageHeader
        title="Purchases"
        description={data ? describe(data.lotCount, data.dueCount) : undefined}
        actions={
          nextPayment ? (
            <ButtonLink to={getInvoiceAddress(nextPayment.invoiceId)}>
              Pay {formatPkr(nextPayment.amount)}
            </ButtonLink>
          ) : null
        }
      />
      <DataTable<PurchaseRow>
        noun="purchases"
        leadingColumn={{
          id: 'photo',
          header: 'Photo',
          width: isBeside ? '11%' : '6.5%',
          render: ({ photo }) => <img src={photo} alt="" className={styles.photo} />,
        }}
        idColumn={{ header: 'Lot', width: isBeside ? '18%' : '10%' }}
        columns={isBeside ? panelColumns : columns}
        getId={({ reference }) => reference}
        list={list}
        response={response}
        searchPlaceholder="Lot number"
        filters={[
          {
            id: 'payment',
            label: 'Payment',
            allLabel: 'All payments',
            options: paymentOptions,
          },
          {
            id: 'handover',
            label: 'Handover',
            allLabel: 'All handovers',
            options: handoverOptions,
          },
        ]}
        emptyTitle="You have not bought a lot yet"
        emptyText="Lots that you win in an auction appear here."
      />
    </PageLayout>
  );
}

/** Such as "6 lots, 1 payment due". */
function describe(lots: number, due: number): string {
  const count = `${lots} ${lots === 1 ? 'lot' : 'lots'}`;
  return due > 0 ? `${count}, ${due} ${due === 1 ? 'payment' : 'payments'} due` : count;
}

const columns: Column<PurchaseRow>[] = [
  {
    id: 'category',
    header: 'Category',
    width: '13%',
    hideWhen: 'panelOpen',
    render: ({ category }) => categoryLabels[category],
  },
  {
    id: 'devices',
    header: 'Devices',
    width: '9%',
    align: 'right',
    hideWhen: 'small',
    render: ({ deviceCount }) => deviceCount,
  },
  {
    id: 'weight',
    header: 'Weight',
    width: '10%',
    align: 'right',
    hideWhen: 'small',
    render: ({ weightKg }) => formatWeight(weightKg),
  },
  {
    id: 'price',
    header: 'Price',
    width: '13%',
    align: 'right',
    render: ({ price }) => formatPkr(price),
  },
  {
    id: 'payment',
    header: 'Payment',
    width: '17%',
    render: ({ payment }) => (
      <StatusLabel label={invoiceStatusLabels[payment]} tone={invoiceStatusTones[payment]} />
    ),
  },
  {
    id: 'handover',
    header: 'Handover',
    width: '14.5%',
    render: ({ handover }) => (
      <StatusLabel label={handoverLabels[handover]} tone={handoverTones[handover]} />
    ),
  },
  {
    id: 'bought',
    header: 'Bought',
    width: '7%',
    align: 'right',
    hideWhen: 'panelOpen',
    render: ({ boughtAt }) => formatDay(boughtAt),
  },
];

/** Beside the panel the same columns are left as in the designs, with more room. */
const panelWidths: Record<string, string> = { price: '21%', payment: '27%', handover: '23%' };
const panelColumns = columns.map((column) => ({
  ...column,
  width: panelWidths[column.id] ?? column.width,
}));
