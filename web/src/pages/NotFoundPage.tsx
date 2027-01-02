import { PageLayout } from '@/components/AppLayout';
import { Logo } from '@/components/Logo';
import { PageHeader } from '@/components/PageHeader';

import styles from './NotFoundPage.module.css';

/** Inside the layout, for an address below /admin or /recycler. */
export function NotFoundInLayout() {
  return (
    <PageLayout>
      <PageHeader title="Page not found" description="Choose another page from the menu." />
    </PageLayout>
  );
}

export function NotFoundPage() {
  return (
    <main className={styles.page}>
      <Logo size={32} />
      <PageHeader title="Page not found" description="Check the address and try again." />
    </main>
  );
}
