import { Stack } from 'expo-router';

import { colors } from '@/theme';

/** Opens Profile first, so that there is always a screen to go back to. */
export const unstable_settings = { anchor: 'profile/index' };

export default function ProfileTabLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    />
  );
}
