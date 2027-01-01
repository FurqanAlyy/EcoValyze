import { Stack } from 'expo-router';

import { colors } from '@/theme';

/** Opens the list first, so that there is always a screen to go back to. */
export const unstable_settings = { anchor: 'submissions/index' };

export default function SubmissionsTabLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    />
  );
}
