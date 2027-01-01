import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { register } from '@/api/auth';
import { Button } from '@/components/Button';
import { FieldMessage } from '@/components/FieldMessage';
import { FooterPrompt } from '@/components/FooterPrompt';
import { FormScreen } from '@/components/FormScreen';
import { PasswordChecklist } from '@/components/PasswordChecklist';
import { ProgressSteps } from '@/components/ProgressSteps';
import { ScreenHeader } from '@/components/ScreenHeader';
import { ScreenTitle } from '@/components/ScreenTitle';
import { TextField } from '@/components/TextField';
import { useForm } from '@/hooks/useForm';
import { spacing } from '@/theme';
import { messages } from '@/utils/messages';
import {
  checkEmail,
  checkFullName,
  checkNewPassword,
  checkPhone,
  normalizePhone,
} from '@/utils/validation';

export default function RegisterScreen() {
  const form = useForm({
    initialValues: { fullName: '', email: '', phone: '', password: '' },
    validate: (values) => ({
      fullName: checkFullName(values.fullName),
      email: checkEmail(values.email),
      phone: checkPhone(values.phone),
      password: checkNewPassword(values.password),
    }),
  });

  const submit = () =>
    form.submit(
      (values) =>
        register({
          fullName: values.fullName.trim(),
          email: values.email.trim(),
          phone: normalizePhone(values.phone),
          password: values.password,
        }),
      (result) => {
        if (result.ok) {
          router.push({ pathname: '/verify-email', params: { ...result.data, from: 'register' } });
        } else if (result.error === 'emailInUse') {
          form.setFieldError('email', messages.emailInUse);
        } else {
          form.setFormError(messages.noConnection);
        }
      },
    );

  return (
    <FormScreen
      topSpacing={20}
      gap={20}
      header={
        <>
          <ScreenHeader onBack={router.back} stepText="Step 1 of 2" />
          <View style={styles.progress}>
            <ProgressSteps total={2} completed={1} />
          </View>
        </>
      }
      footer={
        <>
          {form.formError ? <FieldMessage text={form.formError} tone="error" /> : null}
          <Button label="Create account" onPress={submit} loading={form.loading} />
          <FooterPrompt
            text="Have an account?"
            linkLabel="Log in"
            onPress={() => router.replace('/login')}
          />
        </>
      }
    >
      <ScreenTitle title="Create account" />
      <View style={styles.fields}>
        <TextField
          {...form.field('fullName')}
          label="Full name"
          autoCapitalize="words"
          autoComplete="name"
          autoCorrect={false}
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => form.focus('email')}
        />
        <TextField
          {...form.field('email')}
          label="Email"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          // iOS saves this with the new password.
          textContentType="username"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => form.focus('phone')}
        />
        <TextField
          {...form.field('phone')}
          label="Phone"
          keyboardType="phone-pad"
          autoComplete="tel"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => form.focus('password')}
        />
        <TextField
          {...form.field('password')}
          label="Password"
          password
          autoComplete="new-password"
          passwordRules="minlength: 8; required: upper; required: digit;"
          returnKeyType="done"
          onSubmitEditing={submit}
        />
        <PasswordChecklist password={form.values.password} />
      </View>
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  progress: { paddingHorizontal: spacing.screen },
  fields: { gap: spacing.l },
});
