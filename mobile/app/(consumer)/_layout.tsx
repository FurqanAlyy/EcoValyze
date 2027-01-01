import { Stack } from 'expo-router';

import { AssistantProvider } from '@/assistant/AssistantProvider';
import { colors } from '@/theme';

/** The tabs are always below the selling steps, so there is a screen to go back to. */
export const unstable_settings = { anchor: '(tabs)' };

/** The steps from selling to the pickup open above the tabs, so they have no tab bar. */
export default function ConsumerLayout() {
  return (
    <AssistantProvider>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="sell" />
        <Stack.Screen name="checking/[id]" />
        <Stack.Screen name="assessment/[id]" />
        <Stack.Screen name="retake/[id]" />
        <Stack.Screen name="offer/[id]" />
        <Stack.Screen name="schedule/[id]" />
        <Stack.Screen name="ask" />
      </Stack>
    </AssistantProvider>
  );
}
