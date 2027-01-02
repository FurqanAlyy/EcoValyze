import { useCallback, useEffect, useRef, type Ref } from 'react';
import { useParams } from 'react-router';

import { getInvoice } from '@/api/invoices';
import { addresses, getPrintAddress, getPurchaseAddress } from '@/auth/access';
import { PageLayout } from '@/components/AppLayout';
import { ButtonLink } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Notice } from '@/components/Notice';
import { PageHeader } from '@/components/PageHeader';
import { SimpleTable } from '@/components/SimpleTable';
import { EmptyState, ErrorState, LoadingState } from '@/components/States';
import { StatusLabel } from '@/components/StatusLabel';
import { TextLink } from '@/components/TextLink';
import { useLivePage } from '@/hooks/useLivePage';
import { useServerTime } from '@/hooks/useServerTime';
import { invoiceStatusLabels, type InvoiceDetails } from '@/types/invoice';
import { categoryLabels, formatWeight } from '@/utils/categories';
import { formatPkr } from '@/utils/formatPkr';
import { formatDeadline, formatMomentDay, formatTimeLeft } from '@/utils/moments';
import type { ServerClock } from '@/utils/serverClock';
import { invoiceStatusTones } from '@/utils/statusTones';

import styles from './InvoicePage.module.css';
import { PaymentPanel } from './PaymentPanel';

export type LoadedInvoice = InvoiceDetails & { clock: ServerClock };

export function InvoicePage() {
  const { id = '' } = useParams();
  return <Invoice key={id} id={id} />;
}

function Invoice({ id }: { id: string }) {
  const {
    data: invoice,
    error,
    isConnected,
    reload,
  } = useLivePage(useCallback(() => getInvoice(id), [id]));

  if (error === 'notFound') {
    return (
      <PageLayout>
        <PageHeader title={`Invoice ${id}`} />
        <EmptyState
          title="This invoice was not found"
          text="The link may be wrong, or the invoice was removed."
          action={<ButtonLink to={addresses.purchases}>Go to purchases</ButtonLink>}
        />
      </PageLayout>
    );
  }
  if (!invoice) {
    return (
      <PageLayout>
        <PageHeader title={`Invoice ${id}`} />
        {error ? <ErrorState onRetry={reload} /> : <LoadingState label="Loading this invoice" />}
      </PageLayout>
    );
  }
  return <InvoiceContent invoice={invoice} isConnected={isConnected} reload={reload} />;
}

type InvoiceContentProps = { invoice: LoadedInvoice; isConnected: boolean; reload: () => void };

function InvoiceContent({ invoice, isConnected, reload }: InvoiceContentProps) {
  const { id, lot, issuedAt, companyName, status, amount, account } = invoice;
  const summary = useRef<HTMLDivElement>(null);
  const shownStatus = useRef(status);

  // The button that was used is gone, so the keyboard goes on from the new state.
  useEffect(() => {
    if (shownStatus.current !== status && document.activeElement === document.body) {
      summary.current?.focus();
    }
    shownStatus.current = status;
  }, [status]);

  return (
    <PageLayout>
      <PageHeader
        title={`Invoice ${id}`}
        description={`Issued ${formatMomentDay(issuedAt)} to ${companyName}`}
        actions={<DownloadLink reference={account.reference} kind="invoice" label="Download invoice" />}
      />
      {/* Screen readers hear a new state here. */}
      <p role="status" className="visually-hidden">
        {invoiceStatusLabels[status]}
      </p>
      {isConnected ? null : (
        <Notice tone="warning" title="Connection lost.">
          This page may not be up to date. You can pay when you are connected again.
        </Notice>
      )}
      <div className={styles.top}>
        <InvoiceSummary invoice={invoice} ref={summary} />
        <PaymentPanel invoice={invoice} isConnected={isConnected} reload={reload} />
      </div>
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>What this covers</h2>
        <SimpleTable
          label="What this covers"
          columns={[
            { header: 'Lot', width: '20%' },
            { header: 'Category', width: '25%' },
            { header: 'Devices', width: '15%', align: 'right' },
            { header: 'Weight', width: '15%', align: 'right' },
            { header: 'Amount', width: '25%', align: 'right' },
          ]}
          rows={[
            [
              lot,
              categoryLabels[invoice.category],
              invoice.deviceCount,
              formatWeight(invoice.weightKg),
              formatPkr(amount),
            ],
          ]}
          renderFirst={(text) => <TextLink to={getPurchaseAddress(account.reference)}>{text}</TextLink>}
          footer={['Total', '', '', '', formatPkr(amount)]}
        />
      </section>
    </PageLayout>
  );
}

type DownloadLinkProps = { reference: string; kind: 'invoice' | 'receipt'; label: string };

/** Opens the printable page in a new tab. */
export function DownloadLink({ reference, kind, label }: DownloadLinkProps) {
  return (
    // `opener` lets the new tab keep the session, which belongs to one tab. It is our own page.
    <ButtonLink
      to={getPrintAddress(reference, kind)}
      target="_blank"
      rel="opener"
      variant="secondary"
      aria-label={`${label}, opens in a new tab`}
    >
      <Icon name="download" />
      {label}
    </ButtonLink>
  );
}

/** The state, the amount and the deadline. */
function InvoiceSummary({ invoice, ref }: { invoice: LoadedInvoice; ref: Ref<HTMLDivElement> }) {
  const { status, lot, amount, firstDueAt } = invoice;
  const isExtended = status === 'due' && firstDueAt !== undefined;
  const label = isExtended
    ? 'Deadline extended'
    : status === 'refused'
      ? 'Transfer not accepted'
      : status === 'due'
        ? undefined
        : invoiceStatusLabels[status];
  const price = formatPkr(amount);
  return (
    <div ref={ref} tabIndex={-1} className={styles.summary}>
      {label ? (
        <StatusLabel
          label={label}
          tone={status === 'cancelled' ? 'error' : invoiceStatusTones[status]}
          icon={status === 'paid' ? 'check' : 'alert'}
        />
      ) : null}
      {status === 'cancelled' ? (
        <>
          <h2 className={styles.title}>You no longer have this lot</h2>
          <p>
            {price} did not arrive by the deadline, so EcoValyze cancelled the sale. You owe nothing
            for {lot}.
          </p>
        </>
      ) : (
        <>
          <div className={styles.group}>
            <span className={styles.quiet}>{amountLabels[status] ?? 'Amount due'}</span>
            <span className={styles.price}>{price}</span>
          </div>
          <SummaryText invoice={invoice} />
        </>
      )}
    </div>
  );
}

const amountLabels: Partial<Record<InvoiceDetails['status'], string>> = {
  verifying: 'Amount sent',
  confirming: 'Amount sent',
  paid: 'Amount paid',
};

function SummaryText({ invoice }: { invoice: LoadedInvoice }) {
  const { status, lot, dueAt, firstDueAt, clock, handover } = invoice;
  const now = useServerTime(clock, 1000);
  if (status === 'verifying') return <p>{lot} is reserved for you while we check the transfer.</p>;
  if (status === 'confirming') return <p>{lot} is reserved for you until we know the result.</p>;
  if (status === 'paid') {
    return handover === 'ready' ? (
      <p>{lot} is released. You can collect it from the Lahore warehouse.</p>
    ) : (
      <p>{lot} was collected by your company.</p>
    );
  }
  if (status === 'overdue') {
    return (
      <p>
        Payment was due {formatDeadline(dueAt)} and has not arrived. Pay now to keep this lot.
        EcoValyze can extend the deadline or cancel the sale.
      </p>
    );
  }
  return (
    <>
      <div className={styles.group}>
        <span className={styles.deadline}>Pay by {formatDeadline(dueAt)}</span>
        <span className={styles.quiet}>
          {firstDueAt
            ? `Your first deadline was ${formatDeadline(firstDueAt)}`
            : formatTimeLeft(new Date(dueAt).getTime() - now)}
        </span>
      </div>
      {firstDueAt ? <p>If this deadline is missed, EcoValyze can cancel the sale.</p> : null}
    </>
  );
}
