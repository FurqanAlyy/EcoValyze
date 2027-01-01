import { router } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { CenteredMessage } from '@/components/CenteredMessage';
import { ConnectionError } from '@/components/ConnectionError';
import { FieldMessage } from '@/components/FieldMessage';
import { RowGroup } from '@/components/ListRow';
import { ScreenHeader } from '@/components/ScreenHeader';
import { TabScreen } from '@/components/TabScreen';
import { useNotifications } from '@/hooks/useNotifications';
import { colors, pressedOpacity, spacing } from '@/theme';
import type { AppNotification } from '@/types/notification';
import { messages } from '@/utils/messages';
import { groupByDay } from '@/utils/notifications';
import { formatTime } from '@/utils/pakistanTime';

export default function NotificationsScreen() {
  const { content, error, load, open, readAll } = useNotifications();

  if (content.status === 'error') return <ConnectionError onRetry={load} aboveTabBar />;
  const items = content.status === 'ready' ? content.data.items : [];
  const message =
    error ??
    (content.status === 'ready' && content.refreshFailed ? messages.noConnection : undefined);
  return (
    <TabScreen header={<ScreenHeader onBack={() => router.back()} />}>
      <View style={styles.heading}>
        <AppText variant="title" weight="semibold" accessibilityRole="header">
          Notifications
        </AppText>
        {items.some(({ read }) => !read) ? (
          <View style={styles.readAll}>
            <Button label="Mark all as read" variant="link" onPress={readAll} />
          </View>
        ) : null}
      </View>
      {message ? <FieldMessage tone="error" text={message} /> : null}
      {content.status === 'loading' ? (
        <ActivityIndicator color={colors.text} accessibilityLabel="Loading your notifications" />
      ) : items.length === 0 ? (
        <CenteredMessage
          title="No notifications yet"
          text="Updates about your devices will appear here."
        />
      ) : (
        groupByDay(content.data).map((group) => (
          <View key={group.date} style={styles.day}>
            <AppText variant="section" weight="semibold" accessibilityRole="header">
              {group.label}
            </AppText>
            <RowGroup>
              {group.items.map((item) => (
                <NotificationRow key={item.id} notification={item} onPress={() => open(item.id)} />
              ))}
            </RowGroup>
          </View>
        ))
      )}
    </TabScreen>
  );
}

type NotificationRowProps = { notification: AppNotification; onPress: () => void };

function NotificationRow({ notification, onPress }: NotificationRowProps) {
  const { title, text, at, read } = notification;
  const time = formatTime(at);
  return (
    <Pressable
      onPress={() => {
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={`${read ? '' : 'Unread. '}${title}. ${text} ${time}`}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.titleRow}>
        <View style={styles.title}>
          <AppText weight={read ? 'regular' : 'semibold'} tabular style={styles.shrink}>
            {title}
          </AppText>
          {read ? null : <View testID="unread-mark" style={styles.dot} />}
        </View>
        <AppText variant="caption" color="textSecondary" tabular>
          {time}
        </AppText>
      </View>
      <AppText variant="caption" color="textSecondary">
        {text}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // The link moves below the title when larger text leaves no room.
  heading: {
    minHeight: 32,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: spacing.m,
  },
  readAll: { marginVertical: -6 },
  day: { gap: spacing.xs },
  row: { paddingVertical: spacing.m, gap: spacing.xxs },
  pressed: { opacity: pressedOpacity },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.m,
  },
  title: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  shrink: { flexShrink: 1 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.text },
});
