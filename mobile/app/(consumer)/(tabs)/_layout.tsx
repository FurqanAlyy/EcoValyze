import { usePathname } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';

import { TabBar, type TabItem } from '@/components/TabBar';
import { colors } from '@/theme';

const tabs: Record<string, TabItem> = {
  '(home)': { label: 'Home', icon: 'home' },
  '(submissions)': { label: 'Submissions', icon: 'list' },
  impact: { label: 'Impact', icon: 'impact' },
  '(profile)': { label: 'Profile', icon: 'profile' },
};

/** The first tab. */
export const unstable_settings = { anchor: '(home)' };

function getHighlighted(pathname: string): string | undefined {
  if (pathname.startsWith('/submissions')) return '(submissions)';
  return pathname === '/assistant' || pathname === '/payout' ? '(profile)' : undefined;
}

export default function ConsumerTabsLayout() {
  // A submission opened from Home stays in the Home tab, so that back returns to Home.
  // The designs still highlight Submissions, and Profile for the assistant and payout details.
  const highlighted = getHighlighted(usePathname());
  return (
    <Tabs
      // Android back goes from any tab to Home, then leaves the app.
      backBehavior="initialRoute"
      screenOptions={{
        headerShown: false,
        // Each tab opens on its first screen when the user comes back to it.
        popToTopOnBlur: true,
        sceneStyle: { backgroundColor: colors.background },
      }}
      tabBar={({ state, emitter, navigateToTab }) => (
        <TabBar
          state={state}
          emitter={emitter}
          navigateToTab={navigateToTab}
          tabs={tabs}
          highlighted={highlighted}
        />
      )}
    >
      <Tabs.Screen name="(home)" />
      <Tabs.Screen name="(submissions)" />
      <Tabs.Screen name="impact" />
      <Tabs.Screen name="(profile)" />
    </Tabs>
  );
}
