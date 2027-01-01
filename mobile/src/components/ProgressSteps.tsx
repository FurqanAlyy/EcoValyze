import { StyleSheet, View } from 'react-native';

import { colors, spacing, type ControlSize } from '@/theme';

type ProgressStepsProps = {
  total: number;
  /** How many steps are filled, including the current one. */
  completed: number;
  size?: ControlSize;
};

/** Hidden from screen readers. Show the same progress as text next to it. */
export function ProgressSteps({ total, completed, size = 'consumer' }: ProgressStepsProps) {
  return (
    <View
      testID="progress-steps"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.row}
    >
      {Array.from({ length: total }, (_, index) => (
        <View
          key={index}
          style={{
            flex: 1,
            height: size === 'agent' ? 6 : 3,
            backgroundColor: index < completed ? colors.accent : colors.border,
          }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.xs },
});
