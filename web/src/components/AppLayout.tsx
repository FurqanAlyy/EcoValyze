import type { ReactNode } from 'react';

import type { User } from '@/types/auth';

import styles from './AppLayout.module.css';
import { mainProps } from './pageElements';
import { Sidebar } from './Sidebar';

type AppLayoutProps = { user: User; onLogOut: () => void; children: ReactNode };

/** The sidebar and one page. */
export function AppLayout({ user, onLogOut, children }: AppLayoutProps) {
  return (
    <div className={styles.layout}>
      <Sidebar user={user} onLogOut={onLogOut} />
      {children}
    </div>
  );
}

/** The content of a page, and the side panel when a record is open. */
export function PageLayout({ panel, children }: { panel?: ReactNode; children: ReactNode }) {
  return (
    <>
      {panel ? <div className={styles.panel}>{panel}</div> : null}
      <main {...mainProps} className={styles.main}>
        {children}
      </main>
    </>
  );
}
