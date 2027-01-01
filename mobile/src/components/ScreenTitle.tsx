import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { spacing } from '@/theme';

import { AppText } from './AppText';

type ScreenTitleProps = {
  title: string;
  /** Text under the title. */
  description?: ReactNode;
  children?: ReactNode;
};

export function ScreenTitle({ title, description, children }: ScreenTitleProps) {
  return (
    <View style={styles.section}>
      <AppText variant="title" weight="semibold" accessibilityRole="header">
        {title}
      </AppText>
      {description ? <AppText color="textSecondary">{description}</AppText> : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({ section: { gap: spacing.s } });
