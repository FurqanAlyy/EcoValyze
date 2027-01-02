import { useState } from 'react';
import { flushSync } from 'react-dom';

import { sendTransfer, startCardPayment } from '@/api/invoices';
import { Button } from '@/components/Button';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { CopyButton } from '@/components/CopyButton';
import { DetailList } from '@/components/DetailList';
import { FileField } from '@/components/FileField';
import { RadioGroup } from '@/components/RadioGroup';
import { TextField } from '@/components/TextField';
import { useForm } from '@/hooks/useForm';
import { useRequest } from '@/hooks/useRequest';
import { useUploads } from '@/hooks/useUploads';
import type { InvoiceDetails, PaymentMethod } from '@/types/invoice';
import { formatPkr } from '@/utils/formatPkr';
import { checkTransferReference } from '@/utils/transferReference';

import styles from './InvoicePage.module.css';
import { paymentErrors } from './paymentErrors';

type PaymentFormProps = {
  invoice: InvoiceDetails;
  method: PaymentMethod;
  /** Opens the question about the card at once, such as after "Try card again". */
  asksAtOnce?: boolean;
  onMethod: (method: PaymentMethod) => void;
  isConnected: boolean;
  reload: () => void;
};

const offlineText = 'The connection is lost. Wait until you are connected again.';

export function PaymentForm({
  invoice,
  method,
  asksAtOnce = false,
  onMethod,
  isConnected,
  reload,
}: PaymentFormProps) {
  const [asksCard, setAsksCard] = useState(asksAtOnce);
  return (
    <>
      <RadioGroup
        label="How do you want to pay?"
        large
        value={method}
        onChange={onMethod}
        options={[
          {
            value: 'card',
            label: 'Card',
            caption:
              'Opens the payment provider’s secure page. EcoValyze never sees your card details.',
          },
          {
            value: 'bank',
            label: 'Bank transfer',
            caption: 'Transfer to our account, then send us the reference and receipt.',
          },
        ]}
      />
      {method === 'card' ? (
        <div className={styles.buttons}>
          <Button aria-disabled={!isConnected} onClick={() => setAsksCard(true)}>
            Continue to secure page
          </Button>
        </div>
      ) : (
        <TransferForm invoice={invoice} isConnected={isConnected} reload={reload} />
      )}
      {asksCard ? (
        <CardDialog
          invoice={invoice}
          isConnected={isConnected}
          reload={reload}
          onClose={() => setAsksCard(false)}
        />
      ) : null}
    </>
  );
}

type DialogProps = {
  invoice: InvoiceDetails;
  isConnected: boolean;
  reload: () => void;
  onClose: () => void;
};

function CardDialog({ invoice, isConnected, reload, onClose }: DialogProps) {
  const { id, lot, amount } = invoice;
  /** One for each time this is opened, so a second click or try never starts a second payment. */
  const [attemptId] = useState(() => crypto.randomUUID());
  const { loading, run } = useRequest();
  const [error, setError] = useState<string>();

  function openProvider() {
    setError(undefined);
    // Opened during the click. A browser blocks a tab that opens later.
    const tab = window.open('', '_blank');
    void run(
      async () => {
        const result = await startCardPayment(id, attemptId);
        // Here, because this dialog can be gone before the answer is handled below.
        if (!result.ok) tab?.close();
        else if (tab) {
          tab.opener = null;
          tab.location.href = result.data.address;
        }
        return result;
      },
      (result) => {
        if (result.ok) onClose();
        else setError(paymentErrors[result.error]);
        reload();
      },
    );
  }

  return (
    <ConfirmDialog
      title="Pay by card?"
      text="You enter your card details on the payment provider’s secure page."
      details={[
        { label: 'Amount', value: formatPkr(amount), strong: true },
        { label: 'Recipient', value: 'EcoValyze' },
        { label: 'Reference', value: lot },
        { label: 'Invoice', value: id },
      ]}
      confirmLabel="Open secure page"
      error={isConnected ? error : offlineText}
      loading={loading}
      confirmDisabled={!isConnected}
      onConfirm={openProvider}
      onClose={onClose}
    />
  );
}

function TransferForm({ invoice, isConnected, reload }: Omit<DialogProps, 'onClose'>) {
  const { id, lot, amount, account } = invoice;
  const uploads = useUploads<'receipt'>();
  const receipt = uploads.get('receipt');
  const [attemptId, setAttemptId] = useState<string>();
  const form = useForm({
    initialValues: { transferReference: '', uploadId: '' },
    validate: (values) => ({
      transferReference: checkTransferReference(values.transferReference),
      uploadId:
        receipt.status === 'uploading'
          ? 'Wait until the receipt is uploaded.'
          : values.uploadId
            ? undefined
            : 'Choose the receipt of the transfer.',
    }),
  });
  const { loading, run } = useRequest();
  const [error, setError] = useState<string>();
  const { transferReference, uploadId } = form.values;
  const { ref: fileRef, error: fileError, onChange: setUploadId } = form.field('uploadId');

  /** Checks the form first, and then asks. */
  const ask = () =>
    form.submit(
      () => Promise.resolve(),
      () => {
        setError(undefined);
        setAttemptId(crypto.randomUUID());
      },
    );

  /** Gone at once, because an open dialog keeps the focus away from the field with the error. */
  const closeDialog = () => flushSync(() => setAttemptId(undefined));

  function send(attempt: string) {
    setError(undefined);
    void run(
      () => sendTransfer(id, { attemptId: attempt, transferReference, uploadId }),
      (result) => {
        reload();
        if (result.ok) return setAttemptId(undefined);
        const message = paymentErrors[result.error];
        if (result.error === 'referenceUsed' || result.error === 'referenceInvalid') {
          closeDialog();
          form.setFieldErrors({ transferReference: message });
        } else if (result.error === 'uploadMissing') {
          closeDialog();
          uploads.clear();
          setUploadId('');
          form.setFieldErrors({ uploadId: message });
        } else {
          setError(message);
        }
      },
    );
  }

  return (
    <form
      noValidate
      className={styles.panel}
      onSubmit={(event) => {
        event.preventDefault();
        void ask();
      }}
    >
      <div className={styles.part}>
        <h2 className={styles.sectionTitle}>1. Transfer {formatPkr(amount)}</h2>
        <DetailList
          items={[
            { label: 'Account name', value: account.name },
            {
              label: 'IBAN',
              value: (
                <span className={styles.copy}>
                  {account.iban}
                  <CopyButton label="IBAN" text={account.iban.replaceAll(' ', '')} />
                </span>
              ),
            },
            {
              label: 'Payment reference',
              value: (
                <span className={styles.copy}>
                  <strong>{account.reference}</strong>
                  <CopyButton label="Payment reference" text={account.reference} />
                </span>
              ),
            },
          ]}
        />
      </div>
      <div className={styles.part}>
        <h2 className={styles.sectionTitle}>2. Tell us about the transfer</h2>
        <div className={styles.fields}>
          <TextField
            {...form.field('transferReference')}
            label="Transfer reference"
            hint="The number your bank gives the transfer"
            autoComplete="off"
            maxLength={40}
          />
          <FileField
            label="Receipt"
            state={receipt}
            error={fileError}
            ref={fileRef}
            onChoose={(chosen) => {
              void uploads.choose('receipt', chosen).then((done) => {
                if (done) setUploadId(done);
              });
            }}
            onCancel={() => uploads.cancel('receipt')}
          />
        </div>
      </div>
      <div className={styles.buttons}>
        <Button type="submit" aria-disabled={!isConnected}>
          Send for verification
        </Button>
      </div>
      {attemptId === undefined ? null : (
        <ConfirmDialog
          title="Send this transfer for verification?"
          text="Check that these details match your bank receipt."
          details={[
            { label: 'Amount', value: formatPkr(amount), strong: true },
            { label: 'Recipient', value: 'EcoValyze' },
            { label: 'Reference', value: lot },
            { label: 'Transfer reference', value: transferReference.trim() },
            { label: 'Receipt', value: receipt.status === 'uploaded' ? receipt.name : '' },
          ]}
          confirmLabel="Send for verification"
          error={isConnected ? error : offlineText}
          loading={loading}
          confirmDisabled={!isConnected}
          onConfirm={() => send(attemptId)}
          onClose={() => setAttemptId(undefined)}
        />
      )}
    </form>
  );
}
