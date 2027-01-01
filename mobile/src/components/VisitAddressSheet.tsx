import { useState } from 'react';

import { saveVisitAddress, type VisitAddressError } from '@/api/agent';
import { useAuth } from '@/auth/AuthProvider';
import { useForm } from '@/hooks/useForm';
import type { AgentPickup, AgentStop } from '@/types/agent';
import { isLahoreArea, lahoreAreas } from '@/types/pickup';
import { messages } from '@/utils/messages';

import { AppText } from './AppText';
import { BottomSheet } from './BottomSheet';
import { Button } from './Button';
import { ChoiceSheet } from './ChoiceSheet';
import { FieldMessage } from './FieldMessage';
import { SelectField } from './SelectField';
import { TextField } from './TextField';

type VisitAddressSheetProps = {
  stop: AgentStop;
  onClose: () => void;
  onSaved: (pickup: AgentPickup) => void;
};

const needsNumber = 'Enter the house number and street.';
const errorTexts: Record<Exclude<VisitAddressError, 'invalidSession'>, string> = {
  network: messages.noConnection,
  invalidDetails: messages.checkDetails,
  notAllowed: 'This pickup has changed. Close this and check your list.',
  notFound: 'This pickup is no longer on your list.',
};

/** For an address that the agent gets by phone. It changes this pickup only. */
export function VisitAddressSheet({ stop, onClose, onSaved }: VisitAddressSheetProps) {
  const { logOut } = useAuth();
  const [choosingArea, setChoosingArea] = useState(false);
  const form = useForm({
    initialValues: { address: '', area: stop.area as string },
    validate: (values) => ({
      address: /\d/.test(values.address) ? undefined : needsNumber,
      area: values.area ? undefined : 'Choose the area.',
    }),
  });
  const area = form.field('area');

  const save = () =>
    form.submit(
      async ({ address, area: chosen }) =>
        isLahoreArea(chosen)
          ? saveVisitAddress(stop.id, { address, area: chosen })
          : ({ ok: false, error: 'invalidDetails' } as const),
      async (result) => {
        if (result.ok) onSaved(result.data);
        else if (result.error === 'invalidSession') await logOut();
        else form.setFormError(errorTexts[result.error]);
      },
    );

  // In place of the form, because iOS cannot open a sheet above another one.
  if (choosingArea) {
    return (
      <ChoiceSheet
        title="Choose the area"
        closeLabel="Close area list"
        choices={lahoreAreas}
        value={area.value}
        height={660}
        onChoose={(value) => {
          area.onChangeText(value);
          setChoosingArea(false);
        }}
        onClose={() => setChoosingArea(false)}
      />
    );
  }
  return (
    <BottomSheet
      visible
      title="Enter address"
      closeLabel="Close address"
      onClose={() => {
        if (!form.loading) onClose();
      }}
      actions={
        <>
          {form.formError ? <FieldMessage tone="error" text={form.formError} size="agent" /> : null}
          <Button label="Save address" size="agent" onPress={save} loading={form.loading} />
        </>
      }
    >
      <AppText>The customer wrote “{stop.address}”. This changes only this pickup.</AppText>
      <TextField
        {...form.field('address')}
        label="House number and street"
        placeholder="House 9, Block B"
        size="agent"
        autoCapitalize="words"
        maxLength={120}
      />
      <SelectField
        label="Area"
        value={area.value}
        placeholder="Choose the area"
        error={area.error}
        size="agent"
        onPress={() => setChoosingArea(true)}
      />
    </BottomSheet>
  );
}
