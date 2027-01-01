import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator } from 'react-native';

import { deleteAddress, getProfile, saveAddress, type AddressError } from '@/api/profile';
import { useAuth } from '@/auth/AuthProvider';
import { Button } from '@/components/Button';
import { ChoiceSheet } from '@/components/ChoiceSheet';
import { ConfirmSheet } from '@/components/ConfirmSheet';
import { ConnectionError } from '@/components/ConnectionError';
import { FieldMessage } from '@/components/FieldMessage';
import { FormScreen } from '@/components/FormScreen';
import { ScreenHeader } from '@/components/ScreenHeader';
import { ScreenTitle } from '@/components/ScreenTitle';
import { SelectField } from '@/components/SelectField';
import { SwitchRow } from '@/components/SwitchRow';
import { TextField } from '@/components/TextField';
import { useForm } from '@/hooks/useForm';
import { useRequest } from '@/hooks/useRequest';
import { useScreenData } from '@/hooks/useScreenData';
import { colors } from '@/theme';
import { isLahoreArea, lahoreAreas } from '@/types/pickup';
import type { SavedAddress } from '@/types/profile';
import { messages } from '@/utils/messages';

const errorTexts: Record<Exclude<AddressError, 'invalidSession'>, string> = {
  network: messages.noConnection,
  invalidDetails: messages.checkDetails,
  notFound: 'This address was already deleted.',
  tooMany: 'You have reached the limit of saved addresses. Delete one first.',
};

/** With an `id` in the address, it edits that one. */
export default function AddressScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { content, load } = useScreenData(getProfile);
  if (content.status === 'error') return <ConnectionError onRetry={load} aboveTabBar />;
  if (content.status === 'ready') {
    const { addresses } = content.data;
    const existing = addresses.find((item) => item.id === id);
    if (id !== undefined && !existing) {
      return (
        <FormScreen header={<ScreenHeader onBack={() => router.back()} />} aboveTabBar>
          <ScreenTitle title="Edit address" description={errorTexts.notFound} />
        </FormScreen>
      );
    }
    return (
      <AddressForm
        existing={existing}
        isFirst={addresses.length === 0}
      />
    );
  }
  return (
    <FormScreen header={<ScreenHeader onBack={() => router.back()} />} aboveTabBar>
      <ActivityIndicator color={colors.text} accessibilityLabel="Loading the address" />
    </FormScreen>
  );
}

function AddressForm({ existing, isFirst }: { existing?: SavedAddress; isFirst: boolean }) {
  const { logOut } = useAuth();
  const { loading: deleting, run } = useRequest();
  const [sheet, setSheet] = useState<'area' | 'delete' | null>(null);
  const [deleteError, setDeleteError] = useState<string>();
  // The default is changed by choosing another one, so it cannot be switched off here.
  const mustBeDefault = isFirst || existing?.isDefault === true;
  const [isDefault, setIsDefault] = useState(mustBeDefault);
  const form = useForm({
    initialValues: {
      label: existing?.label ?? '',
      address: existing?.address ?? '',
      area: existing?.area ?? '',
    },
    validate: (values) => ({
      label: values.label.trim() ? undefined : 'Enter a name for this address.',
      address: values.address.trim() ? undefined : 'Enter your address.',
      area: values.area ? undefined : 'Choose your area.',
    }),
  });
  const area = form.field('area');

  const save = () =>
    form.submit(
      async ({ label, address, area: chosen }) =>
        isLahoreArea(chosen)
          ? saveAddress({ id: existing?.id, label, address, area: chosen, isDefault })
          : ({ ok: false, error: 'invalidDetails' } as const),
      async (result) => {
        if (result.ok) router.back();
        else if (result.error === 'invalidSession') await logOut();
        else form.setFormError(errorTexts[result.error]);
      },
    );

  function remove(id: string) {
    setDeleteError(undefined);
    run(
      () => deleteAddress(id),
      async (result) => {
        // An address that is already gone is what the user wanted.
        if (result.ok || result.error === 'notFound') {
          setSheet(null);
          router.back();
        } else if (result.error === 'invalidSession') await logOut();
        else setDeleteError(errorTexts[result.error]);
      },
    );
  }

  return (
    <>
      <FormScreen
        header={<ScreenHeader onBack={() => router.back()} />}
        aboveTabBar
        gap={16}
        footer={
          <>
            {form.formError ? <FieldMessage tone="error" text={form.formError} /> : null}
            <Button label="Save address" onPress={save} loading={form.loading} />
            {existing ? (
              <Button
                label="Delete address"
                variant="text"
                onPress={() => {
                  setDeleteError(undefined);
                  setSheet('delete');
                }}
                disabled={form.loading}
              />
            ) : null}
          </>
        }
      >
        <ScreenTitle
          title={existing ? 'Edit address' : 'Add address'}
          description="Pickups you have already booked do not change."
        />
        <TextField
          {...form.field('label')}
          label="Name"
          placeholder="Home"
          autoCapitalize="sentences"
          maxLength={30}
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => form.focus('address')}
        />
        <TextField
          {...form.field('address')}
          label="Address"
          autoComplete="street-address"
          autoCapitalize="words"
          maxLength={120}
        />
        <SelectField
          label="Area"
          value={area.value}
          placeholder="Choose your area"
          error={area.error}
          onPress={() => setSheet('area')}
        />
        <SwitchRow
          title="Default address"
          caption={
            mustBeDefault
              ? 'To change it, make another address the default.'
              : 'Filled in when you schedule a pickup.'
          }
          value={isDefault}
          onChange={setIsDefault}
          disabled={mustBeDefault}
        />
      </FormScreen>
      {sheet === 'area' ? (
        <ChoiceSheet
          title="Choose your area"
          closeLabel="Close area list"
          choices={lahoreAreas}
          value={area.value}
          height={660}
          onChoose={(value) => {
            area.onChangeText(value);
            setSheet(null);
          }}
          onClose={() => setSheet(null)}
        />
      ) : null}
      {sheet === 'delete' && existing ? (
        <ConfirmSheet
          title="Delete this address?"
          text="Pickups you have already booked do not change."
          confirmLabel="Delete address"
          cancelLabel="Keep address"
          error={deleteError}
          loading={deleting}
          onConfirm={() => remove(existing.id)}
          onClose={() => setSheet(null)}
        />
      ) : null}
    </>
  );
}
