import { useState } from 'react';
import { Image, Modal, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, spacing } from '@/theme';
import type { PhotoType, SubmissionPhoto } from '@/types/submission';

import { AppText } from './AppText';
import { Button } from './Button';

const names: Record<PhotoType, string> = {
  front: 'front',
  back: 'back',
  sides: 'side',
  damage: 'damage',
};
export function customerPhotoLabel({ type }: SubmissionPhoto): string {
  return `Customer photo, ${names[type]}`;
}

type PhotoViewerProps = { photos: SubmissionPhoto[]; first: number; onClose: () => void };

/** The whole photo on a dark screen, with the buttons at the bottom for one hand. */
export function PhotoViewer({ photos, first, onClose }: PhotoViewerProps) {
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(first);
  const [failed, setFailed] = useState<number[]>([]);
  const photo = photos[index];
  const label = customerPhotoLabel(photo);
  return (
    <Modal
      visible
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <View
        accessibilityViewIsModal
        style={[
          styles.screen,
          { paddingTop: insets.top + spacing.s, paddingBottom: Math.max(28, insets.bottom + 8) },
        ]}
      >
        {failed.includes(index) ? (
          <View style={styles.message}>
            <AppText color="onDark">This photo could not be shown.</AppText>
          </View>
        ) : (
          <Image
            source={photo.image}
            resizeMode="contain"
            accessibilityLabel={label}
            onError={() => setFailed([...failed, index])}
            style={styles.photo}
          />
        )}
        <View style={styles.actions}>
          <AppText color="onDark" tabular accessibilityLiveRegion="polite" style={styles.caption}>
            {label}, {index + 1} of {photos.length}
          </AppText>
          {photos.length > 1 ? (
            <View style={styles.row}>
              <View style={styles.half}>
                <Button
                  label="Previous"
                  variant="text"
                  size="agent"
                  onDark
                  onPress={() => setIndex((index + photos.length - 1) % photos.length)}
                />
              </View>
              <View style={styles.half}>
                <Button
                  label="Next"
                  accessibilityLabel="Next photo"
                  variant="text"
                  size="agent"
                  onDark
                  onPress={() => setIndex((index + 1) % photos.length)}
                />
              </View>
            </View>
          ) : null}
          <Button label="Close" size="agent" onDark onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, gap: spacing.m, backgroundColor: colors.darkBackground },
  photo: { flex: 1, width: '100%' },
  message: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  actions: { gap: spacing.s, paddingHorizontal: spacing.screen },
  caption: { textAlign: 'center' },
  row: { flexDirection: 'row', gap: spacing.m },
  half: { flex: 1 },
});
