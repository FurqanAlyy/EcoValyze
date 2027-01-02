import { useCallback, useState } from 'react';
import { useParams } from 'react-router';

import { getDevicesInLot, getLot } from '@/api/lots';
import { addresses, getAdminAuctionAddress, getNewAuctionAddress } from '@/auth/access';
import { PageLayout } from '@/components/AppLayout';
import { Button, ButtonLink } from '@/components/Button';
import { DataTable, type Column } from '@/components/DataTable';
import { DetailList } from '@/components/DetailList';
import { Notice } from '@/components/Notice';
import { PageHeader } from '@/components/PageHeader';
import { ProgressBar } from '@/components/ProgressBar';
import { EmptyState, ErrorState, LoadingState } from '@/components/States';
import { StatusLabel } from '@/components/StatusLabel';
import { Timeline, type TimelineItem } from '@/components/Timeline';
import { useHandled } from '@/hooks/useHandled';
import { useListParams } from '@/hooks/useListParams';
import { useLiveData } from '@/hooks/useLiveData';
import { useLivePage } from '@/hooks/useLivePage';
import { deviceConditionLabels, deviceConditions } from '@/types/auction';
import { lotStageLabels, type LotDeviceRow, type LotRecord, type LotSeal } from '@/types/lot';
import type { IsoDateTime } from '@/types/submission';
import { categoryLabels } from '@/utils/categories';
import { formatPkr } from '@/utils/formatPkr';
import { messages } from '@/utils/messages';
import { formatMoment } from '@/utils/moments';
import { formatDay } from '@/utils/pakistanTime';
import { lotStageTones } from '@/utils/statusTones';
import { formatDeviceWeight, formatLotWeight } from '@/utils/weights';

import styles from './LotPage.module.css';
import { countDevices, describeDays, describeReadyDay } from './lotTexts';
import { OpenSealPanel, SealPanel } from './SealPanels';

export function LotPage() {
  const { lot = '' } = useParams();
  return <LoadedLotPage key={lot} name={lot} />;
}

function LoadedLotPage({ name }: { name: string }) {
  const { data, isConnected, error, reload } = useLivePage(
    useCallback(() => getLot(name), [name]),
  );
  if (!data) {
    return (
      <PageLayout>
        <PageHeader title={name} />
        {error === 'notFound' ? (
          <EmptyState
            title="This lot was not found"
            text={`There is no lot ${name}. The link may be wrong.`}
            action={
              <ButtonLink variant="secondary" to={addresses.lots}>
                Go to bulk lots
              </ButtonLink>
            }
          />
        ) : error ? (
          <ErrorState onRetry={reload} />
        ) : (
          <LoadingState label="Loading the lot" />
        )}
      </PageLayout>
    );
  }
  return (
    <LotContent lot={data} serverTime={data.serverTime} isConnected={isConnected} reload={reload} />
  );
}

type LotContentProps = {
  lot: LotRecord;
  serverTime: IsoDateTime;
  isConnected: boolean;
  reload: () => void;
};

function LotContent({ lot, serverTime, isConnected, reload }: LotContentProps) {
  const { stage, seals, openedAt, lotSize } = lot;
  const { notice, setNotice } = useHandled(lot);
  const [note, setNote] = useState<string>();
  const [panel, setPanel] = useState<'seal' | 'open'>();
  const seal = seals.at(-1)?.opened ? undefined : seals.at(-1);
  const panelProps = {
    lot,
    onClose: () => setPanel(undefined),
    onDone: (text: string) => {
      setPanel(undefined);
      setNotice(undefined);
      setNote(text);
    },
    onRefused: (text: string) => {
      setPanel(undefined);
      setNotice(text);
      reload();
    },
  };
  const start = (next: 'seal' | 'open') => () => {
    setNote(undefined);
    setNotice(undefined);
    setPanel(next);
  };
  return (
    <PageLayout
      panel={
        // Another admin can change the lot while a form is open. Then it closes.
        panel === 'seal' && stage === 'ready' ? (
          <SealPanel {...panelProps} />
        ) : panel === 'open' && stage === 'sealed' && seal ? (
          <OpenSealPanel {...panelProps} seal={seal} />
        ) : null
      }
    >
      <PageHeader
        title={lot.lot}
        description={`Opened ${formatDay(openedAt)}${seal ? `, sealed ${formatMoment(seal.at)}` : ''}`}
        actions={
          stage === 'open' ? (
            <span className={styles.quiet}>
              {lotSize - lot.deviceCount} more {lotSize - lot.deviceCount === 1 ? 'device' : 'devices'},
              or wait until {describeReadyDay(lot, serverTime)}
            </span>
          ) : stage === 'ready' ? (
            <Button onClick={start('seal')}>Weigh and seal</Button>
          ) : stage === 'sealed' ? (
            <>
              <Button variant="secondary" onClick={start('open')}>
                Open seal
              </Button>
              <ButtonLink
                to={
                  lot.auctionId
                    ? getAdminAuctionAddress(lot.auctionId)
                    : getNewAuctionAddress(lot.lot)
                }
              >
                {lot.auctionId ? 'Open draft' : 'Create auction'}
              </ButtonLink>
            </>
          ) : null
        }
      />
      {isConnected ? null : <Notice tone="warning">{messages.noConnection}</Notice>}
      {notice ? <Notice tone="warning">{notice}</Notice> : null}
      {note ? <Notice tone="success">{note}</Notice> : null}
      <div className={styles.columns}>
        <Facts lot={lot} seal={seal} />
        <LotDevices name={lot.lot} />
      </div>
    </PageLayout>
  );
}

function Facts({ lot, seal }: { lot: LotRecord; seal?: LotSeal }) {
  const { stage, paid, average, unpaid, deviceCount, lotSize, days, lotDays, conditions } = lot;
  const count = `${deviceCount} of ${lotSize}`;
  const time = describeDays(lot, lot);
  return (
    <div className={styles.facts}>
      <div className={styles.total}>
        <StatusLabel
          label={lotStageLabels[stage]}
          tone={lotStageTones[stage]}
          icon={stage === 'sealed' ? 'check' : stage === 'ready' ? 'alert' : undefined}
        />
        <div>
          <p className={styles.quiet}>Total paid to customers</p>
          <p className={styles.price}>{formatPkr(paid)}</p>
          {average === undefined ? null : (
            <p className={styles.quiet}>{formatPkr(average)} a device on average</p>
          )}
          {unpaid.count > 0 ? (
            <p className={styles.quiet}>
              {formatPkr(unpaid.amount)} still to pay for {countDevices(unpaid.count)}
            </p>
          ) : null}
        </div>
      </div>
      <div className={styles.measures}>
        <div className={styles.measure}>
          <span>Devices</span>
          <strong>{count}</strong>
          <ProgressBar label={`${count} devices`} value={deviceCount} max={lotSize} />
        </div>
        <div className={styles.measure}>
          <span>Time open</span>
          <strong>{time}</strong>
          <ProgressBar label={time} value={days} max={lotDays} />
        </div>
      </div>
      <DetailList
        items={[
          { label: 'Total weight', value: formatLotWeight(lot.weightGrams), strong: true },
          { label: 'Category', value: categoryLabels[lot.category] },
          { label: 'Seal', value: seal?.number ?? (lot.seals.length > 0 ? 'Open' : 'Not sealed yet') },
        ]}
      />
      <section className={styles.section}>
        <h2 className={styles.title}>Condition</h2>
        <DetailList
          items={deviceConditions.map((condition) => ({
            label: deviceConditionLabels[condition],
            value: conditions[condition],
          }))}
        />
      </section>
      {lot.seals.length > 0 ? (
        <section className={styles.section}>
          <h2 className={styles.title}>Seal history</h2>
          <Timeline items={lot.seals.flatMap(toSteps)} />
        </section>
      ) : null}
    </div>
  );
}

function toSteps({ number, by, at, note, photoNames, opened, ...seal }: LotSeal): TimelineItem[] {
  const weights =
    seal.weightGrams === seal.expectedGrams
      ? formatLotWeight(seal.weightGrams)
      : `${formatLotWeight(seal.weightGrams)}, devices ${formatLotWeight(seal.expectedGrams)}`;
  return [
    {
      title: `Sealed, ${number}`,
      caption: [`${by}. ${weights}. ${photoNames.join(', ')}`, note].filter(Boolean).join('. '),
      time: formatDay(at),
      done: true,
    },
    ...(opened
      ? [
          {
            title: `Seal ${number} opened`,
            caption: [`${opened.by}. ${opened.reason}`, opened.photoName].filter(Boolean).join('. '),
            time: formatDay(opened.at),
            done: true,
          },
        ]
      : []),
  ];
}

const listOptions = {};

function LotDevices({ name }: { name: string }) {
  const list = useListParams(listOptions);
  const { query } = list;
  const response = useLiveData(
    useCallback(() => getDevicesInLot(name, query), [name, query]),
  );
  return (
    <section className={styles.devices}>
      <DataTable<LotDeviceRow>
        noun="devices"
        title="Devices"
        searchPlaceholder="Tag or device"
        idColumn={{ header: 'Tag', width: '14%' }}
        renderId={({ tag }) => tag}
        columns={deviceColumns}
        getId={({ tag }) => tag}
        list={list}
        response={response}
        emptyTitle="This lot is empty"
        emptyText="Devices appear here when they are received."
      />
    </section>
  );
}

const deviceColumns: Column<LotDeviceRow>[] = [
  { id: 'device', header: 'Device', width: '25%', render: ({ deviceName }) => deviceName },
  {
    id: 'condition',
    header: 'Condition',
    width: '25%',
    render: ({ condition }) => deviceConditionLabels[condition],
  },
  {
    id: 'received',
    header: 'Received',
    width: '12%',
    render: ({ receivedAt }) => formatDay(receivedAt),
  },
  {
    id: 'weight',
    header: 'Weight',
    width: '11%',
    align: 'right',
    render: ({ weightGrams }) => formatDeviceWeight(weightGrams),
  },
  {
    id: 'paid',
    header: 'Paid',
    width: '13%',
    align: 'right',
    render: ({ price, isPaid }) => (isPaid ? formatPkr(price) : 'Not paid'),
  },
];
