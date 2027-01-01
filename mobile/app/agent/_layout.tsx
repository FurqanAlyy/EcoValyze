import { Tabs } from 'expo-router/js-tabs';

import { TabBar, type TabItem } from '@/components/TabBar';
import { colors } from '@/theme';

const tabs: Record<string, TabItem> = {
  pickups: { label: 'Pickups', icon: 'list' },
  route: { label: 'Route', icon: 'route' },
  profile: { label: 'Profile', icon: 'profile' },
};

/** The first tab. */
export const unstable_settings = { anchor: 'pickups' };

export default function AgentTabsLayout() {
  return (
    <Tabs
      // Android back goes from any tab to Pickups, then leaves the app.
      backBehavior="initialRoute"
      screenOptions={{
        headerShown: false,
        popToTopOnBlur: true,
        sceneStyle: { backgroundColor: colors.background },
      }}
      tabBar={({ state, emitter, navigateToTab }) => (
        <TabBar
          state={state}
          emitter={emitter}
          navigateToTab={navigateToTab}
          tabs={tabs}
          size="agent"
        />
      )}
    >
      <Tabs.Screen name="pickups" />
      <Tabs.Screen name="route" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}
