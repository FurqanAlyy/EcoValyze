import { useState } from 'react';

import { useBankAccountForm } from '@/hooks/useBankAccountForm';
import { bankNames, type BankAccount } from '@/types/bankAccount';

import { BankAccountForm } from './BankAccountForm';
import { BottomSheet } from './BottomSheet';
import { Button } from './Button';
import { ChoiceSheet } from './ChoiceSheet';
import { FieldMessage } from './FieldMessage';

type BankAccountSheetProps = {
  /** True when a saved account will be replaced. */
  replacing: boolean;
  onClose: () => void;
  onSaved: (account: BankAccount) => void;
};

/** Show it only while it is open, so that a typed IBAN is gone when it closes. */
export function BankAccountSheet({ replacing, onClose, onSaved }: BankAccountSheetProps) {
  const form = useBankAccountForm({ replacing, onSaved });
  const [choosingBank, setChoosingBank] = useState(false);

  // In place of the form, because iOS cannot open a sheet above another one.
  if (choosingBank) {
    return (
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
    );
  }
  return (
    <BottomSheet
      visible
      title={replacing ? 'Change bank account' : 'Add bank account'}
      closeLabel="Close bank account"
      onClose={() => {
        if (!form.loading) onClose();
      }}
      actions={
        <>
          {form.formError ? <FieldMessage text={form.formError} tone="error" /> : null}
          <Button label="Save account" onPress={form.save} loading={form.loading} />
        </>
      }
    >
      <BankAccountForm form={form} onChooseBank={() => setChoosingBank(true)} gap={16} />
    </BottomSheet>
  );
}
