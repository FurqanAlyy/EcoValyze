import { StyleSheet, Switch, View } from 'react-native';

import { colors, spacing } from '@/theme';

import { AppText } from './AppText';

type SwitchRowProps = {
  title: string;
  caption?: string;
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
};

export function SwitchRow({ title, caption, value, onChange, disabled = false }: SwitchRowProps) {
  return (
    <View style={styles.row}>
      <View style={styles.text}>
        <AppText>{title}</AppText>
        {caption ? (
          <AppText variant="caption" color="textSecondary">
            {caption}
          </AppText>
        ) : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        accessibilityLabel={title}
        accessibilityHint={caption}
        trackColor={{ true: colors.text, false: colors.stepUpcoming }}
        thumbColor={colors.background}
        ios_backgroundColor={colors.stepUpcoming}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.m,
    paddingVertical: spacing.s,
  },
  text: { flex: 1 },
});
