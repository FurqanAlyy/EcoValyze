import { useState } from 'react';

import { requestPasswordReset } from '@/api/auth';
import { addresses } from '@/auth/access';
import { Button, ButtonLink } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { TextField } from '@/components/TextField';
import { TextButton, TextLink } from '@/components/TextLink';
import { useCountdown } from '@/hooks/useCountdown';
import { useForm } from '@/hooks/useForm';
import { useRequest } from '@/hooks/useRequest';
import { messages } from '@/utils/messages';
import { checkEmail } from '@/utils/validation';

import { AuthPage } from './AuthPage';
import styles from './AuthPage.module.css';

export function ResetPasswordPage() {
  const [sentTo, setSentTo] = useState<string | null>(null);
  return sentTo === null ? (
    <RequestLink onSent={setSentTo} />
  ) : (
    <LinkSent email={sentTo} onChangeEmail={() => setSentTo(null)} />
  );
}

function RequestLink({ onSent }: { onSent: (email: string) => void }) {
  const form = useForm({
    initialValues: { email: '' },
    validate: (values) => ({ email: checkEmail(values.email) }),
  });
  const submit = () =>
    form.submit(
      ({ email }) => requestPasswordReset(email.trim()),
      (result) => {
        if (result.ok) onSent(form.values.email.trim());
        else form.setFormError(messages.noConnection);
      },
    );
  return (
    <AuthPage
      title="Reset password"
      description="Enter your email. We will send you a link to set a new password."
    >
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
        className={styles.form}
      >
        <TextField
          {...form.field('email')}
          label="Email"
          type="email"
          autoComplete="email"
          autoCapitalize="none"
        />
        <div className={styles.action}>
          {form.formError ? <Notice tone="error">{form.formError}</Notice> : null}
          <Button type="submit" loading={form.loading} fullWidth>
            Send reset link
          </Button>
        </div>
      </form>
      <div className={styles.centered}>
        <TextLink to={addresses.logIn}>Back to log in</TextLink>
      </div>
    </AuthPage>
  );
}

function LinkSent({ email, onChangeEmail }: { email: string; onChangeEmail: () => void }) {
  const { left, restart } = useCountdown(60);
  const { loading, run } = useRequest();
  const [failed, setFailed] = useState(false);
  const sendAgain = () =>
    run(
      () => requestPasswordReset(email),
      (result) => {
        setFailed(!result.ok);
        if (result.ok) restart();
      },
    );
  return (
    // The same message for every email, so it never shows whether an account exists.
    <AuthPage
      title="Check your email"
      description={
        <>
          If <strong>{email}</strong> has an account, a reset link is on its way. It works for 30
          minutes.
        </>
      }
    >
      <ButtonLink to={addresses.logIn} fullWidth>
        Back to log in
      </ButtonLink>
      <div className={`${styles.bottom} ${styles.stacked}`}>
        <div className={styles.again}>
          <span>No email? Check your spam folder.</span>
          {failed ? <Notice tone="error">{messages.noConnection}</Notice> : null}
          {left > 0 ? (
            <span className={styles.wait}>
              Send again in {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
            </span>
          ) : (
            <TextButton aria-disabled={loading || undefined} onClick={() => void sendAgain()}>
              Send again
            </TextButton>
          )}
        </div>
        <TextButton onClick={onChangeEmail}>Use a different email</TextButton>
      </div>
    </AuthPage>
  );
}
