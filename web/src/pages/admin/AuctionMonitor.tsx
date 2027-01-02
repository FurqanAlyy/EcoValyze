import { useState, type ReactNode } from 'react';

import { stopAuction } from '@/api/adminAuctions';
import { getLotAddress, getNewAuctionAddress, getPaymentAddress } from '@/auth/access';
import { PageLayout } from '@/components/AppLayout';
import { Button, ButtonLink } from '@/components/Button';
import { Countdown } from '@/components/Countdown';
import { DetailList, type Detail } from '@/components/DetailList';
import { Notice } from '@/components/Notice';
import { PageHeader } from '@/components/PageHeader';
import { PriceStepChart } from '@/components/PriceStepChart';
import { ReasonDialog } from '@/components/ReasonDialog';
import { SimpleTable } from '@/components/SimpleTable';
import { StatusLabel } from '@/components/StatusLabel';
import { TextLink } from '@/components/TextLink';
import { useRequest } from '@/hooks/useRequest';
import { useServerTime } from '@/hooks/useServerTime';
import type { AdminAuction } from '@/types/adminAuction';
import { invoiceStatusLabels } from '@/types/invoice';
import { describeLot } from '@/utils/categories';
import { formatPkr } from '@/utils/formatPkr';
import { describeHandled, messages } from '@/utils/messages';
import { formatMoment, isSameDay } from '@/utils/moments';
import { formatTime } from '@/utils/pakistanTime';
import type { ServerClock } from '@/utils/serverClock';

import { ActionHistory } from './ActionHistory';
import styles from './AuctionPage.module.css';
import { describeDrop, toIso } from './auctionTexts';

type AuctionMonitorProps = {
  auction: AdminAuction;
  clock: ServerClock;
  isConnected: boolean;
  reload: () => void;
  /** Such as that it started while it was being changed. */
  startNotice?: string;
};

export function AuctionMonitor({
  auction,
  clock,
  isConnected,
  reload,
  startNotice,
}: AuctionMonitorProps) {
  const { id, lot, status, plan, endedAt, sale, course } = auction;
  const isLive = status === 'live';
  const [isAsking, setIsAsking] = useState(false);
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState(startNotice);
  const request = useRequest();
  // It ended while the dialog was open. Only a stop that was sent can still say that it worked.
  if (isAsking && !isLive && !request.loading) {
    setIsAsking(false);
    setNotice(describeEnd(auction));
  }

  function stop(reason: string) {
    setError(undefined);
    void request.run(
      () => stopAuction(id, { reason }),
      (answer) => {
        if (!answer.ok && answer.error === 'network') return setError(messages.noConnection);
        setIsAsking(false);
        setNotice(
          answer.ok
            ? undefined
            : answer.error === 'sold'
              ? describeSoldFirst(answer.companyName, answer.price)
              : answer.error === 'handled'
                ? describeHandled(answer.by)
                : answer.error === 'closed'
                  ? closedFirst
                  : messages.tryAgain,
        );
        reload();
      },
    );
  }

  const started = formatTime(toIso(plan.startsAt));
  const today = isSameDay(toIso(plan.startsAt), toIso(clock.serverTime));
  const since = isLive
    ? `live since ${today ? started : formatMoment(toIso(plan.startsAt))}`
    : endedAt
      ? `${auction.stopped ? 'stopped' : sale ? 'sold' : 'closed'} ${
          isSameDay(endedAt, toIso(clock.serverTime))
            ? `at ${formatTime(endedAt)}`
            : formatMoment(endedAt)
        }`
      : 'cancelled before it started';
  return (
    <PageLayout>
      <PageHeader
        title={lot}
        description={`${describeLot(auction)}, ${since}`}
        actions={
          isLive ? (
            <Button
              variant="danger"
              aria-disabled={!isConnected}
              onClick={() => {
                setError(undefined);
                setNotice(undefined);
                setIsAsking(true);
              }}
            >
              Stop auction
            </Button>
          ) : auction.canAuctionAgain ? (
            <ButtonLink to={getNewAuctionAddress(lot)}>Create new auction</ButtonLink>
          ) : null
        }
      />
      {isConnected ? null : <Notice tone="warning">{messages.noConnection}</Notice>}
      {notice ? <Notice tone="warning">{notice}</Notice> : null}
      <div className={styles.top}>
        <div className={styles.facts}>
          <State auction={auction} clock={clock} isConnected={isConnected} />
          <DetailList items={getFacts(auction, clock)} />
          <p className={styles.caption}>Only admins see the minimum price.</p>
        </div>
        {course ? (
          <section className={styles.lot}>
            <h2 className={styles.title}>Price over time</h2>
            <Chart auction={auction} course={course} clock={clock} />
          </section>
        ) : null}
      </div>
      <div className={styles.bottom}>
        {course ? <Drops auction={auction} course={course} /> : null}
        <ActionHistory items={auction.history} />
      </div>
      {isAsking && course ? (
        <ReasonDialog
          title="Stop this auction?"
          text={`Write why. Recyclers watching ${lot} will see this reason.`}
          placeholder="For example, the lot weight needs checking"
          confirm={{
            title: `Stop ${lot} now?`,
            text: 'No company can accept it after this. You cannot undo this.',
            details: [
              { label: 'Reference', value: lot },
              { label: 'Current price', value: formatPkr(course.price) },
              { label: 'Lot', value: describeLot(auction) },
              { label: 'Lot goes back to', value: 'Bulk lots' },
            ],
            label: 'Stop auction',
          }}
          error={error}
          loading={request.loading}
          onConfirm={stop}
          onClose={() => setIsAsking(false)}
        />
      ) : null}
    </PageLayout>
  );
}

const closedFirst = 'The auction closed before you stopped it. Nobody accepted a price.';
const describeSoldFirst = (companyName: string, price: number) =>
  `${companyName} accepted ${formatPkr(price)} first, so the auction was not stopped. The lot is sold.`;

function describeEnd({ sale, stopped, lastAction }: AdminAuction): string | undefined {
  if (sale) return describeSoldFirst(sale.companyName, sale.price);
  if (!stopped) return closedFirst;
  return lastAction?.isMe ? undefined : describeHandled(stopped.by);
}

type StateProps = { auction: AdminAuction; clock: ServerClock; isConnected: boolean };

/** The price while it is live, and then what happened. */
function State({ auction, clock, isConnected }: StateProps) {
  const { lot, status, course, sale, stopped, canAuctionAgain } = auction;
  if (status === 'live' && course) {
    const { price, next } = course;
    return (
      <div>
        <span className={styles.quiet}>Current price</span>
        <strong aria-live="polite" className={styles.price}>
          {formatPkr(price)}
        </strong>
        <span className={styles.quiet}>
          {next ? (
            <>
              Next price {formatPkr(next.price)}
              {isConnected ? (
                <>
                  {' in '}
                  <Countdown clock={clock} to={next.at} />
                </>
              ) : null}
            </>
          ) : price === auction.plan.minimum ? (
            'At the minimum price'
          ) : (
            'No more drops before it closes'
          )}
        </span>
      </div>
    );
  }
  const back = canAuctionAgain ? 'The lot is back in Bulk lots and ready for a new auction.' : '';
  if (sale) {
    const isCancelled = status === 'saleCancelled';
    return (
      <div role="status" className={styles.state}>
        <div>
          <StatusLabel
            label={isCancelled ? 'Sale cancelled' : 'Sold'}
            tone={isCancelled ? 'warning' : 'success'}
            icon={isCancelled ? 'alert' : 'check'}
          />
          <h2 className={styles.headline}>{formatPkr(sale.price)}</h2>
        </div>
        <p>
          {isCancelled
            ? `${sale.companyName} accepted this price, and did not pay.`
            : `${sale.companyName} accepted this price first.`}{' '}
          <TextLink to={getPaymentAddress(sale.invoiceId)}>Open payment</TextLink>
        </p>
        {back ? <p className={styles.quiet}>{back}</p> : null}
      </div>
    );
  }
  const isCancelled = status === 'cancelled';
  return (
    <div role="status" className={styles.state}>
      <div>
        <StatusLabel
          label={isCancelled ? 'Cancelled' : stopped ? 'Auction stopped' : 'Auction closed'}
          tone={isCancelled ? 'neutral' : stopped ? 'error' : 'warning'}
          icon={isCancelled ? undefined : 'alert'}
        />
        <h2 className={styles.headline}>
          {isCancelled ? 'This auction did not start' : `${lot} was not sold`}
        </h2>
      </div>
      {isCancelled ? null : (
        <p>{stopped ? stopped.reason : 'Nobody accepted a price before it closed.'}</p>
      )}
      <p className={styles.quiet}>
        {isCancelled && auction.cancelledBy ? `Cancelled by ${auction.cancelledBy}. ` : ''}
        {stopped ? `Stopped by ${stopped.by}. ` : ''}
        {back || <TextLink to={getLotAddress(lot)}>Open {lot}</TextLink>}
      </p>
    </div>
  );
}

function getFacts(auction: AdminAuction, clock: ServerClock): Detail[] {
  const { status, plan, course, stopped, sale, paid, unpaid, endedAt } = auction;
  const isLive = status === 'live';
  return [
    { label: 'Minimum price', value: formatPkr(plan.minimum), strong: true },
    ...(course
      ? [{ label: 'Price drops so far', value: `${course.drops} of ${course.possibleDrops}` }]
      : []),
    ...(isLive
      ? [
          {
            label: 'Time left',
            value: <TimeLeft clock={clock} to={plan.closesAt} />,
            strong: true,
          },
        ]
      : []),
    ...(course && !isLive && !sale
      ? [{ label: stopped ? 'Price when stopped' : 'Last price', value: formatPkr(course.price) }]
      : []),
    ...(sale && endedAt ? [{ label: 'Sold', value: formatMoment(endedAt) }] : []),
    ...(sale ? [{ label: 'Payment', value: invoiceStatusLabels[sale.payment] }] : []),
    { label: 'Starting price', value: formatPkr(plan.startingPrice) },
    { label: 'Price drop', value: describeDrop(plan) },
    ...(course ? [] : [{ label: 'Was to start', value: formatMoment(toIso(plan.startsAt)) }]),
    { label: isLive ? 'Closes' : 'Was to close', value: formatTime(toIso(plan.closesAt)) },
    { label: 'Paid to customers', value: formatPkr(paid) },
    ...(unpaid > 0 ? [{ label: 'Still to pay customers', value: formatPkr(unpaid) }] : []),
  ];
}

const minute = 60_000;

function TimeLeft({ clock, to }: { clock: ServerClock; to: number }) {
  const left = Math.max(0, Math.ceil((to - useServerTime(clock)) / minute));
  return `${left} min`;
}

type CourseProps = { auction: AdminAuction; course: NonNullable<AdminAuction['course']> };

function Chart({ auction, course, clock }: CourseProps & { clock: ServerClock }) {
  const { plan, endedAt, paid, unpaid } = auction;
  const now = useServerTime(clock, 15_000);
  return (
    <PriceStepChart
      steps={course.steps}
      endsAt={toIso(plan.closesAt)}
      now={endedAt ?? toIso(now)}
      ended={endedAt !== undefined}
      adminLines={{ minimum: plan.minimum, paidToCustomers: paid + unpaid }}
    />
  );
}

function Drops({ auction, course }: CourseProps) {
  const { status, stopped, sale } = auction;
  const last = course.drops;
  const lastNote =
    status === 'live'
      ? 'Current price'
      : stopped
        ? 'Price when stopped'
        : sale
          ? `Accepted by ${sale.companyName}`
          : 'Last price';
  return (
    <section className={styles.lot}>
      <h2 className={styles.title}>Price drops so far</h2>
      <SimpleTable
        label="Price drops so far"
        rowHeight={44}
        columns={[
          { header: 'Time', width: '20%' },
          { header: 'Price', width: '25%', align: 'right' },
          { header: 'Note', width: '55%', spaced: true },
        ]}
        rows={course.steps
          .slice(0, last + 1)
          .map(({ price, at }, index): [string, ...ReactNode[]] => [
            formatTime(at),
            index === last ? <strong key="price">{formatPkr(price)}</strong> : formatPkr(price),
            <span key="note" className={styles.quiet}>
              {index === last ? lastNote : index === 0 ? 'Starting price' : ''}
            </span>,
          ])
          .reverse()}
      />
    </section>
  );
}
