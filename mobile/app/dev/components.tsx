// Development only. Shows every shared component in every state.
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { BottomSheet } from '@/components/BottomSheet';
import { Button } from '@/components/Button';
import { FieldScroll } from '@/components/FieldScroll';
import {
  DeviceRow,
  NavigationRow,
  NumberedRow,
  RowGroup,
  SelectRow,
  ValueRow,
} from '@/components/ListRow';
import { Logo } from '@/components/Logo';
import { OptionSelector } from '@/components/OptionSelector';
import { ProgressSteps } from '@/components/ProgressSteps';
import { ScreenHeader } from '@/components/ScreenHeader';
import { StatusLabel, SubmissionStatusLabel } from '@/components/StatusLabel';
import { TextField } from '@/components/TextField';
import { Timeline } from '@/components/Timeline';
import { useKeyboardSpace } from '@/hooks/useKeyboardSpace';
import { colors, spacing } from '@/theme';
import { submissionStatusLabels, type SubmissionStatus } from '@/types/submission';

const noop = () => {};
const noInsets = { top: 0, right: 0, bottom: 0, left: 0 };
const sampleImage = require('../../assets/icon.png');
const statuses = Object.keys(submissionStatusLabels) as SubmissionStatus[];
const reasons = ['Price is too low', 'I will repair it', 'Another reason'];
const models = [
  'Samsung Galaxy A12',
  'Samsung Galaxy A13',
  'Samsung Galaxy A03s',
  'Samsung Galaxy A32',
  'Samsung Galaxy M12',
  'Infinix Hot 10',
  'Infinix Note 8',
  'Oppo A54',
  'Vivo Y20',
  'Xiaomi Redmi 9C',
  'Tecno Spark 7',
];

export default function ComponentScreen() {
  const insets = useSafeAreaInsets();
  const { ref, onLayout, space, isOpen } = useKeyboardSpace();
  return (
    <View ref={ref} onLayout={onLayout} style={[styles.screen, { paddingBottom: space }]}>
      <FieldScroll
        keyboardOpen={isOpen}
        contentStyle={{
          paddingTop: insets.top + spacing.m,
          paddingBottom: insets.bottom + spacing.xxl,
          gap: spacing.xxl,
        }}
      >
        <View style={styles.padded}>
          <AppText variant="title" weight="semibold" accessibilityRole="header">
            Components
          </AppText>
          <AppText color="textSecondary">Temporary screen. All content is sample data.</AppText>
        </View>
        <LogoSection />
        <TypeSection />
        <ButtonSection />
        <TextFieldSection />
        <OptionSection />
        <ListRowSection />
        <StatusSection />
        <TimelineSection />
        <ProgressSection />
        <HeaderSection />
        <SheetSection />
      </FieldScroll>
    </View>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={[styles.padded, styles.section]}>
      <AppText variant="section" weight="semibold" accessibilityRole="header">
        {title}
      </AppText>
      {children}
    </View>
  );
}

function Note({ children }: { children: string }) {
  return (
    <AppText variant="caption" color="textSecondary">
      {children}
    </AppText>
  );
}

function LogoSection() {
  return (
    <View style={styles.dark}>
      <Logo />
      <AppText variant="brand" weight="semibold" color="onDark" style={styles.brand}>
        EcoValyze
      </AppText>
      <AppText color="onDarkSecondary" style={styles.tagline}>
        Know what your old device is worth.
      </AppText>
      <View style={styles.darkButtons}>
        <Button label="Create account" onPress={noop} onDark />
        <Button label="Log in" onPress={noop} variant="text" onDark />
      </View>
    </View>
  );
}

function TypeSection() {
  return (
    <Section title="Type">
      <AppText variant="price" weight="semibold" tabular>
        Price 40
      </AppText>
      <AppText variant="brand" weight="semibold">
        Brand 30
      </AppText>
      <AppText variant="title" weight="semibold">
        Title 26
      </AppText>
      <AppText variant="section" weight="semibold">
        Section 17
      </AppText>
      <AppText>Body 16, regular</AppText>
      <AppText weight="medium">Body 16, medium</AppText>
      <AppText weight="semibold">Body 16, semibold</AppText>
      <AppText variant="timeSlot">Time slot 15</AppText>
      <AppText variant="caption">Caption 13</AppText>
    </Section>
  );
}

function ButtonSection() {
  const [loading, setLoading] = useState(false);
  const startLoading = () => {
    setLoading(true);
    setTimeout(() => setLoading(false), 2000);
  };
  return (
    <Section title="Button">
      <Note>Consumer</Note>
      <Button label="Tap to load for 2 seconds" onPress={startLoading} loading={loading} />
      <Button label="Primary" onPress={noop} />
      <Button label="Primary, loading" onPress={noop} loading />
      <Button label="Primary, disabled" onPress={noop} disabled />
      <Button label="Outline" onPress={noop} variant="outline" />
      <Button label="Outline, loading" onPress={noop} variant="outline" loading />
      <Button label="Outline, disabled" onPress={noop} variant="outline" disabled />
      <Button label="Upload from gallery" onPress={noop} variant="text" icon="gallery" />
      <Button label="Text, loading" onPress={noop} variant="text" loading />
      <Button label="Text, disabled" onPress={noop} variant="text" disabled />
      <Button label="Underlined link" onPress={noop} variant="link" />
      <Button label="Accent link" onPress={noop} variant="accentLink" />
      <Note>Agent</Note>
      <Button label="Call Ayesha" onPress={noop} size="agent" icon="call" />
      <Button label="Primary, loading" onPress={noop} size="agent" loading />
      <Button label="Confirm handover" onPress={noop} size="agent" disabled />
      <Button label="Call" onPress={noop} size="agent" variant="outline" icon="call" />
      <Button label="Back to checklist" onPress={noop} size="agent" variant="text" />
    </Section>
  );
}

function TextFieldSection() {
  const [name, setName] = useState('Ayesha Khan');
  const [empty, setEmpty] = useState('');
  const [query, setQuery] = useState('');
  const [password, setPassword] = useState('Lahore2026');
  const [email, setEmail] = useState('ayesha.khan');
  const [submitted, setSubmitted] = useState(false);
  const [notes, setNotes] = useState('');
  const [reason, setReason] = useState('');
  const emailValid = /^[^@ ]+@[^@ ]+[.][^@ ]+$/.test(email);
  return (
    <Section title="Text input">
      <Note>Consumer</Note>
      <TextField label="Full name, filled" value={name} onChangeText={setName} />
      <TextField
        label="Model (optional), empty"
        value={empty}
        onChangeText={setEmpty}
        placeholder="Not sure"
        hint="Leave the model blank if you are not sure."
      />
      <TextField
        label="Search by model"
        value={query}
        onChangeText={setQuery}
        placeholder="Galaxy A12"
        icon="search"
      />
      <TextField label="Password" value={password} onChangeText={setPassword} password />
      <TextField
        label="Phone, error"
        value="0300 00000"
        onChangeText={noop}
        keyboardType="phone-pad"
        error="This number is 2 digits short. Enter 11 digits."
      />
      <TextField
        label="IBAN, success"
        value="PK00 TEST 0000 0000 0000 0000"
        onChangeText={noop}
        success="The IBAN format is valid."
      />
      <Note>Error appears on first submit, then updates while typing</Note>
      <TextField
        label="Email"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        error={submitted && !emailValid ? 'Enter an email like name@example.com.' : undefined}
      />
      <Button label="Submit email" onPress={() => setSubmitted(true)} />
      <Note>Agent</Note>
      <TextField
        label="Notes (optional)"
        value={notes}
        onChangeText={setNotes}
        placeholder="Anything the customer should know"
        size="agent"
      />
      <TextField
        label="Reason, shown to the customer"
        value={reason}
        onChangeText={setReason}
        size="agent"
        multiline
        error={reason.trim() ? undefined : 'Write a reason before sending.'}
      />
    </Section>
  );
}

function OptionSection() {
  const [type, setType] = useState<string | null>('smartphone');
  const [power, setPower] = useState<string | null>(null);
  const [storage, setStorage] = useState<string | null>('64');
  const [date, setDate] = useState<string | null>('sat');
  const [time, setTime] = useState<string | null>('11');
  const [pair, setPair] = useState<string | null>(null);
  return (
    <Section title="Option selector">
      <OptionSelector
        label="Device type"
        columns={3}
        value={type}
        onChange={setType}
        options={[
          { value: 'smartphone', label: 'Smartphone', icon: 'smartphone' },
          { value: 'laptop', label: 'Laptop', icon: 'laptop' },
          { value: 'tablet', label: 'Tablet', icon: 'tablet' },
        ]}
      />
      <OptionSelector
        label="Does it power on? (nothing selected)"
        columns={3}
        value={power}
        onChange={setPower}
        options={[
          { value: 'yes', label: 'Yes' },
          { value: 'no', label: 'No' },
          { value: 'unsure', label: 'Not sure' },
        ]}
      />
      <OptionSelector
        label="Storage"
        columns={4}
        value={storage}
        onChange={setStorage}
        options={[
          { value: '32', label: '32 GB' },
          { value: '64', label: '64 GB' },
          { value: '128', label: '128 GB' },
          { value: 'unsure', label: 'Not sure' },
        ]}
      />
      <OptionSelector
        label="Date"
        columns={5}
        labelGap={4}
        value={date}
        onChange={setDate}
        options={[
          { value: 'thu', caption: 'Thu', label: '31 Dec' },
          { value: 'fri', caption: 'Fri', label: '1 Jan' },
          { value: 'sat', caption: 'Sat', label: '2 Jan' },
          { value: 'mon', caption: 'Mon', label: '4 Jan' },
          { value: 'tue', caption: 'Tue', label: '5 Jan' },
        ]}
      />
      <OptionSelector
        label="Time window"
        columns={3}
        labelGap={4}
        compactLabels
        value={time}
        onChange={setTime}
        options={[
          { value: '11', label: '11 am–1 pm' },
          { value: '2', label: '2–4 pm' },
          { value: '5', label: '5–7 pm' },
        ]}
      />
      <OptionSelector
        label="Two columns, uneven last row"
        columns={2}
        value={pair}
        onChange={setPair}
        options={[
          { value: 'a', label: 'First' },
          { value: 'b', label: 'Second' },
          { value: 'c', label: 'Third' },
        ]}
      />
    </Section>
  );
}

function ListRowSection() {
  const [reason, setReason] = useState(reasons[0]);
  return (
    <Section title="List row">
      <Note>Label and value</Note>
      <RowGroup>
        <ValueRow label="Name" value="Ayesha Khan" />
        <ValueRow label="Email" value="ayesha.khan@example.com" />
      </RowGroup>
      <Note>Label and value, agent</Note>
      <RowGroup>
        <ValueRow label="Agent ID" value="EV-A118" size="agent" />
        <ValueRow label="Screen" value="Cracked, lower left" size="agent" />
      </RowGroup>
      <Note>Navigation</Note>
      <RowGroup borderTop borderBottom>
        <NavigationRow
          title="Payout details"
          caption="Meezan Bank, account ending 3316"
          onPress={noop}
        />
        <NavigationRow title="Without a caption" onPress={noop} />
        <NavigationRow title="Help" caption="Call agent support" onPress={noop} size="agent" />
      </RowGroup>
      <Note>Device</Note>
      <RowGroup borderBottom>
        <DeviceRow
          image={sampleImage}
          name="HP Pavilion 15"
          caption="12 Dec 2026"
          amount={9400}
          status={<SubmissionStatusLabel status="paid" />}
          onPress={noop}
        />
        <DeviceRow
          image={sampleImage}
          name="Samsung Galaxy Tab A7 with a long name"
          caption="Small image, no status"
          amount={2300}
          imageSize={44}
          onPress={noop}
        />
      </RowGroup>
      <Note>Numbered, agent</Note>
      <RowGroup>
        <NumberedRow
          number={1}
          title="Model Town"
          caption="Dell Latitude 5400"
          detail="11 am–1 pm"
          status={<StatusLabel label="Collected" tone="success" size="agent" />}
          muted
          onPress={noop}
        />
        <NumberedRow
          number={5}
          title="Township"
          caption="Lenovo Tab M10"
          detail="2–4 pm"
          status={<StatusLabel label="Location missing" tone="warning" size="agent" />}
          onPress={noop}
        />
      </RowGroup>
      <Note>Selectable</Note>
      <RowGroup borderBottom>
        {reasons.map((label) => (
          <SelectRow
            key={label}
            label={label}
            selected={label === reason}
            onPress={() => setReason(label)}
          />
        ))}
      </RowGroup>
    </Section>
  );
}

function StatusSection() {
  return (
    <Section title="Status label">
      {statuses.map((status) => (
        <SubmissionStatusLabel key={status} status={status} />
      ))}
      <SubmissionStatusLabel status="paid" size="body" />
      <Note>With an icon</Note>
      <StatusLabel label="Your approval is needed" tone="warning" icon="alert" />
      <StatusLabel label="Error with an icon" tone="error" icon="alert" />
      <Note>Agent</Note>
      <StatusLabel label="Approved by customer" tone="success" size="agent" icon="check" />
      <StatusLabel label="Do not take the device yet" tone="warning" size="agent" icon="alert" />
      <StatusLabel label="Customer declined" tone="error" size="agent" icon="alert" />
      <StatusLabel label="Device returned" tone="default" size="agent" icon="check" />
    </Section>
  );
}

function TimelineSection() {
  return (
    <Section title="Timeline">
      <Note>Consumer</Note>
      <Timeline
        items={[
          { title: 'Submitted', caption: '30 Dec, 6:10 pm', state: 'done' },
          { title: 'Offer accepted', caption: '30 Dec, 6:24 pm, PKR 1,250', state: 'done' },
          {
            title: 'Pickup scheduled',
            caption: 'Sat 2 Jan, 11 am–1 pm. Agent: Bilal Ahmed',
            state: 'current',
          },
          {
            title: 'Device verified',
            caption: 'The agent checks the device in front of you',
            state: 'upcoming',
          },
          { title: 'Paid', caption: 'Bank transfer to account ending 3316', state: 'upcoming' },
        ]}
      />
      <Note>Compact</Note>
      <Timeline
        compact
        items={[
          { title: 'Submitted', caption: '8 Dec', state: 'done' },
          { title: 'Offer accepted', caption: '8 Dec', state: 'done' },
          { title: 'Paid', caption: '12 Dec', state: 'done' },
        ]}
      />
      <Note>Agent</Note>
      <Timeline
        size="agent"
        items={[
          { title: 'Offer sent', caption: '11:42 am', state: 'done' },
          {
            title: 'Waiting for a reply',
            caption: 'This screen updates when Ayesha answers',
            state: 'current',
          },
        ]}
      />
    </Section>
  );
}

function ProgressSection() {
  return (
    <Section title="Progress steps">
      <Note>Step 1 of 2</Note>
      <ProgressSteps total={2} completed={1} />
      <Note>Step 3 of 5</Note>
      <ProgressSteps total={5} completed={3} />
      <Note>Step 5 of 5</Note>
      <ProgressSteps total={5} completed={5} />
      <Note>Agent, 2 of 6 collected</Note>
      <ProgressSteps total={6} completed={2} size="agent" />
    </Section>
  );
}

function HeaderSection() {
  return (
    // The real header adds the status bar space. Here it sits mid-screen, so that is removed.
    <SafeAreaInsetsContext.Provider value={noInsets}>
      <View style={styles.section}>
        <View style={styles.padded}>
          <AppText variant="section" weight="semibold" accessibilityRole="header">
            Screen header
          </AppText>
        </View>
        <ScreenHeader onBack={noop} />
        <ScreenHeader onBack={noop} stepText="Step 1 of 2" />
        <ScreenHeader onBack={noop} stepText="Step 1 of 5" onClose={noop} />
        <ScreenHeader
          onBack={noop}
          action={<Button label="Ask a question" onPress={noop} variant="link" />}
        />
        <ScreenHeader onBack={noop} size="agent" title="Pickup 3 of 6" />
      </View>
    </SafeAreaInsetsContext.Provider>
  );
}

type SheetName = 'confirm' | 'form' | 'list';

function SheetSection() {
  const [open, setOpen] = useState<SheetName | null>(null);
  const [iban, setIban] = useState('');
  const [model, setModel] = useState(models[0]);
  const close = () => setOpen(null);
  return (
    <Section title="Bottom sheet">
      <Button label="Open confirm sheet" onPress={() => setOpen('confirm')} variant="outline" />
      <Button label="Open form sheet" onPress={() => setOpen('form')} variant="outline" />
      <Button label="Open list sheet" onPress={() => setOpen('list')} variant="outline" />
      <BottomSheet
        visible={open === 'confirm'}
        title="Leave without finishing?"
        onClose={close}
        actions={
          <>
            <Button label="Keep going" onPress={close} />
            <Button label="Leave" onPress={close} variant="text" />
          </>
        }
      >
        <AppText color="textSecondary">
          Your photos and details for this device will not be saved.
        </AppText>
      </BottomSheet>
      <BottomSheet
        visible={open === 'form'}
        title="Add bank account"
        onClose={close}
        closeLabel="Close bank account"
        actions={<Button label="Save account" onPress={close} />}
      >
        <TextField
          label="IBAN"
          value={iban}
          onChangeText={setIban}
          autoCapitalize="characters"
          hint="24 characters, starting with PK. Find it in your bank app."
        />
      </BottomSheet>
      <BottomSheet
        visible={open === 'list'}
        title="Choose a model"
        onClose={close}
        closeLabel="Close model list"
        height={660}
      >
        <RowGroup borderBottom>
          {models.map((name) => (
            <SelectRow
              key={name}
              label={name}
              selected={name === model}
              onPress={() => setModel(name)}
              minHeight={52}
            />
          ))}
        </RowGroup>
      </BottomSheet>
    </Section>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  padded: { paddingHorizontal: spacing.screen },
  section: { gap: spacing.m },
  dark: {
    alignItems: 'center',
    paddingHorizontal: spacing.screen,
    paddingVertical: spacing.xxl,
    backgroundColor: colors.darkBackground,
  },
  brand: { marginTop: spacing.xl },
  tagline: { marginTop: spacing.s, textAlign: 'center' },
  darkButtons: { alignSelf: 'stretch', marginTop: spacing.xl, gap: spacing.xs },
});
