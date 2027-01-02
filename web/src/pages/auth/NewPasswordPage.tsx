import { useCallback, useState } from 'react';
import { useParams } from 'react-router';

import { checkResetLink, resetPassword } from '@/api/auth';
import { addresses } from '@/auth/access';
import { Button, ButtonLink } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { PasswordChecklist } from '@/components/PasswordChecklist';
import { ErrorState, LoadingState } from '@/components/States';
import { StatusLabel } from '@/components/StatusLabel';
import { TextField } from '@/components/TextField';
import { TextLink } from '@/components/TextLink';
import { useApiData } from '@/hooks/useApiData';
import { useForm } from '@/hooks/useForm';
import { messages } from '@/utils/messages';
import { checkNewPassword, checkPasswordMatch } from '@/utils/validation';

import { AuthPage } from './AuthPage';
import styles from './AuthPage.module.css';

/** Opened from the emailed link. */
export function NewPasswordPage() {
  const { token = '' } = useParams();
  const [outcome, setOutcome] = useState<'changed' | 'expired'>();
  const { result, reload } = useApiData(useCallback(() => checkResetLink(token), [token]));

  if (outcome === 'changed') {
    return (
      <AuthPage
        title="Log in with your new password"
        status={
          <span role="status">
            <StatusLabel label="Password changed" tone="success" icon="check" />
          </span>
        }
      >
        <ButtonLink to={addresses.logIn} fullWidth>
          Log in
        </ButtonLink>
      </AuthPage>
    );
  }
  if (outcome === 'expired' || (result && !result.ok && result.error === 'linkExpired')) {
    return (
      <AuthPage
        title="This link has expired"
        description="Reset links work once, for 30 minutes. Request a new one."
      >
        <ButtonLink to={addresses.resetPassword} fullWidth>
          Request a new link
        </ButtonLink>
        <div className={styles.centered}>
          <TextLink to={addresses.logIn}>Back to log in</TextLink>
        </div>
      </AuthPage>
    );
  }
  if (!result?.ok) {
    return (
      <AuthPage title="Set a new password">
        {result ? <ErrorState onRetry={reload} /> : <LoadingState label="Checking the link" />}
      </AuthPage>
    );
  }
  return (
    <NewPasswordForm
      token={token}
      email={result.data.email}
      onChanged={() => setOutcome('changed')}
      onExpired={() => setOutcome('expired')}
    />
  );
}

type NewPasswordFormProps = {
  token: string;
  email: string;
  onChanged: () => void;
  onExpired: () => void;
};

function NewPasswordForm({ token, email, onChanged, onExpired }: NewPasswordFormProps) {
  const [revealed, setRevealed] = useState(false);
  const form = useForm({
    initialValues: { password: '', confirmation: '' },
    validate: (values) => ({
      password: checkNewPassword(values.password),
      confirmation: checkPasswordMatch(values.password, values.confirmation),
    }),
  });
  const submit = () =>
    form.submit(
      ({ password }) => resetPassword({ resetToken: token, password }),
      (result) => {
        if (result.ok) onChanged();
        else if (result.error === 'linkExpired') onExpired();
        else form.setFormError(messages.noConnection);
      },
    );
  const password = {
    type: 'password',
    autoComplete: 'new-password',
    revealed,
    onRevealedChange: setRevealed,
  } as const;
  return (
    <AuthPage title="Set a new password" description={`For ${email}`}>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
        className={styles.form}
      >
        <div className={styles.fields}>
          <TextField {...form.field('password')} {...password} label="New password" />
          <PasswordChecklist password={form.values.password} />
          <TextField {...form.field('confirmation')} {...password} label="Confirm new password" />
        </div>
        <div className={styles.action}>
          {form.formError ? <Notice tone="error">{form.formError}</Notice> : null}
          <Button type="submit" loading={form.loading} fullWidth>
            Save new password
          </Button>
          <p className={styles.note}>You will log in again with the new password.</p>
        </div>
      </form>
    </AuthPage>
  );
}
