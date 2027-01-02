import type { ReactNode } from 'react';

import { classNames } from '@/utils/classNames';

import styles from './DetailList.module.css';

export type Detail = { label: string; value: ReactNode; strong?: boolean };

/** Names with their values, such as in panels. Dialogs use the roomy rows. */
export function DetailList({ items, roomy = false }: { items: readonly Detail[]; roomy?: boolean }) {
  return (
    <dl className={classNames(styles.list, roomy && styles.roomy)}>
      {items.map(({ label, value, strong }) => (
        <div key={label} className={styles.row}>
          <dt className={styles.label}>{label}</dt>
          <dd className={classNames(styles.value, strong && styles.strong)}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
