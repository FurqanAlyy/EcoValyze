import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Keyboard, StyleSheet, View, type TextInputInstance } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { FormScreen } from '@/components/FormScreen';
import { OptionSelector } from '@/components/OptionSelector';
import { ScreenTitle } from '@/components/ScreenTitle';
import { SellHeader } from '@/components/SellHeader';
import { TextField } from '@/components/TextField';
import { categoryOptions, getStorageOptions, powerOptions } from '@/sell/deviceOptions';
import { changeCategory } from '@/sell/draft';
import { useSell } from '@/sell/SellProvider';
import { spacing } from '@/theme';

const maxNameLength = 40;

export default function DeviceDetailsScreen() {
  const { draft, updateDraft, close } = useSell();
  const [submitted, setSubmitted] = useState(false);
  const modelInput = useRef<TextInputInstance>(null);
  const { category, brand, model, powersOn, storage } = draft;

  function continueToPhotos() {
    Keyboard.dismiss();
    setSubmitted(true);
    if (category !== null && powersOn !== null) router.push('/sell/photos');
  }

  return (
    <FormScreen
      header={<SellHeader step={1} onBack={close} onClose={close} />}
      topSpacing={20}
      gap={28}
      footer={<Button label="Continue to photos" onPress={continueToPhotos} />}
    >
      <ScreenTitle title="What are you selling?" />
      <OptionSelector
        label="Device type"
        options={categoryOptions}
        columns={3}
        value={category}
        onChange={(value) => updateDraft((current) => changeCategory(current, value))}
        error={submitted && category === null ? 'Choose a device type.' : undefined}
      />
      <View style={styles.names}>
        <View style={styles.nameRow}>
          <View style={styles.name}>
            <TextField
              label="Brand (optional)"
              value={brand}
              onChangeText={(value) => updateDraft((current) => ({ ...current, brand: value }))}
              maxLength={maxNameLength}
              autoCapitalize="words"
              autoCorrect={false}
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => modelInput.current?.focus()}
            />
          </View>
          <View style={styles.name}>
            <TextField
              ref={modelInput}
              label="Model (optional)"
              value={model}
              onChangeText={(value) => updateDraft((current) => ({ ...current, model: value }))}
              placeholder="Not sure"
              maxLength={maxNameLength}
              autoCapitalize="words"
              autoCorrect={false}
            />
          </View>
        </View>
        <AppText variant="caption" color="textSecondary">
          Leave the model blank if you are not sure. We identify it from your photos.
        </AppText>
      </View>
      <OptionSelector
        label="Does it power on?"
        options={powerOptions}
        columns={3}
        value={powersOn}
        onChange={(value) => updateDraft((current) => ({ ...current, powersOn: value }))}
        error={submitted && powersOn === null ? 'Choose whether it powers on.' : undefined}
      />
      <OptionSelector
        label="Storage (optional)"
        options={getStorageOptions(category)}
        columns={4}
        value={storage}
        onChange={(value) => updateDraft((current) => ({ ...current, storage: value }))}
      />
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  names: { gap: spacing.m },
  nameRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.s },
  name: { flex: 1, minWidth: 0 },
});
