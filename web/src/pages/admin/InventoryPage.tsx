import { useCallback, useState } from 'react';

import { getInventory } from '@/api/inventory';
import { PageLayout } from '@/components/AppLayout';
import { Button } from '@/components/Button';
import { DataTable, type Column } from '@/components/DataTable';
import { Notice } from '@/components/Notice';
import { PageHeader } from '@/components/PageHeader';
import { TextButton } from '@/components/TextLink';
import { useReloadOnReturn } from '@/hooks/useConnection';
import { useListParams } from '@/hooks/useListParams';
import { useLiveData } from '@/hooks/useLiveData';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { panelBesideWidth } from '@/theme/breakpoints';
import { deviceConditionLabels } from '@/types/auction';
import { custodyStatusLabels, type InventoryRow } from '@/types/inventory';
import { categoryLabels, categoryOptions } from '@/utils/categories';
import { formatDay } from '@/utils/pakistanTime';

import { DevicePanel } from './DevicePanel';
import styles from './InventoryPage.module.css';
import { countDevices } from './lotTexts';
import { ReceivePanel } from './ReceivePanel';

const tabs = [
  { id: 'warehouse', label: 'In warehouse' },
  { id: 'agents', label: 'With agents' },
];
const statusOptions = (['inWarehouse', 'sealed'] as const).map((value) => ({
  value,
  label: custodyStatusLabels[value],
}));
const listOptions = {
  tabs: tabs.map(({ id }) => id),
  filters: {
    category: categoryOptions.map(({ value }) => value),
    status: statusOptions.map(({ value }) => value),
    /** Only from the overview. */
    condition: ['differs'],
  },
};
/** In the address instead of a tag: the form, empty or for one reference. */
const receive = 'receive';

export function InventoryPage() {
  const list = useListParams(listOptions);
  const { query, openId } = list;
  const response = useLiveData(useCallback(() => getInventory(query), [query]));
  const { lastResult, reload } = response;
  const data = lastResult?.ok ? lastResult.data : undefined;
  useReloadOnReturn(reload);
  const [note, setNote] = useState<string>();
  const isWide = useMediaQuery(`(min-width: ${panelBesideWidth}px)`);
  const isBeside = openId !== null && isWide;
  const isWithAgents = query.tab === 'agents';
  const isReceiving = openId?.startsWith(receive) === true;
  const open = (id: string) => {
    setNote(undefined);
    list.open(id);
  };
  const isFlagged = query.filters.condition !== undefined;
  return (
    <PageLayout
      panel={
        openId === null ? null : isReceiving ? (
          <ReceivePanel
            key={openId}
            recordId={openId}
            reference={openId.slice(receive.length + 1)}
            nextTag={data?.nextTag}
            onClose={list.close}
            onDone={(text) => {
              setNote(text);
              list.close();
            }}
          />
        ) : (
          <DevicePanel key={openId} tag={openId} onClose={list.close} />
        )
      }
    >
      <PageHeader
        title="Inventory"
        description={data ? `${countDevices(data.inWarehouse)} in the Lahore warehouse` : undefined}
        actions={
          isReceiving ? null : <Button onClick={() => open(receive)}>Receive device</Button>
        }
      />
      {note ? <Notice tone="success">{note}</Notice> : null}
      {isFlagged && !isWithAgents ? (
        <p>
          Only devices in another condition than the agent recorded, and not checked yet.{' '}
          <TextButton onClick={() => list.setFilter('condition', '')}>Show all devices</TextButton>
        </p>
      ) : null}
      <DataTable<InventoryRow>
        // The agents' table has other columns and no search, as in the design.
        key={query.tab}
        noun="devices"
        idColumn={
          isWithAgents
            ? { header: 'Reference', width: '14%' }
            : { header: isBeside ? 'Tag' : 'Warehouse tag', width: isBeside ? '18%' : '12%', smallWidth: '14%' }
        }
        renderId={isWithAgents ? ({ reference }) => reference : undefined}
        columns={
          isWithAgents
            ? [...agentColumns, { ...actionColumn, render: renderReceive }]
            : isBeside
              ? panelColumns
              : warehouseColumns
        }
        getId={({ id }) => id}
        list={{ ...list, open }}
        response={response}
        searchPlaceholder={isWithAgents ? undefined : 'Tag, reference, device or lot'}
        filters={[
          {
            id: 'category',
            label: 'Category',
            allLabel: 'All categories',
            options: categoryOptions,
          },
          {
            id: 'status',
            label: 'Custody status',
            allLabel: 'All statuses',
            options: statusOptions,
          },
        ]}
        tabs={{ label: 'Custody', items: tabs }}
        emptyTitle="The warehouse is empty"
        emptyText="Devices appear here when you receive them."
        noMatch={
          isWithAgents ? (
            <p className={styles.noMatch}>Agents have no devices to hand in.</p>
          ) : undefined
        }
      />
    </PageLayout>
  );

  function renderReceive({ reference }: InventoryRow) {
    return (
      <TextButton
        aria-label={`Receive ${reference}`}
        onClick={() => open(`${receive}-${reference}`)}
      >
        Receive
      </TextButton>
    );
  }
}

const device: Omit<Column<InventoryRow>, 'width'> = {
  id: 'device',
  header: 'Device',
  render: ({ deviceName }) => deviceName,
};
const status: Omit<Column<InventoryRow>, 'width'> = {
  id: 'status',
  header: 'Custody status',
  render: (row) => custodyStatusLabels[row.status],
};
const lot: Omit<Column<InventoryRow>, 'width'> = {
  id: 'lot',
  header: 'Lot',
  render: ({ received }) => received?.lot,
};

const warehouseColumns: Column<InventoryRow>[] = [
  { ...device, width: '20%', smallWidth: '28%' },
  {
    id: 'category',
    header: 'Category',
    width: '13%',
    hideWhen: 'small',
    render: ({ category }) => categoryLabels[category],
  },
  {
    id: 'condition',
    header: 'Condition',
    width: '19%',
    smallWidth: '24%',
    render: ({ received }) => received && deviceConditionLabels[received.condition],
  },
  {
    id: 'received',
    header: 'Received',
    width: '10%',
    hideWhen: 'small',
    render: ({ received }) => received && formatDay(received.at),
  },
  { ...status, width: '15%', smallWidth: '19%' },
  { ...lot, width: '11%', smallWidth: '15%' },
];
const panelColumns: Column<InventoryRow>[] = [
  { ...device, width: '34%' },
  { ...status, width: '24%' },
  { ...lot, width: '24%' },
];
const agentColumns: Column<InventoryRow>[] = [
  { ...device, width: '28%' },
  { id: 'agent', header: 'Agent', width: '20%', render: ({ agentName }) => agentName },
  { ...status, width: '22%' },
];
const actionColumn = { id: 'action', header: 'Action', width: '16%', align: 'right' } as const;
