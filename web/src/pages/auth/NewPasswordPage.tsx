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

/** Opened from the emailed link, also by an agent who was invited. */
export function NewPasswordPage() {
  const { token = '' } = useParams();
  const [outcome, setOutcome] = useState<'changed' | 'activated' | 'expired' | 'invitationEnded'>();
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
  if (outcome === 'activated') {
    return (
      <AuthPage
        title="Log in to the mobile app"
        description="Agents work in the EcoValyze mobile app. Use your email and this password there."
        status={
          <span role="status">
            <StatusLabel label="Password set" tone="success" icon="check" />
          </span>
        }
      />
    );
  }
  if (outcome === 'invitationEnded' || (result && !result.ok && result.error === 'invitationEnded')) {
    return (
      <AuthPage
        title="This invitation has ended"
        description="It works once, for 7 days, and only the newest one works. Ask an admin to send it again. If you already set a password, log in to the mobile app."
      />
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
      isInvitation={result.data.isInvitation}
      onChanged={() => setOutcome(result.data.isInvitation ? 'activated' : 'changed')}
      onEnded={setOutcome}
    />
  );
}

type NewPasswordFormProps = {
  token: string;
  email: string;
  onChanged: () => void;
  onEnded: (reason: 'expired' | 'invitationEnded') => void;
  isInvitation: boolean;
};

function NewPasswordForm({ token, email, isInvitation, onChanged, onEnded }: NewPasswordFormProps) {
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
        else if (result.error === 'linkExpired') onEnded('expired');
        else if (result.error === 'invitationEnded') onEnded('invitationEnded');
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
    <AuthPage
      title={isInvitation ? 'Set your password' : 'Set a new password'}
      description={`For ${email}`}
    >
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
        className={styles.form}
      >
        <div className={styles.fields}>
          <TextField {...form.field('password')} {...password} label={isInvitation ? 'Password' : 'New password'} />
          <PasswordChecklist password={form.values.password} />
          <TextField {...form.field('confirmation')} {...password} label={isInvitation ? 'Confirm password' : 'Confirm new password'} />
        </div>
        <div className={styles.action}>
          {form.formError ? <Notice tone="error">{form.formError}</Notice> : null}
          <Button type="submit" loading={form.loading} fullWidth>
            {isInvitation ? 'Set password' : 'Save new password'}
          </Button>
          <p className={styles.note}>
            {isInvitation
              ? 'You will use it to log in to the mobile app.'
              : 'You will log in again with the new password.'}
          </p>
        </div>
      </form>
    </AuthPage>
  );
}
