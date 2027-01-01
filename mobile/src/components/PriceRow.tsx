import { StyleSheet, View } from 'react-native';

import { colors, spacing } from '@/theme';

import { AppText } from './AppText';

type PriceRowProps = { label: string; value: string; isTotal?: boolean };

/** One line of a price that adds up. */
export function PriceRow({ label, value, isTotal = false }: PriceRowProps) {
  const weight = isTotal ? 'semibold' : 'regular';
  return (
    <View accessible style={[styles.row, isTotal && styles.total]}>
      <AppText weight={weight} style={styles.label}>
        {label}
      </AppText>
      <AppText weight={weight} tabular>
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.m,
    paddingVertical: 7,
  },
  total: { borderTopWidth: 1, borderTopColor: colors.text },
  label: { flexShrink: 1 },
});
