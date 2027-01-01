import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { getProfile } from '@/api/profile';
import { useAuth } from '@/auth/AuthProvider';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { ConfirmSheet } from '@/components/ConfirmSheet';
import { ConnectionError } from '@/components/ConnectionError';
import { FieldMessage } from '@/components/FieldMessage';
import { HelpSheet } from '@/components/HelpSheet';
import { NavigationRow, RowGroup, ValueRow } from '@/components/ListRow';
import { ScreenTitle } from '@/components/ScreenTitle';
import { TabScreen } from '@/components/TabScreen';
import { useRequest } from '@/hooks/useRequest';
import { useScreenData } from '@/hooks/useScreenData';
import { openAssistant } from '@/sell/navigation';
import { colors, spacing } from '@/theme';
import type { Profile } from '@/types/profile';
import { formatPhone } from '@/utils/formatPhone';
import { messages } from '@/utils/messages';

export default function ProfileScreen() {
  const { logOut } = useAuth();
  const { loading, run } = useRequest();
  const { content, load } = useScreenData(getProfile);
  const [sheet, setSheet] = useState<'help' | 'logOut' | null>(null);

  return (
    <>
      {content.status === 'error' ? (
        // Logging out must work without a connection.
        <View style={styles.error}>
          <ConnectionError onRetry={load} aboveTabBar />
          <LogOutButton onPress={() => setSheet('logOut')} />
        </View>
      ) : (
        <TabScreen gap={20}>
          <ScreenTitle title="Profile" />
          {content.status === 'loading' ? (
            <ActivityIndicator color={colors.text} accessibilityLabel="Loading your profile" />
          ) : (
            <>
              {content.refreshFailed ? (
                <FieldMessage tone="error" text={messages.noConnection} />
              ) : null}
              <Details profile={content.data} onHelp={() => setSheet('help')} />
            </>
          )}
          <View style={styles.logOut}>
            <LogOutButton onPress={() => setSheet('logOut')} />
          </View>
          {__DEV__ ? <DevelopmentLinks /> : null}
        </TabScreen>
      )}
      {sheet === 'help' ? (
        <HelpSheet
          onClose={() => setSheet(null)}
          onAsk={() => {
            setSheet(null);
            openAssistant('profile');
          }}
        />
      ) : null}
      {sheet === 'logOut' ? (
        <ConfirmSheet
          title="Log out?"
          text="Your chat and any unfinished device will be cleared from this phone."
          confirmLabel="Log out"
          cancelLabel="Stay logged in"
          loading={loading}
          onConfirm={() => run(logOut, () => {})}
          onClose={() => setSheet(null)}
        />
      ) : null}
    </>
  );
}

function LogOutButton({ onPress }: { onPress: () => void }) {
  return (
    <View style={styles.start}>
      <Button label="Log out" variant="text" onPress={onPress} />
    </View>
  );
}

function Details({ profile, onHelp }: { profile: Profile; onHelp: () => void }) {
  const { fullName, email, phone, addresses, bankAccount } = profile;
  return (
    <>
      <View style={styles.section}>
        <Heading
          title="Personal details"
          action="Edit"
          actionLabel="Edit personal details"
          onPress={() => router.push('/profile/details')}
        />
        <RowGroup>
          <ValueRow label="Name" value={fullName} />
          <ValueRow label="Email" value={email} />
          <ValueRow label="Phone" value={formatPhone(phone)} />
        </RowGroup>
      </View>
      <View style={styles.section}>
        <Heading
          title="Saved addresses"
          action="Add"
          actionLabel="Add saved address"
          onPress={() => router.push('/profile/address')}
        />
        {addresses.length === 0 ? (
          <AppText color="textSecondary">No saved addresses yet.</AppText>
        ) : (
          <RowGroup>
            {addresses.map(({ id, label, address, area, isDefault }) => (
              <NavigationRow
                key={id}
                title={isDefault ? `${label} (default)` : label}
                caption={`${address}, ${area}`}
                onPress={() => router.push({ pathname: '/profile/address', params: { id } })}
              />
            ))}
          </RowGroup>
        )}
      </View>
      <RowGroup borderTop borderBottom>
        <NavigationRow
          title="Payout details"
          caption={
            bankAccount
              ? `${bankAccount.bankName}, account ending ${bankAccount.last4}`
              : 'No bank account yet'
          }
          onPress={() => router.push('/(consumer)/(tabs)/(profile)/payout')}
        />
        <NavigationRow
          title="Notification settings"
          caption="Offers, pickups and payments"
          onPress={() => router.push('/profile/notification-settings')}
        />
        <NavigationRow
          title="Help"
          caption="Ask the assistant or call support"
          onPress={onHelp}
        />
      </RowGroup>
    </>
  );
}

type HeadingProps = { title: string; action: string; actionLabel: string; onPress: () => void };

function Heading({ title, action, actionLabel, onPress }: HeadingProps) {
  return (
    <View style={styles.heading}>
      <AppText
        variant="section"
        weight="semibold"
        accessibilityRole="header"
        style={styles.headingText}
      >
        {title}
      </AppText>
      <View style={styles.headingAction}>
        <Button label={action} accessibilityLabel={actionLabel} variant="link" onPress={onPress} />
      </View>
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
        onPress={() => router.push('/dev/components')}
      />
      <Button
        label="Test options"
        variant="outline"
        onPress={() => router.push('/dev/test-options')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  error: { flex: 1, paddingBottom: spacing.m, backgroundColor: colors.background },
  section: { gap: spacing.xs },
  heading: { minHeight: 32, flexDirection: 'row', alignItems: 'center', gap: spacing.m },
  headingText: { flex: 1 },
  headingAction: { marginVertical: -6 },
  logOut: { marginTop: -spacing.s },
  start: { alignItems: 'flex-start' },
  development: { gap: spacing.m },
});
