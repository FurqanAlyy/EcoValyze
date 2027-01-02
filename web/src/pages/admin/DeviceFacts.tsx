import { NoticeBox } from '@/components/Notice';
import type { DifferentModel, SubmissionPhotoLink, SubmissionRecord } from '@/types/adminSubmission';
import type { DeviceCategory } from '@/types/submission';
import { classNames } from '@/utils/classNames';
import { formatPkr } from '@/utils/formatPkr';
import { formatMoment } from '@/utils/moments';

import styles from './SubmissionsPage.module.css';

const photoLabels = { front: 'Front', back: 'Back', sides: 'Side', damage: 'Damage' };
const categoryNames: Record<DeviceCategory, string> = {
  smartphone: 'phone',
  laptop: 'laptop',
  tablet: 'tablet',
};

type DeviceFactsProps = { record: SubmissionRecord; differentModel?: DifferentModel };

/** The photos, and what the agent found when it was another device. */
export function DeviceFacts({ record, differentModel }: DeviceFactsProps) {
  const noun = categoryNames[record.category];
  if (!differentModel) {
    return <Photos photos={record.photos} of={`submitted ${noun}`} />;
  }
  const { agentName, at, note, photos, customerModel, foundModel, agreedAmount } = differentModel;
  return (
    <>
      <NoticeBox title="Agent found a different model">
        <p className={styles.quote}>“{note}”</p>
        <p className={styles.caption}>
          {agentName}, {formatMoment(at)}. The device is still with the customer.
        </p>
      </NoticeBox>
      <section className={styles.section}>
        <h3 className={styles.caption}>Photos the agent took at pickup</h3>
        <Photos photos={photos} of={`${noun} at pickup`} inOneRow />
      </section>
      <div className={styles.facts}>
        <Fact label="Customer said" value={customerModel} />
        <Fact label="Agent found" value={foundModel} isNew />
        <Fact
          label="Agreed offer"
          value={agreedAmount === undefined ? 'None' : formatPkr(agreedAmount)}
        />
      </div>
    </>
  );
}

type PhotosProps = { photos: readonly SubmissionPhotoLink[]; of: string; inOneRow?: boolean };

function Photos({ photos, of, inOneRow = false }: PhotosProps) {
  return (
    <div className={classNames(styles.photos, inOneRow && styles.four)}>
      {photos.map(({ type, url }) => (
        <figure key={type}>
          <img src={url} alt={`${photoLabels[type]} of the ${of}`} />
          <figcaption className={styles.caption}>{photoLabels[type]}</figcaption>
        </figure>
      ))}
    </div>
  );
}

export function Fact({ label, value, isNew }: { label: string; value: string; isNew?: boolean }) {
  return (
    <span className={styles.fact}>
      <span className={styles.caption}>{label}</span>
      <span className={classNames(styles.strong, isNew && styles.unsure)}>{value}</span>
    </span>
  );
}
