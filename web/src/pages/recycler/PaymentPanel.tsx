import { useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';

import { closeCardPayment } from '@/api/invoices';
import { addresses } from '@/auth/access';
import { Button, ButtonLink } from '@/components/Button';
import { DetailList, type Detail } from '@/components/DetailList';
import { Notice } from '@/components/Notice';
import { useRequest } from '@/hooks/useRequest';
import { paymentMethodLabels, type PaymentMethod } from '@/types/invoice';
import { formatDeadline, formatMoment } from '@/utils/moments';

import { DownloadLink, type LoadedInvoice } from './InvoicePage';
import styles from './InvoicePage.module.css';
import { paymentErrors } from './paymentErrors';
import { PaymentForm } from './PaymentForm';

type PaymentPanelProps = { invoice: LoadedInvoice; isConnected: boolean; reload: () => void };

/** The right side of an invoice: how to pay, or what happened to the payment. */
export function PaymentPanel({ invoice, isConnected, reload }: PaymentPanelProps) {
  const { id, lot, status, payment, account, lastAttemptId = '', dueAt } = invoice;
  const [params] = useSearchParams();
  /** Belongs to the last attempt, so the result of a newer one is shown first again. */
  const [choice, setChoice] = useState(() => {
    const asked = params.get('pay');
    return asked === 'bank' || asked === 'card'
      ? { after: lastAttemptId, method: asked as PaymentMethod, asks: false }
      : undefined;
  });
  const chosen = choice?.after === lastAttemptId ? choice : undefined;
  const choose = (method: PaymentMethod, asks = false) =>
    setChoice({ after: lastAttemptId, method, asks });
  const toPurchases = <ButtonLink to={addresses.purchases}>Go to purchases</ButtonLink>;
  const isCard = payment?.method === 'card';

  if (status === 'cancelled') {
    return (
      <Panel
        title="What happened"
        details={[
          { label: 'Price accepted', value: formatMoment(invoice.issuedAt) },
          { label: 'Payment due', value: formatDeadline(dueAt) },
          { label: 'Payment received', value: 'None' },
          { label: 'Sale cancelled', value: formatMoment(invoice.cancelledAt ?? dueAt) },
          { label: 'Invoice', value: `${id}, cancelled` },
        ]}
        buttons={<ButtonLink to={addresses.auctions}>See other auctions</ButtonLink>}
      >
        <p>Do not send a transfer for this lot. It will be sold again in a new auction.</p>
      </Panel>
    );
  }

  if (payment && (status === 'verifying' || status === 'confirming' || status === 'paid')) {
    const common: Detail[] = [
      { label: 'Method', value: paymentMethodLabels[payment.method] },
      { label: 'Recipient', value: isCard ? 'EcoValyze' : account.name },
      { label: 'Payment reference', value: account.reference },
      ...(isCard ? [] : [{ label: 'Transfer reference', value: payment.transferReference }]),
    ];
    if (status === 'paid') {
      return (
        <Panel
          title="Payment verified"
          details={[
            ...common,
            { label: 'Verified', value: formatMoment(payment.decidedAt ?? payment.startedAt) },
          ]}
          buttons={
            <>
              {toPurchases}
              <DownloadLink reference={account.reference} kind="receipt" label="Download receipt" />
            </>
          }
        />
      );
    }
    if (status === 'confirming') {
      return (
        <Panel
          title="Waiting for the payment provider"
          details={[...common, { label: 'Started', value: formatMoment(payment.startedAt) }]}
          buttons={toPurchases}
        >
          <p className={styles.text}>
            The provider has not confirmed your card payment yet. This page updates when it does. Do
            not pay again. Bank transfer is locked until then.
          </p>
        </Panel>
      );
    }
    return (
      <Panel
        title="We are checking your transfer"
        details={[
          ...common,
          { label: 'Receipt', value: payment.receiptName },
          { label: 'Sent', value: formatMoment(payment.startedAt) },
        ]}
        buttons={toPurchases}
      >
        <p>We will email {invoice.contactEmail} when it is verified.</p>
        <p>Card payment is locked until we finish checking this transfer, so you never pay twice.</p>
      </Panel>
    );
  }

  if (invoice.cardPage) {
    return (
      <OpenCardPage
        id={id}
        address={invoice.cardPage}
        isConnected={isConnected}
        onBank={() => {
          choose('bank');
          reload();
        }}
        reload={reload}
      />
    );
  }

  if (payment && !chosen) {
    const reserved =
      status === 'overdue'
        ? `Pay now to keep ${lot}.`
        : `${lot} stays reserved for you until ${formatDeadline(dueAt)}.`;
    return isCard ? (
      <Panel
        title="The card payment did not go through"
        text={`The payment provider declined the card. You have not been charged. ${reserved}`}
        details={[
          { label: 'Method', value: 'Card' },
          { label: 'Reason', value: payment.reason },
          { label: 'Tried', value: formatMoment(payment.startedAt) },
          { label: 'Invoice', value: id },
        ]}
        buttons={
          <>
            <Button onClick={() => choose('card', true)}>Try card again</Button>
            <Button variant="secondary" onClick={() => choose('bank')}>
              Pay by bank transfer
            </Button>
          </>
        }
      />
    ) : (
      <Panel
        title="We could not accept this transfer"
        text={`${reserved} If the reason is a wrong receipt, you can send the same transfer again.`}
        details={[
          { label: 'Reason', value: payment.reason, strong: true },
          { label: 'Method', value: 'Bank transfer' },
          { label: 'Transfer reference', value: payment.transferReference },
          { label: 'Receipt', value: payment.receiptName },
          { label: 'Checked', value: formatMoment(payment.decidedAt ?? payment.startedAt) },
        ]}
        buttons={
          <>
            <Button onClick={() => choose('bank')}>Send a transfer</Button>
            <Button variant="secondary" onClick={() => choose('card')}>
              Pay by card
            </Button>
          </>
        }
      />
    );
  }

  return (
    <div className={styles.panel}>
      {invoice.cardWasCancelled && !chosen ? (
        <Notice tone="warning" title="Card payment cancelled.">
          You have not been charged.
        </Notice>
      ) : null}
      <PaymentForm
        invoice={invoice}
        method={chosen?.method ?? 'card'}
        asksAtOnce={chosen?.asks}
        onMethod={(method) => choose(method)}
        isConnected={isConnected}
        reload={reload}
      />
    </div>
  );
}

type PanelProps = {
  title: string;
  text?: string;
  details: readonly Detail[];
  children?: ReactNode;
  buttons: ReactNode;
};

function Panel({ title, text, details, children, buttons }: PanelProps) {
  return (
    <section className={styles.panel}>
      <h2 className={styles.sectionTitle}>{title}</h2>
      {text ? <p className={styles.text}>{text}</p> : null}
      <DetailList items={details} />
      {children}
      <div className={styles.buttons}>{buttons}</div>
    </section>
  );
}

type OpenCardPageProps = {
  id: string;
  address: string;
  isConnected: boolean;
  onBank: () => void;
  reload: () => void;
};

/** The provider's page is open in another tab. Only the server knows when it is paid. */
function OpenCardPage({ id, address, isConnected, onBank, reload }: OpenCardPageProps) {
  const { loading, run } = useRequest();
  const [error, setError] = useState<string>();
  return (
    <section className={styles.panel}>
      <h2 className={styles.sectionTitle}>Finish on the secure payment page</h2>
      <p className={styles.text}>
        The payment provider’s page is open in a new tab. This page updates when the provider
        confirms your payment.
      </p>
      {error ? <Notice tone="error">{error}</Notice> : null}
      <div className={styles.buttons}>
        <ButtonLink to={address} target="_blank" rel="noopener">
          Open the page again
        </ButtonLink>
        <Button
          variant="secondary"
          loading={loading}
          aria-disabled={!isConnected}
          onClick={() => {
            setError(undefined);
            void run(
              () => closeCardPayment(id),
              (result) => {
                if (result.ok) return onBank();
                setError(paymentErrors[result.error]);
                reload();
              },
            );
          }}
        >
          Pay by bank transfer
        </Button>
      </div>
    </section>
  );
}
