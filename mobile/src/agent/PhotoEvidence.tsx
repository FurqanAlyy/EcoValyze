import { useState } from 'react';
import { ActivityIndicator, Image, Linking, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { ConfirmSheet } from '@/components/ConfirmSheet';
import { FieldMessage } from '@/components/FieldMessage';
import { Icon } from '@/components/Icon';
import { colors, pressedOpacity, radius, spacing } from '@/theme';

import { maxVisitPhotos, type VisitDraftState } from './useVisitDraft';

const columns = Array.from({ length: maxVisitPhotos }, (_, column) => column);

type PhotoEvidenceProps = { state: VisitDraftState; disabled: boolean; error?: string };

/** New photos from the camera. Tapping one offers to remove it. */
export function PhotoEvidence({ state, disabled, error }: PhotoEvidenceProps) {
  const { draft, openCamera, takingPhoto, photoProblem, removePhoto } = state;
  const { photos } = draft;
  const [removing, setRemoving] = useState<string>();
  const message =
    photoProblem?.kind === 'denied'
      ? 'Allow the camera in your phone’s settings to take photos.'
      : (photoProblem?.message ?? error);

  function renderColumn(column: number) {
    const photo = photos[column];
    if (photo) {
      return (
        <Pressable
          key={photo.name}
          onPress={() => setRemoving(photo.name)}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={`Agent photo ${column + 1}`}
          accessibilityHint="Asks if you want to remove it"
          style={({ pressed }) => [styles.column, pressed && styles.pressed]}
        >
          <Image source={{ uri: photo.uri }} accessible={false} style={styles.photo} />
        </Pressable>
      );
    }
    if (column > photos.length) return <View key={column} style={styles.column} />;
    return (
      <Pressable
        key="add"
        onPress={openCamera}
        disabled={disabled || takingPhoto}
        accessibilityRole="button"
        accessibilityLabel="Add photo"
        accessibilityState={{ disabled: disabled || takingPhoto, busy: takingPhoto }}
        style={({ pressed }) => [styles.column, styles.add, pressed && styles.pressed]}
      >
        {takingPhoto ? (
          <ActivityIndicator color={colors.text} />
        ) : (
          <Icon name="camera" size={28} />
        )}
      </Pressable>
    );
  }

  return (
    <>
      <View style={styles.section}>
        <AppText variant="section" weight="semibold" accessibilityRole="header">
          Photo evidence
        </AppText>
        <View style={styles.row}>{columns.map(renderColumn)}</View>
        {message ? <FieldMessage tone="error" text={message} size="agent" /> : null}
        {photoProblem?.kind === 'denied' ? (
          <Button
            label="Open settings"
            variant="outline"
            size="agent"
            onPress={() => Linking.openSettings()}
          />
        ) : null}
      </View>
      {removing === undefined ? null : (
        <ConfirmSheet
          title="Remove this photo?"
          text="You can take another one."
          confirmLabel="Remove photo"
          cancelLabel="Keep photo"
          size="agent"
          loading={false}
          onConfirm={() => {
            removePhoto(removing);
            setRemoving(undefined);
          }}
          onClose={() => setRemoving(undefined)}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  section: { gap: 6 },
  row: { flexDirection: 'row', gap: spacing.s },
  column: { flex: 1, minWidth: 0, height: 60 },
  photo: {
    width: '100%',
    height: 60,
    borderRadius: radius.control,
    backgroundColor: colors.surface,
  },
  add: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.text,
    borderRadius: radius.control,
  },
  pressed: { opacity: pressedOpacity },
});
