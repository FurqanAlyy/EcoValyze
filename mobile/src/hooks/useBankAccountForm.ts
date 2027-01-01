import { saveBankAccount } from '@/api/bankAccounts';
import { useAuth } from '@/auth/AuthProvider';
import type { BankAccount } from '@/types/bankAccount';
import { checkIban, formatIban, normalizeIban } from '@/utils/iban';
import { messages } from '@/utils/messages';

import { useForm } from './useForm';

type BankAccountFormOptions = {
  /** True when a saved account will be replaced, which needs the password again. */
  replacing: boolean;
  onSaved: (account: BankAccount) => void;
};

/**
 * The bank account form, for the pickup and the Payout screen. The IBAN and password exist only in
 * this form while they are typed. They are sent once and cleared after saving.
 */
export function useBankAccountForm({ replacing, onSaved }: BankAccountFormOptions) {
  const { state, logOut } = useAuth();
  const accountTitle = state.status === 'loggedIn' ? state.user.fullName : '';
  const form = useForm({
    initialValues: { accountTitle, bankName: '', iban: '', password: '' },
    validate: (values) => ({
      accountTitle: values.accountTitle.trim() ? undefined : 'Enter the account title.',
      bankName: values.bankName ? undefined : 'Choose your bank.',
      iban: checkIban(values.iban),
      password: replacing && !values.password ? 'Enter your EcoValyze password.' : undefined,
    }),
  });

  const save = () =>
    form.submit(
      (values) =>
        saveBankAccount({
          accountTitle: values.accountTitle.trim(),
          bankName: values.bankName,
          iban: normalizeIban(values.iban),
          password: replacing ? values.password : undefined,
        }),
      async (result) => {
        if (result.ok) {
          form.reset({ ...form.values, iban: '', password: '' });
          onSaved(result.data);
        } else if (result.error === 'invalidSession') {
          await logOut();
        } else if (result.error === 'wrongPassword' && replacing) {
          form.setValue('password', '');
          form.setFieldError('password', messages.wrongPassword);
        } else {
          form.setFormError(
            result.error === 'network' ? messages.noConnection : messages.checkDetails,
          );
        }
      },
    );

  return {
    ...form,
    replacing,
    setIban: (value: string) => form.setValue('iban', formatIban(value)),
    save,
  };
}

export type BankAccountFormState = ReturnType<typeof useBankAccountForm>;
