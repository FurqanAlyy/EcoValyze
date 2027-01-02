import { useEffect, useState } from 'react';

import { setApprovalExpired } from '@/api/dev/demoAuctions';
import {
  expireResetLinks,
  getDemoData,
  resetDemoData,
  type DemoData,
} from '@/api/dev/demoData';
import { subscribeToUpdates } from '@/api/updates';
import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { PageHeader } from '@/components/PageHeader';
import { LoadingState } from '@/components/States';
import { TextLink } from '@/components/TextLink';
import { formatMoment } from '@/utils/moments';

import { AdminTools } from './AdminTools';
import { AuctionTools } from './AuctionTools';
import styles from './DemoDataPage.module.css';
import { PaymentTools } from './PaymentTools';
import { WarehouseTools } from './WarehouseTools';

/** Moves the sample data into states that take time, or other people, to reach. Other tabs follow. */
export function DemoDataPage() {
  const [data, setData] = useState<DemoData>();
  const [note, setNote] = useState<string>();
  useEffect(() => {
    const read = () => void getDemoData().then(setData);
    read();
    // The live prices change by themselves.
    const timer = setInterval(read, 2000);
    const stop = subscribeToUpdates(read);
    return () => {
      clearInterval(timer);
      stop();
    };
  }, []);
  if (!data) return <LoadingState label="Loading the demo data" />;
  return (
    <main className={styles.page}>
      <PageHeader
        title="Demo data"
        description="For development only. All names and companies are sample data."
        actions={
          <Button
            variant="danger"
            onClick={() => {
              void resetDemoData().then(() =>
                setNote('The sample data is back. Everyone was logged out.'),
              );
            }}
          >
            Reset demo data
          </Button>
        }
      />
      {note ? <Notice tone="success">{note}</Notice> : null}
      <AdminTools state={data.admin} />
      <WarehouseTools {...data.warehouse} />
      <AuctionTools auctions={data.liveAuctions} scheduled={data.scheduledAuctions} />
      <PaymentTools invoices={data.invoices} holdsConfirmations={data.holdsCardConfirmations} />
      <section className={styles.section}>
        <h2 className={styles.title}>Environmental approvals</h2>
        {data.companies
          .filter(({ status }) => status === 'approved')
          .map(({ id, name, isExpired }) => {
            const label = isExpired ? 'Renew approval' : 'Expire approval';
            return (
              <div key={id} className={styles.row}>
                <span className={styles.fill}>
                  {name}, {id}
                </span>
                <Button
                  variant="secondary"
                  size="small"
                  aria-label={`${label}, ${name}`}
                  onClick={() => void setApprovalExpired(id, !isExpired)}
                >
                  {label}
                </Button>
              </div>
            );
          })}
      </section>
      <section className={styles.section}>
        <h2 className={styles.title}>Emails with a link</h2>
        <p>No email is sent, so the links to set a password are here.</p>
        {data.links.length === 0 ? <p>Nobody has a link now.</p> : null}
        {data.links.map(({ email, address, expiresAt, isInvitation }) => (
          <div key={address} className={styles.row}>
            <span className={styles.fill}>
              {isInvitation ? 'Invitation' : 'New password'}, {email}, works until{' '}
              {formatMoment(expiresAt)}
            </span>
            <TextLink to={address}>Open the link</TextLink>
            <Button variant="secondary" size="small" onClick={() => void expireResetLinks()}>
              Make them expire
            </Button>
          </div>
        ))}
      </section>
    </main>
  );
}
