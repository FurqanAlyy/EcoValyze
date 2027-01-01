import { router, useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { openPickup } from '@/agent/navigation';
import { getRoute } from '@/api/agent';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { CallButton } from '@/components/CallButton';
import { CenteredMessage } from '@/components/CenteredMessage';
import { ConnectionError } from '@/components/ConnectionError';
import { FieldMessage } from '@/components/FieldMessage';
import { RowGroup } from '@/components/ListRow';
import { RouteMap } from '@/components/RouteMap';
import { StatusLabel } from '@/components/StatusLabel';
import { StopRow } from '@/components/StopRow';
import { VisitAddressSheet } from '@/components/VisitAddressSheet';
import { useAgentData } from '@/hooks/useAgentData';
import { useNavigateTo } from '@/hooks/useNavigateTo';
import { colors, radius, spacing } from '@/theme';
import type { AgentDay, AgentStop } from '@/types/agent';
import { describeLeg, describeNotIncluded, stopStatuses } from '@/utils/agentStops';
import { messages } from '@/utils/messages';

/** The chosen stop is in the address, so the list of pickups can open it. */
const select = (stop: string | undefined) => router.setParams({ stop });

export default function AgentRouteScreen() {
  const { stop: chosenId } = useLocalSearchParams<{ stop?: string }>();
  const { content, load } = useAgentData(getRoute);
  const [enteringAddress, setEnteringAddress] = useState(false);

  if (content.status === 'error') {
    return <ConnectionError onRetry={load} aboveTabBar size="agent" />;
  }
  if (content.status === 'loading') {
    return (
      <Screen>
        <ActivityIndicator color={colors.text} accessibilityLabel="Loading your route" />
      </Screen>
    );
  }
  const day = content.data;
  const stops = day.stops.filter(({ number }) => number !== null);
  const next = stops.find(({ isNext }) => isNext);
  const selected = stops.find(({ id }) => id === chosenId) ?? next;
  const message = content.refreshFailed ? (
    <View style={styles.message}>
      <FieldMessage tone="error" text={messages.noConnection} size="agent" />
    </View>
  ) : null;
  if (stops.length === 0) {
    return (
      <Screen>
        {message}
        <CenteredMessage
          title="No stops today"
          text="Your route appears here when you have pickups."
          size="agent"
        />
      </Screen>
    );
  }
  return (
    <Screen day={day}>
      {message}
      <View style={styles.map}>
        <RouteMap
          stops={stops}
          selectedId={selected?.id}
          onSelect={select}
          fallback={<StopList stops={stops} />}
        />
      </View>
      <View style={styles.panel}>
        {!selected ? (
          <AppText variant="title" weight="semibold" accessibilityRole="header">
            All {day.totalCount} collected
          </AppText>
        ) : selected.location ? (
          <StopPanel stop={selected} total={day.totalCount} />
        ) : (
          <MissingPanel
            stop={selected}
            total={day.totalCount}
            onEnterAddress={() => setEnteringAddress(true)}
            onBackToNext={next && next !== selected ? () => select(undefined) : undefined}
          />
        )}
      </View>
      {enteringAddress && selected && !selected.location ? (
        <VisitAddressSheet
          stop={selected}
          onClose={() => setEnteringAddress(false)}
          onSaved={() => {
            setEnteringAddress(false);
            // The order and distances can change, so the whole day loads again.
            load();
          }}
        />
      ) : null}
    </Screen>
  );
}

function Screen({ day, children }: { day?: AgentDay; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const notIncluded = day && describeNotIncluded(day);
  return (
    <View style={styles.screen}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.m }]}>
        <AppText variant="title" weight="semibold" accessibilityRole="header">
          Route
        </AppText>
        {day ? (
          <View style={styles.total}>
            <AppText variant="section" weight="semibold" tabular>
              {day.totalKilometres} km total
            </AppText>
            {notIncluded ? <AppText style={styles.right}>{notIncluded}</AppText> : null}
          </View>
        ) : null}
      </View>
      {children}
    </View>
  );
}

/** In place of the map, so the agent can still work. */
function StopList({ stops }: { stops: AgentStop[] }) {
  return (
    <ScrollView contentContainerStyle={styles.list}>
      <AppText>The map could not load. Your stops are in route order.</AppText>
      <RowGroup>
        {stops.map((stop) => (
          <StopRow key={stop.id} stop={stop} onPress={() => select(stop.id)} />
        ))}
      </RowGroup>
    </ScrollView>
  );
}

/** Scrolls when large text needs more room. The buttons below it stay in place. */
function PanelText({ children }: { children: ReactNode }) {
  return <ScrollView style={styles.panelText}>{children}</ScrollView>;
}

function StopPanel({ stop, total }: { stop: AgentStop; total: number }) {
  const { navigateTo, error } = useNavigateTo();
  const showsStatus = ['collected', 'inProgress', 'waiting'].includes(stop.status);
  const leg = describeLeg(stop);
  return (
    <>
      <PanelText>
        <AppText weight="semibold" tabular>
          {stop.isNext ? `Next stop, ${stop.number}` : `Stop ${stop.number}`} of {total}
        </AppText>
        <AppText variant="title" weight="semibold" accessibilityRole="header">
          {stop.area}
        </AppText>
        <AppText>{stop.address}</AppText>
        <View style={styles.row}>
          <AppText tabular>{stop.timeWindow}</AppText>
          {showsStatus ? (
            <StatusLabel {...stopStatuses[stop.status]} size="agent" />
          ) : leg ? (
            <AppText weight="semibold" tabular>
              {leg}
            </AppText>
          ) : null}
        </View>
      </PanelText>
      {error ? <FieldMessage tone="error" text={error} size="agent" /> : null}
      <View style={styles.mainButton}>
        <Button label="Navigate" icon="navigate" size="agent" onPress={() => navigateTo(stop)} />
      </View>
      <Button
        label="Pickup details"
        variant="text"
        size="agent"
        onPress={() => openPickup(stop.id)}
      />
    </>
  );
}

type MissingPanelProps = {
  stop: AgentStop;
  total: number;
  onEnterAddress: () => void;
  onBackToNext?: () => void;
};

function MissingPanel({ stop, total, onEnterAddress, onBackToNext }: MissingPanelProps) {
  return (
    <>
      <PanelText>
        <StatusLabel {...stopStatuses.locationMissing} icon="alert" size="agent" />
        <AppText variant="title" weight="semibold" accessibilityRole="header">
          {stop.area}
        </AppText>
        <AppText>
          Stop {stop.number} of {total}, {stop.timeWindow}. The customer wrote “{stop.address}”.
          Call to get the house number.
        </AppText>
      </PanelText>
      <View style={styles.mainButton}>
        {stop.phone ? (
          <CallButton
            label={`Call ${stop.customerName}`}
            phone={stop.phone}
            icon="call"
            size="agent"
          />
        ) : null}
        <Button label="Enter address" variant="outline" size="agent" onPress={onEnterAddress} />
      </View>
      {onBackToNext ? (
        <Button label="Back to next stop" variant="text" size="agent" onPress={onBackToNext} />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.m,
    paddingHorizontal: spacing.screen,
    paddingBottom: spacing.m,
  },
  total: { flexShrink: 1, alignItems: 'flex-end' },
  right: { textAlign: 'right' },
  message: { paddingHorizontal: spacing.screen, paddingBottom: spacing.s },
  map: { flex: 1, minHeight: 160 },
  list: {
    gap: spacing.s,
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.s,
    paddingBottom: spacing.xxl,
  },
  panel: {
    flexShrink: 1,
    marginTop: -radius.sheet,
    paddingTop: 20,
    paddingHorizontal: spacing.screen,
    paddingBottom: spacing.s,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    backgroundColor: colors.background,
  },
  panelText: { flexGrow: 0, flexShrink: 1 },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    columnGap: spacing.m,
  },
  mainButton: { marginTop: spacing.l, gap: spacing.s },
});
