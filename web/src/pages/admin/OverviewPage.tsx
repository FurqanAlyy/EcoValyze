import { getOverview } from '@/api/overview';
import { addresses, getDeviceAddress, getLotAddress, getRecyclerAddress } from '@/auth/access';
import { PageLayout } from '@/components/AppLayout';
import { ButtonLink } from '@/components/Button';
import { Countdown } from '@/components/Countdown';
import { Notice } from '@/components/Notice';
import { PageHeader } from '@/components/PageHeader';
import { ProgressBar } from '@/components/ProgressBar';
import { SimpleTable } from '@/components/SimpleTable';
import { ErrorState, LoadingState } from '@/components/States';
import { StatusLabel } from '@/components/StatusLabel';
import { TextLink } from '@/components/TextLink';
import { useLivePage } from '@/hooks/useLivePage';
import type { ServerMoment } from '@/types/auction';
import type { Overview, PaymentSummary } from '@/types/overview';
import { submissionStatusLabels, type IsoDate } from '@/types/submission';
import { categoryLabels } from '@/utils/categories';
import { classNames } from '@/utils/classNames';
import { describeExpiry } from '@/utils/documentExpiry';
import { formatPkr } from '@/utils/formatPkr';
import { messages } from '@/utils/messages';
import { formatMoment, formatMomentDay, isSameDay } from '@/utils/moments';
import { formatDay, formatTime, formatWeekday } from '@/utils/pakistanTime';
import type { ServerClock } from '@/utils/serverClock';
import { getPickupTone } from '@/utils/statusTones';

import styles from './OverviewPage.module.css';

type LoadedOverview = Overview & ServerMoment & { clock: ServerClock };

export function OverviewPage() {
  const { data, isConnected, error, reload } = useLivePage(getOverview);
  if (!data) {
    return (
      <PageLayout>
        <PageHeader title="Overview" />
        {error ? <ErrorState onRetry={reload} /> : <LoadingState label="Loading the overview" />}
      </PageLayout>
    );
  }
  const { reviews, serverTime, pickups } = data;
  return (
    <PageLayout>
      <PageHeader
        title="Overview"
        description={formatMoment(serverTime)}
        actions={
          reviews.oldest ? (
            <ButtonLink to={`${reviewsAddress}&open=${reviews.oldest.reference}`}>
              Review {countOf(reviews.count, 'device')}
            </ButtonLink>
          ) : null
        }
      />
      {isConnected ? null : <Notice tone="warning">{messages.noConnection}</Notice>}
      <Attention overview={data} />
      <div className={styles.columns}>
        <section className={styles.section}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.title}>Today’s pickups</h2>
            <span className={styles.links}>
              {pickups.total > 0 ? `${pickups.collected} of ${pickups.total} collected` : null}
              <TextLink to={addresses.pickups}>View all</TextLink>
            </span>
          </div>
          {pickups.total > 0 ? <PickupsTable rows={pickups.rows} /> : <p>No pickups today.</p>}
        </section>
        <div className={styles.side}>
          <AuctionPart auction={data.auction} today={data.today} clock={data.clock} />
          <Warehouse {...data.warehouse} />
        </div>
      </div>
    </PageLayout>
  );
}

/** Every date, so an old one that still waits is never hidden. */
const reviewsAddress = `${addresses.submissions}?tab=review&date=all`;

type AttentionRow = {
  id: string;
  count: number;
  title: string;
  detail: string;
  link: string;
  to: string;
  isError?: boolean;
};

/** Only what has something to do. Every row opens the list with that filter. */
function getAttentionRows({
  overdue,
  reviews,
  recyclers,
  newDocuments,
  approvals,
  payouts,
  transfers,
  flagged,
  today,
}: LoadedOverview): AttentionRow[] {
  const rows: AttentionRow[] = [
    {
      id: 'overdue',
      count: overdue.count,
      title: overdue.count === 1 ? 'Overdue payment' : 'Overdue payments',
      detail: describePayment(overdue),
      link: 'Choose what to do',
      to: `${addresses.recyclerPayments}?tab=overdue`,
      isError: true,
    },
    {
      id: 'reviews',
      count: reviews.count,
      title: reviews.count === 1 ? 'Device for manual review' : 'Devices for manual review',
      detail: reviews.oldest ? `Oldest submitted ${formatMomentDay(reviews.oldest.at)}` : '',
      link: 'Review',
      to: reviewsAddress,
    },
    {
      id: 'recyclers',
      count: recyclers.count,
      title: recyclers.count === 1 ? 'Recycler awaiting approval' : 'Recyclers awaiting approval',
      detail: recyclers.at
        ? recyclers.count === 1
          ? `${recyclers.name}, registered ${formatDay(recyclers.at)}`
          : `Oldest registered ${formatDay(recyclers.at)}`
        : '',
      link: recyclers.count === 1 ? 'Check company' : 'Check companies',
      to: `${addresses.recyclers}?tab=pending`,
    },
    {
      id: 'newDocuments',
      count: newDocuments.count,
      title:
        newDocuments.count === 1 ? 'Recycler with a new document' : 'Recyclers with new documents',
      detail:
        newDocuments.count === 1
          ? `${newDocuments.name}, the current one stays valid until you decide`
          : 'The current ones stay valid until you decide',
      link: newDocuments.count === 1 ? 'Check document' : 'Check documents',
      to: toRecyclers(newDocuments),
    },
    {
      id: 'approvals',
      count: approvals.count,
      title: approvals.count === 1 ? 'Environmental approval ends' : 'Environmental approvals end',
      detail: `${approvals.count === 1 ? '' : 'First '}${approvals.name}, ${describeEnd(approvals.daysLeft)}`,
      link: approvals.count === 1 ? 'Open company' : 'Open companies',
      to: toRecyclers(approvals),
      isError: (approvals.daysLeft ?? 0) < 0,
    },
    {
      id: 'payouts',
      count: payouts.count,
      title: payouts.count === 1 ? 'Payout to send' : 'Payouts to send',
      detail: `${formatPkr(payouts.amount)} for ${payouts.count === 1 ? 'a device' : 'devices'} verified ${describeDays(payouts.days, today)}`,
      link: payouts.count === 1 ? 'Send payout' : 'Send payouts',
      to: addresses.payouts,
    },
    {
      id: 'transfers',
      count: transfers.count,
      title: transfers.count === 1 ? 'Bank transfer to verify' : 'Bank transfers to verify',
      detail: describePayment(transfers),
      link: transfers.count === 1 ? 'Verify transfer' : 'Verify transfers',
      to: `${addresses.recyclerPayments}?tab=verify`,
    },
    {
      id: 'flagged',
      count: flagged.count,
      title: flagged.count === 1 ? 'Device in another condition' : 'Devices in another condition',
      detail:
        flagged.count === 1
          ? `${flagged.tag}, ${flagged.deviceName}, differs from the agent’s record`
          : 'They differ from the agent’s record',
      link: 'Check',
      to:
        flagged.count === 1 && flagged.tag
          ? getDeviceAddress(flagged.tag)
          : `${addresses.inventory}?condition=differs`,
    },
  ];
  return rows.filter(({ count }) => count > 0);
}

/** One company opens directly. In the list, what has to be checked or ends first is at the top. */
function toRecyclers({ count, companyId }: { count: number; companyId?: string }): string {
  return count === 1 && companyId
    ? getRecyclerAddress(companyId)
    : `${addresses.recyclers}?tab=approved`;
}

/** Such as "expires in 16 days". */
function describeEnd(daysLeft: number | undefined): string {
  const text = describeExpiry(daysLeft) ?? '';
  return text.charAt(0).toLowerCase() + text.slice(1);
}

function Attention({ overview }: { overview: LoadedOverview }) {
  const rows = getAttentionRows(overview);
  return (
    <section className={styles.section}>
      <h2 className={styles.title}>Needs your attention</h2>
      {rows.length === 0 ? (
        <p role="status" className={styles.nothing}>
          Nothing needs your attention.
        </p>
      ) : (
        <ul className={styles.rows}>
          {rows.map(({ id, count, title, detail, link, to, isError }) => (
            <li key={id} className={classNames(styles.row, isError && styles.overdue)}>
              <span className={styles.count}>{count}</span>
              <span className={styles.name}>{title}</span>
              <span className={styles.detail}>{detail}</span>
              <TextLink to={to}>{link}</TextLink>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function PickupsTable({ rows }: { rows: Overview['pickups']['rows'] }) {
  return (
    <SimpleTable
      label="Today’s pickups"
      columns={[
        { header: 'Time', width: '14%' },
        { header: 'Area', width: '28%' },
        { header: 'Device', width: '23%' },
        { header: 'Customer', width: '16%' },
        { header: 'Status', width: '19%' },
      ]}
      rowKeys={rows.map(({ reference }) => reference)}
      rows={rows.map((row) => [
        row.timeWindow,
        row.locationMissing ? (
          <>
            {row.area}, <span className={styles.missing}>location missing</span>
          </>
        ) : (
          row.area
        ),
        row.deviceName,
        row.customerName,
        <StatusLabel
          key="status"
          label={submissionStatusLabels[row.status]}
          tone={getPickupTone(row.status)}
        />,
      ])}
    />
  );
}

type AuctionPartProps = Pick<LoadedOverview, 'auction' | 'today' | 'clock'>;

function AuctionPart({ auction, today, clock }: AuctionPartProps) {
  if (!auction) {
    return (
      <section className={styles.part}>
        <h2 className={styles.title}>Next auction</h2>
        <p className={styles.quiet}>No auction is planned.</p>
      </section>
    );
  }
  const { lot, deviceCount, category, price } = auction;
  const isLive = auction.stage === 'live';
  return (
    <section className={styles.part}>
      <div className={styles.sectionHeader}>
        <h2 className={styles.title}>{isLive ? 'Live auction' : 'Next auction'}</h2>
        <TextLink to={`${addresses.adminAuctions}?tab=${isLive ? 'live' : 'scheduled'}`}>
          {isLive && auction.liveCount > 1 ? `View all ${auction.liveCount}` : 'View'}
        </TextLink>
      </div>
      <div className={styles.auction}>
        <span>
          {lot}, {deviceCount} {categoryLabels[category].toLowerCase()}
        </span>
        <span className={styles.price}>{formatPkr(price)}</span>
        {isLive ? (
          <>
            {auction.next ? (
              <span className={styles.quiet}>
                Next price {formatPkr(auction.next.price)} in{' '}
                <Countdown clock={clock} to={auction.next.at} />
              </span>
            ) : null}
            <span className={styles.quiet}>Closes {formatTime(auction.closesAt)}</span>
          </>
        ) : (
          <span className={styles.quiet}>
            Starting price, {describeStart(auction.startsAt, today)}
          </span>
        )}
      </div>
    </section>
  );
}

function Warehouse({ lot, smartphones, lotSize }: Overview['warehouse']) {
  const missing = lotSize - smartphones;
  return (
    <section className={classNames(styles.part, styles.warehouse)}>
      <h2 className={styles.title}>Warehouse</h2>
      <div className={styles.sectionHeader}>
        <TextLink to={lot ? getLotAddress(lot) : addresses.lots}>
          Smartphones for the next lot
        </TextLink>
        <span className={styles.strong}>
          {smartphones} of {lotSize}
        </span>
      </div>
      <ProgressBar
        label={`${smartphones} of ${lotSize} smartphones`}
        value={smartphones}
        max={lotSize}
      />
      <span className={styles.quiet}>
        {missing} more {missing === 1 ? 'smartphone fills' : 'smartphones fill'} this lot.
      </span>
    </section>
  );
}

function countOf(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

/** Such as "PKR 96,000 from Indus Recovery for LOT-0011". */
function describePayment({ count, amount, companyName, lot }: PaymentSummary): string {
  return companyName && lot
    ? `${formatPkr(amount)} from ${companyName} for ${lot}`
    : `${formatPkr(amount)} for ${count} lots`;
}

/** Such as "today", "on Fri 1 Jan" or "since Thu 31 Dec". */
function describeDays(days: readonly IsoDate[], today: IsoDate): string {
  const [first] = days;
  if (!first) return '';
  if (days.length > 1) return `since ${formatWeekday(first)}`;
  return first === today ? 'today' : `on ${formatWeekday(first)}`;
}

/** Such as "Today, 11:00 am". */
function describeStart(startsAt: string, today: IsoDate): string {
  return isSameDay(startsAt, `${today}T12:00:00+05:00`)
    ? `today, ${formatTime(startsAt)}`
    : formatMoment(startsAt);
}
