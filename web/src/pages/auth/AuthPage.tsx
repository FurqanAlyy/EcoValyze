import type { ReactNode } from 'react';

import { Logo } from '@/components/Logo';

import styles from './AuthPage.module.css';

type AuthPageProps = {
  title: string;
  description?: ReactNode;
  /** Above the title, such as what was just done. */
  status?: ReactNode;
  children?: ReactNode;
};

/** The narrow page for log in and password reset. */
export function AuthPage({ title, description, status, children }: AuthPageProps) {
  return (
    <div className={styles.page}>
      <main className={styles.main}>
        <Logo size={32} />
        <div className={styles.heading}>
          {status}
          <h1 className={styles.title}>{title}</h1>
          {description ? <p className={styles.description}>{description}</p> : null}
        </div>
        {children}
      </main>
    </div>
  );
}
