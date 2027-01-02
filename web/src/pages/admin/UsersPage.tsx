import { useCallback, useState } from 'react';

import { getUsers } from '@/api/users';
import { PageLayout } from '@/components/AppLayout';
import { Button } from '@/components/Button';
import { DataTable, type Column } from '@/components/DataTable';
import { Notice } from '@/components/Notice';
import { PageHeader } from '@/components/PageHeader';
import { StatusLabel } from '@/components/StatusLabel';
import { useReloadOnReturn } from '@/hooks/useConnection';
import { useListParams } from '@/hooks/useListParams';
import { useLiveData } from '@/hooks/useLiveData';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { panelBesideWidth } from '@/theme/breakpoints';
import { accountStatusLabels, type AccountStatus, type UserRow } from '@/types/user';
import { formatDate } from '@/utils/pakistanTime';
import { accountStatusTones } from '@/utils/statusTones';

import { AddAgentPanel } from './AddAgentPanel';
import { UserPanel } from './UserPanel';
import styles from './UsersPage.module.css';

const tabs = [
  { id: 'customers', label: 'Customers' },
  { id: 'agents', label: 'Agents' },
  { id: 'admins', label: 'Admins' },
];
const statuses = Object.keys(accountStatusLabels) as AccountStatus[];
const listOptions = { tabs: tabs.map(({ id }) => id), filters: { status: statuses } };
/** In the address instead of an ID, while an agent is added. */
const adding = 'new';

export function UsersPage() {
  const list = useListParams(listOptions);
  const { query, openId } = list;
  const response = useLiveData(useCallback(() => getUsers(query), [query]));
  const { lastResult, reload } = response;
  const data = lastResult?.ok ? lastResult.data : undefined;
  useReloadOnReturn(reload);
  const [note, setNote] = useState<string>();
  const isWide = useMediaQuery(`(min-width: ${panelBesideWidth}px)`);
  const isBeside = openId !== null && isWide;
  const open = (id: string) => {
    setNote(undefined);
    list.open(id);
  };
  const panel = {
    onClose: list.close,
    onDone: (text: string) => {
      setNote(text);
      list.close();
    },
  };
  return (
    <PageLayout
      panel={
        openId === null ? null : openId === adding ? (
          <AddAgentPanel {...panel} nextId={data?.nextAgentId} />
        ) : (
          <UserPanel key={openId} id={openId} {...panel} />
        )
      }
    >
      <PageHeader
        title="Users and agents"
        description={
          data
            ? [
                countOf(data.customerCount, 'customer'),
                countOf(data.agentCount, 'agent'),
                countOf(data.adminCount, 'admin'),
              ].join(', ')
            : undefined
        }
        actions={
          openId === adding ? null : <Button onClick={() => open(adding)}>Add agent</Button>
        }
      />
      {note ? <Notice tone="success">{note}</Notice> : null}
      <DataTable<UserRow>
        noun="accounts"
        idColumn={{
          header: 'Name',
          width: isBeside ? '40%' : query.tab === 'admins' ? '27%' : '20%',
          smallWidth: '24%',
        }}
        columns={isBeside ? panelColumns : (columns[query.tab] ?? panelColumns)}
        getId={({ id }) => id}
        getName={({ name }) => name}
        list={{ ...list, open }}
        response={response}
        searchPlaceholder="Name, ID or email"
        filters={[
          {
            id: 'status',
            label: 'Account status',
            allLabel: 'All statuses',
            options: statuses.map((value) => ({ value, label: accountStatusLabels[value] })),
          },
        ]}
        tabs={{ label: 'Kind of user', items: tabs }}
        emptyTitle="Nobody here yet"
        noMatch={
          <p className={styles.noMatch}>Nobody matches. Clear the search or choose another status.</p>
        }
      />
    </PageLayout>
  );
}

const countOf = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`;

const id = { id: 'id', header: 'ID', render: (row: UserRow) => row.id };
const email = { id: 'email', header: 'Email', render: (row: UserRow) => row.email };
const status = {
  id: 'status',
  header: 'Status',
  render: (row: UserRow) => (
    <StatusLabel
      label={accountStatusLabels[row.status]}
      tone={accountStatusTones[row.status]}
    />
  ),
};

const columns: Record<string, Column<UserRow>[]> = {
  customers: [
    { ...id, width: '13%', smallWidth: '14%' },
    { ...email, width: '27%', smallWidth: '34%' },
    {
      id: 'joined',
      header: 'Joined',
      width: '15%',
      hideWhen: 'small',
      render: ({ joinedAt }) => formatDate(joinedAt),
    },
    {
      id: 'devices',
      header: 'Devices',
      width: '9%',
      smallWidth: '12%',
      align: 'right',
      render: ({ deviceCount }) => deviceCount,
    },
    { ...status, width: '16%' },
  ],
  agents: [
    { ...id, width: '13%', smallWidth: '12%' },
    { ...email, width: '28%', smallWidth: '36%' },
    {
      id: 'area',
      header: 'Area',
      width: '15%',
      hideWhen: 'small',
      render: ({ area }) => area,
    },
    {
      id: 'pickups',
      header: 'Pickups',
      width: '11%',
      smallWidth: '13%',
      render: ({ pickupsToday }) => (pickupsToday > 0 ? `${pickupsToday} today` : 'None today'),
    },
    { ...status, width: '13%', smallWidth: '15%' },
  ],
  admins: [
    { ...id, width: '19%', smallWidth: '16%' },
    { ...email, width: '38%', smallWidth: '42%' },
    { ...status, width: '16%', smallWidth: '18%' },
  ],
};
const panelColumns: Column<UserRow>[] = [
  { ...id, width: '30%' },
  { ...status, width: '30%' },
];
