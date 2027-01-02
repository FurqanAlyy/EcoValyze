import { useCallback, useState } from 'react';
import { useParams, useSearchParams } from 'react-router';

import { getAdminAuction, getAuctionForm } from '@/api/adminAuctions';
import { addresses } from '@/auth/access';
import { PageLayout } from '@/components/AppLayout';
import { ButtonLink } from '@/components/Button';
import { PageHeader } from '@/components/PageHeader';
import { EmptyState, ErrorState, LoadingState } from '@/components/States';
import { useHandled } from '@/hooks/useHandled';
import { useLivePage } from '@/hooks/useLivePage';
import { usePageNote } from '@/hooks/usePageNote';
import type { AdminAuction } from '@/types/adminAuction';
import { messages } from '@/utils/messages';
import type { ServerClock } from '@/utils/serverClock';

import { AuctionForm } from './AuctionForm';
import { AuctionMonitor } from './AuctionMonitor';
import { toValues, type AuctionValues } from './auctionTexts';

/** As in the design. Everything can be changed before it is saved. The fields are in page order. */
const getFirstValues = (lot: string, day: string): AuctionValues => ({
  lot,
  startingPrice: '100,000',
  minimum: '70,000',
  drop: '2,000',
  interval: '5',
  day,
  startsAt: '11:00',
  closesAt: '12:30',
});

export function NewAuctionPage() {
  const [params] = useSearchParams();
  const wanted = params.get('lot') ?? '';
  const { data, error, reload } = useLivePage(getAuctionForm);
  const [notice, setNotice] = useState<string>();
  if (!data || data.lots.length === 0) {
    return (
      <PageLayout>
        <PageHeader title="Create auction" />
        {data ? (
          <EmptyState
            title="No lot can be auctioned"
            text="A lot must be sealed, and not be in another auction."
            action={
              <ButtonLink variant="secondary" to={addresses.lots}>
                Go to bulk lots
              </ButtonLink>
            }
          />
        ) : error ? (
          <ErrorState onRetry={reload} />
        ) : (
          <LoadingState label="Loading the lots" />
        )}
      </PageLayout>
    );
  }
  const { lots, days, clock } = data;
  const isThere = lots.some(({ lot }) => lot === wanted);
  return (
    <AuctionForm
      title="Create auction"
      lots={lots}
      days={days}
      initialValues={getFirstValues(isThere ? wanted : '', days[0] ?? '')}
      clock={clock}
      notice={
        notice ??
        (wanted && !isThere
          ? `${wanted} cannot be auctioned now. It is not sealed, or it is in another auction.`
          : undefined)
      }
      onRefused={(text) => {
        setNotice(text);
        reload();
      }}
    />
  );
}

/** A draft and a scheduled auction can be changed. Every other one is only shown. */
export function AuctionPage() {
  const { id = '' } = useParams();
  return <LoadedAuctionPage key={id} id={id} />;
}

function LoadedAuctionPage({ id }: { id: string }) {
  const { data, isConnected, error, reload } = useLivePage(
    useCallback(() => getAdminAuction(id), [id]),
  );
  if (!data) {
    return (
      <PageLayout>
        <PageHeader title="Auction" />
        {error === 'notFound' ? (
          <EmptyState
            title="This auction was not found"
            text={`There is no auction ${id}. The link may be wrong.`}
            action={
              <ButtonLink variant="secondary" to={addresses.adminAuctions}>
                Go to auctions
              </ButtonLink>
            }
          />
        ) : error ? (
          <ErrorState onRetry={reload} />
        ) : (
          <LoadingState label="Loading the auction" />
        )}
      </PageLayout>
    );
  }
  return (
    <AuctionContent auction={data} clock={data.clock} isConnected={isConnected} reload={reload} />
  );
}

type AuctionContentProps = {
  auction: AdminAuction;
  clock: ServerClock;
  isConnected: boolean;
  reload: () => void;
};

function AuctionContent({ auction, clock, isConnected, reload }: AuctionContentProps) {
  const { id, version, status, lot, plan, days, isSealOpen } = auction;
  const savedNote = usePageNote();
  const { notice, setNotice } = useHandled(auction);
  const [firstStatus] = useState(status);
  if (status !== 'draft' && status !== 'scheduled') {
    return (
      <AuctionMonitor
        auction={auction}
        clock={clock}
        isConnected={isConnected}
        reload={reload}
        startNotice={
          firstStatus === 'scheduled' && status === 'live'
            ? 'The auction has started, so nothing can be changed any more.'
            : undefined
        }
      />
    );
  }
  return (
    <AuctionForm
      // With another version, nothing that was typed for the old one can be sent.
      key={version}
      title={status === 'draft' ? `Draft, ${lot}` : `Scheduled, ${lot}`}
      lots={[auction]}
      days={days}
      initialValues={toValues(lot, plan, days)}
      clock={clock}
      existing={{ id, version, isScheduled: status === 'scheduled' }}
      savedNote={savedNote}
      notice={
        isConnected
          ? (notice ??
            (isSealOpen ? 'The seal of this lot is open. Weigh and seal it again first.' : undefined))
          : messages.noConnection
      }
      onRefused={(text) => {
        setNotice(text);
        reload();
      }}
    />
  );
}
