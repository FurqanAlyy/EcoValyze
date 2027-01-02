import { classNames } from '@/utils/classNames';

import styles from './Timeline.module.css';

export type TimelineItem = {
  title: string;
  caption?: string;
  /** Such as "31 Dec". */
  time?: string;
  done: boolean;
};

/** What has happened and what comes next, such as the custody of a lot. */
export function Timeline({ items }: { items: readonly TimelineItem[] }) {
  return (
    <ol>
      {items.map(({ title, caption, time, done }, index) => (
        <li key={`${index} ${title}`} className={classNames(styles.item, !done && styles.upcoming)}>
          <span aria-hidden="true" className={styles.rail}>
            <span className={styles.dot} />
            <span className={styles.line} />
          </span>
          <span className={styles.texts}>
            <span className={styles.title}>
              {title}
              <span className="visually-hidden">{done ? ', done' : ', not started'}</span>
            </span>
            {caption ? <span className={styles.caption}>{caption}</span> : null}
          </span>
          {time ? <span className={styles.time}>{time}</span> : null}
        </li>
      ))}
    </ol>
  );
}
