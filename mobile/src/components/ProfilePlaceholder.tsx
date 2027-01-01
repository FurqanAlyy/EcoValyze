// Temporary. Replaced by the real consumer and agent profiles.
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { useRequest } from '@/hooks/useRequest';
import { spacing, type ControlSize } from '@/theme';

import { Button } from './Button';
import { PlaceholderScreen } from './PlaceholderScreen';

export function ProfilePlaceholder({ size }: { size?: ControlSize }) {
  const { logOut } = useAuth();
  const { loading, run } = useRequest();
  return (
    <PlaceholderScreen title="Profile" size={size}>
      <View style={styles.actions}>
        {__DEV__ ? (
          <>
            <Button
              label="Component screen"
              onPress={() => router.push('/dev/components')}
              variant="outline"
              size={size}
            />
            <Button
              label="Test options"
              onPress={() => router.push('/dev/test-options')}
              variant="outline"
              size={size}
            />
          </>
        ) : null}
        <Button
          label="Log out"
          onPress={() => run(logOut, () => {})}
          loading={loading}
          size={size}
        />
      </View>
    </PlaceholderScreen>
  );
}

const styles = StyleSheet.create({ actions: { gap: spacing.m } });
