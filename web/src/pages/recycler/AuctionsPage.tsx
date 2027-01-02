import { useCallback } from 'react';
import { Link } from 'react-router';

import { getAuctions } from '@/api/auctions';
import { getAuctionAddress } from '@/auth/access';
import { PageLayout } from '@/components/AppLayout';
import { Button } from '@/components/Button';
import { Countdown } from '@/components/Countdown';
import { DataTable, type Column } from '@/components/DataTable';
import { PageHeader } from '@/components/PageHeader';
import { EmptyState } from '@/components/States';
import { useReloadOnReturn } from '@/hooks/useConnection';
import { useListParams } from '@/hooks/useListParams';
import { useLiveData } from '@/hooks/useLiveData';
import { useReloadAt } from '@/hooks/useServerTime';
import type { AuctionResult, AuctionRow, AuctionStage } from '@/types/auction';
import { categoryLabels, categoryOptions, formatWeight } from '@/utils/categories';
import { formatPkr } from '@/utils/formatPkr';
import { formatTime } from '@/utils/pakistanTime';
import { formatMomentDay, formatMoment } from '@/utils/moments';
import { withClock, type ServerClock } from '@/utils/serverClock';

import styles from './AuctionsPage.module.css';
import { VerificationNotice } from './VerificationNotice';

const stages: { id: AuctionStage; label: string }[] = [
  { id: 'live', label: 'Live' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'closed', label: 'Closed' },
];
const listOptions = {
  tabs: stages.map(({ id }) => id),
  filters: { category: categoryOptions.map(({ value }) => value) },
};
const resultLabels: Record<AuctionResult, string> = {
  boughtByYou: 'Bought by you',
  saleCancelled: 'Sale cancelled',
  otherCompany: 'Another company',
  notSold: 'Not sold',
};

type Row<Stage extends AuctionStage> = Extract<AuctionRow, { stage: Stage }>;

export function AuctionsPage() {
  const list = useListParams(listOptions);
  const { query } = list;
  const response = useLiveData(useCallback(() => withClock(getAuctions(query)), [query]));
  const { lastResult, reload } = response;
  const data = lastResult?.ok ? lastResult.data : undefined;
  useReloadOnReturn(reload);
  useReloadAt(data?.clock, data?.nextChangeAt, reload);

  // While another tab loads, the old rows stay with their own columns.
  const stage = data?.rows[0]?.stage ?? (query.tab as AuctionStage);
  const category = query.filters.category as keyof typeof categoryLabels | undefined;
  const what = category && !query.search ? categoryLabels[category].toLowerCase() : 'lots';
  return (
    <PageLayout>
      <PageHeader title="Auctions" description="Prices drop until a company accepts." />
      <VerificationNotice />
      <DataTable<AuctionRow>
        noun="auctions"
        leadingColumn={photoColumn}
        idColumn={{ header: 'Lot', width: '12%' }}
        columns={[...lotColumns, ...getColumns(stage, data?.clock)]}
        getId={({ lot }) => lot}
        renderId={({ lot, stage: rowStage }) =>
          rowStage === 'live' ? (
            <Link to={getAuctionAddress(lot)} aria-label={`Open ${lot}`} className={styles.link}>
              {lot}
            </Link>
          ) : (
            lot
          )
        }
        list={list}
        response={response}
        searchPlaceholder="Lot number"
        filters={[
          {
            id: 'category',
            label: 'Category',
            allLabel: 'All categories',
            options: categoryOptions,
          },
        ]}
        tabs={{ label: 'Auction stage', items: stages }}
        emptyTitle="No live auctions for lots"
        emptyText="Look under a different tab."
        noMatch={
          <EmptyState
            icon="lots"
            title={query.search ? `No ${query.tab} lots match` : `No ${query.tab} auctions for ${what}`}
            text="Choose another category, or look under a different tab."
            action={
              <Button variant="secondary" onClick={list.clear}>
                Show all categories
              </Button>
            }
          />
        }
      />
    </PageLayout>
  );
}

const photoColumn: Column<AuctionRow> = {
  id: 'photo',
  header: 'Photo',
  width: '7%',
  render: ({ photo }) => <img src={photo} alt="" className={styles.photo} />,
};

const lotColumns: Column<AuctionRow>[] = [
  {
    id: 'category',
    header: 'Category',
    width: '17%',
    render: ({ category }) => categoryLabels[category],
  },
  {
    id: 'devices',
    header: 'Devices',
    width: '9%',
    align: 'right',
    render: ({ deviceCount }) => deviceCount,
  },
  {
    id: 'weight',
    header: 'Weight',
    width: '11%',
    align: 'right',
    hideWhen: 'small',
    render: ({ weightKg }) => formatWeight(weightKg),
  },
];

function getColumns(stage: AuctionStage, clock: ServerClock | undefined): Column<AuctionRow>[] {
  if (stage === 'live') {
    return [
      forStage('live', {
        id: 'price',
        header: 'Current price',
        width: '16%',
        align: 'right',
        render: ({ price }) => <span className={styles.price}>{formatPkr(price)}</span>,
      }),
      forStage('live', {
        id: 'next',
        header: 'Next price in',
        width: '14%',
        align: 'right',
        render: ({ nextPriceAt }) =>
          nextPriceAt && clock ? (
            <Countdown clock={clock} to={nextPriceAt} />
          ) : (
            <span className={styles.quiet}>No more drops</span>
          ),
      }),
      forStage('live', {
        id: 'closes',
        header: 'Closes',
        width: '14%',
        align: 'right',
        render: ({ closesAt }) => formatTime(closesAt),
      }),
    ];
  }
  if (stage === 'upcoming') {
    return [
      forStage('upcoming', {
        id: 'price',
        header: 'Starting price',
        width: '16%',
        align: 'right',
        render: ({ startingPrice }) => (
          <span className={styles.price}>{formatPkr(startingPrice)}</span>
        ),
      }),
      forStage('upcoming', {
        id: 'starts',
        header: 'Starts',
        width: '28%',
        render: ({ startsAt }) => formatMoment(startsAt),
      }),
    ];
  }
  return [
    forStage('closed', {
      id: 'price',
      header: 'Final price',
      width: '14%',
      align: 'right',
      render: ({ finalPrice }) =>
        finalPrice === undefined ? (
          <span className={styles.quiet}>No sale</span>
        ) : (
          formatPkr(finalPrice)
        ),
    }),
    forStage('closed', {
      id: 'result',
      header: 'Result',
      width: '20%',
      render: ({ result }) => (
        <span className={result === 'boughtByYou' ? styles.mine : undefined}>
          {resultLabels[result]}
        </span>
      ),
    }),
    forStage('closed', {
      id: 'closed',
      header: 'Closed',
      width: '12%',
      align: 'right',
      render: ({ closedAt }) => formatMomentDay(closedAt),
    }),
  ];
}

/** A column for the rows of one stage. */
function forStage<Stage extends AuctionStage>(
  stage: Stage,
  column: Column<Row<Stage>>,
): Column<AuctionRow> {
  const isRow = (row: AuctionRow): row is Row<Stage> => row.stage === stage;
  return { ...column, render: (row) => (isRow(row) ? column.render(row) : null) };
}
