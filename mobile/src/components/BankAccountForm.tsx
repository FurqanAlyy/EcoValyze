import { View } from 'react-native';

import type { BankAccountFormState } from '@/hooks/useBankAccountForm';
import { checkIban } from '@/utils/iban';

import { SelectField } from './SelectField';
import { TextField } from './TextField';

type BankAccountFormProps = {
  form: BankAccountFormState;
  /** Opens the list of banks. Each screen shows it in its own way. */
  onChooseBank: () => void;
  gap?: 12 | 16;
};

/** Only the fields. The screen or sheet around it has the Save account button. */
export function BankAccountForm({ form, onChooseBank, gap = 12 }: BankAccountFormProps) {
  const bank = form.field('bankName');
  const isValid = form.submitted && checkIban(form.values.iban) === undefined;
  return (
    <View style={{ gap }}>
      <TextField
        {...form.field('accountTitle')}
        label="Account title"
        autoCapitalize="words"
        autoComplete="name"
        autoCorrect={false}
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => form.focus('iban')}
      />
      <SelectField
        label="Bank"
        value={bank.value}
        placeholder="Choose your bank"
        error={bank.error}
        onPress={onChooseBank}
      />
      <TextField
        {...form.field('iban')}
        onChangeText={form.setIban}
        label="IBAN"
        autoCapitalize="characters"
        autoComplete="off"
        autoCorrect={false}
        returnKeyType={form.replacing ? 'next' : 'done'}
        submitBehavior={form.replacing ? 'submit' : 'blurAndSubmit'}
        onSubmitEditing={() => form.focus('password')}
        hint="24 characters, starting with PK. Find it in your bank app."
        success={isValid ? 'The IBAN format is valid.' : undefined}
      />
      {form.replacing ? (
        <TextField
          {...form.field('password')}
          label="EcoValyze password"
          password
          autoComplete="current-password"
          textContentType="password"
        />
      ) : null}
    </View>
  );
}
