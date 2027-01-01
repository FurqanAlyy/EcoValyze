import { router, useFocusEffect } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Logo } from '@/components/Logo';
import { colors, spacing } from '@/theme';

export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();

  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle('light');
      return () => setStatusBarStyle('dark');
    }, []),
  );

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 32 }]}>
        <Logo />
        <AppText
          variant="brand"
          weight="semibold"
          color="onDark"
          accessibilityRole="header"
          style={styles.name}
        >
          EcoValyze
        </AppText>
        <AppText color="onDarkSecondary" style={styles.tagline}>
          Know what your old device is worth.
        </AppText>
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: Math.max(32, insets.bottom + 12) }]}>
        <Button label="Create account" onPress={() => router.navigate('/register')} onDark />
        <Button label="Log in" onPress={() => router.navigate('/login')} variant="text" onDark />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.darkBackground },
  content: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.screen,
  },
  name: { marginTop: spacing.xl },
  tagline: { marginTop: spacing.s, textAlign: 'center' },
  footer: { paddingTop: spacing.s, paddingHorizontal: spacing.screen, gap: spacing.xs },
});
