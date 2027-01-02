import { addresses } from '@/auth/access';
import { useAuth } from '@/auth/AuthProvider';
import { PageLayout } from '@/components/AppLayout';
import { PageHeader } from '@/components/PageHeader';
import { StatusLabel } from '@/components/StatusLabel';
import { TextLink } from '@/components/TextLink';
import { companyStatusTones } from '@/utils/statusTones';

import styles from './AuctionsPage.module.css';

/** Only the notice is real. The auctions come with their own group. */
export function AuctionsPage() {
  const { state } = useAuth();
  const status = state.status === 'loggedIn' ? state.user.company?.status : undefined;
  return (
    <PageLayout>
      <PageHeader title="Auctions" description="This page is not built yet." />
      {status === 'pending' || status === 'rejected' ? (
        <div className={styles.notice}>
          <StatusLabel
            label={`Verification ${status}`}
            tone={companyStatusTones[status]}
            icon="alert"
          />
          <span className={styles.text}>
            {status === 'pending'
              ? 'You can browse every lot. You can accept a price once your company is approved.'
              : 'You can browse every lot. Replace the rejected documents to accept a price.'}
          </span>
          <TextLink to={addresses.verification} look="accent">
            Check status
          </TextLink>
        </div>
      ) : null}
    </PageLayout>
  );
}
