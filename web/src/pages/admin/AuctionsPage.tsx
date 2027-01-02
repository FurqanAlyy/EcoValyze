import { useCallback } from 'react';
import { Link } from 'react-router';

import { getAdminAuctions } from '@/api/adminAuctions';
import { addresses, getAdminAuctionAddress } from '@/auth/access';
import { PageLayout } from '@/components/AppLayout';
import { ButtonLink } from '@/components/Button';
import { Countdown } from '@/components/Countdown';
import { DataTable, type Column } from '@/components/DataTable';
import { Notice } from '@/components/Notice';
import { PageHeader } from '@/components/PageHeader';
import { StatusLabel } from '@/components/StatusLabel';
import { useReloadOnReturn } from '@/hooks/useConnection';
import { useListParams } from '@/hooks/useListParams';
import { useLiveData } from '@/hooks/useLiveData';
import { usePageNote } from '@/hooks/usePageNote';
import { useReloadAt } from '@/hooks/useServerTime';
import { adminAuctionStatusLabels, type AdminAuctionRow } from '@/types/adminAuction';
import { categoryLabels } from '@/utils/categories';
import { formatPkr } from '@/utils/formatPkr';
import { formatMoment, formatMomentDay } from '@/utils/moments';
import { formatDay } from '@/utils/pakistanTime';
import { withClock, type ServerClock } from '@/utils/serverClock';
import { adminAuctionTones } from '@/utils/statusTones';

import styles from './AuctionsPage.module.css';

const tabs = [
  { id: 'all', label: 'All' },
  { id: 'draft', label: 'Draft' },
  { id: 'scheduled', label: 'Scheduled' },
  { id: 'live', label: 'Live' },
  { id: 'sold', label: 'Sold' },
  { id: 'unsold', label: 'Unsold' },
];
const listOptions = { tabs: tabs.map(({ id }) => id) };

export function AuctionsPage() {
  const list = useListParams(listOptions);
  const { query } = list;
  const response = useLiveData(useCallback(() => withClock(getAdminAuctions(query)), [query]));
  const { lastResult, reload } = response;
  const data = lastResult?.ok ? lastResult.data : undefined;
  useReloadOnReturn(reload);
  useReloadAt(data?.clock, data?.nextChangeAt, reload);
  const note = usePageNote();
  return (
    <PageLayout>
      <PageHeader
        title="Auctions"
        description={data ? `${data.liveCount} live now, ${data.scheduledCount} scheduled` : undefined}
        actions={<ButtonLink to={addresses.newAuction}>Create auction</ButtonLink>}
      />
      {note ? <Notice tone="success">{note}</Notice> : null}
      <DataTable<AdminAuctionRow>
        noun="auctions"
        idColumn={{ header: 'Lot', width: '8%', smallWidth: '11%' }}
        renderId={({ id, lot, status }) => (
          <Link
            to={getAdminAuctionAddress(id)}
            aria-label={`Open ${lot}, ${adminAuctionStatusLabels[status].toLowerCase()}`}
            className={styles.link}
          >
            {lot}
          </Link>
        )}
        columns={getColumns(data?.clock)}
        getId={({ id }) => id}
        list={list}
        response={response}
        searchPlaceholder="Lot number"
        tabs={{ label: 'Auction status', items: tabs }}
        emptyTitle="There are no auctions yet"
        emptyText="Create one from a sealed lot."
      />
    </PageLayout>
  );
}

function getColumns(clock: ServerClock | undefined): Column<AdminAuctionRow>[] {
  return [
    {
      id: 'category',
      header: 'Category',
      width: '10%',
      smallWidth: '17%',
      render: ({ category }) => categoryLabels[category],
    },
    {
      id: 'devices',
      header: 'Devices',
      width: '7%',
      align: 'right',
      hideWhen: 'small',
      render: ({ deviceCount }) => deviceCount,
    },
    {
      id: 'paid',
      header: 'Paid to customers',
      width: '12%',
      align: 'right',
      hideWhen: 'small',
      render: ({ paid }) => formatPkr(paid),
    },
    {
      id: 'start',
      header: 'Starting price',
      width: '10%',
      align: 'right',
      hideWhen: 'small',
      render: ({ startingPrice }) => formatPkr(startingPrice),
    },
    {
      id: 'minimum',
      header: 'Minimum',
      width: '10%',
      smallWidth: '15%',
      align: 'right',
      render: ({ minimum }) => formatPkr(minimum),
    },
    {
      id: 'price',
      header: 'Price',
      width: '10%',
      smallWidth: '15%',
      align: 'right',
      render: ({ price, status }) =>
        price === undefined ? (
          <span className={styles.quiet}>{status === 'unsold' ? 'No sale' : 'Not started'}</span>
        ) : (
          <span className={styles.price}>{formatPkr(price)}</span>
        ),
    },
    {
      id: 'status',
      header: 'Status',
      width: '11%',
      smallWidth: '17%',
      render: ({ status }) => (
        <StatusLabel label={adminAuctionStatusLabels[status]} tone={adminAuctionTones[status]} />
      ),
    },
    {
      id: 'details',
      header: 'Details',
      width: '22%',
      smallWidth: '25%',
      render: (row) => (
        <span className={styles.details}>
          <Details row={row} clock={clock} />
        </span>
      ),
    },
  ];
}

function Details({ row, clock }: { row: AdminAuctionRow; clock: ServerClock | undefined }) {
  const { status, startsAt, endedAt = startsAt, nextPriceAt, buyerName, wasStopped } = row;
  if (status === 'draft') return 'Not scheduled';
  if (status === 'scheduled') return formatMoment(startsAt);
  if (status === 'live') {
    if (nextPriceAt && clock) {
      return (
        <>
          Next price in <Countdown clock={clock} to={nextPriceAt} />
        </>
      );
    }
    return row.isAtMinimum ? 'At the minimum' : 'No more drops';
  }
  if (buyerName) return `${buyerName}, ${formatDay(endedAt)}`;
  const word = status === 'cancelled' ? 'Cancelled' : wasStopped ? 'Stopped' : 'Closed';
  return `${word} ${formatMomentDay(endedAt)}`;
}
