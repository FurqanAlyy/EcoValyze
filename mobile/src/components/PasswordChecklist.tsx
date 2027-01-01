import { StyleSheet, View } from 'react-native';

import { spacing } from '@/theme';
import { getPasswordRules } from '@/utils/validation';

import { AppText } from './AppText';
import { Icon } from './Icon';

export function PasswordChecklist({ password }: { password: string }) {
  return (
    <View style={styles.list}>
      {getPasswordRules(password).map(({ label, met }) => (
        <View key={label} accessible style={styles.rule}>
          <Icon
            name={met ? 'check' : 'circle'}
            size={20}
            color={met ? 'success' : 'textSecondary'}
          />
          <AppText variant="caption" color="textSecondary" style={styles.label}>
            {label}
          </AppText>
          <AppText variant="caption" color={met ? 'success' : 'textSecondary'}>
            {met ? 'Met' : 'Not yet'}
          </AppText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.xs },
  rule: { flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  label: { flex: 1 },
});
