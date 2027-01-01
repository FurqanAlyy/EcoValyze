import { Pressable, StyleSheet, View } from 'react-native';

import { colors, minTouchTarget, pressedOpacity, spacing } from '@/theme';

import { AppText } from './AppText';

type FilterTabsProps<Value extends string> = {
  /** For screen readers, such as "Filter by status". */
  label: string;
  options: readonly Value[];
  value: Value;
  onChange: (value: Value) => void;
};

/** One line of text choices with a line under the chosen one. */
export function FilterTabs<Value extends string>({
  label,
  options,
  value,
  onChange,
}: FilterTabsProps<Value>) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.row}>
      {options.map((option) => {
        const selected = option === value;
        return (
          <Pressable
            key={option}
            onPress={() => onChange(option)}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            style={({ pressed }) => [
              styles.option,
              selected && styles.selected,
              pressed && styles.pressed,
            ]}
          >
            <AppText
              weight={selected ? 'semibold' : 'regular'}
              color={selected ? 'text' : 'textSecondary'}
            >
              {option}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  // Wraps only with larger text.
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: spacing.xl,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  option: {
    minHeight: minTouchTarget,
    minWidth: minTouchTarget,
    marginBottom: -1,
    justifyContent: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  selected: { borderBottomColor: colors.accent },
  pressed: { opacity: pressedOpacity },
});
