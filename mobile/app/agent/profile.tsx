import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { getAgentProfile } from '@/api/agent';
import { getSupportPhone } from '@/api/support';
import { useAuth } from '@/auth/AuthProvider';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { ConfirmSheet } from '@/components/ConfirmSheet';
import { ConnectionError } from '@/components/ConnectionError';
import { FieldMessage } from '@/components/FieldMessage';
import { NavigationRow, RowGroup, ValueRow } from '@/components/ListRow';
import { ScreenTitle } from '@/components/ScreenTitle';
import { TabScreen } from '@/components/TabScreen';
import { useAgentData } from '@/hooks/useAgentData';
import { useCall } from '@/hooks/useCall';
import { useRequest } from '@/hooks/useRequest';
import { colors, spacing } from '@/theme';
import type { AgentProfile } from '@/types/agent';
import { formatPhone } from '@/utils/formatPhone';
import { formatPkr } from '@/utils/formatPkr';
import { messages } from '@/utils/messages';
import { formatWeekday } from '@/utils/pakistanTime';

export default function AgentProfileScreen() {
  const { logOut } = useAuth();
  const { loading, run } = useRequest();
  const { content, load } = useAgentData(getAgentProfile);
  const [askingToLogOut, setAskingToLogOut] = useState(false);
  const logOutButton = (
    <Button
      label="Log out"
      variant="outline"
      size="agent"
      onPress={() => setAskingToLogOut(true)}
    />
  );
  return (
    <>
      {content.status === 'error' ? (
        // Logging out must work without a connection.
        <View style={styles.error}>
          <ConnectionError onRetry={load} aboveTabBar size="agent" />
          <View style={styles.errorFooter}>{logOutButton}</View>
        </View>
      ) : (
        <TabScreen footer={logOutButton}>
          <ScreenTitle title="Profile" />
          {content.status === 'loading' ? (
            <ActivityIndicator color={colors.text} accessibilityLabel="Loading your profile" />
          ) : (
            <>
              {content.refreshFailed ? (
                <FieldMessage tone="error" text={messages.noConnection} size="agent" />
              ) : null}
              <Details profile={content.data} />
            </>
          )}
          <Help />
          {__DEV__ ? <DevelopmentLinks /> : null}
        </TabScreen>
      )}
      {askingToLogOut ? (
        <ConfirmSheet
          title="Log out?"
          text="You will need your password to log in again."
          confirmLabel="Log out"
          cancelLabel="Stay logged in"
          size="agent"
          loading={loading}
          onConfirm={() => run(logOut, () => {})}
          onClose={() => setAskingToLogOut(false)}
        />
      ) : null}
    </>
  );
}

function Details({ profile }: { profile: AgentProfile }) {
  const { fullName, agentCode, phone, date, collectedValue, collectedCount, leftCount } = profile;
  const devices = collectedCount === 1 ? '1 device' : `${collectedCount} devices`;
  const pickups = leftCount === 1 ? '1 pickup' : `${leftCount} pickups`;
  return (
    <>
      <View style={styles.section}>
        <AppText variant="section" weight="semibold" accessibilityRole="header">
          Your details
        </AppText>
        <RowGroup>
          <ValueRow label="Name" value={fullName} size="agent" />
          <ValueRow label="Agent ID" value={agentCode} size="agent" />
          <ValueRow label="Phone" value={formatPhone(phone)} size="agent" />
        </RowGroup>
      </View>
      <View style={[styles.section, styles.today]}>
        <View style={styles.heading}>
          <AppText
            variant="section"
            weight="semibold"
            accessibilityRole="header"
            style={styles.shrink}
          >
            Today’s total
          </AppText>
          <AppText tabular>{formatWeekday(date)}</AppText>
        </View>
        <AppText variant="price" weight="semibold" tabular>
          {formatPkr(collectedValue)}
        </AppText>
        <AppText>
          Value of {devices} collected, {pickups} left
        </AppText>
      </View>
    </>
  );
}

function Help() {
  const { call, error } = useCall();
  const { loading, run } = useRequest();
  const [failed, setFailed] = useState(false);

  const callSupport = () =>
    run(getSupportPhone, async (result) => {
      setFailed(!result.ok);
      if (result.ok) await call(result.data);
    });
  const message = error ?? (failed ? messages.noConnection : undefined);
  return (
    <View style={styles.section}>
      <RowGroup borderTop borderBottom>
        <NavigationRow
          title="Help"
          caption="Call agent support"
          size="agent"
          loading={loading}
          onPress={callSupport}
        />
      </RowGroup>
      {message ? <FieldMessage tone="error" text={message} size="agent" /> : null}
    </View>
  );
}

/** Not in the design, and not in a production build. */
function DevelopmentLinks() {
  return (
    <View style={styles.development}>
      <Button
        label="Component screen"
        variant="outline"
        size="agent"
        onPress={() => router.push('/dev/components')}
      />
      <Button
        label="Test options"
        variant="outline"
        size="agent"
        onPress={() => router.push('/dev/test-options')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  error: { flex: 1, backgroundColor: colors.background },
  errorFooter: { paddingHorizontal: spacing.screen, paddingBottom: spacing.m },
  section: { gap: spacing.xxs },
  today: { paddingTop: spacing.l, borderTopWidth: 1, borderTopColor: colors.border },
  heading: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: spacing.m,
  },
  shrink: { flexShrink: 1 },
  development: { gap: spacing.m },
});
