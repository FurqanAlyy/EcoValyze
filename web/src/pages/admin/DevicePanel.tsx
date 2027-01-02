import { useCallback, useState } from 'react';

import { getDevice, markChecked } from '@/api/inventory';
import { getLotAddress } from '@/auth/access';
import { Button } from '@/components/Button';
import { DetailList } from '@/components/DetailList';
import { Notice, NoticeBox } from '@/components/Notice';
import { RecordPanel } from '@/components/RecordPanel';
import { TextLink } from '@/components/TextLink';
import { Timeline } from '@/components/Timeline';
import { useRequest } from '@/hooks/useRequest';
import { deviceConditionLabels } from '@/types/auction';
import { custodyStatusLabels, type CustodyStep, type DeviceRecord } from '@/types/inventory';
import { categoryLabels } from '@/utils/categories';
import { formatPkr } from '@/utils/formatPkr';
import { describeHandled, messages } from '@/utils/messages';
import { formatMoment } from '@/utils/moments';
import { formatDay, formatTime } from '@/utils/pakistanTime';
import { formatDeviceWeight } from '@/utils/weights';

import styles from './InventoryPage.module.css';

/** Who has the device, and everyone who had it before. */
export function DevicePanel({ tag, onClose }: { tag: string; onClose: () => void }) {
  return (
    <RecordPanel<DeviceRecord>
      recordId={tag}
      request={useCallback(() => getDevice(tag), [tag])}
      noun="device"
      onClose={onClose}
    >
      {(device) => ({
        title: tag,
        subtitle: `${device.deviceName}, ${device.reference}`,
        content: (
          <>
            {device.flag ? <Flag tag={tag} device={device} flag={device.flag} /> : null}
            <DetailList
              items={[
                { label: 'Custody status', value: custodyStatusLabels[device.status] },
                { label: 'Category', value: categoryLabels[device.category] },
                { label: 'Condition', value: deviceConditionLabels[device.condition] },
                { label: 'Weight', value: formatDeviceWeight(device.weightGrams) },
                device.isPaid
                  ? { label: 'Paid to the customer', value: formatPkr(device.price) }
                  : { label: 'Agreed price, not paid yet', value: formatPkr(device.price) },
                {
                  label: 'Lot',
                  value: <TextLink to={getLotAddress(device.lot)}>{device.lot}</TextLink>,
                },
              ]}
            />
            <section className={styles.section}>
              <h3 className={styles.title}>Custody history</h3>
              <Timeline items={device.history.map(toItem)} />
            </section>
          </>
        ),
      })}
    </RecordPanel>
  );
}

function toItem({ title, by, note, at }: CustodyStep) {
  return {
    title,
    caption: [by, note].filter(Boolean).join(', ') || undefined,
    time: at ? `${formatDay(at)}, ${formatTime(at)}` : 'Not yet',
    done: at !== undefined,
  };
}

type FlagProps = { tag: string; device: DeviceRecord; flag: NonNullable<DeviceRecord['flag']> };

/** What the warehouse found is not what the agent wrote down. */
function Flag({ tag, device, flag }: FlagProps) {
  const { agentCondition, note, photoName, by, checked } = flag;
  const [message, setMessage] = useState<string>();
  const { loading, run } = useRequest();
  function check() {
    setMessage(undefined);
    void run(
      () => markChecked(tag),
      (answer) => {
        if (answer.ok) return;
        setMessage(
          answer.error === 'handled'
            ? describeHandled(answer.by)
            : answer.error === 'network'
              ? messages.noConnection
              : messages.tryAgain,
        );
      },
    );
  }
  return (
    <>
      {message ? <Notice tone="warning">{message}</Notice> : null}
      <NoticeBox
        title={checked ? 'Another condition, checked' : 'Another condition than the agent recorded'}
        tone={checked ? 'neutral' : 'warning'}
        icon={checked ? 'check' : 'alert'}
      >
        <div className={styles.section}>
          <p>
            The agent recorded “{deviceConditionLabels[agentCondition]}”. {by} found “
            {deviceConditionLabels[device.condition]}”.
          </p>
          <p className={styles.quote}>{note}</p>
          <p>Photo: {photoName}</p>
          {checked ? (
            <p>
              Checked by {checked.by}, {formatMoment(checked.at)}
            </p>
          ) : (
            <div>
              <Button variant="secondary" size="small" loading={loading} onClick={check}>
                Mark as checked
              </Button>
            </div>
          )}
        </div>
      </NoticeBox>
    </>
  );
}
