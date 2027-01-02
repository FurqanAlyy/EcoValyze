import type { ReactNode } from 'react';

import { classNames } from '@/utils/classNames';
import type { StatusTone } from '@/utils/statusTones';

import { Icon } from './Icon';
import styles from './Notice.module.css';
import { StatusLabel } from './StatusLabel';

type NoticeProps = {
  tone: 'success' | 'warning' | 'error';
  /** In bold before the text. */
  title?: string;
  children: ReactNode;
};

/** One message in the page, such as "Payment verified." Screen readers hear it when it appears. */
export function Notice({ tone, title, children }: NoticeProps) {
  return (
    <div
      role={tone === 'success' ? 'status' : 'alert'}
      className={classNames(styles.notice, styles[tone])}
    >
      <span className={styles.icon}>
        <Icon name={tone === 'success' ? 'check' : 'alert'} />
      </span>
      <span>
        {title ? <span className={styles.title}>{title} </span> : null}
        {children}
      </span>
    </div>
  );
}

type NoticeBoxProps = {
  title: string;
  tone?: StatusTone;
  icon?: 'check' | 'alert';
  children: ReactNode;
};

/** Explains a state that stays, such as why a lot is locked. */
export function NoticeBox({ title, tone = 'warning', icon = 'alert', children }: NoticeBoxProps) {
  return (
    <div className={styles.box}>
      <StatusLabel label={title} tone={tone} icon={icon} />
      <div>{children}</div>
    </div>
  );
}
