import { useCallback, useEffect, useRef } from 'react';
import { useParams } from 'react-router';

import { getAuction } from '@/api/auctions';
import { addresses } from '@/auth/access';
import { PageLayout } from '@/components/AppLayout';
import { ButtonLink } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { PageHeader } from '@/components/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '@/components/States';
import { useLivePage } from '@/hooks/useLivePage';
import { useServerTime } from '@/hooks/useServerTime';
import type { AuctionDetails } from '@/types/auction';
import { describeLot } from '@/utils/categories';
import { formatPkr } from '@/utils/formatPkr';
import { formatMoment, isSameDay } from '@/utils/moments';
import { formatTime } from '@/utils/pakistanTime';
import type { ServerClock } from '@/utils/serverClock';

import styles from './AuctionPage.module.css';
import { EndedState, getEndTitle } from './EndedState';
import { LiveState } from './LiveState';
import { LotDetails } from './LotDetails';

export type LoadedAuction = AuctionDetails & { clock: ServerClock };

export function AuctionPage() {
  const { lot = '' } = useParams();
  return <Auction key={lot} lot={lot} />;
}

function Auction({ lot }: { lot: string }) {
  const {
    data: auction,
    error,
    isConnected,
    reload,
  } = useLivePage(useCallback(() => getAuction(lot), [lot]));

  if (error === 'notFound') {
    return (
      <PageLayout>
        <PageHeader title={lot} />
        <EmptyState
          title="This lot was not found"
          text="The link may be wrong, or the lot was removed."
          action={<ButtonLink to={addresses.auctions}>See all auctions</ButtonLink>}
        />
      </PageLayout>
    );
  }
  if (!auction) {
    return (
      <PageLayout>
        <PageHeader title={lot} />
        {error ? <ErrorState onRetry={reload} /> : <LoadingState label="Loading this auction" />}
      </PageLayout>
    );
  }
  return <AuctionContent auction={auction} isConnected={isConnected} reload={reload} />;
}

type AuctionContentProps = { auction: LoadedAuction; isConnected: boolean; reload: () => void };

function AuctionContent({ auction, isConnected, reload }: AuctionContentProps) {
  const { state, clock } = auction;
  const heading = useRef<HTMLDivElement>(null);
  const wasLive = useRef(state.status === 'live');
  const isLive = state.status === 'live';

  // The Accept button or its dialog is gone, so the keyboard goes on from the result.
  useEffect(() => {
    if (wasLive.current && !isLive) heading.current?.focus();
    wasLive.current = isLive;
  }, [isLive]);

  return (
    <PageLayout>
      <PageHeader
        title={auction.lot}
        description={describeLot(auction)}
        actions={
          <span className={styles.closing}>
            <ClosingTime auction={auction} />
          </span>
        }
      />
      {/* Screen readers hear a new price and the result here, and never the countdown. */}
      <p role="status" className="visually-hidden">
        {state.status === 'live'
          ? `Current price ${formatPkr(state.price)}`
          : getEndTitle(state, auction.lot)}
      </p>
      {isConnected ? null : (
        <Notice tone="warning" title="Connection lost.">
          {isLive
            ? 'The price may have changed. You can accept it when you are connected again.'
            : 'This page may not be up to date.'}
        </Notice>
      )}
      <div className={styles.top}>
        {state.status === 'live' ? (
          <LiveState
            auction={auction}
            state={state}
            clock={clock}
            isConnected={isConnected}
            reload={reload}
          />
        ) : (
          <EndedState auction={auction} state={state} headingRef={heading} />
        )}
      </div>
      <LotDetails auction={auction} />
    </PageLayout>
  );
}

function ClosingTime({ auction }: { auction: LoadedAuction }) {
  const { state, clock, closesAt, startsAt, serverTime } = auction;
  const now = useServerTime(clock, 1000);
  if (state.status === 'upcoming') return `Starts ${formatMoment(startsAt)}`;
  if (state.status !== 'live') {
    const isToday = isSameDay(state.endedAt, serverTime);
    return `Ended ${isToday ? formatTime(state.endedAt) : formatMoment(state.endedAt)}`;
  }
  const minutes = Math.max(0, Math.floor((new Date(closesAt).getTime() - now) / 60_000));
  return `Closes ${formatTime(closesAt)}, in ${minutes === 0 ? 'less than 1' : minutes} min`;
}
