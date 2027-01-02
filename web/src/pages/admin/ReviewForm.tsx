import { useCallback, useId, useRef, useState, type ReactNode } from 'react';

import { askForPhotos, declineSubmission, getReviewPrice, sendOffer } from '@/api/submissions';
import { Button } from '@/components/Button';
import { ComboField } from '@/components/ComboField';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Notice } from '@/components/Notice';
import { SidePanel } from '@/components/SidePanel';
import { TextAreaField } from '@/components/TextAreaField';
import { TextButton } from '@/components/TextLink';
import { useLiveData } from '@/hooks/useLiveData';
import { useRequest } from '@/hooks/useRequest';
import type { DamageId, ReviewPrice, SubmissionRecord } from '@/types/adminSubmission';
import type { Pkr } from '@/types/submission';
import { formatAmount, formatPkr } from '@/utils/formatPkr';
import { describeHandled, messages } from '@/utils/messages';

import { Confidence } from './Confidence';
import { DeviceFacts, Fact } from './DeviceFacts';
import { describeSubmission } from './SubmissionPanel';
import styles from './SubmissionsPage.module.css';

type ReviewFormProps = {
  record: SubmissionRecord;
  review: NonNullable<SubmissionRecord['review']>;
  notice: ReactNode;
  onClose: () => void;
  onDone: (text: string) => void;
  /** Nothing was done, because something changed. The record loads again. */
  onRefused: (text: string) => void;
};
type Answer = { ok: true } | { ok: false; error: string; by?: string };
type Outcome = 'photos' | 'decline';

/** An admin chooses the model and the damage. The price always comes from the API. */
export function ReviewForm({
  record,
  review,
  notice,
  onClose,
  onDone,
  onRefused,
}: ReviewFormProps) {
  const { reference, version, customerName, suggestion, differentModel } = record;
  const [modelId, setModelId] = useState(review.initial.modelId);
  const [damage, setDamage] = useState(review.initial.damage);
  const [outcome, setOutcome] = useState<Outcome>();
  /** The price that the admin confirms. Another one is never sent. */
  const [confirmed, setConfirmed] = useState<Pkr>();
  const { lastResult, loading, reload } = useLiveData(
    useCallback(() => getReviewPrice(reference, { modelId, damage }), [reference, modelId, damage]),
  );
  const price = lastResult?.ok ? lastResult.data : undefined;
  const send = useAction({ onRefused, close: () => setConfirmed(undefined) });
  const model = review.models.find(({ id }) => id === modelId);
  const offerNoun = differentModel ? 'New offer' : 'Offer';
  const panel = {
    recordId: reference,
    title: reference,
    subtitle: describeSubmission(record),
    onClose,
  };

  if (outcome) {
    return (
      <ReasonForm
        outcome={outcome}
        record={record}
        panel={panel}
        onBack={() => setOutcome(undefined)}
        onDone={onDone}
        onRefused={onRefused}
      />
    );
  }

  const amount = price?.status === 'price' ? price.amount : undefined;
  return (
    <SidePanel
      {...panel}
      footer={
        <div className={styles.offer}>
          <div className={styles.offerTop}>
            <span className={styles.fact}>
              <span className={styles.caption}>{offerNoun}</span>
              <span role="status" className={styles.amount}>
                {amount === undefined
                  ? price
                    ? 'No price'
                    : lastResult
                      ? 'Not loaded'
                      : 'Calculating'
                  : formatPkr(amount)}
              </span>
            </span>
            <Button
              aria-disabled={loading || amount === undefined}
              onClick={() => {
                send.clear();
                setConfirmed(amount);
              }}
            >
              {differentModel ? 'Send new offer' : 'Send offer'}
            </Button>
          </div>
          <div className={styles.links}>
            <TextButton onClick={() => setOutcome('photos')}>Ask for new photos</TextButton>
            <TextButton onClick={() => setOutcome('decline')}>Cannot make an offer</TextButton>
          </div>
        </div>
      }
    >
      {notice}
      <DeviceFacts record={record} differentModel={differentModel} />
      {suggestion && !differentModel ? (
        <div className={styles.facts}>
          <Fact label="AI suggestion" value={suggestion.model} />
          <span className={styles.fact}>
            <span className={styles.caption}>Confidence</span>
            <span className={styles.strong}>
              <Confidence value={suggestion.confidence} />
            </span>
          </span>
        </div>
      ) : null}
      <ComboField
        label="Confirmed model"
        value={modelId}
        options={review.models.map(({ id, brand, name }) => ({
          value: id,
          label: `${brand} ${name}`,
        }))}
        placeholder="Search brand or model"
        noMatch="No models match. Check the spelling."
        onChange={setModelId}
      />
      <DamageFields options={review.damage} value={damage} onChange={setDamage} />
      {lastResult?.ok === false ? (
        <Notice tone="error">
          {messages.noConnection} <TextButton onClick={reload}>Try again</TextButton>
        </Notice>
      ) : null}
      {price ? <PriceParts price={price} /> : null}
      {confirmed === undefined || !model ? null : (
        <ConfirmDialog
          title={differentModel ? 'Send this new offer?' : 'Send this offer?'}
          text={
            differentModel?.agreedAmount === undefined
              ? 'The customer sees it straight away and can accept or decline.'
              : `It replaces the agreed ${formatPkr(differentModel.agreedAmount)}. If the customer accepts it, they choose a new pickup.`
          }
          details={[
            { label: 'Amount', value: formatPkr(confirmed), strong: true },
            { label: 'Recipient', value: customerName },
            { label: 'Reference', value: reference },
            { label: 'Device', value: `${model.brand} ${model.name}` },
          ]}
          confirmLabel={`Send ${formatPkr(confirmed)}`}
          loading={send.loading}
          error={send.error}
          onClose={() => setConfirmed(undefined)}
          onConfirm={() =>
            send.run(
              () =>
                sendOffer(reference, {
                  version,
                  choice: { modelId, damage },
                  shownAmount: confirmed,
                }),
              () =>
                onDone(`${offerNoun} of ${formatPkr(confirmed)} sent to ${customerName}, ${reference}.`),
            )
          }
        />
      )}
    </SidePanel>
  );
}

/** Sends one decision. What was refused closes the dialog, and a lost connection keeps it open. */
function useAction({
  onRefused,
  close,
}: {
  onRefused: (text: string) => void;
  close: () => void;
}) {
  const { loading, run } = useRequest();
  const [error, setError] = useState<string>();
  return {
    loading,
    error,
    clear: () => setError(undefined),
    run: (request: () => Promise<Answer>, onSuccess: () => void) => {
      setError(undefined);
      void run(request, (answer) => {
        if (answer.ok) return onSuccess();
        if (answer.error === 'network') return setError(messages.noConnection);
        close();
        if (answer.error === 'handled') return onRefused(describeHandled(answer.by));
        onRefused(answer.error === 'priceChanged' ? messages.priceChanged : messages.tryAgain);
      });
    },
  };
}

type DamageFieldsProps = {
  options: readonly { id: DamageId; label: string; amount: Pkr }[];
  value: readonly DamageId[];
  onChange: (value: DamageId[]) => void;
};

function DamageFields({ options, value, onChange }: DamageFieldsProps) {
  const id = useId();
  return (
    <fieldset>
      <legend className={styles.title}>Damage</legend>
      {options.map((option) => (
        <label key={option.id} className={styles.damage}>
          <input
            type="checkbox"
            checked={value.includes(option.id)}
            aria-labelledby={`${id}-${option.id}`}
            aria-describedby={`${id}-${option.id}-amount`}
            onChange={(event) =>
              onChange(
                event.target.checked
                  ? [...value, option.id]
                  : value.filter((item) => item !== option.id),
              )
            }
          />
          <span id={`${id}-${option.id}`}>{option.label}</span>
          <span id={`${id}-${option.id}-amount`}>{formatAmount(option.amount)}</span>
        </label>
      ))}
    </fieldset>
  );
}

const noPriceTexts: Record<Extract<ReviewPrice, { status: 'noPrice' }>['reason'], string> = {
  ratesOutdated:
    'The material rates are out of date. Check and publish them on the Rates page before you send an offer.',
  noRate: 'There is no rate for this model, so no price can be calculated.',
  tooLow: 'The deductions are higher than the value of the materials, so there is nothing to pay.',
};

function PriceParts({ price }: { price: ReviewPrice }) {
  if (price.status === 'noPrice') {
    return (
      <Notice tone="warning" title="No offer is possible.">
        {noPriceTexts[price.reason]}
      </Notice>
    );
  }
  const { recoverableMaterials, condition, collectionAndProcessing, platformMargin } =
    price.breakdown;
  const lines: [string, Pkr][] = [
    ['Recoverable materials', recoverableMaterials],
    ['Condition', condition],
    ['Collection and processing', collectionAndProcessing],
    ['Platform margin', platformMargin],
  ];
  return (
    <section>
      <h3 className={styles.title}>Price breakdown</h3>
      <dl>
        {lines.map(([label, value]) => (
          <div key={label} className={styles.line}>
            <dt>{label}</dt>
            <dd>{formatAmount(value)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** The API has the same rule. */
const shortestReason = 10;

const outcomes = {
  photos: {
    title: 'Ask for new photos',
    text: 'The customer gets a message and can add photos in the app. The device stays under review.',
    picks: [
      ['Blurred', 'The photos are blurred. Please take them again in good light.'],
      [
        'Screen is off',
        'We cannot see if the screen works. Please add a photo with the phone switched on.',
      ],
      ['No model label', 'Please add a photo of the model label or the About phone screen.'],
    ],
    question: 'Ask for new photos?',
    effect: 'The customer sees this reason. The device stays under review.',
    confirm: 'Ask for photos',
    send: askForPhotos,
  },
  decline: {
    title: 'Cannot make an offer',
    text: 'The submission closes and its status changes to Declined.',
    picks: [
      ['Model not bought', 'We do not buy this model yet.'],
      ['Too damaged', 'The damage is too heavy for us to recover enough material.'],
      ['Locked', 'The phone is still locked to another account.'],
    ],
    question: 'Decline this device?',
    effect: 'The customer sees this reason. The status changes to Declined.',
    confirm: 'Decline device',
    send: declineSubmission,
  },
} as const;

type ReasonFormProps = {
  outcome: Outcome;
  record: SubmissionRecord;
  panel: { recordId: string; title: string; subtitle: string; onClose: () => void };
  onBack: () => void;
  onDone: (text: string) => void;
  onRefused: (text: string) => void;
};

/** There is no offer without a reason that the customer can read. */
function ReasonForm({ outcome, record, panel, onBack, onDone, onRefused }: ReasonFormProps) {
  const { reference, version, customerName, differentModel } = record;
  const { title, text, picks, question, effect, confirm, send } = outcomes[outcome];
  const field = useRef<HTMLTextAreaElement>(null);
  const [reason, setReason] = useState('');
  const [isTried, setIsTried] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const action = useAction({ onRefused, close: () => setIsConfirming(false) });
  const written = reason.trim();
  const problem =
    written.length >= shortestReason
      ? undefined
      : written
        ? `Write at least ${shortestReason} characters.`
        : 'Write a reason before you continue.';

  function next() {
    setIsTried(true);
    action.clear();
    if (problem) field.current?.focus();
    else setIsConfirming(true);
  }
  return (
    <SidePanel
      {...panel}
      footer={
        <>
          <Button variant="secondary" onClick={onBack}>
            Back to review
          </Button>
          <Button onClick={next}>Continue</Button>
        </>
      }
    >
      <DeviceFacts record={record} differentModel={differentModel} />
      <div>
        <h3 className={styles.title}>{title}</h3>
        <p>
          {text}
          {outcome === 'decline' && differentModel
            ? ' The device is still with the customer, and there is nothing to pay.'
            : null}
        </p>
      </div>
      <div className={styles.picks}>
        {picks.map(([name, pick]) => (
          <Button key={name} variant="secondary" size="small" onClick={() => setReason(pick)}>
            {name}
          </Button>
        ))}
      </div>
      <TextAreaField
        ref={field}
        label="Reason the customer will see"
        placeholder="Write the reason in simple words"
        value={reason}
        error={isTried ? problem : undefined}
        onChange={setReason}
      />
      {isConfirming ? (
        <ConfirmDialog
          title={question}
          text={effect}
          details={[
            { label: 'Recipient', value: customerName },
            { label: 'Reference', value: reference },
            { label: 'Device', value: record.deviceName },
            { label: 'Reason', value: written },
          ]}
          confirmLabel={confirm}
          loading={action.loading}
          error={action.error}
          onClose={() => setIsConfirming(false)}
          onConfirm={() =>
            action.run(
              () => send(reference, { version, reason: written }),
              () =>
                onDone(
                  outcome === 'photos'
                    ? `New photos asked from ${customerName}, ${reference}.`
                    : `${reference} is declined. ${customerName} can see the reason.`,
                ),
            )
          }
        />
      ) : null}
    </SidePanel>
  );
}
