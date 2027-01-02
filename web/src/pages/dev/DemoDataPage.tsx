import { useEffect, useState } from 'react';

import {
  decide,
  expireResetLinks,
  getDemoData,
  resetDemoData,
  setSuspended,
} from '@/api/dev/demoData';
import { subscribeToUpdates } from '@/api/updates';
import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { PageHeader } from '@/components/PageHeader';
import { StatusLabel } from '@/components/StatusLabel';
import { TextField } from '@/components/TextField';
import { TextLink } from '@/components/TextLink';
import { companyStatusLabels, documentLabels, type DocumentType } from '@/types/company';
import { formatTime } from '@/utils/pakistanTime';
import { companyStatusTones } from '@/utils/statusTones';

import styles from './DemoDataPage.module.css';

/** Does what the admin pages will do later. Other tabs follow at once. */
export function DemoDataPage() {
  const [data, setData] = useState(getDemoData);
  const [note, setNote] = useState<string>();
  useEffect(() => subscribeToUpdates(() => setData(getDemoData())), []);
  return (
    <main className={styles.page}>
      <PageHeader
        title="Demo data"
        description="For development only. All names and companies are sample data."
        actions={
          <Button
            variant="danger"
            onClick={() => {
              resetDemoData();
              setNote('The sample data is back. Everyone was logged out.');
            }}
          >
            Reset demo data
          </Button>
        }
      />
      {note ? <Notice tone="success">{note}</Notice> : null}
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
            <Button variant="secondary" size="small" onClick={expireResetLinks}>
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
              onClick={() => setSuspended(id, !suspended)}
            >
              {suspended ? 'Make active' : 'Suspend'}
            </Button>
          </div>
        ))}
      </section>
    </main>
  );
}

type DemoCompany = ReturnType<typeof getDemoData>['companies'][number];

function CompanyDecision({ company }: { company: DemoCompany }) {
  const { id, name, status, documents } = company;
  const [reasons, setReasons] = useState<Partial<Record<DocumentType, string>>>({});
  const written = Object.fromEntries(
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
        <Button variant="secondary" size="small" onClick={() => decide(id, {})}>
          Approve
        </Button>
        <Button
          variant="secondary"
          size="small"
          disabled={!canReject}
          onClick={() => {
            decide(id, written);
            setReasons({});
          }}
        >
          Reject
        </Button>
      </div>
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
