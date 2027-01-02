import { useCallback, useState } from 'react';
import { Link } from 'react-router';

import { getPurchase, sendDisposalDocument } from '@/api/purchases';
import { getInvoiceAddress, getPrintAddress } from '@/auth/access';
import { Button, ButtonLink } from '@/components/Button';
import { FileButton } from '@/components/FileButton';
import { Icon } from '@/components/Icon';
import { Notice } from '@/components/Notice';
import { ProgressBar } from '@/components/ProgressBar';
import { RecordPanel } from '@/components/RecordPanel';
import { SimpleTable } from '@/components/SimpleTable';
import { StatusLabel } from '@/components/StatusLabel';
import { TextButton, TextLink } from '@/components/TextLink';
import { Timeline, type TimelineItem } from '@/components/Timeline';
import { useRequest } from '@/hooks/useRequest';
import { useReloadAt } from '@/hooks/useServerTime';
import { useUploads } from '@/hooks/useUploads';
import { deviceConditionLabels } from '@/types/auction';
import { isPayable } from '@/types/invoice';
import { printableTitles, type PrintableKind, type PurchaseDetails } from '@/types/purchase';
import { describeLot, formatWeight } from '@/utils/categories';
import { formatFileSize } from '@/utils/files';
import { formatPkr } from '@/utils/formatPkr';
import { messages } from '@/utils/messages';
import { formatDeadline } from '@/utils/moments';
import { formatDay } from '@/utils/pakistanTime';
import { withClock, type ServerClock } from '@/utils/serverClock';

import styles from './PurchasesPage.module.css';

type LoadedPurchase = PurchaseDetails & { clock: ServerClock };

/** One lot of this company, beside the list. */
export function PurchaseRecord({ reference, onClose }: { reference: string; onClose: () => void }) {
  return (
    <RecordPanel<LoadedPurchase>
      recordId={reference}
      request={useCallback(() => withClock(getPurchase(reference)), [reference])}
      noun="purchase"
      onClose={onClose}
    >
      {(purchase, reload) => ({
        title: reference,
        subtitle: `${describeLot(purchase)}, ${formatPkr(purchase.price)}`,
        content: <PurchaseContent purchase={purchase} reload={reload} />,
        footer: <Downloads purchase={purchase} />,
      })}
    </RecordPanel>
  );
}

const firstDevices = 4;

function PurchaseContent({ purchase, reload }: { purchase: LoadedPurchase; reload: () => void }) {
  const { devices, payment, price, payBy, invoiceId, clock, nextChangeAt } = purchase;
  const [showsAll, setShowsAll] = useState(false);
  useReloadAt(clock, nextChangeAt, reload);
  const shown = showsAll ? devices : devices.slice(0, firstDevices);
  return (
    <>
      {isPayable(payment) ? (
        <div className={styles.pay}>
          <span>
            {payment === 'overdue' ? 'Payment was due' : 'Pay by'} {formatDeadline(payBy)}
          </span>
          <ButtonLink to={getInvoiceAddress(invoiceId)}>Pay {formatPkr(price)}</ButtonLink>
        </div>
      ) : null}
      <DisposalUpload purchase={purchase} />
      <section className={styles.section}>
        <h3 className={styles.title}>Custody</h3>
        <Timeline items={getCustodySteps(purchase)} />
      </section>
      <section>
        <div className={styles.sectionHeader}>
          <h3 className={styles.title}>Devices</h3>
          {devices.length > firstDevices ? (
            <TextButton look="accent" onClick={() => setShowsAll(!showsAll)}>
              {showsAll ? 'Show fewer' : `Show all ${devices.length}`}
            </TextButton>
          ) : null}
        </div>
        <SimpleTable
          label="Devices"
          rowHeight={40}
          columns={[
            { header: 'Reference', width: '22%' },
            { header: 'Model', width: '40%' },
            { header: 'Condition', width: '38%' },
          ]}
          rows={shown.map(({ reference, model, condition }) => [
            reference,
            model,
            deviceConditionLabels[condition],
          ])}
        />
      </section>
    </>
  );
}

function getCustodySteps(purchase: PurchaseDetails): TimelineItem[] {
  const { reference, seal, price, companyName, paidAt, cancelledAt, collectedAt, disposal } = purchase;
  const count = purchase.devices.length;
  const weight = formatWeight(purchase.weightKg);
  const toStep = (title: string, caption: string, at: string | undefined): TimelineItem => ({
    title,
    caption,
    time: at ? formatDay(at) : 'Not yet',
    done: at !== undefined,
  });
  const before = [
    toStep(
      'Checked by agents and received at Lahore',
      `${count} of ${count} devices`,
      purchase.receivedAt,
    ),
    toStep('Weighed and sealed', `${weight}, seal ${seal}`, purchase.sealedAt),
    toStep(`Sold to ${companyName}`, formatPkr(price), purchase.boughtAt),
  ];
  if (cancelledAt) {
    return [...before, toStep('Sale cancelled', 'The payment did not arrive in time', cancelledAt)];
  }
  return [
    ...before,
    toStep('Payment verified', `Reference ${reference}`, paidAt),
    toStep(
      'Handed over',
      collectedAt
        ? `Seal ${seal} intact, ${weight}`
        : purchase.isSealBroken
          ? 'The seal was broken. The lot is weighed and sealed again first.'
          : 'At the Lahore warehouse',
      collectedAt,
    ),
    toStep(
      'Recycled',
      disposal ? 'Disposal document received' : 'You send the disposal document',
      disposal?.sentAt,
    ),
  ];
}

/** Only after the lot was collected. It stays until the panel closes, to show that it was sent. */
function DisposalUpload({ purchase: { reference, handover } }: { purchase: PurchaseDetails }) {
  const uploads = useUploads<'disposal'>();
  const state = uploads.get('disposal');
  const { loading, run } = useRequest();
  const [error, setError] = useState<string>();
  const [isSent, setIsSent] = useState(false);
  if (handover !== 'collected' && !isSent) return null;

  function send(uploadId: string) {
    setError(undefined);
    void run(
      () => sendDisposalDocument(reference, uploadId),
      (result) => {
        if (result.ok) return setIsSent(true);
        if (result.error === 'uploadMissing') uploads.clear();
        setError(result.error === 'network' ? messages.noConnection : messages.tryAgain);
      },
    );
  }
  async function choose(file: File) {
    setError(undefined);
    const uploadId = await uploads.choose('disposal', file);
    if (uploadId) send(uploadId);
  }

  return (
    <section aria-label="Disposal document" className={styles.disposal}>
      <div>
        <h3 className={styles.title}>Disposal document</h3>
        {state.status === 'empty' ? (
          <p>Send it after recycling. PDF, JPG or PNG, up to 10 MB.</p>
        ) : null}
      </div>
      {state.problem ? (
        <Notice tone="error" title="Not uploaded.">
          {state.problem.message}
        </Notice>
      ) : null}
      {error ? <Notice tone="error">{error}</Notice> : null}
      {state.status === 'uploading' ? (
        <div className={styles.progress}>
          <div className={styles.progressTop}>
            <span className={styles.name}>
              {state.name}, {formatFileSize(state.size)}
            </span>
            <TextButton
              aria-label="Cancel upload, Disposal document"
              onClick={() => uploads.cancel('disposal')}
            >
              Cancel
            </TextButton>
          </div>
          <ProgressBar label="Uploading disposal document" value={state.percent} />
          <span>Uploading, {state.percent}%</span>
        </div>
      ) : state.status === 'uploaded' ? (
        <>
          <div role="status">
            {isSent ? <StatusLabel label="Uploaded" tone="success" icon="check" /> : null}
            <p className={styles.name}>
              {state.name}, {formatFileSize(state.size)}
            </p>
          </div>
          {error ? (
            <Button loading={loading} onClick={() => send(state.uploadId)}>
              Send again
            </Button>
          ) : null}
        </>
      ) : (
        <FileButton
          label={state.problem ? 'Choose another file' : 'Upload disposal document'}
          document="Disposal document"
          primary
          onChoose={(file) => void choose(file)}
        />
      )}
    </section>
  );
}

function Downloads({ purchase }: { purchase: PurchaseDetails }) {
  const { reference, invoiceId, payment, collectedAt, disposal } = purchase;
  const documents: { kind: PrintableKind; note: string; isReady: boolean; wait: string }[] = [
    { kind: 'invoice', note: '', isReady: true, wait: '' },
    {
      kind: 'receipt',
      note: 'For your verified payment',
      isReady: payment === 'paid',
      wait: payment === 'cancelled' ? 'Not paid' : 'After payment',
    },
    {
      kind: 'handover',
      note: 'Signed by both sides',
      isReady: collectedAt !== undefined,
      wait: payment === 'cancelled' ? 'Not handed over' : 'After handover',
    },
  ];
  return (
    <section className={styles.downloads}>
      <h3 className={styles.title}>Downloads</h3>
      <ul>
        {documents.map(({ kind, note, isReady, wait }) => (
          <li key={kind}>
            <span className={styles.file}>
              {printableTitles[kind]}
              <span className={styles.note}>
                {kind === 'invoice' ? (
                  <TextLink to={getInvoiceAddress(invoiceId)}>{invoiceId}</TextLink>
                ) : (
                  note
                )}
              </span>
            </span>
            {isReady ? (
              // `opener` lets the new tab keep the session, which belongs to one tab.
              <Link
                to={getPrintAddress(reference, kind)}
                target="_blank"
                rel="opener"
                aria-label={`Download ${printableTitles[kind]}, opens in a new tab`}
                className={styles.download}
              >
                <Icon name="download" />
                Download
              </Link>
            ) : (
              <span className={styles.wait}>{wait}</span>
            )}
          </li>
        ))}
        <li>
          <span className={styles.file}>
            Disposal document
            <span className={styles.note}>
              {disposal ? `${disposal.fileName}, sent by your company` : 'Sent by your company'}
            </span>
          </span>
          <span className={styles.wait}>
            {disposal
              ? `Sent ${formatDay(disposal.sentAt)}`
              : payment === 'cancelled'
                ? 'Not needed'
                : 'After recycling'}
          </span>
        </li>
      </ul>
    </section>
  );
}
