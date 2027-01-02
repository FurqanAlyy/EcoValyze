import { useNavigate } from 'react-router';

import { findTaken } from '@/api/registration';
import { addresses } from '@/auth/access';
import { Button, ButtonLink } from '@/components/Button';
import { PasswordChecklist } from '@/components/PasswordChecklist';
import { TextField } from '@/components/TextField';
import { useForm } from '@/hooks/useForm';
import { messages } from '@/utils/messages';

import { getTakenErrors, validateContact } from './answers';
import styles from './Register.module.css';
import { useRegistration } from './RegistrationContext';
import { StepPage } from './StepPage';

const aside = {
  title: 'What this person can do',
  items: [
    ['Accept a price', 'An accepted price is final'],
    ['Pay invoices', 'By card or bank transfer'],
    ['Receive messages', 'Payment, handover and document reminders'],
  ],
} as const;

export function ContactStep() {
  const { contact, setContact, errors, setErrors, setReached } = useRegistration();
  const navigate = useNavigate();
  const form = useForm({
    initialValues: contact,
    validate: validateContact,
    onChange: setContact,
    initialErrors: errors,
  });
  const submit = () =>
    form.submit(
      ({ email }) => findTaken({ email }),
      (result) => {
        if (!result.ok) return form.setFormError(messages.noConnection);
        if (result.data.length > 0) return form.setFieldErrors(getTakenErrors(result.data));
        setErrors({});
        setReached(3);
        return navigate(addresses.registerDocuments);
      },
    );
  return (
    <StepPage
      step={2}
      description="This person logs in and accepts prices for the company."
      aside={aside}
      error={form.formError}
      onSubmit={() => void submit()}
      back={
        <ButtonLink to={addresses.register} variant="secondary">
          Back
        </ButtonLink>
      }
      next={
        <Button type="submit" loading={form.loading}>
          Continue
        </Button>
      }
    >
      <div className={styles.fields}>
        <TextField {...form.field('fullName')} label="Full name" autoComplete="name" />
        <TextField {...form.field('jobTitle')} label="Role" autoComplete="organization-title" />
        <TextField
          {...form.field('email')}
          label="Work email"
          type="email"
          autoComplete="email"
          autoCapitalize="none"
        />
        <TextField {...form.field('mobile')} label="Mobile" type="tel" autoComplete="tel" />
      </div>
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Password</h2>
        <div className={styles.fields}>
          <TextField
            {...form.field('password')}
            label="Create password"
            type="password"
            autoComplete="new-password"
          />
          <div className={styles.rules}>
            <PasswordChecklist password={form.values.password} />
          </div>
        </div>
      </section>
    </StepPage>
  );
}
