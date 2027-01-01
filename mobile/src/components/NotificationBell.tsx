import { StyleSheet, View } from 'react-native';

import { colors } from '@/theme';

import { IconButton } from './IconButton';

type NotificationBellProps = { unreadCount: number; onPress: () => void };

export function NotificationBell({ unreadCount, onPress }: NotificationBellProps) {
  const hasUnread = unreadCount > 0;
  return (
    <View>
      <IconButton
        icon="bell"
        accessibilityLabel={hasUnread ? `Notifications, ${unreadCount} unread` : 'Notifications'}
        onPress={onPress}
      />
      {hasUnread ? <View testID="unread-dot" style={styles.dot} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // The white border separates the 8px dot from the bell.
  dot: {
    position: 'absolute',
    top: 9,
    right: 9,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.background,
    backgroundColor: colors.text,
    pointerEvents: 'none',
  },
});
