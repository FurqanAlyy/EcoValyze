import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { colors, pressedOpacity, radius, spacing } from '@/theme';

import { AppText } from './AppText';
import { FieldMessage } from './FieldMessage';
import { Icon, type IconName } from './Icon';

export type Option<T extends string> = {
  value: T;
  label: string;
  icon?: IconName;
  /** Small text above the label, such as the weekday above a date. */
  caption?: string;
};

type OptionSelectorProps<T extends string> = {
  label: string;
  options: readonly Option<T>[];
  /** Null when nothing is selected yet. */
  value: T | null;
  onChange: (value: T) => void;
  columns: 2 | 3 | 4 | 5;
  /** Slightly smaller labels, used for time windows. */
  compactLabels?: boolean;
  labelGap?: 4 | 8;
  /** Shown below the options. */
  error?: string;
};

export function OptionSelector<T extends string>({
  label,
  options,
  value,
  onChange,
  columns,
  compactLabels = false,
  labelGap = 8,
  error,
}: OptionSelectorProps<T>) {
  const { fontScale } = useWindowDimensions();
  const perRow = getColumnCount(columns, fontScale);
  const rows: Option<T>[][] = [];
  for (let i = 0; i < options.length; i += perRow) rows.push(options.slice(i, i + perRow));

  return (
    <View style={{ gap: labelGap }}>
      <AppText variant="caption" color="textSecondary">
        {label}
      </AppText>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.grid}>
        {rows.map((row) => (
          <View key={row[0].value} style={styles.row}>
            {row.map((option) => (
              <OptionButton
                key={option.value}
                option={option}
                selected={option.value === value}
                compact={compactLabels}
                onPress={() => onChange(option.value)}
              />
            ))}
            {/* Keeps the last row aligned to the columns above it. */}
            {Array.from({ length: perRow - row.length }, (_, i) => (
              <View key={`empty-${i}`} style={styles.cell} />
            ))}
          </View>
        ))}
      </View>
      {error ? <FieldMessage text={error} tone="error" /> : null}
    </View>
  );
}

/** Uses fewer columns when the phone's text size is large, so labels still fit. */
export function getColumnCount(columns: number, fontScale: number): number {
  return fontScale > 1.1 ? Math.max(1, Math.floor(columns / fontScale)) : columns;
}

type OptionButtonProps = {
  option: Option<string>;
  selected: boolean;
  compact: boolean;
  onPress: () => void;
};

function OptionButton({ option, selected, compact, onPress }: OptionButtonProps) {
  const { label, icon, caption } = option;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityLabel={caption ? `${caption} ${label}` : label}
      accessibilityState={{ checked: selected }}
      style={({ pressed }) => [
        styles.cell,
        styles.option,
        caption !== undefined && styles.withCaption,
        icon !== undefined && styles.withIcon,
        selected && styles.selected,
        pressed && styles.pressed,
      ]}
    >
      {icon ? <Icon name={icon} size={28} /> : null}
      {caption ? (
        <AppText variant="caption" color="textSecondary" style={styles.caption}>
          {caption}
        </AppText>
      ) : null}
      <AppText
        variant={compact ? 'timeSlot' : 'body'}
        weight={selected ? 'semibold' : 'regular'}
        tabular={caption !== undefined}
        style={[styles.label, caption !== undefined && styles.labelBelowCaption]}
      >
        {label}
      </AppText>
      {/* Drawn on top, so selecting an option does not change its width. */}
      {selected ? <View style={styles.ring} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  grid: { gap: spacing.s },
  row: { flexDirection: 'row', gap: spacing.s },
  cell: { flex: 1, flexBasis: 0, minWidth: 0 },
  option: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.control,
    backgroundColor: colors.background,
  },
  withCaption: { minHeight: 60 },
  withIcon: { minHeight: 88, gap: spacing.s },
  selected: { borderColor: colors.text },
  ring: {
    ...StyleSheet.absoluteFill,
    borderWidth: 1,
    borderColor: colors.text,
    borderRadius: radius.control - 1,
    pointerEvents: 'none',
  },
  pressed: { opacity: pressedOpacity },
  caption: { lineHeight: 18 },
  label: { textAlign: 'center' },
  labelBelowCaption: { lineHeight: 22 },
});
