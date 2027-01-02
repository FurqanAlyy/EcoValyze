import { logIn, type LogInError } from '@/api/auth';
import { supportPhone } from '@/api/support';
import { addresses } from '@/auth/access';
import { useAuth } from '@/auth/AuthProvider';
import { Button } from '@/components/Button';
import { Notice } from '@/components/Notice';
import { TextField } from '@/components/TextField';
import { TextLink } from '@/components/TextLink';
import { useForm } from '@/hooks/useForm';
import { formatPhone } from '@/utils/formatPhone';
import { messages } from '@/utils/messages';
import { checkEmail } from '@/utils/validation';

import { AuthPage } from './AuthPage';
import styles from './AuthPage.module.css';

const errorMessages: Record<LogInError, string> = {
  invalidCredentials: 'The email or password is not correct.',
  suspended: `This account is suspended. Call support on ${formatPhone(supportPhone)}.`,
  mobileOnly: 'This account is for the EcoValyze mobile app. Log in there.',
  network: messages.noConnection,
};

export function LogInPage() {
  const { state, startSession } = useAuth();
  const form = useForm({
    initialValues: { email: '', password: '' },
    validate: (values) => ({
      email: checkEmail(values.email),
      password: values.password ? undefined : 'Enter your password.',
    }),
  });
  const wasEnded = state.status === 'loggedOut' && state.reason === 'ended';

  // After this, `LoggedOutOnly` opens the page that was asked for.
  const submit = () =>
    form.submit(logIn, (result) => {
      if (result.ok) startSession(result.data);
      else form.setFormError(errorMessages[result.error]);
    });

  return (
    <AuthPage title="Log in" description="Admins and recyclers use the same login.">
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
        className={styles.form}
      >
        <div className={styles.fields}>
          <TextField
            {...form.field('email')}
            label="Email"
            type="email"
            autoComplete="email"
            autoCapitalize="none"
          />
          <TextField
            {...form.field('password')}
            label="Password"
            type="password"
            autoComplete="current-password"
          />
          <TextLink to={addresses.resetPassword} look="accent">
            Forgot password?
          </TextLink>
        </div>
        <div className={styles.action}>
          {form.formError ? (
            <Notice tone="error">{form.formError}</Notice>
          ) : wasEnded ? (
            <Notice tone="warning">You were logged out. Log in again.</Notice>
          ) : null}
          <Button type="submit" loading={form.loading} fullWidth>
            Log in
          </Button>
        </div>
      </form>
      <div className={styles.bottom}>
        <span>Buying lots as a recycler?</span>
        <TextLink to={addresses.register}>Register your company</TextLink>
      </div>
    </AuthPage>
  );
}
