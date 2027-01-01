import { Stack } from 'expo-router';

import { SellProvider } from '@/sell/SellProvider';
import { colors } from '@/theme';

export const unstable_settings = { anchor: 'index' };

export default function SellLayout() {
  return (
    <SellProvider>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      />
    </SellProvider>
  );
}
