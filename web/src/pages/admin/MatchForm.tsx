import { useState } from 'react';

import { verifyPayment } from '@/api/recyclerPayments';
import { Button } from '@/components/Button';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Notice } from '@/components/Notice';
import { RadioGroup } from '@/components/RadioGroup';
import { SimpleTable } from '@/components/SimpleTable';
import { TextAreaField } from '@/components/TextAreaField';
import { useRequest } from '@/hooks/useRequest';
import type { BankTransfer, PaymentRecord, VerifyError } from '@/types/recyclerPayment';
import { compareTransfer, needsNote } from '@/utils/compareTransfer';
import { formatPkr } from '@/utils/formatPkr';
import { describeHandled, messages } from '@/utils/messages';
import { formatDay } from '@/utils/pakistanTime';

import styles from './RecyclerPaymentsPage.module.css';

type MatchFormProps = {
  /** The button in the footer of the panel belongs to it. */
  id: string;
  payment: PaymentRecord;
  /** Its own button, when the footer is for something else. */
  hasButton: boolean;
  onAdd: () => void;
  onDone: (text: string) => void;
  onRefused: (text: string) => void;
};

const verifyErrors: Record<Exclude<VerifyError, 'network' | 'noteMissing'>, string> = {
  notFound: messages.tryAgain,
  notAllowed: messages.tryAgain,
  notPayable: 'This invoice cannot be paid by a bank transfer any more. Check its status.',
  transferNotWaiting: 'This transfer needs a refund, so it cannot pay an invoice.',
  amountDiffers: 'The amounts are not the same. Nothing was verified.',
};

const getComparison = (payment: PaymentRecord, transfer: BankTransfer) =>
  compareTransfer(
    {
      amount: payment.amount,
      reference: payment.reference,
      companyName: payment.companyName,
      sentNumber: payment.sent?.transferReference,
    },
    transfer,
  );

/** Compares a transfer from the bank statement with the invoice, line by line. */
export function MatchForm({ id, payment, hasButton, onAdd, onDone, onRefused }: MatchFormProps) {
  const { amount, companyName, lot, transfers, sent } = payment;
  const [chosen, setChosen] = useState<string>();
  const [note, setNote] = useState('');
  const [wasTried, setWasTried] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [error, setError] = useState<string>();
  const request = useRequest();
  const exact = transfers.find((item) => {
    const comparison = getComparison(payment, item);
    return comparison.amount && !needsNote(comparison);
  });
  const transfer = transfers.find((item) => item.id === (chosen ?? exact?.id));
  const comparison = transfer && getComparison(payment, transfer);
  const needs = comparison !== undefined && needsNote(comparison);

  if (transfers.length === 0) {
    return (
      <div className={styles.section}>
        <p>
          There is no bank transfer without an invoice. Add it from the bank statement when the money
          is there.
        </p>
        <div>
          <Button variant="secondary" onClick={onAdd}>
            Add bank transfer
          </Button>
        </div>
      </div>
    );
  }
  function ask() {
    setError(undefined);
    setWasTried(true);
    if (comparison?.amount && (!needs || note.trim())) setIsConfirming(true);
  }
  function verify({ id: transferId, version: transferVersion }: BankTransfer) {
    setError(undefined);
    void request.run(
      () =>
        verifyPayment(payment.id, {
          version: payment.version,
          transferId,
          transferVersion,
          note: needs ? note : undefined,
        }),
      (answer) => {
        if (answer.ok) {
          setIsConfirming(false);
          return onDone(
            `${formatPkr(amount)} from ${companyName} verified. ${lot} can be released.`,
          );
        }
        if (answer.error === 'network') return setError(messages.noConnection);
        setIsConfirming(false);
        if (answer.error === 'noteMissing') return;
        onRefused(
          answer.error === 'handled'
            ? describeHandled(answer.by, 'The recycler')
            : answer.error === 'transferUsed'
              ? `This transfer already paid ${answer.lot}${answer.by ? `, verified by ${answer.by}` : ''}. Nothing was verified.`
              : verifyErrors[answer.error],
        );
      },
    );
  }
  return (
    <form
      id={id}
      noValidate
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        ask();
      }}
    >
      <RadioGroup
        label="Bank transfers without an invoice"
        value={transfer?.id ?? null}
        error={wasTried && !transfer ? 'Choose the transfer for this invoice.' : undefined}
        options={transfers.map((item) => ({
          value: item.id,
          label: formatPkr(item.amount),
          caption: `${item.reference}, ${item.sender}, ${formatDay(item.receivedOn)}`,
        }))}
        onChange={(next) => {
          setChosen(next);
          setNote('');
          setWasTried(false);
        }}
      />
      {transfer && comparison ? (
        <>
          <SimpleTable
            label="Comparison"
            rowHeight={40}
            columns={[
              { header: 'Compare', width: '21%' },
              { header: 'Invoice', width: '31%' },
              { header: 'Bank', width: '30%' },
              { header: 'Result', width: '18%' },
            ]}
            rows={[
              ['Amount', formatPkr(amount), formatPkr(transfer.amount), toResult(comparison.amount)],
              ['Reference', payment.reference, <Wrapped key="bank">{transfer.reference}</Wrapped>, toResult(comparison.reference)],
              [
                'Transfer',
                <Wrapped key="sent">{sent?.transferReference ?? 'Not sent yet'}</Wrapped>,
                <Wrapped key="bank">{transfer.bankNumber}</Wrapped>,
                sent ? toResult(comparison.number) : '',
              ],
              ['Sender', <Wrapped key="company">{companyName}</Wrapped>, <Wrapped key="bank">{transfer.sender}</Wrapped>, toResult(comparison.sender)],
            ]}
          />
          {!comparison.amount ? (
            <Notice tone="error">
              The bank received {formatPkr(Math.abs(transfer.amount - amount))}{' '}
              {transfer.amount < amount ? 'less' : 'more'} than the invoice.
              {comparison.reference ? '' : ` The reference is not ${payment.reference}.`} Choose the
              right transfer.
            </Notice>
          ) : needs ? (
            <>
              <Notice tone="warning">
                The amount matches, but {describeDifferences(comparison)}. Check that this is the
                right transfer, and explain it.
              </Notice>
              <TextAreaField
                label="Why this is the right transfer"
                rows={3}
                value={note}
                error={wasTried && !note.trim() ? 'Explain why this transfer is right.' : undefined}
                onChange={setNote}
              />
            </>
          ) : (
            <Notice tone="success">Amount and reference match</Notice>
          )}
        </>
      ) : null}
      {hasButton ? (
        <div>
          <Button type="submit">Verify payment</Button>
        </div>
      ) : null}
      {isConfirming && transfer ? (
        <ConfirmDialog
          title="Verify this payment?"
          text="The lot can be released after this. You cannot undo this."
          details={[
            { label: 'Amount', value: formatPkr(amount), strong: true },
            { label: 'Company', value: companyName },
            { label: 'Invoice', value: `${payment.id}, ${payment.reference}` },
            { label: 'Sender', value: transfer.sender },
            { label: 'Bank transaction', value: transfer.bankNumber },
            ...(needs ? [{ label: 'Note', value: note.trim() }] : []),
          ]}
          confirmLabel={`Verify ${formatPkr(amount)}`}
          error={error}
          loading={request.loading}
          onConfirm={() => verify(transfer)}
          onClose={() => setIsConfirming(false)}
        />
      ) : null}
    </form>
  );
}

/** Both texts must be readable to compare them, so nothing is cut off. */
const Wrapped = ({ children }: { children: string }) => (
  <span className={styles.wrapped}>{children}</span>
);

const toResult = (isSame: boolean) => (
  <span key="result" className={isSame ? styles.match : styles.differs}>
    {isSame ? 'Match' : 'Differs'}
  </span>
);

function describeDifferences(comparison: ReturnType<typeof compareTransfer>): string {
  const names = [
    comparison.reference ? [] : ['the reference'],
    comparison.number ? [] : ['the transfer number'],
    comparison.sender ? [] : ['the sender'],
  ].flat();
  const last = names.pop() ?? '';
  const all = names.length > 0 ? `${names.join(', ')} and ${last}` : last;
  return `${all} ${names.length > 0 ? 'differ' : 'differs'}`;
}
