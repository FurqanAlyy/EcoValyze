import { useState } from 'react';
import { useNavigate } from 'react-router';

import { cancelAuction, saveAuction } from '@/api/adminAuctions';
import { addresses, getAdminAuctionAddress } from '@/auth/access';
import { PageLayout } from '@/components/AppLayout';
import { Button, ButtonLink } from '@/components/Button';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { DetailList } from '@/components/DetailList';
import { Notice } from '@/components/Notice';
import { PageHeader } from '@/components/PageHeader';
import { PriceStepChart } from '@/components/PriceStepChart';
import { SelectField } from '@/components/SelectField';
import { TextField } from '@/components/TextField';
import { useForm } from '@/hooks/useForm';
import type { PageNote } from '@/hooks/usePageNote';
import { useRequest } from '@/hooks/useRequest';
import { useServerTime } from '@/hooks/useServerTime';
import type { LotForAuction } from '@/types/adminAuction';
import type { PriceStep } from '@/types/auction';
import type { IsoDate } from '@/types/submission';
import { checkPlan, getWholeCourse, type AuctionPlan } from '@/utils/auctionPlan';
import { categoryLabels, formatWeight } from '@/utils/categories';
import { formatPkr } from '@/utils/formatPkr';
import { describeHandled, messages } from '@/utils/messages';
import { formatMoment } from '@/utils/moments';
import { formatTime, formatWeekday } from '@/utils/pakistanTime';
import type { ServerClock } from '@/utils/serverClock';

import styles from './AuctionPage.module.css';
import {
  describeCourse,
  describeDrop,
  getKeyMoments,
  getWarnings,
  intervalOptions,
  timeOptions,
  toIso,
  toPlan,
  type AuctionValues,
} from './auctionTexts';

type AuctionFormProps = {
  title: string;
  lots: readonly LotForAuction[];
  days: readonly IsoDate[];
  initialValues: AuctionValues;
  clock: ServerClock;
  /** The draft or scheduled auction that is changed. Missing for a new one. */
  existing?: { id: string; version: number; isScheduled: boolean };
  /** Another admin changed it, or a seal is open. */
  notice?: string;
  /** After saving: what was done. Nothing can be changed then until the auction is opened again. */
  savedNote?: string;
  /** Nothing was done, because something changed. */
  onRefused: (text: string) => void;
};

const saveErrors = {
  notEditable: 'This auction has started or ended, so nothing can be changed any more.',
  lotNotSealed: 'This lot has no closed seal. Weigh and seal it first.',
  lotInAuction: 'Another auction was made for this lot in the meantime.',
  notFound: messages.tryAgain,
  notAllowed: messages.tryAgain,
} as const;

export function AuctionForm({
  title,
  lots,
  days,
  initialValues,
  clock,
  existing,
  notice,
  savedNote,
  onRefused,
}: AuctionFormProps) {
  const navigate = useNavigate();
  const now = useServerTime(clock, 15_000);
  const [asked, setAsked] = useState<'schedule' | 'cancel'>();
  const [error, setError] = useState<string>();
  const request = useRequest();
  const { values, field, submit, setFieldErrors } = useForm({
    initialValues,
    validate: (current: AuctionValues) => {
      const errors = checkPlan(toPlan(current), now);
      return {
        lot: lots.some((item) => item.lot === current.lot) ? undefined : 'Choose a lot.',
        startingPrice: errors.startingPrice,
        minimum: errors.minimum,
        drop: errors.drop,
        interval: errors.interval,
        day: current.day ? undefined : 'Choose a day.',
        startsAt: current.day ? errors.startsAt : undefined,
        closesAt: current.day && !errors.startsAt ? errors.closesAt : undefined,
      };
    },
  });
  const { ref: lotRef, ...lotField } = field('lot');
  const { ref: startingRef, ...starting } = field('startingPrice');
  const { ref: minimumRef, ...minimum } = field('minimum');
  const { ref: dropRef, ...drop } = field('drop');
  const { ref: intervalRef, ...interval } = field('interval');
  const { ref: dayRef, ...day } = field('day');
  const { ref: startsRef, ...starts } = field('startsAt');
  const { ref: closesRef, ...closes } = field('closesAt');

  const plan = toPlan(values);
  const isValid = Object.keys(checkPlan(plan, now)).length === 0;
  const lot = lots.find((item) => item.lot === values.lot);
  const warnings = isValid && lot ? getWarnings(plan, lot) : undefined;
  const isScheduled = existing?.isScheduled === true;

  function save(schedule: boolean) {
    setError(undefined);
    void request.run(
      () => saveAuction({ lot: values.lot, ...plan }, { existing, schedule }),
      (answer) => {
        if (answer.ok) {
          const when = formatMoment(toIso(plan.startsAt));
          const note = isScheduled
            ? `The auction of ${values.lot} is changed. It starts ${when}.`
            : schedule
              ? `${values.lot} is scheduled for ${when}.`
              : `${values.lot} saved as a draft.`;
          const state: PageNote = { note };
          void navigate(getAdminAuctionAddress(answer.data.id), { replace: true, state });
          return;
        }
        if (answer.error === 'network') {
          if (asked) setError(messages.noConnection);
          else onRefused(messages.noConnection);
          return;
        }
        setAsked(undefined);
        if (answer.error === 'invalid') return setFieldErrors(answer.fields);
        onRefused(
          answer.error === 'handled' ? describeHandled(answer.by) : saveErrors[answer.error],
        );
      },
    );
  }
  function check(then: () => void) {
    setError(undefined);
    void submit(() => Promise.resolve(), then);
  }
  function cancel({ id, version }: NonNullable<typeof existing>) {
    setError(undefined);
    void request.run(
      () => cancelAuction(id, { version }),
      (answer) => {
        if (answer.ok) {
          const state: PageNote = { note: `The auction of ${values.lot} is cancelled.` };
          void navigate(addresses.adminAuctions, { state });
          return;
        }
        if (answer.error === 'network') return setError(messages.noConnection);
        setAsked(undefined);
        onRefused(
          answer.error === 'handled' ? describeHandled(answer.by) : saveErrors[answer.error],
        );
      },
    );
  }

  const confirmLabel = isScheduled ? 'Save changes' : 'Schedule auction';
  return (
    <PageLayout>
      <PageHeader
        title={title}
        description="The price drops until a recycler accepts it."
        actions={
          savedNote ? (
            <ButtonLink to={addresses.adminAuctions}>Go to auctions</ButtonLink>
          ) : (
            <>
              {existing ? (
                <Button variant="danger" onClick={() => setAsked('cancel')}>
                  Cancel auction
                </Button>
              ) : null}
              {isScheduled ? null : (
                <Button
                  variant="secondary"
                  loading={request.loading && !asked}
                  onClick={() => check(() => save(false))}
                >
                  Save draft
                </Button>
              )}
              <Button onClick={() => check(() => setAsked('schedule'))}>{confirmLabel}</Button>
            </>
          )
        }
      />
      {savedNote ? <Notice tone="success">{savedNote}</Notice> : null}
      {notice ? <Notice tone="warning">{notice}</Notice> : null}
      <div className={styles.form}>
        <fieldset disabled={savedNote !== undefined} className={styles.fields}>
          <div className={styles.lot}>
            <SelectField
              {...lotField}
              ref={lotRef}
              label="Lot"
              // The lot of an auction that exists never changes.
              disabled={existing !== undefined}
              placeholder="Choose a sealed lot"
              options={lots.map((item) => ({
                value: item.lot,
                label: `${item.lot}, ${item.deviceCount} ${categoryLabels[item.category].toLowerCase()}`,
              }))}
            />
            {lot ? (
              <p className={styles.quiet}>
                {formatWeight(lot.weightKg)}, {formatPkr(lot.paid)} paid to customers
                {lot.unpaid > 0 ? `, ${formatPkr(lot.unpaid)} still to pay` : ''}
              </p>
            ) : null}
          </div>
          <section className={styles.section}>
            <h2 className={styles.title}>Price</h2>
            <div className={styles.pair}>
              <TextField
                {...starting}
                ref={startingRef}
                label="Starting price"
                prefix="PKR"
                inputMode="numeric"
                autoComplete="off"
              />
              <TextField
                {...minimum}
                ref={minimumRef}
                label="Minimum price"
                prefix="PKR"
                inputMode="numeric"
                autoComplete="off"
              />
            </div>
            {warnings?.belowCost ? (
              <Notice tone="warning" title="Minimum is below cost.">
                {warnings.belowCost}
              </Notice>
            ) : warnings ? (
              <p className={styles.quiet}>{warnings.aboveCost}</p>
            ) : null}
            <div className={styles.pair}>
              <TextField
                {...drop}
                ref={dropRef}
                label="Price drop"
                prefix="PKR"
                inputMode="numeric"
                autoComplete="off"
              />
              <SelectField {...interval} ref={intervalRef} label="Every" options={intervalOptions} />
            </div>
          </section>
          <section className={styles.section}>
            <h2 className={styles.title}>Time</h2>
            <SelectField
              {...day}
              ref={dayRef}
              label="Day"
              placeholder="Choose a day"
              options={days.map((value) => ({ value, label: formatWeekday(value) }))}
            />
            <div className={styles.pair}>
              <SelectField {...starts} ref={startsRef} label="Start time" options={timeOptions} />
              <SelectField {...closes} ref={closesRef} label="Closing time" options={timeOptions} />
            </div>
            {warnings?.closesEarly ? (
              <Notice tone="warning" title="It closes before it reaches the minimum.">
                {warnings.closesEarly}
              </Notice>
            ) : null}
          </section>
        </fieldset>
        <Preview plan={isValid ? plan : undefined} cost={lot && lot.paid + lot.unpaid} />
      </div>
      {asked === 'schedule' && lot && isValid ? (
        <ConfirmDialog
          title={isScheduled ? 'Save these changes?' : 'Schedule this auction?'}
          text={
            isScheduled
              ? 'Approved recyclers see the new price and time straight away, without the minimum price.'
              : 'Approved recyclers can see the lot straight away, without the minimum price.'
          }
          details={[
            { label: 'Reference', value: lot.lot },
            { label: 'Recipient', value: 'First recycler to accept' },
            { label: 'Starting price', value: formatPkr(plan.startingPrice) },
            { label: 'Minimum price', value: formatPkr(plan.minimum) },
            { label: 'Paid to customers', value: formatPkr(lot.paid) },
            ...(lot.unpaid > 0 ? [{ label: 'Still to pay', value: formatPkr(lot.unpaid) }] : []),
            { label: 'Price drop', value: describeDrop(plan) },
            { label: 'Starts', value: formatMoment(toIso(plan.startsAt)) },
            { label: 'Closes', value: formatTime(toIso(plan.closesAt)) },
          ]}
          confirmLabel={confirmLabel}
          error={error}
          loading={request.loading}
          onConfirm={() => save(true)}
          onClose={() => setAsked(undefined)}
        >
          {warnings?.belowCost ? (
            <Notice tone="warning" title="Minimum is below cost.">
              {warnings.belowCost}
            </Notice>
          ) : null}
          {warnings?.closesEarly ? (
            <Notice tone="warning" title="It closes before it reaches the minimum.">
              {warnings.closesEarly}
            </Notice>
          ) : null}
        </ConfirmDialog>
      ) : null}
      {asked === 'cancel' && existing ? (
        <ConfirmDialog
          title="Cancel this auction?"
          text={
            isScheduled
              ? 'Recyclers do not see it any more. The lot can be put in a new auction. You cannot undo this.'
              : 'The lot can be put in a new auction. You cannot undo this.'
          }
          details={[
            { label: 'Lot', value: values.lot },
            { label: 'Auction', value: isScheduled ? 'Scheduled' : 'Draft' },
          ]}
          confirmLabel="Cancel auction"
          error={error}
          loading={request.loading}
          onConfirm={() => cancel(existing)}
          onClose={() => setAsked(undefined)}
        />
      ) : null}
    </PageLayout>
  );
}

/** With the same price function as the live auction. */
function Preview({ plan, cost }: { plan?: AuctionPlan; cost?: number }) {
  return (
    <section aria-label="Live preview" className={styles.preview}>
      <div>
        <p className={styles.quiet}>Live preview</p>
        <div aria-live="polite">
          {plan ? (
            <>
              <h2 className={styles.headline}>{describeCourse(plan).headline}</h2>
              <p>{describeCourse(plan).detail}</p>
            </>
          ) : (
            <p>Fix the amounts or times to see the price line.</p>
          )}
        </div>
      </div>
      {plan ? (
        <>
          <PriceStepChart
            steps={toSteps(plan)}
            endsAt={toIso(plan.closesAt)}
            adminLines={{ minimum: plan.minimum, paidToCustomers: cost ?? plan.minimum }}
          />
          <DetailList
            items={getKeyMoments(plan).map(({ time, price }) => ({ label: time, value: price }))}
          />
          <p className={styles.quiet}>
            Only admins see the minimum price. Recyclers see the current price, the next price and
            the closing time.
          </p>
        </>
      ) : null}
    </section>
  );
}

function toSteps(plan: AuctionPlan): [PriceStep, ...PriceStep[]] {
  const [, ...later] = getWholeCourse(plan).steps;
  const toStep = ({ price, at }: { price: number; at: number }) => ({ price, at: toIso(at) });
  return [toStep({ price: plan.startingPrice, at: plan.startsAt }), ...later.map(toStep)];
}
