import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { getBankAccount } from '@/api/bankAccounts';
import { AppText } from '@/components/AppText';
import { BankAccountForm } from '@/components/BankAccountForm';
import { Button } from '@/components/Button';
import { ChoiceSheet } from '@/components/ChoiceSheet';
import { ConnectionError } from '@/components/ConnectionError';
import { FieldMessage } from '@/components/FieldMessage';
import { FormScreen } from '@/components/FormScreen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { ScreenTitle } from '@/components/ScreenTitle';
import { useBankAccountForm } from '@/hooks/useBankAccountForm';
import { useScreenData } from '@/hooks/useScreenData';
import { colors, spacing } from '@/theme';
import { bankNames, type BankAccount } from '@/types/bankAccount';

export default function PayoutScreen() {
  const { content, load, setData } = useScreenData(getBankAccount);
  if (content.status === 'error') return <ConnectionError onRetry={load} aboveTabBar />;
  if (content.status === 'ready') {
    return <PayoutForm account={content.data} onSaved={setData} />;
  }
  return (
    <FormScreen header={<ScreenHeader onBack={() => router.back()} />} aboveTabBar>
      <ScreenTitle title="Payout details" />
      <ActivityIndicator color={colors.text} accessibilityLabel="Loading your bank account" />
    </FormScreen>
  );
}

type PayoutFormProps = {
  account: BankAccount | null;
  onSaved: (account: BankAccount) => void;
};

function PayoutForm({ account, onSaved }: PayoutFormProps) {
  const [justSaved, setJustSaved] = useState(false);
  const [choosingBank, setChoosingBank] = useState(false);
  const form = useBankAccountForm({
    replacing: account !== null,
    onSaved: (saved) => {
      setJustSaved(true);
      onSaved(saved);
    },
  });
  return (
    <>
      <FormScreen
        header={<ScreenHeader onBack={() => router.back()} />}
        aboveTabBar
        gap={16}
        footer={
          <>
            {form.formError ? <FieldMessage tone="error" text={form.formError} /> : null}
            <Button label="Save account" onPress={form.save} loading={form.loading} />
          </>
        }
      >
        <ScreenTitle
          title="Payout details"
          description={`We need a bank account to pay you after a device is verified. We never ask for your bank PIN, bank password or card number.${account ? ' To replace an account, enter your EcoValyze password.' : ''}`}
        />
        {account ? <SavedAccount account={account} status={justSaved ? 'Saved' : 'In use'} /> : null}
        <View style={styles.form}>
          <AppText variant="section" weight="semibold" accessibilityRole="header">
            {account ? 'Use a different account' : 'Add a bank account'}
          </AppText>
          <BankAccountForm form={form} onChooseBank={() => setChoosingBank(true)} />
        </View>
      </FormScreen>
      {choosingBank ? (
        <ChoiceSheet
          title="Choose a bank"
          closeLabel="Close bank list"
          choices={bankNames}
          value={form.values.bankName}
          onChoose={(name) => {
            form.setValue('bankName', name);
            setChoosingBank(false);
          }}
          onClose={() => setChoosingBank(false)}
        />
      ) : null}
    </>
  );
}

function SavedAccount({ account, status }: { account: BankAccount; status: string }) {
  return (
    <View style={styles.saved}>
      <View style={styles.heading}>
        <AppText variant="section" weight="semibold" accessibilityRole="header">
          Saved account
        </AppText>
        <AppText variant="caption" weight="medium" color="success">
          {status}
        </AppText>
      </View>
      <AppText>
        {account.accountTitle}, {account.bankName}
      </AppText>
      <AppText color="textSecondary" tabular accessibilityLabel={`IBAN ending ${account.last4}`}>
        PK•• •••• •••• •••• •••• {account.last4}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.m },
  saved: {
    paddingVertical: spacing.m,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.m,
  },
});
