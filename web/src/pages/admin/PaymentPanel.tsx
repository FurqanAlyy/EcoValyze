import { useId, useState, type ReactNode } from 'react';

import { cancelSale, extendDeadline, refuseTransfer } from '@/api/recyclerPayments';
import { sealAgain } from '@/api/releases';
import { getHandoverAddress, getNewAuctionAddress } from '@/auth/access';
import { Button, ButtonLink } from '@/components/Button';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { DetailList, type Detail } from '@/components/DetailList';
import { Notice, NoticeBox } from '@/components/Notice';
import { RadioGroup } from '@/components/RadioGroup';
import { ReasonDialog } from '@/components/ReasonDialog';
import { SidePanel } from '@/components/SidePanel';
import { StatusLabel } from '@/components/StatusLabel';
import { TextButton } from '@/components/TextLink';
import { useHandled } from '@/hooks/useHandled';
import { useRequest } from '@/hooks/useRequest';
import { invoiceStatusLabels, paymentMethodLabels } from '@/types/invoice';
import type { PaymentRecord } from '@/types/recyclerPayment';
import { describeLot } from '@/utils/categories';
import { formatPkr } from '@/utils/formatPkr';
import { describeHandled, messages } from '@/utils/messages';
import { formatDeadline, formatMoment } from '@/utils/moments';
import { formatDate } from '@/utils/pakistanTime';
import { signatureSize } from '@/utils/signature';

import { ActionHistory } from './ActionHistory';
import { MatchForm } from './MatchForm';
import { describeLock, paymentTones } from './paymentTexts';
import styles from './RecyclerPaymentsPage.module.css';
import { ReleaseForm, type SealCheck } from './ReleaseForm';
import { SealPanel } from './SealPanels';

type PaymentPanelProps = {
  payment: PaymentRecord;
  reload: () => void;
  onClose: () => void;
  /** Opens a bank transfer instead, or "new" to add one. */
  onOpen: (id: string) => void;
};

/** What was done stays above the record, which then already shows the next step. */
export function PaymentPanel({ payment, reload, onClose, onOpen }: PaymentPanelProps) {
  const { notice, setNotice } = useHandled(payment, 'The recycler');
  const [note, setNote] = useState<string>();
  return (
    <PaymentContent
      // With another version, nothing that was filled in for the old one can be sent.
      key={payment.version}
      payment={payment}
      top={
        <>
          {notice ? <Notice tone="warning">{notice}</Notice> : null}
          {note && !notice ? <Notice tone="success">{note}</Notice> : null}
        </>
      }
      onClose={onClose}
      onOpen={onOpen}
      onDone={(text) => {
        setNotice(undefined);
        setNote(text);
        reload();
      }}
      onRefused={(text) => {
        setNote(undefined);
        setNotice(text);
        reload();
      }}
    />
  );
}

type PaymentContentProps = {
  payment: PaymentRecord;
  top: ReactNode;
  onClose: () => void;
  onOpen: (id: string) => void;
  onDone: (text: string) => void;
  onRefused: (text: string) => void;
};

function PaymentContent({ payment, top, onClose, onOpen, onDone, onRefused }: PaymentContentProps) {
  const { id, version, lot, companyName, amount, status, release, hasWaitingTransfer } = payment;
  const [isMatching, setIsMatching] = useState(false);
  const [isSealing, setIsSealing] = useState(false);
  const [sealCheck, setSealCheck] = useState<SealCheck | null>(null);
  const [deadline, setDeadline] = useState<string | null>(null);
  const [wasTried, setWasTried] = useState(false);
  const [asked, setAsked] = useState<'refuse' | 'extend' | 'cancel'>();
  const [error, setError] = useState<string>();
  const request = useRequest();
  const formId = useId();
  const waitingId = useId();

  const isVerifying = status === 'verifying';
  const isOverdue = status === 'overdue';
  const canMatch = isOverdue || status === 'due' || status === 'refused' || status === 'failed';
  const showsMatch = isVerifying || (canMatch && (hasWaitingTransfer || isMatching));

  if (isSealing && release === 'sealBroken') {
    return (
      <SealPanel
        lot={{
          lot,
          version,
          deviceCount: payment.deviceCount,
          category: payment.category,
          weightGrams: payment.expectedGrams,
          maxDifferencePercent: payment.maxDifferencePercent,
        }}
        send={(input) => sealAgain(id, input)}
        next="It can be released now."
        onClose={() => setIsSealing(false)}
        onDone={(text) => {
          setIsSealing(false);
          onDone(text);
        }}
        onRefused={(text) => {
          setIsSealing(false);
          onRefused(text);
        }}
      />
    );
  }

  function send(
    action: () => Promise<{ ok: true } | { ok: false; error: string; by?: string }>,
    done: string,
  ) {
    setError(undefined);
    void request.run(action, (answer) => {
      if (answer.ok) {
        setAsked(undefined);
        return onDone(done);
      }
      if (answer.error === 'network') return setError(messages.noConnection);
      setAsked(undefined);
      onRefused(
        answer.error === 'handled'
          ? describeHandled(answer.by, 'The recycler')
          : answer.error === 'beingChecked'
            ? 'A payment is being checked, so the sale was not cancelled.'
            : answer.error === 'transferWaiting'
              ? waitingText
              : messages.tryAgain,
      );
    });
  }
  const ask = (next: typeof asked) => () => {
    setError(undefined);
    setAsked(next);
  };
  const waitingText = `A bank transfer with the reference ${payment.reference} is waiting. Match it, or correct its reference, before you cancel the sale.`;
  const close = () => setAsked(undefined);

  return (
    <SidePanel
      recordId={id}
      title={`${lot}, ${id}`}
      subtitle={`${companyName}, ${describeLot(payment)}`}
      onClose={onClose}
      footer={getFooter()}
    >
      {top}
      <section className={styles.section}>
        <h3 className={styles.title}>1. Payment</h3>
        <DetailList items={getPaymentDetails(payment)} />
        {payment.paid?.transfer ? (
          <div>
            <TextButton onClick={() => onOpen(payment.paid?.transfer?.id ?? id)}>
              Open bank transfer {payment.paid.transfer.id}
            </TextButton>
          </div>
        ) : null}
        {status === 'confirming' ? (
          <p>Only the card provider can confirm this payment. Nothing can be changed here.</p>
        ) : null}
        {showsMatch ? (
          <MatchForm
            id={`${formId}-match`}
            payment={payment}
            hasButton={isOverdue && payment.transfers.length > 0}
            onAdd={() => onOpen('new')}
            onDone={onDone}
            onRefused={onRefused}
          />
        ) : canMatch ? (
          <div>
            <TextButton onClick={() => setIsMatching(true)}>Match a bank transfer</TextButton>
          </div>
        ) : null}
      </section>
      {isOverdue ? (
        <section className={styles.section}>
          <h3 className={styles.title}>What do you want to do?</h3>
          <p>
            Extend the deadline, or cancel the sale and put the lot back in Bulk lots to sell again.{' '}
            {companyName} sees it either way.
          </p>
          <RadioGroup
            label="New deadline"
            value={deadline}
            error={wasTried && !deadline ? 'Choose the new deadline.' : undefined}
            options={payment.deadlines.map((value) => ({ value, label: formatDeadline(value) }))}
            onChange={setDeadline}
          />
          {hasWaitingTransfer ? <p id={waitingId}>{waitingText}</p> : null}
        </section>
      ) : null}
      {status === 'cancelled' ? (
        <section className={styles.section}>
          <h3 className={styles.title}>What happens next</h3>
          <p>
            {payment.canAuctionAgain
              ? 'The lot is in Bulk lots and ready for a new auction.'
              : 'The lot went back to Bulk lots.'}{' '}
            {companyName} sees that the sale was cancelled.
          </p>
          {payment.lateTransfers.map((transfer) => (
            <NoticeBox key={transfer.id} title="Needs a refund">
              {formatPkr(transfer.amount)} from {transfer.sender} came for this sale. The app does
              not return money.{' '}
              <TextButton onClick={() => onOpen(transfer.id)}>Open {transfer.id}</TextButton>
            </NoticeBox>
          ))}
        </section>
      ) : null}
      <section className={styles.section}>
        <h3 className={styles.title}>2. Release lot</h3>
        {renderRelease()}
      </section>
      <ActionHistory items={payment.history} />
      {renderDialog()}
    </SidePanel>
  );

  function getFooter() {
    if (isVerifying) {
      return (
        <>
          <Button variant="danger" onClick={ask('refuse')}>
            Do not accept
          </Button>
          {payment.transfers.length > 0 ? (
            <Button type="submit" form={`${formId}-match`}>
              Verify payment
            </Button>
          ) : null}
        </>
      );
    }
    if (isOverdue) {
      return (
        <>
          <Button
            variant="danger"
            aria-disabled={hasWaitingTransfer}
            aria-describedby={hasWaitingTransfer ? waitingId : undefined}
            onClick={ask('cancel')}
          >
            Cancel sale and sell again
          </Button>
          <Button
            onClick={() => {
              setWasTried(true);
              if (deadline) ask('extend')();
            }}
          >
            Extend deadline
          </Button>
        </>
      );
    }
    if (showsMatch && payment.transfers.length > 0) {
      return (
        <Button type="submit" form={`${formId}-match`}>
          Verify payment
        </Button>
      );
    }
    if (release === 'ready') {
      return (
        <Button type="submit" form={`${formId}-release`}>
          {sealCheck === 'broken' ? 'Report broken seal' : 'Release lot'}
        </Button>
      );
    }
    if (release === 'sealBroken') {
      return <Button onClick={() => setIsSealing(true)}>Weigh and seal again</Button>;
    }
    if (release === 'collected') {
      return (
        <ButtonLink variant="secondary" to={getHandoverAddress(id)} target="_blank">
          Handover record
        </ButtonLink>
      );
    }
    return payment.canAuctionAgain ? (
      <ButtonLink to={getNewAuctionAddress(lot)}>Create auction</ButtonLink>
    ) : null;
  }

  function renderRelease() {
    const { collected, brokenSeal } = payment;
    if (collected) {
      return (
        <>
          <DetailList
            items={[
              { label: 'Collected by', value: collected.by },
              { label: 'Vehicle number', value: collected.vehicle },
              { label: 'Date', value: formatDate(collected.at) },
              { label: 'Seal', value: `${collected.seal}, intact` },
              {
                label: 'Signature',
                value: collected.signature ? (
                  <svg
                    role="img"
                    aria-label={`Signature of ${collected.by}`}
                    viewBox={`0 0 ${signatureSize.width} ${signatureSize.height}`}
                    className={styles.signature}
                  >
                    <path d={collected.signature} />
                  </svg>
                ) : (
                  'On paper'
                ),
              },
              {
                label: 'Recorded by',
                value: `${collected.recordedBy}, ${formatMoment(collected.recordedAt)}`,
              },
            ]}
          />
        </>
      );
    }
    if (release === 'cancelled') return <p>There is nothing to release. The sale was cancelled.</p>;
    if (brokenSeal) {
      return (
        <NoticeBox title="This lot cannot be released">
          Seal {brokenSeal.number} is broken. {brokenSeal.note}
          <br />
          <span className={styles.quiet}>
            {[brokenSeal.by, formatMoment(brokenSeal.at), brokenSeal.photoName]
              .filter(Boolean)
              .join(', ')}
          </span>
        </NoticeBox>
      );
    }
    if (release !== 'ready') {
      return <NoticeBox title="This lot cannot be released">{describeLock(payment)}</NoticeBox>;
    }
    return (
      <ReleaseForm
        id={`${formId}-release`}
        payment={payment}
        sealCheck={sealCheck}
        onSealCheck={setSealCheck}
        onDone={onDone}
        onRefused={onRefused}
      />
    );
  }

  function renderDialog() {
    const details: Detail[] = [
      { label: 'Invoice', value: `${id}, ${lot}` },
      { label: 'Company', value: companyName },
      { label: 'Amount', value: formatPkr(amount), strong: true },
    ];
    const shared = { error, loading: request.loading, onClose: close };
    if (asked === 'refuse' && payment.sent) {
      return (
        <ReasonDialog
          {...shared}
          title="Do not accept this transfer?"
          text={`Write why. ${companyName} sees this reason, and can send the details again.`}
          placeholder="For example, the money has not reached our account"
          confirm={{
            title: 'Refuse this transfer now?',
            text: `The payment stays open, and the lot stays locked.`,
            details: [
              ...details,
              { label: 'Transfer number', value: payment.sent.transferReference },
            ],
            label: 'Do not accept',
          }}
          onConfirm={(reason) =>
            send(
              () => refuseTransfer(id, { version, reason }),
              `The transfer was not accepted. ${companyName} sees the reason.`,
            )
          }
        />
      );
    }
    if (asked === 'extend' && deadline) {
      const until = formatDeadline(deadline);
      return (
        <ConfirmDialog
          {...shared}
          title="Extend this deadline?"
          text="The company sees the new deadline straight away."
          details={[
            ...details,
            { label: 'Was due', value: formatDeadline(payment.dueAt) },
            { label: 'New deadline', value: until },
          ]}
          confirmLabel="Extend deadline"
          onConfirm={() =>
            send(
              () => extendDeadline(id, { version, dueAt: deadline }),
              `${companyName} now has until ${until} to pay ${formatPkr(amount)}.`,
            )
          }
        />
      );
    }
    if (asked === 'cancel') {
      return (
        <ConfirmDialog
          {...shared}
          title="Cancel this sale?"
          text="The lot goes back to Bulk lots. You cannot undo this."
          details={[...details, { label: 'Was due', value: formatDeadline(payment.dueAt) }]}
          confirmLabel="Cancel sale"
          onConfirm={() =>
            send(
              () => cancelSale(id, { version }),
              `Sale of ${lot} cancelled. The lot is ready for a new auction.`,
            )
          }
        />
      );
    }
    return null;
  }
}

function getPaymentDetails(payment: PaymentRecord): Detail[] {
  const { status, amount, dueAt, paid, cancelled, sent, refused, card, transfers } = payment;
  const label = <StatusLabel label={invoiceStatusLabels[status]} tone={paymentTones[status]} />;
  if (paid) {
    return [
      { label: 'Status', value: label },
      { label: 'Amount', value: formatPkr(amount), strong: true },
      { label: 'Method', value: paymentMethodLabels[paid.method] },
      { label: 'Payment reference', value: payment.reference },
      ...(paid.transfer
        ? [{ label: 'Bank transaction', value: paid.transfer.bankNumber }]
        : []),
      {
        label: paid.method === 'card' ? 'Confirmed by' : 'Verified by',
        value: `${paid.by ?? 'The card provider'}, ${formatMoment(paid.at)}`,
      },
      ...(paid.note ? [{ label: 'Note', value: paid.note }] : []),
    ];
  }
  if (cancelled) {
    return [
      { label: 'Status', value: label },
      { label: 'Amount not received', value: formatPkr(amount) },
      { label: 'Was due', value: formatDeadline(dueAt) },
      {
        label: 'Cancelled by',
        value: [cancelled.by, formatMoment(cancelled.at)].filter(Boolean).join(', '),
      },
    ];
  }
  return [
    { label: 'Status', value: label },
    { label: 'Amount', value: formatPkr(amount), strong: true },
    { label: status === 'overdue' ? 'Was due' : 'Due', value: formatDeadline(dueAt) },
    ...(sent
      ? [
          { label: 'Transfer number', value: sent.transferReference },
          { label: 'Sent', value: formatMoment(sent.at) },
          ...(sent.receiptName ? [{ label: 'Receipt', value: sent.receiptName }] : []),
        ]
      : card
        ? [{ label: 'Card payment', value: card.reason ?? formatMoment(card.startedAt) }]
        : refused
          ? [
              {
                label: 'Not accepted',
                value: [refused.by, formatMoment(refused.at)].filter(Boolean).join(', '),
              },
              { label: 'Reason', value: refused.reason },
            ]
          : [
              {
                label: 'Bank transfer',
                value: payment.hasWaitingTransfer
                  ? `${transfers.length} to check`
                  : 'None received',
              },
            ]),
  ];
}
