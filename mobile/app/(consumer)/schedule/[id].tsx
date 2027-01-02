import { useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { BankAccountSheet } from '@/components/BankAccountSheet';
import { Button } from '@/components/Button';
import { ChoiceSheet } from '@/components/ChoiceSheet';
import { ConnectionError } from '@/components/ConnectionError';
import { FieldMessage } from '@/components/FieldMessage';
import { FormScreen } from '@/components/FormScreen';
import { Icon } from '@/components/Icon';
import { OptionSelector } from '@/components/OptionSelector';
import { ScreenHeader } from '@/components/ScreenHeader';
import { ScreenTitle } from '@/components/ScreenTitle';
import { SelectField } from '@/components/SelectField';
import { SellHeader } from '@/components/SellHeader';
import { TextField } from '@/components/TextField';
import { usePickupForm } from '@/hooks/usePickupForm';
import { closeChange, goHome } from '@/sell/navigation';
import { colors, spacing } from '@/theme';
import type { BankAccount } from '@/types/bankAccount';
import { lahoreAreas } from '@/types/pickup';
import type { Submission } from '@/types/submission';
import { formatPkr } from '@/utils/formatPkr';
import { getDateParts } from '@/utils/pakistanTime';
import { deviceWords, getAgreedPrice, getSubmissionName } from '@/utils/submissions';

export default function SchedulePickupScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const pickup = usePickupForm(id);
  const { form, submission, days, windows, bankAccount } = pickup;
  const [sheet, setSheet] = useState<'area' | 'bank' | null>(null);
  // The accepted offer is saved, so leaving needs no warning.
  // A change is not a step of the sale, so it has no progress.
  const header = pickup.isChange ? (
    <ScreenHeader onBack={closeChange} />
  ) : (
    <SellHeader step={5} onBack={goHome} onClose={goHome} />
  );

  if (pickup.status === 'error') return <ConnectionError onRetry={pickup.load} />;
  if (pickup.status === 'loading' || !submission) {
    return (
      <FormScreen header={header} topSpacing={20}>
        <ActivityIndicator color={colors.text} accessibilityLabel="Loading pickup times" />
      </FormScreen>
    );
  }

  const area = form.field('area');
  const date = form.field('date');
  const timeWindow = form.field('timeWindow');
  const chosenDate = date.value ? getDateParts(date.value) : null;
  const collection =
    chosenDate && timeWindow.value
      ? `${chosenDate.weekday} ${chosenDate.day}, ${timeWindow.value}`
      : 'Choose a date and time';
  const price = getAgreedPrice(submission);

  return (
    <>
      <FormScreen
        header={header}
        topSpacing={pickup.isChange ? 8 : 20}
        gap={20}
        footer={
          <>
            {form.formError ? <FieldMessage text={form.formError} tone="error" /> : null}
            <Button
              label={pickup.isChange ? 'Confirm new time' : 'Confirm pickup'}
              onPress={pickup.confirm}
              loading={form.loading}
              disabled={bankAccount === null || days.length === 0}
            />
          </>
        }
      >
        <ScreenTitle
          title={pickup.isChange ? 'Change pickup time' : 'Schedule pickup'}
          description={describeClosedVisit(submission)}
        />
        <View style={styles.fields}>
          <TextField
            {...form.field('address')}
            label="Address"
            autoComplete="street-address"
            autoCapitalize="words"
            maxLength={120}
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => form.focus('phone')}
          />
          <SelectField
            label="Area"
            value={area.value}
            placeholder="Choose your area"
            error={area.error}
            onPress={() => setSheet('area')}
          />
          <TextField
            {...form.field('phone')}
            label="Contact number"
            keyboardType="phone-pad"
            autoComplete="tel"
          />
        </View>
        {days.length === 0 ? (
          <AppText color="textSecondary">
            No pickup times are available. Try again later.
          </AppText>
        ) : (
          <>
            <OptionSelector
              label="Date"
              options={days.map((day) => {
                const parts = getDateParts(day.date);
                return { value: day.date, label: parts.day, caption: parts.weekday };
              })}
              columns={5}
              labelGap={4}
              value={date.value || null}
              onChange={pickup.chooseDate}
              error={date.error}
            />
            <OptionSelector
              label="Time window"
              options={windows.map((window) => ({ value: window, label: window }))}
              columns={3}
              compactLabels
              labelGap={4}
              value={timeWindow.value || null}
              onChange={timeWindow.onChangeText}
              error={timeWindow.error}
            />
          </>
        )}
        <View style={styles.summary}>
          <AppText variant="section" weight="semibold" accessibilityRole="header">
            Summary
          </AppText>
          <SummaryRow label={<AppText style={styles.shrink}>{getSubmissionName(submission)}</AppText>}>
            {price === undefined ? null : (
              <AppText weight="semibold" tabular>
                {formatPkr(price)}
              </AppText>
            )}
          </SummaryRow>
          <SummaryRow label={<AppText color="textSecondary">Collection</AppText>}>
            <AppText tabular style={styles.value}>
              {collection}
            </AppText>
          </SummaryRow>
          <PayTo account={bankAccount} onChange={() => setSheet('bank')} />
        </View>
      </FormScreen>
      {sheet === 'area' ? (
        <ChoiceSheet
          title="Choose your area"
          closeLabel="Close area list"
          choices={lahoreAreas}
          value={area.value}
          height={660}
          onChoose={(value) => {
            area.onChangeText(value);
            setSheet(null);
          }}
          onClose={() => setSheet(null)}
        />
      ) : null}
      {sheet === 'bank' ? (
        <BankAccountSheet
          replacing={bankAccount !== null}
          onClose={() => setSheet(null)}
          onSaved={(account) => {
            pickup.setBankAccount(account);
            setSheet(null);
          }}
        />
      ) : null}
    </>
  );
}

/** Why a new time is needed. Undefined for a first pickup. */
function describeClosedVisit({ closedVisit, device }: Submission): string | undefined {
  if (!closedVisit) return undefined;
  return closedVisit.reason === 'notAvailable'
    ? 'The agent could not reach you, so that pickup was closed. Your offer stays the same.'
    : `You approved the revised offer. Choose a new time for us to collect your ${deviceWords[device.category]}.`;
}

function SummaryRow({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <View style={styles.row}>
      {label}
      {children}
    </View>
  );
}

function PayTo({ account, onChange }: { account: BankAccount | null; onChange: () => void }) {
  return (
    <>
      <View style={[styles.row, styles.payTo]}>
        <AppText color="textSecondary">Pay to</AppText>
        {account ? (
          <View style={styles.account}>
            <AppText tabular style={styles.value}>
              {account.bankName}, ending {account.last4}
            </AppText>
            <Button
              label="Change"
              accessibilityLabel="Change bank account"
              variant="link"
              onPress={onChange}
            />
          </View>
        ) : (
          <Button label="Add bank account" variant="link" onPress={onChange} />
        )}
      </View>
      {account ? (
        <AppText variant="caption" color="textSecondary">
          Paid by bank transfer after the agent verifies the device.
        </AppText>
      ) : (
        <View style={styles.needed}>
          <Icon name="alert" size={20} color="warning" />
          <AppText variant="caption" color="warning" style={styles.neededText}>
            Add a bank account so we can pay you. It is needed to confirm.
          </AppText>
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  fields: { gap: spacing.m },
  summary: {
    gap: spacing.s,
    paddingTop: spacing.l,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.m },
  shrink: { flexShrink: 1 },
  value: { flexShrink: 1, textAlign: 'right' },
  payTo: { alignItems: 'center', marginVertical: -10 },
  account: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.m },
  needed: { flexDirection: 'row', gap: 6 },
  neededText: { flex: 1 },
});
