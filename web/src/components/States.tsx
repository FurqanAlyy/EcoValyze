import type { ReactNode } from 'react';

import { classNames } from '@/utils/classNames';
import { messages } from '@/utils/messages';

import { Button } from './Button';
import { Icon, type IconName } from './Icon';
import { Spinner } from './Spinner';
import styles from './States.module.css';

/** Says what is loading, such as "Loading submissions". */
export function LoadingState({ label }: { label: string }) {
  return (
    <p role="status" className={styles.loading}>
      <Spinner />
      {label}
    </p>
  );
}

type EmptyStateProps = { title: string; text?: string; icon?: IconName; action?: ReactNode };

/** There is nothing to show, and why. */
export function EmptyState({ title, text, icon, action }: EmptyStateProps) {
  return (
    <div role="status" className={classNames(styles.state, icon && styles.centered)}>
      {icon ? (
        <span className={styles.icon}>
          <Icon name={icon} size={32} />
        </span>
      ) : null}
      <div>
        <h2 className={styles.title}>{title}</h2>
        {text ? <p className={styles.text}>{text}</p> : null}
      </div>
      {action}
    </div>
  );
}

type ErrorStateProps = { title?: string; text?: string; onRetry: () => void };

export function ErrorState({
  title = 'This did not load',
  text = messages.noConnection,
  onRetry,
}: ErrorStateProps) {
  return (
    <div role="alert" className={styles.state}>
      <div>
        <h2 className={styles.title}>{title}</h2>
        <p className={styles.text}>{text}</p>
      </div>
      <Button variant="secondary" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}
