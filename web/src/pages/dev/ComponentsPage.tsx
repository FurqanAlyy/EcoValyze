import { useState, type ReactNode } from 'react';

import type { PriceStep } from '@/types/auction';
import type { AnswerMode } from '@/api/dev/samples';
import { atTime, getDay } from '@/api/mock/dates';
import { AppLayout, PageLayout } from '@/components/AppLayout';
import { Button, ButtonLink } from '@/components/Button';
import { Checkbox } from '@/components/Checkbox';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { DetailList } from '@/components/DetailList';
import { FileUpload } from '@/components/FileUpload';
import { Logo } from '@/components/Logo';
import { Notice, NoticeBox } from '@/components/Notice';
import { PageHeader } from '@/components/PageHeader';
import { PriceStepChart } from '@/components/PriceStepChart';
import { ProgressBar } from '@/components/ProgressBar';
import { RadioGroup } from '@/components/RadioGroup';
import { SelectField } from '@/components/SelectField';
import { EmptyState, ErrorState, LoadingState } from '@/components/States';
import { StatusLabel, SubmissionStatusLabel } from '@/components/StatusLabel';
import { Tabs } from '@/components/Tabs';
import { TextAreaField } from '@/components/TextAreaField';
import { TextField } from '@/components/TextField';
import { TextButton, TextLink } from '@/components/TextLink';
import { Timeline } from '@/components/Timeline';
import { useListParams } from '@/hooks/useListParams';
import { useUploads } from '@/hooks/useUploads';
import type { UserRole } from '@/types/auth';
import { submissionStatusLabels, type SubmissionStatus } from '@/types/submission';
import { formatPkr } from '@/utils/formatPkr';
import { messages } from '@/utils/messages';
import { formatDateTime, formatDay, toIsoDate } from '@/utils/pakistanTime';

import styles from './ComponentsPage.module.css';
import { sampleUsers } from './sampleUsers';
import { listOptions, SamplePanel, SampleTable } from './ListSection';

const answerModes: { value: AnswerMode; label: string }[] = [
  { value: 'normal', label: 'Normal' },
  { value: 'late', label: 'Every second answer is late' },
  { value: 'noConnection', label: 'No connection' },
  { value: 'nothingYet', label: 'Nothing yet' },
];

/** Every component in every state. `npm run build` fails when this is in the production build. */
export function ComponentsPage() {
  const [role, setRole] = useState<UserRole>('admin');
  const [mode, setMode] = useState<AnswerMode>('normal');
  const [loggedOut, setLoggedOut] = useState(false);
  const list = useListParams(listOptions);
  const { openId } = list;
  return (
    <AppLayout user={sampleUsers[role]} onLogOut={() => setLoggedOut(true)}>
      <PageLayout
        panel={openId ? <SamplePanel recordId={openId} list={list} mode={mode} /> : undefined}
      >
        <PageHeader
          title="Components"
          description="For development only. All names, prices and dates are sample data."
          actions={
            <Button
              variant="secondary"
              onClick={() => setRole(role === 'admin' ? 'recycler' : 'admin')}
            >
              {role === 'admin' ? 'Show the recycler menu' : 'Show the admin menu'}
            </Button>
          }
        />
        {loggedOut ? <Notice tone="success">Log out was pressed.</Notice> : null}
        <div hidden data-marker="development-only-page" />
        <SampleTable list={list} mode={mode} />
        <Section title="Table answers">
          <div className={styles.columns}>
            <SelectField
              label="How the mock API answers"
              value={mode}
              options={answerModes}
              onChange={(value) =>
                setMode(answerModes.find((option) => option.value === value)?.value ?? 'normal')
              }
            />
          </div>
          <div>
            <TextLink to="/dev/components?open=EV-99999">Open a record that does not exist</TextLink>
          </div>
        </Section>
        <ButtonsSection />
        <FieldsSection />
        <ChoicesSection />
        <UploadSection />
        <StatusSection />
        <MessagesSection />
        <StatesSection />
        <DetailsSection />
        <ChartsSection />
        <DialogsSection />
      </PageLayout>
    </AppLayout>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className={styles.section}>
      <h2 className={styles.title}>{title}</h2>
      {children}
    </section>
  );
}

function ButtonsSection() {
  return (
    <Section title="Buttons and links">
      <div className={styles.row}>
        <Button>Primary</Button>
        <Button loading>Saving</Button>
        <Button disabled>Disabled</Button>
        <Button variant="secondary">Secondary</Button>
        <Button variant="secondary" disabled>
          Disabled
        </Button>
        <Button variant="danger">Cancel sale</Button>
      </div>
      <div className={styles.row}>
        <Button size="small">Small</Button>
        <Button size="small" variant="secondary">
          Small secondary
        </Button>
        <ButtonLink to="/dev/components" variant="secondary">
          Link as a button
        </ButtonLink>
        <TextLink to="/dev/components">Underlined link</TextLink>
        <TextLink to="/dev/components" look="accent">
          Copper link
        </TextLink>
        <TextButton>Text button</TextButton>
      </div>
      <div className={styles.row}>
        <Logo />
        <Logo size={32} />
      </div>
    </Section>
  );
}

const cities = [
  { value: 'lahore', label: 'Lahore' },
  { value: 'kasur', label: 'Kasur' },
];

function FieldsSection() {
  const [name, setName] = useState('Chenab Metal Recovery');
  const [empty, setEmpty] = useState('');
  const [password, setPassword] = useState('sample password');
  const [price, setPrice] = useState('100000');
  const [city, setCity] = useState('');
  const [reason, setReason] = useState('');
  return (
    <Section title="Fields">
      <div className={styles.columns}>
        <TextField label="Company name" value={name} onChange={setName} />
        <TextField
          label="Email"
          type="email"
          placeholder="you@company.pk"
          hint="We send the invoices here."
          value={empty}
          onChange={setEmpty}
        />
        <TextField
          label="NTN"
          value={empty}
          onChange={setEmpty}
          error="Enter the NTN of your company."
        />
        <TextField label="Password" type="password" value={password} onChange={setPassword} />
        <TextField
          label="Starting price"
          prefix="PKR"
          inputMode="numeric"
          value={price}
          onChange={setPrice}
        />
        <TextField label="Disabled" value="Cannot be changed" onChange={setEmpty} disabled />
        <SelectField
          label="City"
          value={city}
          placeholder="Choose a city"
          options={cities}
          onChange={setCity}
        />
        <SelectField
          label="City with an error"
          value=""
          placeholder="Choose a city"
          options={cities}
          onChange={setCity}
          error="Choose a city."
        />
        <SelectField
          label="Disabled select"
          value="lahore"
          options={cities}
          onChange={setCity}
          disabled
        />
        <TextAreaField
          label="Reason, required"
          placeholder="For example, the lot weight needs checking"
          value={reason}
          onChange={setReason}
        />
        <TextAreaField
          label="Reason with an error"
          rows={3}
          value={reason}
          onChange={setReason}
          error="Write a reason of at least 10 characters."
        />
      </div>
    </Section>
  );
}

function ChoicesSection() {
  const [agreed, setAgreed] = useState(false);
  const [payment, setPayment] = useState<'bank' | 'provider' | null>(null);
  const [tab, setTab] = useState('invoice');
  const options = [
    { value: 'bank', label: 'Bank transfer', caption: 'Verified by an admin' },
    { value: 'provider', label: 'Card', caption: "Opens the provider's page" },
  ] as const;
  const tabs = [
    { id: 'invoice', label: 'Invoice' },
    { id: 'custody', label: 'Custody' },
    { id: 'documents', label: 'Documents', count: 3 },
  ];
  return (
    <Section title="Choices and tabs">
      <div className={styles.columns}>
        <div>
          <Checkbox label="I checked the weight" checked={agreed} onChange={setAgreed} />
          <Checkbox label="Checked" checked onChange={() => undefined} />
          <Checkbox label="Disabled" checked={false} onChange={() => undefined} disabled />
          <Checkbox
            label="With an error"
            checked={false}
            onChange={() => undefined}
            error="Confirm this to continue."
          />
        </div>
        <RadioGroup
          label="Payment method"
          options={options}
          value={payment}
          onChange={setPayment}
        />
        <RadioGroup
          label="With an error"
          options={options.map((option) => ({ ...option, disabled: option.value === 'provider' }))}
          value={null}
          onChange={() => undefined}
          error="Choose how you will pay."
        />
      </div>
      <div>
        <Tabs
          label="Purchase"
          tabs={tabs}
          value={tab}
          onChange={setTab}
          controls="dev-tab-content"
        />
        <p id="dev-tab-content" role="tabpanel" aria-label={tab}>
          Showing: {tab}
        </p>
      </div>
    </Section>
  );
}

const sampleFile = { name: 'registration.pdf', size: 1_258_000 };

function UploadSection() {
  const uploads = useUploads();
  const noop = () => undefined;
  return (
    <Section title="File upload">
      <FileUpload
        label="Try it"
        state={uploads.get('registration')}
        onChoose={(file) => void uploads.choose('registration', file)}
        onCancel={() => uploads.cancel('registration')}
      />
      <FileUpload
        label="Uploading"
        state={{ status: 'uploading', ...sampleFile, percent: 62 }}
        onChoose={noop}
        onCancel={noop}
      />
      <FileUpload
        label="Uploaded"
        state={{ status: 'uploaded', ...sampleFile, uploadId: 'sample' }}
        onChoose={noop}
        onCancel={noop}
      />
      <FileUpload
        label="Failed"
        state={{ status: 'empty', problem: { ...sampleFile, message: messages.uploadFailed } }}
        onChoose={noop}
        onCancel={noop}
      />
      <FileUpload
        label="Missing"
        state={{ status: 'empty' }}
        error="Upload this document."
        onChoose={noop}
        onCancel={noop}
      />
    </Section>
  );
}

function StatusSection() {
  return (
    <Section title="Status labels and progress">
      <div className={styles.row}>
        {(Object.keys(submissionStatusLabels) as SubmissionStatus[]).map((status) => (
          <SubmissionStatusLabel key={status} status={status} />
        ))}
      </div>
      <div className={styles.row}>
        <StatusLabel label="Uploaded" tone="success" icon="check" />
        <StatusLabel label="Awaiting verification" tone="warning" icon="alert" />
        <StatusLabel label="Overdue" tone="error" icon="alert" />
      </div>
      <div className={styles.columns}>
        {[0, 34, 50].map((count) => (
          <div key={count}>
            <p>{count} of 50 smartphones</p>
            <ProgressBar label={`${count} of 50 smartphones`} value={count} max={50} />
          </div>
        ))}
      </div>
    </Section>
  );
}

function MessagesSection() {
  return (
    <Section title="Messages">
      <Notice tone="success">Payment verified. The lot can be released.</Notice>
      <Notice tone="warning">The price reaches its minimum in 5 minutes.</Notice>
      <Notice tone="error" title="Not sent.">
        Check your connection and try again.
      </Notice>
      <div className={styles.columns}>
        <NoticeBox title="Locked until the payment is verified">
          The lot can be released after an admin checks the bank transfer.
        </NoticeBox>
        <NoticeBox title="Your company is approved" tone="success" icon="check">
          You can now accept a price.
        </NoticeBox>
      </div>
    </Section>
  );
}

function StatesSection() {
  return (
    <Section title="Loading, empty and error">
      <div className={styles.columns}>
        <LoadingState label="Loading submissions" />
        <EmptyState
          title="No purchases yet"
          text="Lots that you buy appear here."
          action={<Button variant="secondary">Browse auctions</Button>}
        />
        <ErrorState onRetry={() => undefined} />
      </div>
    </Section>
  );
}

function DetailsSection() {
  const now = new Date();
  const day = (offset: number) => formatDay(getDay(now, offset));
  return (
    <Section title="Details and timeline">
      <div className={styles.columns}>
        <DetailList
          items={[
            { label: 'Lot', value: 'LOT-0012' },
            { label: 'Closes', value: formatDateTime(atTime(getDay(now, 2), '17:00')) },
            { label: 'Amount', value: formatPkr(88000), strong: true },
          ]}
        />
        <Timeline
          items={[
            { title: 'Collected from customers', caption: '50 devices', time: day(-6), done: true },
            { title: 'Lot sealed', caption: 'Hina Tariq', time: day(-2), done: true },
            { title: 'Payment verified', done: false },
            { title: 'Handed to the recycler', done: false },
          ]}
        />
      </div>
    </Section>
  );
}

function getSteps(count: number): [PriceStep, ...PriceStep[]] {
  const start = new Date(atTime(toIsoDate(new Date()), '11:00')).getTime();
  const step = (index: number): PriceStep => ({
    price: 100000 - 2000 * index,
    at: new Date(start + index * 5 * 60 * 1000).toISOString(),
  });
  return [step(0), ...Array.from({ length: count }, (_, index) => step(index + 1))];
}

function ChartsSection() {
  const today = toIsoDate(new Date());
  const now = atTime(today, '11:32');
  return (
    <Section title="Price step chart">
      <p className={styles.name}>Recycler, live. The minimum price is not in the data.</p>
      <PriceStepChart steps={getSteps(7)} endsAt={atTime(today, '11:40')} now={now} />
      <p className={styles.name}>Recycler, ended</p>
      <PriceStepChart steps={getSteps(6)} endsAt={atTime(today, '11:40')} now={now} ended />
      <p className={styles.name}>Admin, live</p>
      <PriceStepChart
        steps={getSteps(15)}
        endsAt={atTime(today, '12:30')}
        now={now}
        adminLines={{ minimum: 70000, paidToCustomers: 62400 }}
      />
      <p className={styles.name}>Admin, planned</p>
      <PriceStepChart
        steps={getSteps(15)}
        endsAt={atTime(today, '12:30')}
        adminLines={{ minimum: 70000, paidToCustomers: 62400 }}
      />
    </Section>
  );
}

function DialogsSection() {
  const [open, setOpen] = useState<'plain' | 'details' | 'sending' | 'failed' | null>(null);
  const close = () => setOpen(null);
  return (
    <Section title="Dialogs">
      <div className={styles.row}>
        <Button variant="secondary" onClick={() => setOpen('plain')}>
          Dialog
        </Button>
        <Button variant="secondary" onClick={() => setOpen('details')}>
          Dialog with details
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            setOpen('sending');
            setTimeout(() => setOpen('failed'), 3000);
          }}
        >
          Dialog that sends, then fails
        </Button>
      </div>
      {open ? (
        <ConfirmDialog
          title={open === 'plain' ? 'Close this record?' : 'Verify this payment?'}
          text={
            open === 'plain' ? 'You can open it again later.' : 'The lot can be released after this.'
          }
          details={
            open === 'plain'
              ? undefined
              : [
                  { label: 'Buyer', value: 'Chenab Metal Recovery' },
                  { label: 'Amount', value: formatPkr(88000), strong: true },
                ]
          }
          confirmLabel={open === 'plain' ? 'Close record' : 'Verify payment'}
          error={open === 'failed' ? 'We could not connect. Try again.' : undefined}
          loading={open === 'sending'}
          onConfirm={close}
          onClose={close}
        />
      ) : null}
    </Section>
  );
}
