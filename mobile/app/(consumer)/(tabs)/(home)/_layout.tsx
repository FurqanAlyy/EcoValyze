import { Stack } from 'expo-router';

import { colors } from '@/theme';

/** Opens Home first, so that there is always a screen to go back to. */
export const unstable_settings = { anchor: 'home' };

export default function HomeTabLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    />
  );
}
