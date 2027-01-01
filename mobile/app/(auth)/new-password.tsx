import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { checkResetLink, resetPassword } from '@/api/auth';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { ConnectionError } from '@/components/ConnectionError';
import { FieldMessage } from '@/components/FieldMessage';
import { FormScreen } from '@/components/FormScreen';
import { PasswordChecklist } from '@/components/PasswordChecklist';
import { ScreenHeader } from '@/components/ScreenHeader';
import { ScreenTitle } from '@/components/ScreenTitle';
import { TextField } from '@/components/TextField';
import { useForm } from '@/hooks/useForm';
import { colors, spacing } from '@/theme';
import { messages } from '@/utils/messages';
import { checkNewPassword, checkPasswordMatch } from '@/utils/validation';

const passwordRules = 'minlength: 8; required: upper; required: digit;';

type LinkState =
  | { status: 'loading' }
  | { status: 'offline' }
  | { status: 'expired' }
  | { status: 'valid'; email: string };

const backToLogIn = () => router.dismissTo('/login');

export default function NewPasswordRoute() {
  const { token = '' } = useLocalSearchParams<{ token?: string }>();
  const [link, setLink] = useState<LinkState>({ status: 'loading' });

  const check = useCallback(async () => setLink(await loadLink(token)), [token]);

  useEffect(() => {
    let active = true;
    loadLink(token).then((next) => {
      if (active) setLink(next);
    });
    return () => {
      active = false;
    };
  }, [token]);

  if (link.status === 'offline') return <ConnectionError onRetry={check} />;
  if (link.status === 'expired') return <ExpiredLink />;
  if (link.status === 'loading') {
    return (
      <FormScreen header={<ScreenHeader onBack={backToLogIn} />}>
        <View style={styles.loading}>
          <ActivityIndicator color={colors.text} accessibilityLabel="Loading" />
        </View>
      </FormScreen>
    );
  }
  return (
    <NewPasswordForm
      token={token}
      email={link.email}
      onExpired={() => setLink({ status: 'expired' })}
    />
  );
}

async function loadLink(token: string): Promise<LinkState> {
  const result = await checkResetLink(token);
  if (result.ok) return { status: 'valid', email: result.data.email };
  return { status: result.error === 'network' ? 'offline' : 'expired' };
}

function ExpiredLink() {
  const requestNewLink = () => {
    // Goes through Log in, so the request screen opens empty.
    router.dismissTo('/login');
    router.push('/reset-password');
  };
  return (
    <FormScreen
      header={<ScreenHeader onBack={backToLogIn} />}
      footer={
        <>
          <Button label="Request a new link" onPress={requestNewLink} />
          <Button label="Back to log in" onPress={backToLogIn} variant="text" />
        </>
      }
    >
      <ScreenTitle
        title="This link has expired"
        description="Reset links work for 30 minutes. Request a new one."
      />
    </FormScreen>
  );
}

type NewPasswordFormProps = { token: string; email: string; onExpired: () => void };

function NewPasswordForm({ token, email, onExpired }: NewPasswordFormProps) {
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
        if (result.ok) backToLogIn();
        else if (result.error === 'linkExpired') onExpired();
        else form.setFormError(messages.noConnection);
      },
    );

  return (
    <FormScreen
      header={<ScreenHeader onBack={backToLogIn} />}
      footer={
        <>
          {form.formError ? <FieldMessage text={form.formError} tone="error" /> : null}
          <Button label="Save new password" onPress={submit} loading={form.loading} />
          <AppText variant="caption" color="textSecondary" style={styles.note}>
            You will log in again with the new password.
          </AppText>
        </>
      }
    >
      <ScreenTitle title="Set a new password" description={`For ${email}`} />
      <View style={styles.fields}>
        <TextField
          {...form.field('password')}
          label="New password"
          password
          revealed={revealed}
          onRevealedChange={setRevealed}
          autoComplete="new-password"
          passwordRules={passwordRules}
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => form.focus('confirmation')}
        />
        <PasswordChecklist password={form.values.password} />
        <TextField
          {...form.field('confirmation')}
          label="Confirm new password"
          password
          revealed={revealed}
          onRevealedChange={setRevealed}
          autoComplete="new-password"
          passwordRules={passwordRules}
          returnKeyType="done"
          onSubmitEditing={submit}
        />
      </View>
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  fields: { gap: spacing.l },
  note: { textAlign: 'center', paddingTop: spacing.s },
});
