import { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';

import { colors, pressedOpacity, radius, spacing } from '@/theme';
import type { SubmissionPhoto } from '@/types/submission';

import { customerPhotoLabel, PhotoViewer } from './PhotoViewer';

const columns = [0, 1, 2, 3];

/** The customer's photos in one row, for the agent. Each one opens full size. */
export function CustomerPhotos({ photos }: { photos: SubmissionPhoto[] }) {
  const [open, setOpen] = useState<number>();
  return (
    <>
      <View style={styles.row}>
        {columns.map((column) => {
          const photo = photos[column];
          return photo ? (
            <Pressable
              key={column}
              onPress={() => setOpen(column)}
              accessibilityRole="button"
              accessibilityLabel={customerPhotoLabel(photo)}
              accessibilityHint="Opens it full size"
              style={({ pressed }) => [styles.tile, pressed && styles.pressed]}
            >
              <Image source={photo.image} accessible={false} style={styles.photo} />
            </Pressable>
          ) : (
            <View key={column} style={styles.tile} />
          );
        })}
      </View>
      {open === undefined ? null : (
        <PhotoViewer photos={photos} first={open} onClose={() => setOpen(undefined)} />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.s },
  tile: { flex: 1, minWidth: 0 },
  photo: {
    width: '100%',
    height: 72,
    borderRadius: radius.control,
    backgroundColor: colors.surface,
  },
  pressed: { opacity: pressedOpacity },
});
