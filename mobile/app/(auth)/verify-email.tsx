import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { changeEmail, resendCode, verifyEmail } from '@/api/auth';
import { useAuth } from '@/auth/AuthProvider';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { CodeField } from '@/components/CodeField';
import { FieldMessage } from '@/components/FieldMessage';
import { FormScreen } from '@/components/FormScreen';
import { ProgressSteps } from '@/components/ProgressSteps';
import { ScreenHeader } from '@/components/ScreenHeader';
import { ScreenTitle } from '@/components/ScreenTitle';
import { TextField } from '@/components/TextField';
import { useCountdown } from '@/hooks/useCountdown';
import { useForm } from '@/hooks/useForm';
import { useRequest } from '@/hooks/useRequest';
import { minTouchTarget, spacing } from '@/theme';
import { messages } from '@/utils/messages';
import { checkCode, checkEmail } from '@/utils/validation';

const resendSeconds = 59;

type Params = { verificationId?: string; email?: string; from?: 'register' | 'login' };

export default function VerifyEmailRoute() {
  const { verificationId, email, from } = useLocalSearchParams<Params>();
  if (!verificationId || !email) return <Redirect href="/" />;
  return (
    <VerifyEmailScreen
      verificationId={verificationId}
      initialEmail={email}
      isRegistering={from === 'register'}
    />
  );
}

type VerifyEmailScreenProps = {
  verificationId: string;
  initialEmail: string;
  /** The step count only makes sense while registering. */
  isRegistering: boolean;
};

function VerifyEmailScreen({
  verificationId,
  initialEmail,
  isRegistering,
}: VerifyEmailScreenProps) {
  const { startSession } = useAuth();
  const [email, setEmail] = useState(initialEmail);
  const [editing, setEditing] = useState(false);
  const { secondsLeft, restart } = useCountdown(resendSeconds);
  const resend = useRequest();
  const codeForm = useForm({
    initialValues: { code: '' },
    validate: ({ code }) => ({ code: checkCode(code) }),
  });
  const emailForm = useForm({
    initialValues: { email: initialEmail },
    validate: (values) => ({ email: checkEmail(values.email) }),
  });

  const submitCode = () =>
    codeForm.submit(
      ({ code }) => verifyEmail({ verificationId, code }),
      async (result) => {
        if (result.ok) {
          await startSession(result.data);
        } else if (result.error === 'wrongCode') {
          codeForm.setFieldError('code', 'This code is not correct. Check it and try again.');
        } else if (result.error === 'expiredCode') {
          codeForm.setFieldError('code', 'This code has expired. Request a new one.');
        } else {
          codeForm.setFormError(messages.noConnection);
        }
      },
    );

  const requestNewCode = () =>
    resend.run(
      () => resendCode(verificationId),
      (result) => {
        if (!result.ok) {
          codeForm.setFormError(messages.noConnection);
          return;
        }
        codeForm.reset({ code: '' });
        restart();
      },
    );

  const submitEmail = () =>
    emailForm.submit(
      (values) => changeEmail({ verificationId, email: values.email.trim() }),
      (result) => {
        if (result.ok) {
          setEmail(result.data.email);
          setEditing(false);
          codeForm.reset({ code: '' });
          restart();
        } else if (result.error === 'emailInUse') {
          emailForm.setFieldError('email', messages.emailInUse);
        } else {
          emailForm.setFormError(messages.noConnection);
        }
      },
    );

  const startEditing = () => {
    emailForm.reset({ email });
    setEditing(true);
  };

  const formError = editing ? emailForm.formError : codeForm.formError;

  return (
    <FormScreen
      topSpacing={20}
      gap={20}
      header={
        <>
          <ScreenHeader
            onBack={router.back}
            stepText={isRegistering ? 'Step 2 of 2' : undefined}
          />
          {isRegistering ? (
            <View style={styles.progress}>
              <ProgressSteps total={2} completed={2} />
            </View>
          ) : null}
        </>
      }
      footer={
        <>
          {formError ? <FieldMessage text={formError} tone="error" /> : null}
          {editing ? (
            <>
              <Button label="Send new code" onPress={submitEmail} loading={emailForm.loading} />
              <Button
                label="Cancel"
                onPress={() => setEditing(false)}
                variant="text"
                disabled={emailForm.loading}
              />
            </>
          ) : (
            <Button label="Verify email" onPress={submitCode} loading={codeForm.loading} />
          )}
        </>
      }
    >
      <ScreenTitle
        title="Verify your email"
        description={
          <>
            {'Enter the 6-digit code we sent to\n'}
            <AppText>{email}</AppText>
          </>
        }
      >
        {editing ? null : (
          <Button
            label="Change email"
            onPress={startEditing}
            variant="accentLink"
            disabled={codeForm.loading || resend.loading}
          />
        )}
      </ScreenTitle>
      {editing ? (
        <TextField
          {...emailForm.field('email')}
          label="New email"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          returnKeyType="done"
          onSubmitEditing={submitEmail}
        />
      ) : (
        <>
          <CodeField {...codeForm.field('code')} label="Code" onSubmitEditing={submitCode} />
          <View>
            {secondsLeft > 0 ? (
              <View style={styles.countdown}>
                <AppText color="textSecondary" tabular>
                  {`Resend code in 0:${String(secondsLeft).padStart(2, '0')}`}
                </AppText>
              </View>
            ) : (
              <Button
                label="Resend code"
                onPress={requestNewCode}
                variant="link"
                loading={resend.loading}
                disabled={codeForm.loading}
              />
            )}
            <AppText variant="caption" color="textSecondary">
              No email? Check your spam folder.
            </AppText>
          </View>
        </>
      )}
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  progress: { paddingHorizontal: spacing.screen },
  countdown: { minHeight: minTouchTarget, justifyContent: 'center' },
});
