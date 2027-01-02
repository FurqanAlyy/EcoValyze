import { useId, useState } from 'react';

import { acceptPrice, type AcceptError } from '@/api/auctions';
import { Button } from '@/components/Button';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Countdown } from '@/components/Countdown';
import { TextLink } from '@/components/TextLink';
import { useRequest } from '@/hooks/useRequest';
import type { AuctionDetails, AuctionState } from '@/types/auction';
import type { Pkr } from '@/types/submission';
import { blockMessages } from '@/utils/blockMessages';
import { describeLot } from '@/utils/categories';
import { formatPkr } from '@/utils/formatPkr';
import { messages } from '@/utils/messages';
import type { ServerClock } from '@/utils/serverClock';

import { AuctionChart } from './AuctionChart';
import styles from './AuctionPage.module.css';

const errorMessages: Record<AcceptError, string> = {
  notFound: 'This lot was not found.',
  notStarted: 'This auction has not started yet.',
  closed: 'This auction has closed. Nothing was accepted.',
  stopped: 'EcoValyze stopped this auction. Nothing was accepted.',
  sold: 'Another company accepted first. Nothing was accepted.',
  pending: blockMessages.pending.text,
  rejected: blockMessages.rejected.text,
  approvalExpired: blockMessages.approvalExpired.text,
  paymentOverdue: blockMessages.paymentOverdue.text,
  notAllowed: messages.tryAgain,
  network:
    'The connection was lost, so we do not know if your price was accepted. Try again. You cannot buy this lot twice.',
};

type LiveStateProps = {
  auction: AuctionDetails;
  state: Extract<AuctionState, { status: 'live' }>;
  clock: ServerClock;
  isConnected: boolean;
  reload: () => void;
};

export function LiveState({ auction, state, clock, isConnected, reload }: LiveStateProps) {
  const { deviceCount, weightKg, startingPrice, buyer } = auction;
  const { price, next } = state;
  const reasonId = useId();
  /** The price when the dialog was opened. */
  const [askedPrice, setAskedPrice] = useState<Pkr>();
  const block = buyer.blockedBy && blockMessages[buyer.blockedBy];
  return (
    <>
      <div className={styles.state}>
        <div className={styles.group}>
          <span className={styles.quiet}>Current price</span>
          <span className={styles.price}>{formatPkr(price)}</span>
          <span className={styles.quiet}>
            {formatPkr(price / deviceCount)} a device, {formatPkr(price / weightKg)} a kg
          </span>
        </div>
        <div className={styles.group}>
          {next ? (
            <span>
              Next price {formatPkr(next.price)}
              {isConnected ? (
                <>
                  {' in '}
                  <span className={styles.countdown}>
                    <Countdown clock={clock} to={next.at} />
                  </span>
                </>
              ) : null}
            </span>
          ) : (
            <span>No more drops before it closes</span>
          )}
          <span className={styles.quiet}>Started at {formatPkr(startingPrice)}</span>
        </div>
        <Button
          fullWidth
          aria-disabled={!isConnected || block !== undefined}
          aria-describedby={block ? reasonId : undefined}
          onClick={() => setAskedPrice(price)}
        >
          Accept {formatPkr(price)}
        </Button>
        {block ? (
          <p id={reasonId}>
            {block.text}{' '}
            <TextLink to={block.to} look="accent">
              {block.link}
            </TextLink>
          </p>
        ) : null}
      </div>
      <AuctionChart auction={auction} steps={state.steps} next={next} clock={clock} />
      {askedPrice === undefined ? null : (
        <AcceptDialog
          auction={auction}
          price={price}
          askedPrice={askedPrice}
          isConnected={isConnected}
          reload={reload}
          onClose={() => setAskedPrice(undefined)}
        />
      )}
    </>
  );
}

type AcceptDialogProps = {
  auction: AuctionDetails;
  price: Pkr;
  askedPrice: Pkr;
  isConnected: boolean;
  reload: () => void;
  onClose: () => void;
};

/** It leaves with `LiveState`, so it closes when the lot is sold, stopped or closed. */
function AcceptDialog({
  auction,
  price,
  askedPrice,
  isConnected,
  reload,
  onClose,
}: AcceptDialogProps) {
  const { id, lot, buyer } = auction;
  const { loading, run } = useRequest();
  const [error, setError] = useState<string>();
  const hasDropped = price !== askedPrice;
  const droppedTitle = `The price dropped to ${formatPkr(price)}`;

  function accept() {
    setError(undefined);
    void run(
      // Only this auction, and the price on this button. If it dropped meanwhile, nothing is accepted.
      () => acceptPrice(id, price),
      (result) => {
        if (!result.ok) setError(errorMessages[result.error]);
        // Loads the new price, or the result.
        reload();
      },
    );
  }

  return (
    <ConfirmDialog
      title={hasDropped ? droppedTitle : 'Accept this price?'}
      text={
        hasDropped
          ? 'It dropped while you were confirming. Confirm again to accept the new, lower price.'
          : 'The auction ends and the lot is yours. You cannot undo this.'
      }
      details={[
        { label: 'Amount', value: formatPkr(price), strong: true },
        ...(hasDropped ? [{ label: 'Price before', value: formatPkr(askedPrice) }] : []),
        { label: 'Recipient', value: 'EcoValyze' },
        { label: 'Reference', value: lot },
        { label: 'Buyer', value: buyer.companyName },
        ...(hasDropped ? [] : [{ label: 'Lot', value: describeLot(auction) }]),
      ]}
      confirmLabel={`Accept ${formatPkr(price)}`}
      error={isConnected ? error : 'The connection is lost. Wait until you are connected again.'}
      loading={loading}
      confirmDisabled={!isConnected}
      onConfirm={accept}
      onClose={onClose}
    >
      <p role="status" className="visually-hidden">
        {hasDropped ? droppedTitle : ''}
      </p>
    </ConfirmDialog>
  );
}
