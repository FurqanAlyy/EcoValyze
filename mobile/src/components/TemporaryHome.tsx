// Temporary. Replaced by the real consumer and agent home screens in group 2.
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/AuthProvider';
import { useRequest } from '@/hooks/useRequest';
import { spacing } from '@/theme';

import { Button } from './Button';
import { ScreenTitle } from './ScreenTitle';

export function TemporaryHome({ title }: { title: string }) {
  const insets = useSafeAreaInsets();
  const { state, logOut } = useAuth();
  const { loading, run } = useRequest();
  const email = state.status === 'loggedIn' ? state.user.email : '';
  return (
    <View
      style={[
        styles.screen,
        { paddingTop: insets.top + spacing.m, paddingBottom: insets.bottom + spacing.m },
      ]}
    >
      <ScreenTitle title={title} description={`Temporary screen. Logged in as ${email}.`} />
      <View style={styles.actions}>
        {__DEV__ ? (
          <Button
            label="Component screen"
            onPress={() => router.push('/dev/components')}
            variant="outline"
          />
        ) : null}
        <Button label="Log out" onPress={() => run(logOut, () => {})} loading={loading} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'space-between', paddingHorizontal: spacing.screen },
  actions: { gap: spacing.m },
});
