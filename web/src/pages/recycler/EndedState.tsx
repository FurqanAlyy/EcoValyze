import type { Ref, ReactNode } from 'react';

import { addresses, getCardAddress, getTransferAddress } from '@/auth/access';
import { ButtonLink } from '@/components/Button';
import { DetailList } from '@/components/DetailList';
import { Notice } from '@/components/Notice';
import { StatusLabel } from '@/components/StatusLabel';
import type { AuctionState, LotPayment } from '@/types/auction';
import type { Pkr } from '@/types/submission';
import { classNames } from '@/utils/classNames';
import { formatPkr } from '@/utils/formatPkr';
import { formatDeadline, formatMoment } from '@/utils/moments';
import { formatTime } from '@/utils/pakistanTime';

import { AuctionChart } from './AuctionChart';
import type { LoadedAuction } from './AuctionPage';
import styles from './AuctionPage.module.css';

type Ended = Exclude<AuctionState, { status: 'live' }>;

/** Also read out by screen readers when the auction ends. */
export const endTitles: Partial<Record<AuctionState['status'], (lot: string) => string>> = {
  upcoming: () => 'This auction has not started yet',
  won: () => 'You won this lot',
  lost: () => 'Another company accepted first',
  notSold: (lot) => `${lot} was not sold`,
  stopped: (lot) => `${lot} was not sold`,
};

type EndedStateProps = {
  auction: LoadedAuction;
  state: Ended;
  headingRef: Ref<HTMLDivElement>;
};

/** The auction is over, or has not started. */
export function EndedState({ auction, state, headingRef }: EndedStateProps) {
  const { lot, startingPrice, startsAt, clock } = auction;

  const frame = (label: ReactNode, content: ReactNode) => (
    <div className={styles.state}>
      <div ref={headingRef} tabIndex={-1} className={styles.heading}>
        {label}
        <h2 className={styles.title}>{endTitles[state.status]?.(lot)}</h2>
      </div>
      {content}
    </div>
  );
  const otherAuctions = (
    <ButtonLink to={addresses.auctions} fullWidth>
      See other auctions
    </ButtonLink>
  );
  const ended = <StatusLabel label="Auction ended" tone="neutral" icon="alert" />;

  if (state.status === 'won') {
    return (
      <>
        {frame(
          <StatusLabel
            label={`Accepted at ${formatTime(state.endedAt)}`}
            tone="success"
            icon="check"
          />,
          <>
            <Price label="Your price" price={state.price} />
            <p>{paymentTexts[state.payment.status]}</p>
          </>,
        )}
        {state.payment.status === 'due' || state.payment.status === 'overdue' ? (
          <Payment lot={lot} price={state.price} payment={state.payment} />
        ) : null}
      </>
    );
  }
  if (state.status === 'lost') {
    return (
      <>
        {frame(
          ended,
          <>
            <p>
              {lot} was accepted at {formatPkr(state.price)} at {formatTime(state.endedAt)}. You
              have not been charged and nothing is owed.
            </p>
            {otherAuctions}
          </>,
        )}
        <AuctionChart
          auction={auction}
          steps={state.steps}
          clock={clock}
          endedAt={state.endedAt}
        />
      </>
    );
  }
  if (state.status === 'upcoming') {
    return frame(
      null,
      <>
        <Price label="Starting price" price={startingPrice} />
        <p>It starts {formatMoment(startsAt)}. This page shows the live price from then on.</p>
        {otherAuctions}
      </>,
    );
  }
  if (state.status === 'stopped') {
    return frame(
      <StatusLabel label="Auction stopped" tone="neutral" icon="alert" />,
      <>
        <p>{state.reason}</p>
        <p>
          EcoValyze stopped this auction at {formatTime(state.endedAt)}. You have not been charged
          and nothing is owed.
        </p>
        {otherAuctions}
      </>,
    );
  }
  return frame(
    ended,
    <>
      <p>
        No company accepted a price before it closed at {formatTime(state.endedAt)}. Nothing is
        owed.
      </p>
      {otherAuctions}
    </>,
  );
}

const paymentTexts: Record<LotPayment['status'], string> = {
  due: 'We release the lot for collection once your transfer is verified.',
  overdue: 'Pay now to keep this lot.',
  verifying: 'We are checking your payment. We release the lot for collection after that.',
  paid: 'Your payment is verified.',
};

function Price({ label, price }: { label: string; price: Pkr }) {
  return (
    <div className={styles.group}>
      <span className={styles.quiet}>{label}</span>
      <span className={styles.price}>{formatPkr(price)}</span>
    </div>
  );
}

type PaymentProps = { lot: string; price: Pkr; payment: LotPayment };

function Payment({ lot, price, payment }: PaymentProps) {
  const payBy = formatDeadline(payment.payBy);
  return (
    <section className={classNames(styles.section, styles.payment)}>
      <h2 className={styles.sectionTitle}>Pay by bank transfer</h2>
      {payment.status === 'overdue' ? (
        <Notice tone="error" title="Overdue.">
          Payment was due {payBy} and has not arrived.
        </Notice>
      ) : null}
      <DetailList
        items={[
          { label: 'Amount', value: formatPkr(price), strong: true },
          { label: 'Pay to', value: payment.payTo },
          { label: 'IBAN', value: payment.iban },
          { label: 'Payment reference', value: payment.reference, strong: true },
          { label: 'Pay by', value: payBy },
        ]}
      />
      <div className={styles.buttons}>
        <ButtonLink to={getTransferAddress(lot)}>Upload transfer receipt</ButtonLink>
        <ButtonLink to={getCardAddress(lot)} variant="secondary">
          Pay by card instead
        </ButtonLink>
      </div>
    </section>
  );
}
