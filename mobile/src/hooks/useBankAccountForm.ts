import { saveBankAccount } from '@/api/bankAccounts';
import { useAuth } from '@/auth/AuthProvider';
import type { BankAccount } from '@/types/bankAccount';
import { checkIban, formatIban, normalizeIban } from '@/utils/iban';
import { messages } from '@/utils/messages';

import { useForm } from './useForm';

/**
 * The bank account form, for the pickup and later the Payout screen. The IBAN exists only in this
 * form while it is typed. It is sent once and cleared after saving.
 */
export function useBankAccountForm(onSaved: (account: BankAccount) => void) {
  const { state, logOut } = useAuth();
  const accountTitle = state.status === 'loggedIn' ? state.user.fullName : '';
  const form = useForm({
    initialValues: { accountTitle, bankName: '', iban: '' },
    validate: (values) => ({
      accountTitle: values.accountTitle.trim() ? undefined : 'Enter the account title.',
      bankName: values.bankName ? undefined : 'Choose your bank.',
      iban: checkIban(values.iban),
    }),
  });

  const save = () =>
    form.submit(
      (values) =>
        saveBankAccount({
          accountTitle: values.accountTitle.trim(),
          bankName: values.bankName,
          iban: normalizeIban(values.iban),
        }),
      async (result) => {
        if (result.ok) {
          form.reset({ ...form.values, iban: '' });
          onSaved(result.data);
        } else if (result.error === 'invalidSession') {
          await logOut();
        } else {
          form.setFormError(
            result.error === 'network' ? messages.noConnection : messages.checkDetails,
          );
        }
      },
    );

  return {
    ...form,
    setIban: (value: string) => form.setValue('iban', formatIban(value)),
    save,
  };
}

export type BankAccountFormState = ReturnType<typeof useBankAccountForm>;
