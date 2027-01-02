import type { ReactNode } from 'react';

import { Notice } from '@/components/Notice';
import { PageHeader } from '@/components/PageHeader';
import { ProgressBar } from '@/components/ProgressBar';

import styles from './Register.module.css';
import { steps } from './steps';

type StepPageProps = {
  step: 1 | 2 | 3;
  description: string;
  aside: { title: string; items: readonly (readonly [title: string, text: string])[] };
  /** Above the buttons. */
  error?: string;
  /** The button on the left. */
  back: ReactNode;
  next: ReactNode;
  onSubmit: () => void;
  children: ReactNode;
};

export function StepPage({
  step,
  description,
  aside,
  error,
  back,
  next,
  onSubmit,
  children,
}: StepPageProps) {
  return (
    <main className={styles.main}>
      <PageHeader
        title={steps[step - 1]?.label ?? ''}
        description={`Step ${step} of 3. ${description}`}
      />
      <div className={styles.columns}>
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit();
          }}
          className={styles.form}
        >
          <ProgressBar label={`Step ${step} of 3`} value={step} max={3} />
          {children}
          <div className={styles.bottom}>
            {error ? <Notice tone="error">{error}</Notice> : null}
            <div className={styles.buttons}>
              {back}
              <div className={styles.next}>{next}</div>
            </div>
          </div>
        </form>
        <aside className={styles.aside}>
          <h2 className={styles.sectionTitle}>{aside.title}</h2>
          <ul>
            {aside.items.map(([title, text]) => (
              <li key={title}>
                <span className={styles.asideTitle}>{title}</span>
                <span className={styles.asideText}>{text}</span>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </main>
  );
}
