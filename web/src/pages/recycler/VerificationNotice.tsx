import { addresses } from '@/auth/access';
import { useAuth } from '@/auth/AuthProvider';
import { StatusLabel } from '@/components/StatusLabel';
import { TextLink } from '@/components/TextLink';
import { companyStatusTones } from '@/utils/statusTones';

import styles from './AuctionsPage.module.css';

/** Above the auctions, until the company is approved. */
export function VerificationNotice() {
  const { state } = useAuth();
  const status = state.status === 'loggedIn' ? state.user.company?.status : undefined;
  if (status !== 'pending' && status !== 'rejected') return null;
  return (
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
  );
}
