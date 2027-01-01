import { router } from 'expo-router';
import { ActivityIndicator } from 'react-native';

import { getProfile, updateDetails } from '@/api/profile';
import { useAuth } from '@/auth/AuthProvider';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { ConnectionError } from '@/components/ConnectionError';
import { FieldMessage } from '@/components/FieldMessage';
import { FormScreen } from '@/components/FormScreen';
import { ValueRow } from '@/components/ListRow';
import { ScreenHeader } from '@/components/ScreenHeader';
import { ScreenTitle } from '@/components/ScreenTitle';
import { TextField } from '@/components/TextField';
import { useForm } from '@/hooks/useForm';
import { useScreenData } from '@/hooks/useScreenData';
import { colors } from '@/theme';
import type { Profile } from '@/types/profile';
import { messages } from '@/utils/messages';
import { checkFullName, checkPhone } from '@/utils/validation';

export default function EditDetailsScreen() {
  const { content, load } = useScreenData(getProfile);
  if (content.status === 'error') return <ConnectionError onRetry={load} aboveTabBar />;
  if (content.status === 'ready') return <DetailsForm profile={content.data} />;
  return (
    <FormScreen header={<ScreenHeader onBack={() => router.back()} />} aboveTabBar>
      <ScreenTitle title="Personal details" />
      <ActivityIndicator color={colors.text} accessibilityLabel="Loading your details" />
    </FormScreen>
  );
}

function DetailsForm({ profile }: { profile: Profile }) {
  const { logOut, updateUser } = useAuth();
  const form = useForm({
    initialValues: { fullName: profile.fullName, phone: profile.phone },
    validate: (values) => ({
      fullName: checkFullName(values.fullName),
      phone: checkPhone(values.phone),
    }),
  });

  const save = () =>
    form.submit(updateDetails, async (result) => {
      if (result.ok) {
        updateUser(result.data);
        router.back();
      } else if (result.error === 'invalidSession') await logOut();
      else {
        form.setFormError(
          result.error === 'network' ? messages.noConnection : messages.checkDetails,
        );
      }
    });

  return (
    <FormScreen
      header={<ScreenHeader onBack={() => router.back()} />}
      aboveTabBar
      gap={16}
      footer={
        <>
          {form.formError ? <FieldMessage tone="error" text={form.formError} /> : null}
          <Button label="Save details" onPress={save} loading={form.loading} />
        </>
      }
    >
      <ScreenTitle title="Personal details" />
      <TextField
        {...form.field('fullName')}
        label="Full name"
        autoComplete="name"
        autoCapitalize="words"
        autoCorrect={false}
        maxLength={80}
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => form.focus('phone')}
      />
      <TextField
        {...form.field('phone')}
        label="Phone number"
        keyboardType="phone-pad"
        autoComplete="tel"
        hint="Pickups you have already booked keep their number."
      />
      <ValueRow label="Email" value={profile.email} />
      <AppText variant="caption" color="textSecondary">
        Your email cannot be changed yet.
      </AppText>
    </FormScreen>
  );
}
