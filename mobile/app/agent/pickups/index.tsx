import { ActivityIndicator, RefreshControl, StyleSheet, View } from 'react-native';

import { openStop } from '@/agent/navigation';
import { getToday } from '@/api/agent';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { CenteredMessage } from '@/components/CenteredMessage';
import { ConnectionError } from '@/components/ConnectionError';
import { FieldMessage } from '@/components/FieldMessage';
import { RowGroup } from '@/components/ListRow';
import { ProgressSteps } from '@/components/ProgressSteps';
import { StopRow } from '@/components/StopRow';
import { TabScreen } from '@/components/TabScreen';
import { useAgentData } from '@/hooks/useAgentData';
import { colors, spacing } from '@/theme';
import type { AgentDay } from '@/types/agent';
import { messages } from '@/utils/messages';
import { formatWeekday } from '@/utils/pakistanTime';

export default function AgentPickupsScreen() {
  const { content, load, refresh, refreshing } = useAgentData(getToday);

  if (content.status === 'error') {
    return <ConnectionError onRetry={load} aboveTabBar size="agent" />;
  }
  if (content.status === 'loading') {
    return (
      <TabScreen gap={12}>
        <Title />
        <ActivityIndicator color={colors.text} accessibilityLabel="Loading your pickups" />
      </TabScreen>
    );
  }
  const day = content.data;
  const next = day.stops.find(({ isNext }) => isNext);
  return (
    <TabScreen
      gap={12}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.text} />
      }
      footer={
        next ? (
          <Button label="Open next pickup" size="agent" onPress={() => openStop(next)} />
        ) : undefined
      }
    >
      <Title date={formatWeekday(day.date)} />
      {content.refreshFailed ? (
        <FieldMessage tone="error" text={messages.noConnection} size="agent" />
      ) : null}
      {day.stops.length === 0 ? (
        <CenteredMessage
          title="No pickups today"
          text="New pickups appear here when they are assigned to you."
          size="agent"
        />
      ) : (
        <Stops day={day} />
      )}
    </TabScreen>
  );
}

function Title({ date }: { date?: string }) {
  return (
    <View style={styles.title}>
      <AppText variant="title" weight="semibold" accessibilityRole="header" style={styles.shrink}>
        Today’s pickups
      </AppText>
      {date ? <AppText tabular>{date}</AppText> : null}
    </View>
  );
}

function Stops({ day }: { day: AgentDay }) {
  const { stops, collectedCount, totalCount } = day;
  return (
    <>
      {totalCount === 0 ? (
        <AppText variant="section" weight="semibold">
          No pickups left today
        </AppText>
      ) : (
        <>
          <AppText variant="section" weight="semibold" tabular>
            {collectedCount === totalCount
              ? `All ${totalCount} collected`
              : `${collectedCount} of ${totalCount} collected`}
          </AppText>
          <ProgressSteps total={totalCount} completed={collectedCount} size="agent" />
        </>
      )}
      <View style={styles.list}>
        <RowGroup>
          {stops.map((stop) => (
            <StopRow key={stop.id} stop={stop} onPress={() => openStop(stop)} />
          ))}
        </RowGroup>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  title: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: spacing.m,
  },
  shrink: { flexShrink: 1 },
  // The design has 8px between the progress and the list.
  list: { marginTop: -spacing.xs },
});
