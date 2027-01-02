import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { getFirstName } from '@/agent/names';
import { openVisit } from '@/agent/navigation';
import { getAgentPickup, startVerification } from '@/api/agent';
import { reportNotAvailable } from '@/api/verification';
import { useAuth } from '@/auth/AuthProvider';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { CenteredMessage } from '@/components/CenteredMessage';
import { ConfirmSheet } from '@/components/ConfirmSheet';
import { ConnectionError } from '@/components/ConnectionError';
import { CustomerPhotos } from '@/components/CustomerPhotos';
import { FieldMessage } from '@/components/FieldMessage';
import { RowGroup, ValueRow } from '@/components/ListRow';
import { ScreenHeader } from '@/components/ScreenHeader';
import { StatusLabel } from '@/components/StatusLabel';
import { TabScreen } from '@/components/TabScreen';
import { VisitAddressSheet } from '@/components/VisitAddressSheet';
import { useAgentData } from '@/hooks/useAgentData';
import { useCall } from '@/hooks/useCall';
import { useNavigateTo } from '@/hooks/useNavigateTo';
import { useRequest } from '@/hooks/useRequest';
import { colors, spacing } from '@/theme';
import type { AgentPickup, AgentStop } from '@/types/agent';
import { isStarted, stopStatuses } from '@/utils/agentStops';
import { formatPkr } from '@/utils/formatPkr';
import { messages } from '@/utils/messages';
import { formatWeekday } from '@/utils/pakistanTime';

export default function AgentPickupScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { logOut } = useAuth();
  const { loading: sending, run } = useRequest();
  const [closing, setClosing] = useState(false);
  const [gone, setGone] = useState(false);
  const [error, setError] = useState<string>();
  const [enteringAddress, setEnteringAddress] = useState(false);
  const request = useCallback(() => getAgentPickup(id), [id]);
  const onGone = useCallback(() => setGone(true), []);
  const { content, load, setData } = useAgentData(request, onGone);

  function start() {
    setError(undefined);
    run(
      () => startVerification(id),
      async (result) => {
        if (result.ok) {
          setData(result.data);
          openVisit(id);
        } else if (result.error === 'invalidSession') await logOut();
        else if (result.error === 'notFound') setGone(true);
        else if (result.error === 'network') setError(messages.noConnection);
        // It has changed since it was loaded, such as cancelled. Show it as it is now.
        else await load();
      },
    );
  }

  function closeVisit() {
    setError(undefined);
    run(
      () => reportNotAvailable(id),
      async (result) => {
        if (!result.ok && result.error === 'network') return setError(messages.noConnection);
        setClosing(false);
        if (result.ok) openVisit(id);
        else if (result.error === 'invalidSession') await logOut();
        else if (result.error === 'notFound') setGone(true);
        // It has changed since it was loaded, such as cancelled. Show it as it is now.
        else await load();
      },
    );
  }

  if (content.status === 'error') {
    return <ConnectionError onRetry={load} aboveTabBar size="agent" />;
  }
  const header = (title?: string) => (
    <ScreenHeader size="agent" title={title} onBack={() => router.back()} />
  );
  if (gone) {
    return (
      <TabScreen header={header()}>
        <CenteredMessage
          title="Not on your list today"
          text="This pickup was moved to another day or agent."
          size="agent"
        />
      </TabScreen>
    );
  }
  if (content.status === 'loading') {
    return (
      <TabScreen header={header()}>
        <ActivityIndicator color={colors.text} accessibilityLabel="Loading the pickup" />
      </TabScreen>
    );
  }

  const pickup = content.data;
  const { stop, totalCount, canStart, canReportNotAvailable, agreedOffer } = pickup;
  const showClosing = closing && canReportNotAvailable;
  const hasStarted = isStarted(stop);
  const message = showClosing
    ? undefined
    : (error ?? (content.refreshFailed ? messages.noConnection : undefined));
  return (
    <>
      <TabScreen
        header={header(stop.number === null ? undefined : `Pickup ${stop.number} of ${totalCount}`)}
        gap={16}
        footer={
          <>
            {message ? <FieldMessage tone="error" text={message} size="agent" /> : null}
            <VisitActions stop={stop} onEnterAddress={() => setEnteringAddress(true)} />
            {canStart ? (
              <Button label="Start verification" size="agent" onPress={start} loading={sending} />
            ) : hasStarted ? (
              <Button label="Continue verification" size="agent" onPress={() => openVisit(id)} />
            ) : null}
            {canReportNotAvailable ? (
              <Button
                label="Customer not available"
                variant="text"
                size="agent"
                onPress={() => {
                  setError(undefined);
                  setClosing(true);
                }}
                disabled={sending}
              />
            ) : null}
          </>
        }
      >
        <Details pickup={pickup} />
      </TabScreen>
      {showClosing ? (
        <ConfirmSheet
          title="Customer not available?"
          text={`Call ${getFirstName(stop.customerName)} before you leave. This visit closes and you do not take the device. ${
            agreedOffer === null
              ? 'The accepted offer stays'
              : `The accepted offer of ${formatPkr(agreedOffer)} stays`
          }, and the customer is asked to choose a new time.`}
          confirmLabel="Close visit"
          cancelLabel="Go back"
          size="agent"
          error={error}
          loading={sending}
          onConfirm={closeVisit}
          onClose={() => {
            setError(undefined);
            setClosing(false);
          }}
        />
      ) : null}
      {enteringAddress && stop.status === 'locationMissing' ? (
        <VisitAddressSheet
          stop={stop}
          onClose={() => setEnteringAddress(false)}
          onSaved={(saved) => {
            setEnteringAddress(false);
            setData(saved);
          }}
        />
      ) : null}
    </>
  );
}

/** Just above the main button, so one hand can reach them. */
function VisitActions({
  stop,
  onEnterAddress,
}: {
  stop: AgentStop;
  onEnterAddress: () => void;
}) {
  const { call, error: callError } = useCall();
  const { navigateTo, error: mapsError } = useNavigateTo();
  const { phone } = stop;
  const error = callError ?? mapsError;
  if (phone === null) return null;
  return (
    <>
      {error ? <FieldMessage tone="error" text={error} size="agent" /> : null}
      <View style={styles.actions}>
        <View style={styles.half}>
          <Button
            label="Call"
            accessibilityLabel={`Call ${stop.customerName}`}
            icon="call"
            variant="outline"
            size="agent"
            onPress={() => call(phone)}
          />
        </View>
        <View style={styles.half}>
          {stop.location ? (
            <Button
              label="Navigate"
              icon="navigate"
              variant="outline"
              size="agent"
              onPress={() => navigateTo(stop)}
            />
          ) : (
            <Button label="Enter address" variant="outline" size="agent" onPress={onEnterAddress} />
          )}
        </View>
      </View>
    </>
  );
}

function Details({ pickup }: { pickup: AgentPickup }) {
  const { stop, date, storage, photos, condition, agreedOffer } = pickup;
  const showStatus = stop.status !== 'next' && stop.status !== 'scheduled';
  return (
    <>
      <View>
        <AppText variant="title" weight="semibold" accessibilityRole="header">
          {stop.customerName}
        </AppText>
        <AppText>{stop.address ? `${stop.address}, ${stop.area}` : stop.area}</AppText>
        <AppText tabular>
          {formatWeekday(date)}, {stop.timeWindow}
        </AppText>
        {showStatus ? <StatusLabel {...stopStatuses[stop.status]} size="agent" /> : null}
      </View>
      <View style={styles.device}>
        <View style={styles.row}>
          <AppText
            variant="section"
            weight="semibold"
            accessibilityRole="header"
            style={styles.shrink}
          >
            {stop.deviceName}
          </AppText>
          {storage ? <AppText>{storage}</AppText> : null}
        </View>
        {photos.length > 0 ? <CustomerPhotos photos={photos} /> : null}
      </View>
      {condition.length > 0 ? (
        <View style={styles.condition}>
          <AppText variant="section" weight="semibold" accessibilityRole="header">
            Declared condition
          </AppText>
          <RowGroup>
            {condition.map(({ label, value }) => (
              <ValueRow key={`${label} ${value}`} label={label} value={value} size="agent" />
            ))}
          </RowGroup>
        </View>
      ) : null}
      {agreedOffer === null ? null : (
        <View accessible style={[styles.row, styles.offer]}>
          <AppText variant="section" weight="semibold" style={styles.shrink}>
            Agreed offer
          </AppText>
          <AppText variant="title" weight="semibold" tabular>
            {formatPkr(agreedOffer)}
          </AppText>
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: spacing.m, marginBottom: spacing.s },
  half: { flex: 1 },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    columnGap: spacing.m,
  },
  shrink: { flexShrink: 1 },
  device: {
    gap: spacing.s,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  condition: { gap: spacing.xxs },
  offer: {
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.text,
  },
});
