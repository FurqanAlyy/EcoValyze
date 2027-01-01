import { usePathname } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';

import { TabBar, type TabItem } from '@/components/TabBar';
import { colors } from '@/theme';

const tabs: Record<string, TabItem> = {
  '(home)': { label: 'Home', icon: 'home' },
  '(submissions)': { label: 'Submissions', icon: 'list' },
  impact: { label: 'Impact', icon: 'impact' },
  profile: { label: 'Profile', icon: 'profile' },
};

/** The first tab. */
export const unstable_settings = { anchor: '(home)' };

export default function ConsumerTabsLayout() {
  // A submission opened from Home stays in the Home tab, so that back returns to Home.
  // The designs still highlight Submissions.
  const inSubmissions = usePathname().startsWith('/submissions');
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
          highlighted={inSubmissions ? '(submissions)' : undefined}
        />
      )}
    >
      <Tabs.Screen name="(home)" />
      <Tabs.Screen name="(submissions)" />
      <Tabs.Screen name="impact" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}
