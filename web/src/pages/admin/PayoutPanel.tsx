import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';

import { getPayout, recordPayment, showIban } from '@/api/payouts';
import { Button } from '@/components/Button';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { DetailList } from '@/components/DetailList';
import { Notice } from '@/components/Notice';
import { RecordPanel } from '@/components/RecordPanel';
import { SidePanel } from '@/components/SidePanel';
import { SubmissionStatusLabel } from '@/components/StatusLabel';
import { TextField } from '@/components/TextField';
import { TextButton } from '@/components/TextLink';
import { useForm } from '@/hooks/useForm';
import { useHandled } from '@/hooks/useHandled';
import { useRequest } from '@/hooks/useRequest';
import type { PayoutRecord, UsedReference } from '@/types/payout';
import { formatPkr } from '@/utils/formatPkr';
import { describeHandled, messages } from '@/utils/messages';
import { formatMoment } from '@/utils/moments';
import { formatDay } from '@/utils/pakistanTime';
import { normalizeReference } from '@/utils/transferReference';

import { describeVerified, maskAccount } from './payoutTexts';
import styles from './PayoutsPage.module.css';

type PayoutPanelProps = {
  reference: string;
  onClose: () => void;
  onDone: (text: string) => void;
};

/** Closing it removes the IBAN from the page, because nothing outside this panel has it. */
export function PayoutPanel({ reference, onClose, onDone }: PayoutPanelProps) {
  return (
    <RecordPanel<PayoutRecord>
      recordId={reference}
      request={useCallback(() => getPayout(reference), [reference])}
      noun="payout"
      onClose={onClose}
    >
      {(payout, reload) => (
        <LoadedPayout payout={payout} reload={reload} onClose={onClose} onDone={onDone} />
      )}
    </RecordPanel>
  );
}

const accountChanged =
  'The customer changed their bank account while this was open. Check the new account.';

type LoadedPayoutProps = Omit<PayoutPanelProps, 'reference'> & {
  payout: PayoutRecord;
  reload: () => void;
};

function LoadedPayout({ payout, reload, onClose, onDone }: LoadedPayoutProps) {
  const { notice, setNotice } = useHandled(payout);
  const [seenAccount, setSeenAccount] = useState(payout.accountVersion);
  if (payout.accountVersion !== seenAccount) {
    setSeenAccount(payout.accountVersion);
    if (!payout.paid) setNotice(accountChanged);
  }
  const { reference, deviceName, paid } = payout;
  const panel = {
    recordId: reference,
    title: reference,
    subtitle: `${deviceName}, verified ${describeVerified(payout).replace('Today', 'today')}`,
    onClose,
  };
  const shownNotice = notice ? <Notice tone="warning">{notice}</Notice> : null;
  if (paid) {
    return (
      <SidePanel {...panel}>
        {shownNotice}
        <PaidDetails payout={payout} paid={paid} />
      </SidePanel>
    );
  }
  return (
    <PayoutForm
      // With another account or version, nothing that was shown or typed stays.
      key={`${payout.version}-${payout.accountVersion}`}
      payout={payout}
      panel={panel}
      notice={shownNotice}
      onDone={onDone}
      onRefused={(text) => {
        setNotice(text);
        reload();
      }}
    />
  );
}

type PaidDetailsProps = { payout: PayoutRecord; paid: NonNullable<PayoutRecord['paid']> };

function PaidDetails({ payout, paid }: PaidDetailsProps) {
  return (
    <>
      <div className={styles.total}>
        <span className={styles.quiet}>Amount paid</span>
        <span className={styles.price}>{formatPkr(payout.amount)}</span>
      </div>
      <DetailList
        items={[
          { label: 'Status', value: <SubmissionStatusLabel status="paid" /> },
          { label: 'Customer', value: payout.customerName },
          { label: 'Bank', value: payout.bankName },
          { label: 'Account', value: maskAccount(payout.last4) },
          { label: 'Transfer reference', value: paid.transferReference },
          { label: 'Paid', value: formatMoment(paid.at) },
          { label: 'Recorded by', value: paid.by },
        ]}
      />
    </>
  );
}

type PayoutFormProps = {
  payout: PayoutRecord;
  panel: { recordId: string; title: string; subtitle: string; onClose: () => void };
  notice: ReactNode;
  onDone: (text: string) => void;
  onRefused: (text: string) => void;
};

function PayoutForm({ payout, panel, notice, onDone, onRefused }: PayoutFormProps) {
  const { reference, version, accountVersion, accountChangedAt, customerName, amount } = payout;
  const [isConfirming, setIsConfirming] = useState(false);
  const [error, setError] = useState<string>();
  const recording = useRequest();
  const { values, field, submit, setFieldErrors } = useForm({
    initialValues: { transferReference: '' },
    validate: ({ transferReference }) => ({
      transferReference: normalizeReference(transferReference)
        ? undefined
        : 'Enter the transfer reference from your bank.',
    }),
  });
  const { ref, ...referenceField } = field('transferReference');
  const transferReference = values.transferReference.trim().toUpperCase();

  function record() {
    setError(undefined);
    void recording.run(
      () => recordPayment(reference, { version, accountVersion, transferReference }),
      (answer) => {
        if (answer.ok) {
          return onDone(`${formatPkr(amount)} to ${customerName} recorded, ${transferReference}.`);
        }
        if (answer.error === 'network') return setError(messages.noConnection);
        // First the dialog closes, so the field can get the focus.
        flushSync(() => setIsConfirming(false));
        if (answer.error === 'referenceUsed') {
          return setFieldErrors({
            transferReference: describeUsed(transferReference, answer.usedFor),
          });
        }
        onRefused(
          answer.error === 'handled'
            ? describeHandled(answer.by)
            : answer.error === 'accountChanged'
              ? accountChanged
              : messages.tryAgain,
        );
      },
    );
  }
  function ask() {
    setError(undefined);
    void submit(
      () => Promise.resolve(),
      () => setIsConfirming(true),
    );
  }

  return (
    <SidePanel {...panel} footer={<Button onClick={ask}>Record payment</Button>}>
      {notice}
      {accountChangedAt ? (
        <Notice tone="warning" title="New bank account.">
          The customer changed it on {formatMoment(accountChangedAt)}. Call them before you send
          money.
        </Notice>
      ) : null}
      <div className={styles.total}>
        <span className={styles.quiet}>Amount to pay</span>
        <span className={styles.price}>{formatPkr(amount)}</span>
        <span className={styles.quiet}>
          {payout.isRevised
            ? 'Matches the new price the customer approved at pickup.'
            : 'Matches the offer the customer accepted.'}
        </span>
      </div>
      <AccountDetails payout={payout} onRefused={onRefused} />
      <section className={styles.section}>
        <div>
          <h3 className={styles.title}>Transfer</h3>
          <p>
            Send the exact amount from the EcoValyze bank account, then enter the reference your bank
            gives you.
          </p>
        </div>
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            ask();
          }}
        >
          <TextField
            {...referenceField}
            ref={ref}
            label="Transfer reference"
            placeholder="EVT-000000"
            autoComplete="off"
          />
        </form>
      </section>
      {isConfirming ? (
        <ConfirmDialog
          title="Record this payment?"
          text="We tell the customer that the money is on its way. You cannot undo this."
          details={[
            { label: 'Amount', value: formatPkr(amount), strong: true },
            { label: 'Recipient', value: customerName },
            { label: 'Account', value: `${payout.bankName} ${maskAccount(payout.last4)}` },
            { label: 'Reference', value: reference },
            { label: 'Transfer reference', value: transferReference },
          ]}
          confirmLabel={`Record ${formatPkr(amount)}`}
          loading={recording.loading}
          error={error}
          onClose={() => setIsConfirming(false)}
          onConfirm={record}
        />
      ) : null}
    </SidePanel>
  );
}

function describeUsed(
  transferReference: string,
  { reference, customerName, at }: UsedReference['usedFor'],
): string {
  return `${transferReference} was already used for ${reference}, ${customerName}, on ${formatDay(at)}. Enter the reference for this transfer.`;
}

type AccountDetailsProps = { payout: PayoutRecord; onRefused: (text: string) => void };

/** The IBAN is asked for only when it is needed, and only kept here while it is shown. */
function AccountDetails({ payout, onRefused }: AccountDetailsProps) {
  const { reference, accountVersion } = payout;
  const [iban, setIban] = useState<string>();
  const [error, setError] = useState<string>();
  const [copied, setCopied] = useState<'Copied' | 'Not copied'>();
  const { loading, run } = useRequest();
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(undefined), 3000);
    return () => clearTimeout(timer);
  }, [copied]);

  function load(use: (iban: string) => void | Promise<void>) {
    setError(undefined);
    void run(
      () => showIban(reference, { accountVersion }),
      (answer) => {
        if (answer.ok) return use(answer.data.iban);
        if (answer.error === 'network') return setError(messages.noConnection);
        onRefused(
          answer.error === 'handled'
            ? describeHandled(answer.by)
            : answer.error === 'accountChanged'
              ? accountChanged
              : messages.tryAgain,
        );
      },
    );
  }
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value.replaceAll(' ', ''));
      setCopied('Copied');
    } catch {
      // The browser can refuse it. The IBAN must not be in an error message.
      setCopied('Not copied');
    }
  }

  return (
    <>
      <DetailList
        items={[
          { label: 'Account title', value: payout.accountTitle },
          { label: 'Bank', value: payout.bankName },
          {
            label: 'Account',
            value: (
              <span className={styles.account}>
                <span>{maskAccount(payout.last4)}</span>
                <TextButton
                  aria-disabled={loading || undefined}
                  onClick={() => (iban ? setIban(undefined) : load(setIban))}
                >
                  {iban ? 'Hide IBAN' : 'Show IBAN'}
                </TextButton>
                <TextButton aria-label="Copy IBAN" onClick={() => load(copy)}>
                  {copied ?? 'Copy'}
                </TextButton>
              </span>
            ),
          },
          ...(iban ? [{ label: 'IBAN', value: iban, strong: true }] : []),
          { label: 'Payment reference', value: reference },
        ]}
      />
      <p className={styles.caption}>Viewing and copying the IBAN is recorded</p>
      <span role="status" className="visually-hidden">
        {copied ? `IBAN: ${copied.toLowerCase()}` : ''}
      </span>
      {error ? <Notice tone="error">{error}</Notice> : null}
    </>
  );
}
