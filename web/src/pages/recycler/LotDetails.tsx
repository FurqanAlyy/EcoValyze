import { useCallback, useState } from 'react';

import { getLotDevices } from '@/api/auctions';
import { SidePanel } from '@/components/SidePanel';
import { SimpleTable } from '@/components/SimpleTable';
import { ErrorState, LoadingState } from '@/components/States';
import { TextButton } from '@/components/TextLink';
import { useApiData } from '@/hooks/useApiData';
import { deviceConditionLabels, deviceConditions, type AuctionDetails } from '@/types/auction';
import { describeLot, formatWeight } from '@/utils/categories';
import { formatDay, formatTime } from '@/utils/pakistanTime';

import styles from './AuctionPage.module.css';

/** What is in the lot, and who checked it. */
export function LotDetails({ auction }: { auction: AuctionDetails }) {
  const { contents, photos, custody, deviceCount, weightKg } = auction;
  const [showsDevices, setShowsDevices] = useState(false);
  const checked = `${deviceCount} of ${deviceCount}`;
  const count = (list: typeof contents, condition: (typeof deviceConditions)[number]) =>
    list.reduce((total, { counts }) => total + counts[condition], 0);
  return (
    <div className={styles.lot}>
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>What is in this lot</h2>
        <SimpleTable
          label="What is in this lot"
          columns={[
            { header: 'Model', width: '34%' },
            ...deviceConditions.map((condition) => ({
              header: deviceConditionLabels[condition],
              width: '18%',
              align: 'right' as const,
            })),
            { header: 'Total', width: '12%', align: 'right' },
          ]}
          rows={contents.map((row) => [
            row.model,
            ...deviceConditions.map((condition) => row.counts[condition]),
            deviceConditions.reduce((total, condition) => total + row.counts[condition], 0),
          ])}
          footer={[
            'All devices',
            ...deviceConditions.map((condition) => count(contents, condition)),
            deviceCount,
          ]}
        />
      </section>
      <div className={styles.aside}>
        <section className={styles.section}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>Sample photos</h2>
            <span className={styles.quiet}>Taken at sealing, {formatDay(custody.sealedAt)}</span>
          </div>
          <div className={styles.photos}>
            {photos.map(({ src, alt }) => (
              <img key={src} src={src} alt={alt} />
            ))}
          </div>
        </section>
        <section className={styles.section}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>Custody records</h2>
            <TextButton look="accent" onClick={() => setShowsDevices(true)}>
              View all {deviceCount} devices
            </TextButton>
          </div>
          <SimpleTable
            label="Custody records"
            columns={[
              { header: 'Step', width: '50%' },
              { header: 'Checked', width: '20%', align: 'right' },
              { header: 'Date', width: '30%', align: 'right' },
            ]}
            rows={[
              [
                'Collected and checked by agents',
                checked,
                formatRange(custody.collectedFrom, custody.collectedTo),
              ],
              ['Received at Lahore warehouse', checked, formatDayAndTime(custody.receivedAt)],
              [
                `Weighed and sealed, seal ${custody.seal}`,
                formatWeight(weightKg),
                formatDayAndTime(custody.sealedAt),
              ],
            ]}
          />
        </section>
      </div>
      {showsDevices ? (
        <DevicesPanel auction={auction} onClose={() => setShowsDevices(false)} />
      ) : null}
    </div>
  );
}

function DevicesPanel({ auction, onClose }: { auction: AuctionDetails; onClose: () => void }) {
  const { lot, deviceCount } = auction;
  const { result, reload } = useApiData(useCallback(() => getLotDevices(lot), [lot]));
  return (
    <SidePanel
      recordId={lot}
      title={`All ${deviceCount} devices`}
      subtitle={`${lot}, ${describeLot(auction)}`}
      alwaysCovers
      onClose={onClose}
    >
      {!result ? (
        <LoadingState label="Loading the devices" />
      ) : result.ok ? (
        <SimpleTable
          label="Devices"
          columns={[
            { header: 'Reference', width: '22%' },
            { header: 'Model', width: '40%' },
            { header: 'Condition', width: '38%' },
          ]}
          rows={result.data.map(({ reference, model, condition }) => [
            reference,
            model,
            deviceConditionLabels[condition],
          ])}
        />
      ) : (
        <ErrorState onRetry={reload} />
      )}
    </SidePanel>
  );
}

/** Such as "14 to 30 Dec". */
function formatRange(from: string, to: string): string {
  const [fromDay, fromMonth] = formatDay(from).split(' ');
  const end = formatDay(to);
  return end.endsWith(` ${fromMonth}`) ? `${fromDay} to ${end}` : `${formatDay(from)} to ${end}`;
}

function formatDayAndTime(value: string): string {
  return `${formatDay(value)}, ${formatTime(value)}`;
}
