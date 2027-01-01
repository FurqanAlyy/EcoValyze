import { Stack } from 'expo-router';

import { colors } from '@/theme';

export default function ConsumerLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    />
  );
}
