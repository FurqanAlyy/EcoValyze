import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator } from 'react-native';

import { getNotificationSettings, setNotificationSetting } from '@/api/profile';
import { useAuth } from '@/auth/AuthProvider';
import { ConnectionError } from '@/components/ConnectionError';
import { FieldMessage } from '@/components/FieldMessage';
import { RowGroup } from '@/components/ListRow';
import { ScreenHeader } from '@/components/ScreenHeader';
import { ScreenTitle } from '@/components/ScreenTitle';
import { SwitchRow } from '@/components/SwitchRow';
import { TabScreen } from '@/components/TabScreen';
import { useRequest } from '@/hooks/useRequest';
import { useScreenData } from '@/hooks/useScreenData';
import { colors } from '@/theme';
import type { NotificationGroup } from '@/types/profile';
import { messages } from '@/utils/messages';

const groupTexts: Record<NotificationGroup, { title: string; caption: string }> = {
  offers: { title: 'Offers', caption: 'Always on, because they need your answer.' },
  pickups: { title: 'Pickups', caption: 'Booked times, changes and reminders.' },
  payments: { title: 'Payments', caption: 'When we send you money.' },
  account: { title: 'Bank account changes', caption: 'Always on, to protect your account.' },
};

export default function NotificationSettingsScreen() {
  const { logOut } = useAuth();
  const { loading, run } = useRequest();
  const { content, load, setData } = useScreenData(getNotificationSettings);
  const [error, setError] = useState<string>();

  if (content.status === 'error') return <ConnectionError onRetry={load} aboveTabBar />;

  function change(group: NotificationGroup, enabled: boolean) {
    setError(undefined);
    run(
      () => setNotificationSetting(group, enabled),
      async (result) => {
        if (result.ok) setData(result.data);
        else if (result.error === 'invalidSession') await logOut();
        else if (result.error === 'network') setError(messages.noConnection);
        else await load();
      },
    );
  }

  return (
    <TabScreen header={<ScreenHeader onBack={() => router.back()} />}>
      <ScreenTitle
        title="Notification settings"
        description="Choose which updates you see in the app. Older ones stay in your list."
      />
      {error ? <FieldMessage tone="error" text={error} /> : null}
      {content.status === 'loading' ? (
        <ActivityIndicator color={colors.text} accessibilityLabel="Loading your settings" />
      ) : (
        <RowGroup borderTop borderBottom>
          {content.data.map(({ group, enabled, locked }) => (
            <SwitchRow
              key={group}
              {...groupTexts[group]}
              value={enabled}
              onChange={(value) => change(group, value)}
              disabled={locked || loading}
            />
          ))}
        </RowGroup>
      )}
    </TabScreen>
  );
}
