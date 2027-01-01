import { router } from 'expo-router';
import { useState } from 'react';

import { requestPasswordReset } from '@/api/auth';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { FieldMessage } from '@/components/FieldMessage';
import { FormScreen } from '@/components/FormScreen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { ScreenTitle } from '@/components/ScreenTitle';
import { TextField } from '@/components/TextField';
import { useForm } from '@/hooks/useForm';
import { messages } from '@/utils/messages';
import { openEmailApp } from '@/utils/openEmailApp';
import { checkEmail } from '@/utils/validation';

export default function ResetPasswordScreen() {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const form = useForm({
    initialValues: { email: '' },
    validate: (values) => ({ email: checkEmail(values.email) }),
  });

  const submit = () =>
    form.submit(
      (values) => requestPasswordReset(values.email.trim()),
      (result) => {
        if (result.ok) setSentTo(form.values.email.trim());
        else form.setFormError(messages.noConnection);
      },
    );

  const backToLogIn = (
    <Button label="Back to log in" onPress={() => router.dismissTo('/login')} variant="text" />
  );

  if (sentTo !== null) {
    return (
      <FormScreen
        header={<ScreenHeader onBack={router.back} />}
        footer={
          <>
            <Button label="Open email app" onPress={() => openEmailApp(sentTo)} />
            {backToLogIn}
          </>
        }
      >
        {/* The same message for every email, so it never shows whether an account exists. */}
        <ScreenTitle
          title="Check your email"
          description={
            <>
              {'If '}
              <AppText>{sentTo}</AppText>
              {' has an account, a reset link is on its way. It works for 30 minutes.'}
            </>
          }
        >
          <Button
            label="Use a different email"
            onPress={() => setSentTo(null)}
            variant="accentLink"
          />
        </ScreenTitle>
      </FormScreen>
    );
  }

  return (
    <FormScreen
      header={<ScreenHeader onBack={router.back} />}
      footer={
        <>
          {form.formError ? <FieldMessage text={form.formError} tone="error" /> : null}
          <Button label="Send reset link" onPress={submit} loading={form.loading} />
          {backToLogIn}
        </>
      }
    >
      <ScreenTitle
        title="Reset password"
        description="Enter the email you signed up with. We will send you a link to set a new password."
      />
      <TextField
        {...form.field('email')}
        label="Email"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        returnKeyType="send"
        onSubmitEditing={submit}
      />
    </FormScreen>
  );
}
