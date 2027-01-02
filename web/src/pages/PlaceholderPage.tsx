import { PageLayout } from '@/components/AppLayout';
import { PageHeader } from '@/components/PageHeader';

/** Stands in for a page of the menu until it is built. */
export function PlaceholderPage({ title }: { title: string }) {
  return (
    <PageLayout>
      <PageHeader title={title} description="This page is not built yet." />
    </PageLayout>
  );
}
