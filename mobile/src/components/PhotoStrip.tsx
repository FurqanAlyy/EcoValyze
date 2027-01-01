import { Image, StyleSheet, View } from 'react-native';

import { colors, radius, spacing } from '@/theme';
import type { PhotoType, SubmissionPhoto } from '@/types/submission';

const names: Record<PhotoType, string> = {
  front: 'front',
  back: 'back',
  sides: 'side',
  damage: 'damage',
};
const columns = [0, 1, 2, 3];

/** The submitted photos in one row. Shows grey boxes until they are known. */
export function PhotoStrip({ photos }: { photos?: SubmissionPhoto[] }) {
  return (
    <View style={styles.row}>
      {columns.map((column) => {
        const photo = photos?.[column];
        return photo ? (
          <Image
            key={column}
            source={photo.image}
            accessibilityLabel={`Your photo, ${names[photo.type]}`}
            style={[styles.photo, styles.filled]}
          />
        ) : (
          <View key={column} style={[styles.photo, !photos && styles.filled]} />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.s },
  photo: { flex: 1, minWidth: 0, height: 76, borderRadius: radius.control },
  filled: { backgroundColor: colors.surface },
});
