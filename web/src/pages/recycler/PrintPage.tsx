import { useCallback, useEffect } from 'react';
import { useParams } from 'react-router';

import { getPrintable } from '@/api/purchases';
import { getHandoverRecord } from '@/api/releases';
import { getPaymentAddress, getPurchaseAddress } from '@/auth/access';
import { Button, ButtonLink } from '@/components/Button';
import { DetailList, type Detail } from '@/components/DetailList';
import { Logo } from '@/components/Logo';
import { EmptyState, ErrorState, LoadingState } from '@/components/States';
import { useApiData } from '@/hooks/useApiData';
import { invoiceStatusLabels, paymentMethodLabels } from '@/types/invoice';
import {
  printableKinds,
  printableTitles,
  type PrintableDocument,
  type PrintableKind,
} from '@/types/purchase';
import type { Result } from '@/types/result';
import { categoryLabels, formatWeight } from '@/utils/categories';
import { formatPkr } from '@/utils/formatPkr';
import { formatDate, formatDateTime } from '@/utils/pakistanTime';
import { signatureSize } from '@/utils/signature';

import styles from './PrintPage.module.css';

/** One document on a plain page. The browser prints it or saves it as a PDF. */
export function PrintPage() {
  const { reference = '', kind: asked } = useParams();
  const kind = printableKinds.find((item) => item === asked);
  return (
    <main className={styles.page}>
      {kind ? (
        <RecyclerDocument reference={reference} kind={kind} />
      ) : (
        <NotFound back={getPurchaseAddress(reference)} isReady />
      )}
    </main>
  );
}

function RecyclerDocument({ reference, kind }: { reference: string; kind: PrintableKind }) {
  return (
    <Printable
      request={useCallback(() => getPrintable(reference, kind), [reference, kind])}
      back={getPurchaseAddress(reference)}
    />
  );
}

/** The handover record, as an admin opens it. */
export function HandoverPage() {
  const { id = '' } = useParams();
  return (
    <main className={styles.page}>
      <Printable
        request={useCallback(() => getHandoverRecord(id), [id])}
        back={getPaymentAddress(id)}
        backLabel="Go to the payment"
      />
    </main>
  );
}

type Back = { back: string; backLabel?: string };
type PrintableProps = Back & {
  request: () => Promise<
    Result<PrintableDocument, 'notFound' | 'notAllowed' | 'notReady' | 'network'>
  >;
};

function Printable({ request, ...back }: PrintableProps) {
  const { result, reload } = useApiData(request);
  if (!result) return <LoadingState label="Loading this document" />;
  if (!result.ok) {
    return result.error === 'network' ? (
      <ErrorState onRetry={reload} />
    ) : (
      <NotFound {...back} isReady={result.error !== 'notReady'} />
    );
  }
  return <Sheet document={result.data} />;
}

function NotFound({ back, backLabel = 'Go to purchases', isReady }: Back & { isReady: boolean }) {
  return (
    <EmptyState
      title={isReady ? 'This document was not found' : 'This document does not exist yet'}
      text={
        isReady
          ? 'The link may be wrong.'
          : 'A receipt is made after the payment is verified, and a handover record after collection.'
      }
      action={
        <ButtonLink to={back} variant="secondary">
          {backLabel}
        </ButtonLink>
      }
    />
  );
}

function Sheet({ document: data }: { document: PrintableDocument }) {
  const { kind, lot, invoiceId, buyer, amount } = data;
  const title = printableTitles[kind];
  // The browser suggests it as the name of the PDF.
  useEffect(() => {
    const before = document.title;
    document.title = `Sample ${title.toLowerCase()} ${kind === 'handover' ? lot : invoiceId}`;
    return () => {
      document.title = before;
    };
  }, [title, kind, lot, invoiceId]);
  return (
    <>
      <div className={styles.actions}>
        <Button onClick={() => window.print()}>Print or save as PDF</Button>
      </div>
      <article className={styles.sheet}>
        <header className={styles.header}>
          <Logo />
          <p className={styles.sample}>Sample</p>
        </header>
        <div>
          <h1 className={styles.title}>
            {title} {kind === 'handover' ? lot : invoiceId}
          </h1>
          <p className={styles.quiet}>
            Made from sample data. It is not a real document and proves no payment.
          </p>
        </div>
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>{kind === 'handover' ? 'Recycler' : 'Buyer'}</h2>
          <DetailList
            items={[
              { label: 'Company', value: buyer.name },
              { label: 'Address', value: buyer.address },
              { label: 'NTN', value: buyer.ntn },
            ]}
          />
        </section>
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Lot</h2>
          <DetailList
            items={[
              { label: 'Lot', value: lot },
              { label: 'Category', value: categoryLabels[data.category] },
              { label: 'Devices', value: data.deviceCount },
              { label: 'Weight', value: formatWeight(data.weightKg) },
              { label: 'Seal', value: data.seal },
            ]}
          />
        </section>
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>{kind === 'handover' ? 'Handover' : 'Payment'}</h2>
          <DetailList items={getLastPart(data)} />
          {kind === 'handover' && data.collected ? <Signature {...data.collected} /> : null}
        </section>
        {kind === 'handover' ? null : (
          <p className={styles.total}>
            <span>{kind === 'receipt' ? 'Amount paid' : 'Total'}</span>
            <span>{formatPkr(amount)}</span>
          </p>
        )}
      </article>
    </>
  );
}

/** Handovers from before this was in the app were signed on paper. */
function Signature({ by, signature }: { by: string; signature?: string }) {
  return (
    <div>
      <p className={styles.quiet}>Signature of the person collecting</p>
      {signature ? (
        <svg
          role="img"
          aria-label={`Signature of ${by}`}
          viewBox={`0 0 ${signatureSize.width} ${signatureSize.height}`}
          className={styles.signature}
        >
          <path d={signature} />
        </svg>
      ) : (
        <p>Signed on paper</p>
      )}
    </div>
  );
}

function getLastPart(data: PrintableDocument): Detail[] {
  const { kind, payment, collected, status } = data;
  if (kind === 'handover') {
    return [
      { label: 'Handed over by', value: 'EcoValyze, Lahore warehouse' },
      { label: 'Collected by', value: collected?.by },
      { label: 'Vehicle number', value: collected?.vehicle },
      { label: 'Date', value: collected && formatDate(collected.at) },
      { label: 'Seal', value: `${data.seal}, intact` },
    ];
  }
  const issued: Detail[] = [
    { label: 'Issued', value: formatDate(data.issuedAt) },
    { label: 'Pay by', value: formatDateTime(data.dueAt) },
    { label: 'Status', value: invoiceStatusLabels[status] },
  ];
  if (kind === 'invoice' || !payment) return issued;
  return [
    { label: 'Method', value: paymentMethodLabels[payment.method] },
    ...(payment.transferReference
      ? [{ label: 'Transfer reference', value: payment.transferReference }]
      : []),
    { label: 'Payment reference', value: data.reference },
    { label: 'Verified', value: formatDateTime(payment.decidedAt ?? payment.startedAt) },
  ];
}
