import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useRequest } from '@/hooks/useRequest';
import { colors, spacing, type ControlSize } from '@/theme';

import { Button } from './Button';
import { ScreenTitle } from './ScreenTitle';

type ConnectionErrorProps = {
  onRetry: () => Promise<void>;
  /** The tab bar already leaves room for the home indicator. */
  aboveTabBar?: boolean;
  size?: ControlSize;
};

/** Fills the space it is given when something could not load. */
export function ConnectionError({ onRetry, aboveTabBar = false, size }: ConnectionErrorProps) {
  const insets = useSafeAreaInsets();
  const { loading, run } = useRequest();
  return (
    <View
      style={[
        styles.container,
        {
          paddingTop: insets.top,
          paddingBottom: aboveTabBar ? spacing.m : Math.max(32, insets.bottom + 12),
        },
      ]}
    >
      <View style={styles.message}>
        <ScreenTitle
          title="We could not connect"
          description="Check your internet and try again."
        />
      </View>
      <Button
        label="Try again"
        size={size}
        onPress={() => run(onRetry, () => {})}
        loading={loading}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: spacing.screen,
    backgroundColor: colors.background,
  },
  message: { flex: 1, justifyContent: 'center' },
});
