import { useCallback } from 'react';

import { getRecyclers } from '@/api/recyclers';
import { getRecyclerAddress } from '@/auth/access';
import { PageLayout } from '@/components/AppLayout';
import { ButtonLink } from '@/components/Button';
import { DataTable, type Column } from '@/components/DataTable';
import { PageHeader } from '@/components/PageHeader';
import { StatusLabel } from '@/components/StatusLabel';
import { TextLink } from '@/components/TextLink';
import { useReloadOnReturn } from '@/hooks/useConnection';
import { useListParams } from '@/hooks/useListParams';
import { useLiveData } from '@/hooks/useLiveData';
import { companyStatusLabels } from '@/types/company';
import type { RecyclerRow, RecyclersSummary } from '@/types/recycler';
import { describeExpiry } from '@/utils/documentExpiry';
import { formatDate } from '@/utils/pakistanTime';
import { companyStatusTones } from '@/utils/statusTones';

import styles from './RecyclersPage.module.css';

const tabs = [
  { id: 'all', label: 'All' },
  { id: 'pending', label: 'Pending' },
  { id: 'approved', label: 'Approved' },
  { id: 'rejected', label: 'Rejected' },
];
const listOptions = { tabs: tabs.map(({ id }) => id) };

export function RecyclersPage() {
  const list = useListParams(listOptions);
  const { query } = list;
  const response = useLiveData(useCallback(() => getRecyclers(query), [query]));
  const { lastResult, reload } = response;
  const data = lastResult?.ok ? lastResult.data : undefined;
  useReloadOnReturn(reload);
  return (
    <PageLayout>
      <PageHeader
        title="Recyclers"
        description={data ? describeWaiting(data) : undefined}
        actions={
          data?.next ? (
            <ButtonLink to={getRecyclerAddress(data.next.id)}>Review {data.next.name}</ButtonLink>
          ) : null
        }
      />
      <DataTable<RecyclerRow>
        noun="companies"
        idColumn={{ header: 'Company', width: '20%', smallWidth: '28%' }}
        columns={columns}
        getId={({ id }) => id}
        renderId={({ id, name }) => <TextLink to={getRecyclerAddress(id)}>{name}</TextLink>}
        list={list}
        response={response}
        searchPlaceholder="Company, reference or contact"
        tabs={{ label: 'Verification status', items: tabs }}
        emptyTitle="No company registered yet"
      />
    </PageLayout>
  );
}

function describeWaiting({ pendingCount, changedCount }: RecyclersSummary): string {
  const pending =
    pendingCount === 0
      ? 'No companies waiting for approval'
      : `${pendingCount} ${pendingCount === 1 ? 'company' : 'companies'} waiting for approval`;
  return changedCount === 0
    ? pending
    : `${pending}, ${changedCount} with a new document to check`;
}

function Approval({ approval }: Pick<RecyclerRow, 'approval'>) {
  if (approval.status === 'notChecked') return 'Not checked';
  if (approval.status === 'notAccepted') return 'Not accepted';
  const { daysLeft, expiresOn } = approval;
  const warning = describeExpiry(daysLeft);
  return (
    <span className={styles.lines}>
      {formatDate(expiresOn)}
      {warning ? <StatusLabel label={warning} tone={daysLeft < 0 ? 'error' : 'warning'} /> : null}
    </span>
  );
}

const columns: Column<RecyclerRow>[] = [
  { id: 'id', header: 'Reference', width: '10%', smallWidth: '14%', render: ({ id }) => id },
  {
    id: 'contact',
    header: 'Contact',
    width: '15%',
    hideWhen: 'small',
    render: ({ contactName }) => contactName,
  },
  {
    id: 'registered',
    header: 'Registered',
    width: '12%',
    hideWhen: 'small',
    render: ({ registeredAt }) => formatDate(registeredAt),
  },
  {
    id: 'approval',
    header: 'Environmental approval ends',
    width: '19%',
    smallWidth: '26%',
    render: ({ approval }) => <Approval approval={approval} />,
  },
  {
    id: 'lots',
    header: 'Lots',
    width: '6%',
    smallWidth: '8%',
    align: 'right',
    render: ({ lotCount }) => lotCount,
  },
  {
    id: 'status',
    header: 'Status',
    width: '18%',
    smallWidth: '24%',
    render: ({ status, waitingCount }) => (
      <span className={styles.lines}>
        <StatusLabel label={companyStatusLabels[status]} tone={companyStatusTones[status]} />
        {status === 'approved' && waitingCount > 0 ? (
          <span className={styles.caption}>
            {waitingCount === 1 ? 'New document to check' : `${waitingCount} new documents to check`}
          </span>
        ) : null}
      </span>
    ),
  },
];
