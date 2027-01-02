import type { Ref, ReactNode } from 'react';

import { addresses, getInvoiceAddress } from '@/auth/access';
import { ButtonLink } from '@/components/Button';
import { DetailList } from '@/components/DetailList';
import { Notice } from '@/components/Notice';
import { StatusLabel } from '@/components/StatusLabel';
import type { AuctionState, LotPayment } from '@/types/auction';
import { isPayable } from '@/types/invoice';
import type { Pkr } from '@/types/submission';
import { classNames } from '@/utils/classNames';
import { formatPkr } from '@/utils/formatPkr';
import { formatDeadline, formatMoment } from '@/utils/moments';
import { formatTime } from '@/utils/pakistanTime';

import { AuctionChart } from './AuctionChart';
import type { LoadedAuction } from './AuctionPage';
import styles from './AuctionPage.module.css';

type Ended = Exclude<AuctionState, { status: 'live' }>;

const endTitles: Partial<Record<AuctionState['status'], (lot: string) => string>> = {
  upcoming: () => 'This auction has not started yet',
  won: () => 'You won this lot',
  lost: () => 'Another company accepted first',
  notSold: (lot) => `${lot} was not sold`,
  stopped: (lot) => `${lot} was not sold`,
};

/** Also read out by screen readers when the auction ends. */
export function getEndTitle(state: AuctionState, lot: string): string | undefined {
  return state.status === 'won' && state.payment.status === 'cancelled'
    ? 'You no longer have this lot'
    : endTitles[state.status]?.(lot);
}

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
        <h2 className={styles.title}>{getEndTitle(state, lot)}</h2>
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

  if (state.status === 'won' && state.payment.status === 'cancelled') {
    return frame(
      <StatusLabel label="Sale cancelled" tone="error" icon="alert" />,
      <>
        <p>
          {formatPkr(state.price)} did not arrive by the deadline, so EcoValyze cancelled the sale.
          You owe nothing for {lot}.
        </p>
        {otherAuctions}
      </>,
    );
  }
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
            {isPayable(state.payment.status) ? null : (
              <ButtonLink
                to={getInvoiceAddress(state.payment.invoiceId)}
                variant="secondary"
                fullWidth
              >
                See the invoice
              </ButtonLink>
            )}
          </>,
        )}
        {isPayable(state.payment.status) ? (
          <Payment price={state.price} payment={state.payment} />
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

const paymentTexts: Partial<Record<LotPayment['status'], string>> = {
  due: 'We release the lot for collection once your transfer is verified.',
  overdue: 'Pay now to keep this lot.',
  failed: 'The card payment did not go through. You have not been charged.',
  refused: 'We could not accept your transfer. Open the payment to see why.',
  confirming: 'The card provider has not confirmed your payment yet.',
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

type PaymentProps = { price: Pkr; payment: LotPayment };

function Payment({ price, payment }: PaymentProps) {
  const invoice = getInvoiceAddress(payment.invoiceId);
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
        <ButtonLink to={`${invoice}?pay=bank`}>Upload transfer receipt</ButtonLink>
        <ButtonLink to={`${invoice}?pay=card`} variant="secondary">
          Pay by card instead
        </ButtonLink>
      </div>
    </section>
  );
}
