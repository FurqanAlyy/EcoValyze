import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, pressedOpacity, spacing, type ControlSize } from '@/theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';

export type TabItem = { label: string; icon: IconName };

type TabBarProps = Pick<BottomTabBarProps, 'state' | 'emitter' | 'navigateToTab'> & {
  /** The label and icon of each tab, by route name. */
  tabs: Record<string, TabItem>;
  size?: ControlSize;
  /** Highlights another tab, when the open screen belongs to it. */
  highlighted?: string;
};

export function TabBar({
  state,
  emitter,
  navigateToTab,
  tabs,
  size = 'consumer',
  highlighted,
}: TabBarProps) {
  const insets = useSafeAreaInsets();
  const isAgent = size === 'agent';
  const focusedRoute = state.routes[state.index];
  const selectedName = highlighted ?? focusedRoute.name;

  return (
    <View
      accessibilityRole="tablist"
      style={[styles.bar, { paddingBottom: Math.max(20, insets.bottom) }]}
    >
      {state.routes.map((route) => {
        const tab = tabs[route.name];
        if (!tab) return null;
        const selected = route.name === selectedName;
        const inactiveColor = isAgent ? 'text' : 'textSecondary';
        const color = selected ? 'accent' : inactiveColor;
        const open = () => {
          // The open tab listens for this and goes back to its first screen.
          const event = emitter.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (route.key !== focusedRoute.key && !event.defaultPrevented) {
            navigateToTab(route.key);
          }
        };
        return (
          <Pressable
            key={route.key}
            onPress={open}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected }}
            style={({ pressed }) => [
              styles.tab,
              { minHeight: isAgent ? 64 : 56 },
              pressed && styles.pressed,
            ]}
          >
            <Icon name={tab.icon} size={isAgent ? 28 : 24} color={color} />
            <AppText
              variant={isAgent ? 'tabAgent' : 'tab'}
              weight={selected ? 'semibold' : isAgent ? 'medium' : 'regular'}
              color={color}
              numberOfLines={1}
              // Four labels share the width of the phone, so they can only grow a little.
              maxFontSizeMultiplier={isAgent ? 1.5 : 1.15}
            >
              {tab.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    paddingHorizontal: spacing.s,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
  },
  tab: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', gap: spacing.xxs },
  pressed: { opacity: pressedOpacity },
});
