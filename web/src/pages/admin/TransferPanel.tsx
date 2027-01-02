import { useState, type ReactNode } from 'react';

import { addTransfer, correctTransfer, setNeedsRefund } from '@/api/recyclerPayments';
import { Button } from '@/components/Button';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { DetailList } from '@/components/DetailList';
import { Notice, NoticeBox } from '@/components/Notice';
import { ReasonDialog } from '@/components/ReasonDialog';
import { SidePanel } from '@/components/SidePanel';
import { StatusLabel } from '@/components/StatusLabel';
import { TextField } from '@/components/TextField';
import { TextButton } from '@/components/TextLink';
import { Timeline } from '@/components/Timeline';
import { useForm } from '@/hooks/useForm';
import { useHandled } from '@/hooks/useHandled';
import { useRequest } from '@/hooks/useRequest';
import type { TransferFields, TransferRecord } from '@/types/recyclerPayment';
import type { IsoDate } from '@/types/submission';
import { formatPkr } from '@/utils/formatPkr';
import { describeHandled, messages } from '@/utils/messages';
import { formatMoment } from '@/utils/moments';
import { formatDate } from '@/utils/pakistanTime';
import { parseAmount } from '@/utils/parseAmount';
import { checkTransferFields, cleanTransferFields } from '@/utils/transferFields';

import styles from './RecyclerPaymentsPage.module.css';

type TransferPanelProps = {
  transfer: TransferRecord;
  /** Such as that it was just added. */
  note?: string;
  reload: () => void;
  onClose: () => void;
  onOpen: (id: string) => void;
};

/** Money that the bank received. The app keeps what the statement says, and moves nothing. */
export function TransferPanel({ transfer, note, reload, onClose, onOpen }: TransferPanelProps) {
  const { id, version, amount, matched, refund, cancelledSale, needsRefund, suggestions } = transfer;
  const { notice, setNotice } = useHandled(transfer);
  const [done, setDone] = useState(note);
  const [asked, setAsked] = useState<'correct' | 'refund' | 'unmark'>();
  const [error, setError] = useState<string>();
  const request = useRequest();
  const close = () => setAsked(undefined);
  function finish(text: string) {
    close();
    setNotice(undefined);
    setDone(text);
    reload();
  }
  function refuse(text: string) {
    close();
    setDone(undefined);
    setNotice(text);
    reload();
  }
  if (asked === 'correct' && !matched && !refund) {
    return (
      <TransferForm
        key={version}
        recordId={id}
        title={`Correct ${id}`}
        first={transfer}
        today={transfer.today}
        question={{ title: 'Correct this transfer?', text: 'What it said before stays in the history.' }}
        confirmLabel="Save correction"
        send={(fields) => correctTransfer(id, { ...fields, version })}
        onDone={() => finish(`${id} is corrected.`)}
        onRefused={refuse}
        onClose={close}
      />
    );
  }
  function setRefund(reason?: string) {
    setError(undefined);
    void request.run(
      () => setNeedsRefund(id, { version, reason }),
      (answer) => {
        if (answer.ok) return finish(reason ? `${id} needs a refund.` : `${id} is unmatched again.`);
        if (answer.error === 'network') return setError(messages.noConnection);
        refuse(answer.error === 'handled' ? describeHandled(answer.by) : messages.tryAgain);
      },
    );
  }
  const dialog = { error, loading: request.loading, onClose: close };
  const ask = (next: typeof asked) => () => {
    setError(undefined);
    setDone(undefined);
    setAsked(next);
  };
  return (
    <SidePanel
      recordId={id}
      title={`Bank transfer ${id}`}
      subtitle={`${formatPkr(amount)}, received ${formatDate(transfer.receivedOn)}`}
      onClose={onClose}
      footer={
        matched ? null : refund ? (
          <Button variant="secondary" onClick={ask('unmark')}>
            Remove refund mark
          </Button>
        ) : (
          <>
            {needsRefund ? null : (
              <Button variant="secondary" onClick={ask('refund')}>
                Needs a refund
              </Button>
            )}
            <Button variant="secondary" onClick={ask('correct')}>
              Correct
            </Button>
          </>
        )
      }
    >
      {notice ? <Notice tone="warning">{notice}</Notice> : null}
      {done && !notice ? <Notice tone="success">{done}</Notice> : null}
      <DetailList
        items={[
          {
            label: 'Status',
            value: (
              <StatusLabel
                label={matched ? 'Matched' : needsRefund ? 'Needs a refund' : 'Unmatched'}
                tone={matched ? 'success' : 'warning'}
              />
            ),
          },
          { label: 'Amount', value: formatPkr(amount), strong: true },
          { label: 'Sender', value: transfer.sender },
          { label: 'Reference', value: transfer.reference },
          { label: 'Bank transaction', value: transfer.bankNumber },
          { label: 'Received', value: formatDate(transfer.receivedOn) },
          {
            label: 'Added by',
            value: `${transfer.recorded.by}, ${formatMoment(transfer.recorded.at)}`,
          },
        ]}
      />
      {matched ? (
        <p>
          It paid {matched.lot} for {matched.companyName}.{' '}
          <TextButton onClick={() => onOpen(matched.invoiceId)}>Open {matched.invoiceId}</TextButton>
        </p>
      ) : null}
      {needsRefund ? (
        <NoticeBox title="Needs a refund">
          {refund
            ? `${refund.by}, ${formatMoment(refund.at)}: ${refund.reason} `
            : cancelledSale
              ? `The sale of ${cancelledSale.lot} was cancelled. `
              : ''}
          Return the money from the EcoValyze bank account. This app only records it. It does not
          return money, and does not know if anybody did.
          {cancelledSale ? (
            <>
              {' '}
              <TextButton onClick={() => onOpen(cancelledSale.invoiceId)}>
                Open {cancelledSale.invoiceId}
              </TextButton>
            </>
          ) : null}
        </NoticeBox>
      ) : null}
      {matched || refund ? null : (
        <section className={styles.section}>
          <h3 className={styles.title}>Invoices that it may be for</h3>
          {suggestions.length > 0 ? (
            <DetailList
              items={suggestions.map((item) => ({
                label: `${item.lot}, ${item.companyName}, ${formatPkr(item.amount)}`,
                value: (
                  <TextButton onClick={() => onOpen(item.invoiceId)}>
                    Open {item.invoiceId}
                  </TextButton>
                ),
              }))}
            />
          ) : (
            <p>No unpaid invoice has this amount or reference.</p>
          )}
        </section>
      )}
      {transfer.corrections.length > 0 ? (
        <section className={styles.section}>
          <h3 className={styles.title}>Corrections</h3>
          <Timeline
            items={transfer.corrections.map(({ by, at, before }) => ({
              title: `Corrected by ${by}, ${formatMoment(at)}`,
              caption: `Before: ${formatPkr(before.amount)}, ${before.sender}, ${before.reference}, ${before.bankNumber}, ${formatDate(before.receivedOn)}`,
              done: true,
            }))}
          />
        </section>
      ) : null}
      {asked === 'refund' ? (
        <ReasonDialog
          {...dialog}
          title="Does this money need a refund?"
          text="Write why it belongs to no invoice. Only admins see this."
          placeholder="For example, the company paid twice"
          confirm={{
            title: 'Mark this transfer?',
            text: 'It cannot pay an invoice until the mark is removed. This does not return the money.',
            details: [
              { label: 'Amount', value: formatPkr(amount), strong: true },
              { label: 'Sender', value: transfer.sender },
              { label: 'Bank transaction', value: transfer.bankNumber },
            ],
            label: 'Needs a refund',
          }}
          onConfirm={setRefund}
        />
      ) : asked === 'unmark' ? (
        <ConfirmDialog
          {...dialog}
          title="Remove the refund mark?"
          text="The transfer can pay an invoice again. Do this only when the money was not returned."
          details={[
            { label: 'Amount', value: formatPkr(amount), strong: true },
            { label: 'Sender', value: transfer.sender },
          ]}
          confirmLabel="Remove mark"
          onConfirm={() => setRefund()}
        />
      ) : null}
    </SidePanel>
  );
}

type AddTransferPanelProps = {
  today: IsoDate;
  onClose: () => void;
  onDone: (id: string) => void;
};

export function AddTransferPanel({ today, onClose, onDone }: AddTransferPanelProps) {
  const [notice, setNotice] = useState<string>();
  return (
    <TransferForm
      recordId="new"
      title="Add bank transfer"
      today={today}
      question={{
        title: 'Add this transfer?',
        text: 'Check it against the bank statement. Adding it does not pay an invoice yet.',
      }}
      confirmLabel="Add transfer"
      send={addTransfer}
      top={notice ? <Notice tone="warning">{notice}</Notice> : null}
      onDone={(answer) => onDone(answer?.id ?? '')}
      onRefused={setNotice}
      onClose={onClose}
    />
  );
}

type Answer =
  | Awaited<ReturnType<typeof addTransfer>>
  | Awaited<ReturnType<typeof correctTransfer>>;
type TransferFormProps = {
  recordId: string;
  title: string;
  first?: TransferFields;
  today: IsoDate;
  question: { title: string; text: string };
  confirmLabel: string;
  top?: ReactNode;
  send: (fields: TransferFields) => Promise<Answer>;
  onDone: (data: { id: string } | undefined) => void;
  onRefused: (text: string) => void;
  onClose: () => void;
};

function TransferForm({
  recordId,
  title,
  first,
  today,
  question,
  confirmLabel,
  top,
  send,
  onDone,
  onRefused,
  onClose,
}: TransferFormProps) {
  const [isConfirming, setIsConfirming] = useState(false);
  const [error, setError] = useState<string>();
  const request = useRequest();
  const toFields = (values: Record<keyof TransferFields, string>): TransferFields =>
    cleanTransferFields({ ...values, amount: parseAmount(values.amount) });
  const { values, field, submit, setFieldErrors } = useForm({
    initialValues: {
      amount: first ? formatPkr(first.amount).replace('PKR ', '') : '',
      sender: first?.sender ?? '',
      reference: first?.reference ?? '',
      bankNumber: first?.bankNumber ?? '',
      receivedOn: first?.receivedOn ?? '',
    },
    validate: (current) => checkTransferFields(toFields(current), today),
  });
  const { ref: amountRef, ...amount } = field('amount');
  const { ref: senderRef, ...sender } = field('sender');
  const { ref: referenceRef, ...reference } = field('reference');
  const { ref: numberRef, ...bankNumber } = field('bankNumber');
  const { ref: dateRef, ...receivedOn } = field('receivedOn');
  const fields = toFields(values);

  function ask() {
    setError(undefined);
    void submit(
      () => Promise.resolve(),
      () => setIsConfirming(true),
    );
  }
  function save() {
    setError(undefined);
    void request.run(
      () => send(fields),
      (answer) => {
        if (answer.ok) return onDone(answer.data);
        if (answer.error === 'network') return setError(messages.noConnection);
        setIsConfirming(false);
        if (answer.error === 'invalid') return setFieldErrors(answer.fields);
        if (answer.error === 'numberUsed') {
          const where = `${answer.id}${answer.lot ? `, for ${answer.lot}` : ''}`;
          return setFieldErrors({
            bankNumber: `This transaction was already added as ${where}, received ${formatDate(answer.receivedOn)}.`,
          });
        }
        onRefused(answer.error === 'handled' ? describeHandled(answer.by) : messages.tryAgain);
      },
    );
  }
  return (
    <SidePanel
      recordId={recordId}
      title={title}
      subtitle="From the EcoValyze bank statement"
      onClose={onClose}
      footer={<Button onClick={ask}>{confirmLabel}</Button>}
    >
      {top}
      <form
        noValidate
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          ask();
        }}
      >
        <TextField
          {...amount}
          ref={amountRef}
          label="Amount"
          prefix="PKR"
          inputMode="numeric"
          autoComplete="off"
        />
        <TextField {...sender} ref={senderRef} label="Sender" autoComplete="off" />
        <TextField
          {...reference}
          ref={referenceRef}
          label="Reference"
          hint="As the sender wrote it, such as LOT-0011"
          autoComplete="off"
        />
        <TextField
          {...bankNumber}
          ref={numberRef}
          label="Bank transaction number"
          autoComplete="off"
        />
        <TextField {...receivedOn} ref={dateRef} label="Date received" type="date" max={today} />
        {/* So Enter in a field works, as the button is outside the form. */}
        <button type="submit" hidden />
      </form>
      {isConfirming ? (
        <ConfirmDialog
          title={question.title}
          text={question.text}
          details={[
            { label: 'Amount', value: formatPkr(fields.amount), strong: true },
            { label: 'Sender', value: fields.sender },
            { label: 'Reference', value: fields.reference },
            { label: 'Bank transaction', value: fields.bankNumber },
            { label: 'Received', value: formatDate(fields.receivedOn) },
          ]}
          confirmLabel={confirmLabel}
          error={error}
          loading={request.loading}
          onConfirm={save}
          onClose={() => setIsConfirming(false)}
        />
      ) : null}
    </SidePanel>
  );
}
