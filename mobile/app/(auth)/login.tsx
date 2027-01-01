import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { logIn } from '@/api/auth';
import { useAuth } from '@/auth/AuthProvider';
import { Button } from '@/components/Button';
import { FieldMessage } from '@/components/FieldMessage';
import { FooterPrompt } from '@/components/FooterPrompt';
import { FormScreen } from '@/components/FormScreen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { ScreenTitle } from '@/components/ScreenTitle';
import { TextField } from '@/components/TextField';
import { useForm } from '@/hooks/useForm';
import { spacing } from '@/theme';
import { messages } from '@/utils/messages';
import { checkEmail } from '@/utils/validation';

export default function LogInScreen() {
  const { startSession } = useAuth();
  const form = useForm({
    initialValues: { email: '', password: '' },
    validate: (values) => ({
      email: checkEmail(values.email),
      password: values.password ? undefined : 'Enter your password.',
    }),
  });

  const submit = () =>
    form.submit(
      (values) => logIn({ email: values.email.trim(), password: values.password }),
      async (result) => {
        if (!result.ok) {
          form.setFormError(
            result.error === 'network'
              ? messages.noConnection
              : 'The email or password is not correct.',
          );
        } else if (result.data.status === 'unverified') {
          router.push({
            pathname: '/verify-email',
            params: { ...result.data.pending, from: 'login' },
          });
        } else {
          await startSession(result.data.session);
        }
      },
    );

  return (
    <FormScreen
      header={<ScreenHeader onBack={router.back} />}
      footer={
        <>
          {form.formError ? <FieldMessage text={form.formError} tone="error" /> : null}
          <Button label="Log in" onPress={submit} loading={form.loading} />
          <FooterPrompt
            text="New to EcoValyze?"
            linkLabel="Create account"
            onPress={() => router.replace('/register')}
          />
        </>
      }
    >
      <ScreenTitle title="Log in" />
      <View style={styles.fields}>
        <TextField
          {...form.field('email')}
          label="Email"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          // Lets password managers fill this together with the password.
          textContentType="username"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => form.focus('password')}
        />
        <View>
          <TextField
            {...form.field('password')}
            label="Password"
            password
            autoComplete="current-password"
            returnKeyType="done"
            onSubmitEditing={submit}
          />
          <Button
            label="Forgot password?"
            onPress={() => router.navigate('/reset-password')}
            variant="accentLink"
            disabled={form.loading}
          />
        </View>
      </View>
    </FormScreen>
  );
}

const styles = StyleSheet.create({ fields: { gap: spacing.l } });
