import { useEffect, useState } from 'react';

import { setApprovalExpired } from '@/api/dev/demoAuctions';
import {
  decide,
  expireResetLinks,
  getDemoData,
  resetDemoData,
  setSuspended,
  type DemoData,
} from '@/api/dev/demoData';
import { decideReplacement } from '@/api/dev/demoPayments';
import { subscribeToUpdates } from '@/api/updates';
import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { PageHeader } from '@/components/PageHeader';
import { LoadingState } from '@/components/States';
import { StatusLabel } from '@/components/StatusLabel';
import { TextField } from '@/components/TextField';
import { TextLink } from '@/components/TextLink';
import { companyStatusLabels, documentLabels, type DocumentType } from '@/types/company';
import { formatTime } from '@/utils/pakistanTime';
import { companyStatusTones } from '@/utils/statusTones';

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
        <h2 className={styles.title}>Companies</h2>
        {data.companies.map((company) => (
          <CompanyDecision key={company.id} company={company} />
        ))}
      </section>
      <section className={styles.section}>
        <h2 className={styles.title}>Reset links</h2>
        {data.resetLinks.length === 0 ? <p>Nobody asked for a new password.</p> : null}
        {data.resetLinks.map(({ email, address, expiresAt }) => (
          <div key={address} className={styles.row}>
            <span className={styles.fill}>
              {email}, works until {formatTime(expiresAt)}
            </span>
            <TextLink to={address}>Open the link</TextLink>
            <Button variant="secondary" size="small" onClick={() => void expireResetLinks()}>
              Make it expire
            </Button>
          </div>
        ))}
      </section>
      <section className={styles.section}>
        <h2 className={styles.title}>Accounts</h2>
        {data.accounts.map(({ id, fullName, email, role, suspended }) => (
          <div key={id} className={styles.row}>
            <span className={styles.fill}>
              {fullName}, {role}, {email}
            </span>
            <StatusLabel
              label={suspended ? 'Suspended' : 'Active'}
              tone={suspended ? 'error' : 'success'}
            />
            <Button
              variant="secondary"
              size="small"
              aria-label={`${suspended ? 'Make active' : 'Suspend'}, ${fullName}`}
              onClick={() => void setSuspended(id, !suspended)}
            >
              {suspended ? 'Make active' : 'Suspend'}
            </Button>
          </div>
        ))}
      </section>
    </main>
  );
}

type DemoCompany = DemoData['companies'][number];

function CompanyDecision({ company }: { company: DemoCompany }) {
  const { id, name, status, documents, block } = company;
  const isExpired = block === 'approvalExpired';
  const [reasons, setReasons] = useState<Partial<Record<DocumentType, string>>>({});
  const written: Partial<Record<DocumentType, string>> = Object.fromEntries(
    Object.entries(reasons)
      .map(([type, reason]) => [type, reason.trim()])
      .filter(([, reason]) => reason),
  );
  const canReject = Object.keys(written).length > 0;
  return (
    <section aria-label={name} className={styles.item}>
      <div className={styles.row}>
        <h3 className={styles.fill}>
          {name}, {id}
        </h3>
        <StatusLabel label={companyStatusLabels[status]} tone={companyStatusTones[status]} />
        <Button variant="secondary" size="small" onClick={() => void decide(id, {})}>
          Approve
        </Button>
        <Button
          variant="secondary"
          size="small"
          disabled={!canReject}
          onClick={() => {
            void decide(id, written);
            setReasons({});
          }}
        >
          Reject
        </Button>
      </div>
      {status === 'approved' ? (
        <div className={styles.row}>
          <Button
            variant="secondary"
            size="small"
            aria-label={`${isExpired ? 'Renew approval' : 'Expire approval'}, ${name}`}
            onClick={() => void setApprovalExpired(id, !isExpired)}
          >
            {isExpired ? 'Renew approval' : 'Expire approval'}
          </Button>
        </div>
      ) : null}
      {documents.map(({ type, replacement }) => {
        if (replacement?.status !== 'inReview') return null;
        const label = `new ${documentLabels[type]}`;
        const reason = written[type];
        return (
          <div key={type} className={styles.row}>
            <span className={styles.fill}>
              {documentLabels[type]}: {replacement.file.name} waits for review
            </span>
            <Button
              variant="secondary"
              size="small"
              aria-label={`Approve ${label}, ${name}`}
              onClick={() => void decideReplacement(id, type)}
            >
              Approve new document
            </Button>
            <Button
              variant="secondary"
              size="small"
              disabled={!reason}
              aria-label={`Refuse ${label}, ${name}`}
              onClick={() => void decideReplacement(id, type, reason)}
            >
              Refuse new document
            </Button>
          </div>
        );
      })}
      <div className={styles.row}>
        {documents.map(({ type }) => (
          <div key={type} className={styles.fill}>
            <TextField
              label={`Reason to reject: ${documentLabels[type]}`}
              value={reasons[type] ?? ''}
              onChange={(reason) => setReasons({ ...reasons, [type]: reason })}
            />
          </div>
        ))}
      </div>
    </section>
  );
}
