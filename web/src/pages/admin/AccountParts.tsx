import { useState } from 'react';

import { activateAccount, suspendAccount } from '@/api/users';
import { addresses, getPaymentAddress, getPickupDayAddress } from '@/auth/access';
import { Button } from '@/components/Button';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { NoticeBox } from '@/components/Notice';
import { ReasonDialog } from '@/components/ReasonDialog';
import { TextAreaField } from '@/components/TextAreaField';
import { TextLink } from '@/components/TextLink';
import { useForm } from '@/hooks/useForm';
import { useRequest } from '@/hooks/useRequest';
import type { AccountRole, UserRecord } from '@/types/user';
import { formatPkr } from '@/utils/formatPkr';
import { describeHandled, messages } from '@/utils/messages';
import { formatMoment } from '@/utils/moments';
import { formatWeekday } from '@/utils/pakistanTime';

import styles from './UsersPage.module.css';

/** What a suspension does. */
const effects: Record<AccountRole, string> = {
  consumer: 'They cannot log in or submit devices. Payments already owed are still sent.',
  agent: 'They cannot log in or collect devices.',
  admin: 'They cannot log in.',
  recycler: 'They cannot log in, accept prices or send payments. Their invoices stay as they are.',
};

/** The API has the same rule. */
const shortestReason = 10;

const refusals: Record<string, string> = {
  ownAccount: 'This is your account. Another admin has to change its status.',
  lastAdmin: 'This is the last active admin, so the account cannot be suspended.',
  hasPickups: 'This agent has open pickups. Give them to another agent first.',
};

type Answer = { ok: true } | { ok: false; error: string; by?: string };
type ActionProps = {
  user: UserRecord;
  onDone: (text: string) => void;
  /** Something changed first, so the record has to load again. */
  onRefused: (text: string) => void;
};

export function describeRefusal({ error, by }: Extract<Answer, { ok: false }>): string {
  return error === 'handled'
    ? describeHandled(by, 'This person')
    : (refusals[error] ?? messages.tryAgain);
}

/** Why this account cannot be suspended, if so. The API checks it again. */
export function getSuspendBlock({ isMe, isLastAdmin, role, open }: UserRecord): string | undefined {
  if (isMe) return refusals.ownAccount;
  if (isLastAdmin) return refusals.lastAdmin;
  return role === 'agent' && open.pickups.length > 0 ? refusals.hasPickups : undefined;
}

/** The reason and the confirmation. The button belongs to it with `form={id}`. */
export function SuspendForm({ id, user, onDone, onRefused }: ActionProps & { id: string }) {
  const [isConfirming, setIsConfirming] = useState(false);
  const [error, setError] = useState<string>();
  const request = useRequest();
  const { values, field, submit } = useForm({
    initialValues: { reason: '' },
    validate: ({ reason }) => ({
      reason:
        reason.trim().length < shortestReason
          ? `Write a reason of at least ${shortestReason} characters.`
          : undefined,
    }),
  });
  const { ref, ...reason } = field('reason');
  const effect = effects[user.role];

  function suspend() {
    setError(undefined);
    void request.run(
      () => suspendAccount(user.id, { version: user.version, reason: values.reason }),
      (answer: Answer) => {
        if (!answer.ok && answer.error === 'network') return setError(messages.noConnection);
        setIsConfirming(false);
        if (answer.ok) onDone(`${user.name} is suspended.`);
        else onRefused(describeRefusal(answer));
      },
    );
  }

  return (
    <form
      id={id}
      noValidate
      className={styles.section}
      onSubmit={(event) => {
        event.preventDefault();
        setError(undefined);
        void submit(
          () => Promise.resolve(),
          () => setIsConfirming(true),
        );
      }}
    >
      <div>
        <h3 className={styles.title}>Suspend account</h3>
        <p>{effect}</p>
      </div>
      <TextAreaField
        {...reason}
        ref={ref}
        label="Reason, required"
        placeholder="Write what happened. Other admins can see this."
        rows={3}
      />
      {isConfirming ? (
        <ConfirmDialog
          title="Suspend this account?"
          text={`${effect} They are logged out at once.`}
          details={[
            { label: 'Name', value: user.name },
            { label: 'Reference', value: user.id },
            { label: 'Reason', value: values.reason.trim() },
          ]}
          confirmLabel="Suspend account"
          error={error}
          loading={request.loading}
          onConfirm={suspend}
          onClose={() => setIsConfirming(false)}
        />
      ) : null}
    </form>
  );
}

export function ActivateButton({ user, onDone, onRefused }: ActionProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [error, setError] = useState<string>();
  const request = useRequest();
  const next = user.hasPassword ? 'active' : 'invited';
  return (
    <>
      <Button
        variant="secondary"
        onClick={() => {
          setError(undefined);
          setIsOpen(true);
        }}
      >
        Make active again
      </Button>
      {isOpen ? (
        <ReasonDialog
          title="Make active again"
          text={`Write why ${user.name} may use the account again. Other admins can see this.`}
          confirm={{
            title: 'Make this account active again?',
            text:
              next === 'active'
                ? 'They can log in again straight away.'
                : 'They never set a password, so the account is invited again. Send a new invitation after this.',
            details: [
              { label: 'Name', value: user.name },
              { label: 'Reference', value: user.id },
            ],
            label: 'Make active',
          }}
          error={error}
          loading={request.loading}
          onClose={() => setIsOpen(false)}
          onConfirm={(reason) => {
            setError(undefined);
            void request.run(
              () => activateAccount(user.id, { version: user.version, reason }),
              (answer: Answer) => {
                if (!answer.ok && answer.error === 'network') return setError(messages.noConnection);
                setIsOpen(false);
                if (answer.ok) onDone(`${user.name} is ${next} again.`);
                else onRefused(describeRefusal(answer));
              },
            );
          }}
        />
      ) : null}
    </>
  );
}

export function SuspensionReason({ suspension }: Pick<UserRecord, 'suspension'>) {
  if (!suspension) return null;
  return (
    <section>
      <h3 className={styles.title}>Why this account is suspended</h3>
      <p>{suspension.reason}</p>
      <p className={styles.quiet}>
        {suspension.by}, {formatMoment(suspension.at)}
      </p>
    </section>
  );
}

const countOf = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`;

/** What is not finished. For an agent it has to be given away first. For others it stays. */
export function OpenWorkNotice({ user }: { user: UserRecord }) {
  const { role, open, name, suspension } = user;
  const { pickups, payouts, invoices } = open;
  if (pickups.length + payouts.length + invoices.length === 0) return null;
  const firstName = name.split(' ')[0];
  if (role === 'agent') {
    const days = [...new Set(pickups.map(({ date }) => date))];
    const started = pickups.filter(({ isStarted }) => isStarted);
    return (
      <NoticeBox title="Open pickups">
        {firstName} has {countOf(pickups.length, 'open pickup')}. Give them to another agent before
        you suspend the account, or customers will be missed.
        {started.length > 0
          ? ` ${firstName} is already checking ${started.map(({ reference }) => reference).join(', ')}, and has to finish that first.`
          : null}
        <ul className={styles.open}>
          {days.map((day) => (
            <li key={day}>
              <TextLink look="accent" to={getPickupDayAddress(day)}>
                {formatWeekday(day)}, {countOf(pickups.filter(({ date }) => date === day).length, 'pickup')}
              </TextLink>
            </li>
          ))}
        </ul>
      </NoticeBox>
    );
  }
  return (
    <NoticeBox title="Not finished yet">
      {suspension ? 'This did not change with the suspension.' : 'Suspending does not change this.'}
      <ul className={styles.open}>
        {pickups.map(({ reference, date, timeWindow, deviceName }) => (
          <li key={reference}>
            <TextLink look="accent" to={`${getPickupDayAddress(date)}&open=${reference}`}>
              Pickup {reference}
            </TextLink>
            , {deviceName}, {formatWeekday(date)}, {timeWindow}
          </li>
        ))}
        {payouts.map(({ reference, deviceName, amount }) => (
          <li key={reference}>
            <TextLink look="accent" to={`${addresses.payouts}?open=${reference}`}>
              Payout {reference}
            </TextLink>
            , {deviceName}, {formatPkr(amount)} to send
          </li>
        ))}
        {invoices.map(({ id, lot, amount, isOverdue }) => (
          <li key={id}>
            <TextLink look="accent" to={getPaymentAddress(id)}>
              {lot}
            </TextLink>
            , {formatPkr(amount)}, {isOverdue ? 'overdue' : 'not paid yet'}
          </li>
        ))}
      </ul>
    </NoticeBox>
  );
}
