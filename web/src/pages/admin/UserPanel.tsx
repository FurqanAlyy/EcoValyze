import { useCallback, useId, useState } from 'react';

import { getUser, resendInvitation } from '@/api/users';
import { Button } from '@/components/Button';
import { DetailList, type Detail } from '@/components/DetailList';
import { Notice } from '@/components/Notice';
import { RecordPanel } from '@/components/RecordPanel';
import { SidePanel } from '@/components/SidePanel';
import { StatusLabel } from '@/components/StatusLabel';
import { useHandled } from '@/hooks/useHandled';
import { useRequest } from '@/hooks/useRequest';
import { accountStatusLabels, type UserRecord } from '@/types/user';
import { formatPhone } from '@/utils/formatPhone';
import { messages } from '@/utils/messages';
import { formatMoment } from '@/utils/moments';
import { formatDate } from '@/utils/pakistanTime';
import { accountStatusTones } from '@/utils/statusTones';

import {
  ActivateButton,
  describeRefusal,
  getSuspendBlock,
  OpenWorkNotice,
  SuspendForm,
  SuspensionReason,
} from './AccountParts';
import { ActionHistory } from './ActionHistory';
import styles from './UsersPage.module.css';

type UserPanelProps = { id: string; onClose: () => void; onDone: (text: string) => void };

export function UserPanel({ id, onClose, onDone }: UserPanelProps) {
  return (
    <RecordPanel<UserRecord>
      recordId={id}
      request={useCallback(() => getUser(id), [id])}
      noun="account"
      onClose={onClose}
    >
      {(user, reload) => (
        <LoadedUser user={user} reload={reload} onClose={onClose} onDone={onDone} />
      )}
    </RecordPanel>
  );
}

type LoadedUserProps = Omit<UserPanelProps, 'id'> & { user: UserRecord; reload: () => void };

function LoadedUser({ user, reload, onClose, onDone }: LoadedUserProps) {
  const formId = useId();
  const { notice, setNotice } = useHandled(user, 'This person');
  const block = getSuspendBlock(user);
  const actions = {
    user,
    onDone,
    onRefused: (text: string) => {
      setNotice(text);
      reload();
    },
  };
  const isSuspended = user.status === 'suspended';
  return (
    <SidePanel
      recordId={user.id}
      title={user.name}
      subtitle={user.id}
      onClose={onClose}
      footer={
        isSuspended ? (
          <ActivateButton {...actions} />
        ) : block ? null : (
          <Button type="submit" form={formId} variant="danger">
            Suspend account
          </Button>
        )
      }
    >
      {notice ? <Notice tone="warning">{notice}</Notice> : null}
      <DetailList items={getDetails(user)} />
      {user.status === 'invited' ? <Invitation {...actions} /> : null}
      <OpenWorkNotice user={user} />
      {isSuspended ? (
        <SuspensionReason suspension={user.suspension} />
      ) : block ? (
        // The notice above already says it for an agent.
        user.role === 'agent' ? null : <p className={styles.quiet}>{block}</p>
      ) : (
        <SuspendForm key={user.version} id={formId} {...actions} />
      )}
      <ActionHistory items={user.history} />
    </SidePanel>
  );
}

function getDetails(user: UserRecord): Detail[] {
  const { role, status, email, phone, area, joinedAt, deviceCount, open } = user;
  return [
    {
      label: 'Account status',
      value: <StatusLabel label={accountStatusLabels[status]} tone={accountStatusTones[status]} />,
    },
    { label: 'Email', value: email },
    { label: 'Phone', value: formatPhone(phone) },
    ...(role === 'agent'
      ? [
          { label: 'Area', value: area },
          { label: 'Open pickups', value: describePickups(open.pickups.length, user.pickupsToday) },
        ]
      : []),
    ...(role === 'consumer'
      ? [
          { label: 'Joined', value: formatDate(joinedAt) },
          { label: 'Devices submitted', value: String(deviceCount) },
        ]
      : []),
    ...(role === 'admin' ? [{ label: 'Role', value: 'Admin' }] : []),
  ];
}

function describePickups(count: number, today: number): string {
  if (count === 0) return 'None';
  return count === today ? `${count} today` : `${count}, ${today} of them today`;
}

type InvitationProps = {
  user: UserRecord;
  onDone: (text: string) => void;
  onRefused: (text: string) => void;
};

function Invitation({ user, onDone, onRefused }: InvitationProps) {
  const [error, setError] = useState<string>();
  const request = useRequest();
  const { id, version, name, email, invitationEndsAt } = user;
  return (
    <section className={styles.section}>
      <div>
        <h3 className={styles.title}>Invitation</h3>
        <p>
          {invitationEndsAt
            ? `The link in the email works until ${formatMoment(invitationEndsAt)}.`
            : 'The last link no longer works. Send a new one.'}{' '}
          {name.split(' ')[0]} cannot get pickups before setting a password.
        </p>
      </div>
      {error ? <Notice tone="error">{error}</Notice> : null}
      <div className={styles.start}>
        <Button
          variant="secondary"
          size="small"
          loading={request.loading}
          onClick={() => {
            setError(undefined);
            void request.run(
              () => resendInvitation(id, { version }),
              (answer) => {
                if (answer.ok) return onDone(`Invitation sent again to ${email}.`);
                if (answer.error === 'network') return setError(messages.noConnection);
                onRefused(describeRefusal(answer));
              },
            );
          }}
        >
          Send invitation again
        </Button>
      </div>
    </section>
  );
}
