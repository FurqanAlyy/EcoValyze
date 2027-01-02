import { useState } from 'react';

import { getProfile, setNotification, updateContactDetails } from '@/api/company';
import { PageLayout } from '@/components/AppLayout';
import { Button } from '@/components/Button';
import { Checkbox } from '@/components/Checkbox';
import { Notice } from '@/components/Notice';
import { PageHeader } from '@/components/PageHeader';
import { SimpleTable } from '@/components/SimpleTable';
import { ErrorState, LoadingState } from '@/components/States';
import { TextField } from '@/components/TextField';
import { useReloadOnReturn } from '@/hooks/useConnection';
import { useForm } from '@/hooks/useForm';
import { useLiveData } from '@/hooks/useLiveData';
import {
  notificationTopics,
  type CompanyProfile,
  type ContactDetailsInput,
  type NotificationChannel,
  type NotificationTopic,
} from '@/types/company';
import { checkAddressWithCity, checkCompanyPhone, checkRequired } from '@/utils/companyValidation';
import { formatPhone } from '@/utils/formatPhone';
import { messages } from '@/utils/messages';
import { formatMomentDay } from '@/utils/moments';
import { formatDate } from '@/utils/pakistanTime';
import { checkFullName } from '@/utils/validation';

import { CompanyDocuments } from './CompanyDocuments';
import styles from './CompanyPage.module.css';

export function CompanyPage() {
  const { result, lastResult, reload } = useLiveData(getProfile);
  const [isEditing, setIsEditing] = useState(false);
  useReloadOnReturn(reload);
  // The page stays while it checks for news, and so does what was typed.
  const shown = result ?? lastResult;
  if (!shown?.ok) {
    return (
      <PageLayout>
        <PageHeader title="Company profile" />
        {shown ? <ErrorState onRetry={reload} /> : <LoadingState label="Loading your profile" />}
      </PageLayout>
    );
  }
  const profile = shown.data;
  const { name, approvedAt } = profile;
  const description = approvedAt
    ? `${name}, approved ${formatMomentDay(approvedAt)} ${formatDate(approvedAt).slice(-4)}`
    : name;
  return (
    <PageLayout>
      {isEditing ? (
        <EditDetails
          profile={profile}
          description={description}
          onClose={() => {
            setIsEditing(false);
            reload();
          }}
        />
      ) : (
        <>
          <PageHeader
            title="Company profile"
            description={description}
            actions={<Button onClick={() => setIsEditing(true)}>Edit details</Button>}
          />
          <div className={styles.columns}>
            <Details
              title="Company details"
              items={[
                ...getFixedDetails(profile),
                ['Address', profile.address],
                ['Phone', formatPhone(profile.phone)],
              ]}
            />
            <Details
              isShort
              title="Team contact"
              items={[
                ['Name', profile.contact.fullName],
                ['Role', profile.contact.jobTitle],
                ...getFixedContact(profile),
              ]}
            />
          </div>
        </>
      )}
      <CompanyDocuments profile={profile} />
      <Notifications profile={profile} reload={reload} />
    </PageLayout>
  );
}

type Item = readonly [label: string, value: string];

const getFixedDetails = ({ name, registrationNumber, ntn }: CompanyProfile): Item[] => [
  ['Company name', name],
  ['Registration number', registrationNumber],
  ['NTN', ntn],
];
const getFixedContact = ({ contact }: CompanyProfile): Item[] => [
  ['Email', contact.email],
  ['Mobile', formatPhone(contact.mobile)],
];

type DetailsProps = {
  title: string;
  items: readonly Item[];
  /** The labels are short, so the values get more room on a small screen. */
  isShort?: boolean;
};

function Details({ title, items, isShort = false }: DetailsProps) {
  return (
    <section className={`${styles.section} ${isShort ? styles.short : ''}`}>
      <h2 className={styles.title}>{title}</h2>
      <Rows items={items} />
    </section>
  );
}

function Rows({ items }: { items: readonly Item[] }) {
  return (
    <dl>
      {items.map(([label, value]) => (
        <div key={label} className={styles.row}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

type EditDetailsProps = { profile: CompanyProfile; description: string; onClose: () => void };

function EditDetails({ profile, description, onClose }: EditDetailsProps) {
  const form = useForm<ContactDetailsInput>({
    initialValues: {
      address: profile.address,
      phone: formatPhone(profile.phone),
      fullName: profile.contact.fullName,
      jobTitle: profile.contact.jobTitle,
    },
    validate: (values) => ({
      address: checkAddressWithCity(values.address),
      phone: checkCompanyPhone(values.phone),
      fullName: checkFullName(values.fullName),
      jobTitle: checkRequired(values.jobTitle, 'Enter the role, such as Operations manager.'),
    }),
  });
  return (
    <form
      noValidate
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        void form.submit(updateContactDetails, (result) => {
          if (result.ok) return onClose();
          form.setFormError(
            result.error === 'network' ? messages.noConnection : messages.tryAgain,
          );
        });
      }}
    >
      <PageHeader
        title="Company profile"
        description={description}
        actions={
          <>
            <Button variant="secondary" disabled={form.loading} onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" loading={form.loading}>
              Save details
            </Button>
          </>
        }
      />
      {form.formError ? <Notice tone="error">{form.formError}</Notice> : null}
      <div className={styles.columns}>
        <section className={styles.section}>
          <h2 className={styles.title}>Company details</h2>
          <Rows items={getFixedDetails(profile)} />
          <TextField {...form.field('address')} label="Address" autoComplete="street-address" />
          <TextField {...form.field('phone')} label="Phone" type="tel" autoComplete="off" />
          <p className={styles.caption}>
            The name, registration number and NTN come from your documents. Replace a document to
            change them.
          </p>
        </section>
        <section className={styles.section}>
          <h2 className={styles.title}>Team contact</h2>
          <div className={styles.fields}>
            <TextField {...form.field('fullName')} label="Name" autoComplete="name" />
            <TextField
              {...form.field('jobTitle')}
              label="Role"
              autoComplete="organization-title"
            />
          </div>
          <Rows items={getFixedContact(profile)} />
        </section>
      </div>
    </form>
  );
}

const topics: Record<NotificationTopic, { name: string; when: string }> = {
  auctions: { name: 'New auctions', when: 'A lot is announced in a category you buy' },
  payments: { name: 'Payments', when: 'An invoice is due, verified or failed' },
  handover: { name: 'Handover', when: 'A lot is ready to collect' },
  documents: { name: 'Documents', when: 'A document expires in 30 days or needs replacing' },
};
const channelNames: Record<NotificationChannel, string> = { email: 'email', sms: 'SMS' };

function Notifications({ profile, reload }: { profile: CompanyProfile; reload: () => void }) {
  const [note, setNote] = useState('');
  const [error, setError] = useState<string>();

  async function change(topic: NotificationTopic, channel: NotificationChannel, isOn: boolean) {
    setNote('');
    setError(undefined);
    const result = await setNotification(topic, channel, isOn);
    if (result.ok) setNote('Saved');
    else if (result.error === 'lastChannel') {
      setError(
        `${topics[topic].name} messages are important, so email or SMS must stay on. Turn the other one on first.`,
      );
    } else setError(result.error === 'network' ? messages.noConnection : messages.tryAgain);
    reload();
  }

  const toCheckbox = (topic: NotificationTopic, channel: NotificationChannel) => (
    <Checkbox
      key={channel}
      hideLabel
      label={`${topics[topic].name} by ${channelNames[channel]}`}
      checked={profile.notifications[topic][channel]}
      onChange={(isOn) => void change(topic, channel, isOn)}
    />
  );

  return (
    <section>
      <div className={styles.sectionHeader}>
        <h2 className={styles.title}>Notification settings</h2>
        <span role="status" className={styles.quiet}>
          {note}
        </span>
      </div>
      <SimpleTable
        label="Notification settings"
        rowHeight={44}
        columns={[
          { header: 'Tell me about', width: '24%' },
          { header: 'When', width: '52%' },
          { header: 'Email', width: '12%', align: 'center' },
          { header: 'SMS', width: '12%', align: 'center' },
        ]}
        rows={notificationTopics.map((topic) => [
          topics[topic].name,
          <span key="when" className={styles.quiet}>
            {topics[topic].when}
          </span>,
          toCheckbox(topic, 'email'),
          toCheckbox(topic, 'sms'),
        ])}
      />
      {error ? (
        <div className={styles.message}>
          <Notice tone="error">{error}</Notice>
        </div>
      ) : null}
    </section>
  );
}
