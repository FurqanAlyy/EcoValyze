import { useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { ConnectionError } from '@/components/ConnectionError';
import { PhotoStrip } from '@/components/PhotoStrip';
import { ScreenTitle } from '@/components/ScreenTitle';
import { useSubmission } from '@/hooks/useSubmission';
import { goHome } from '@/sell/navigation';
import { colors, spacing } from '@/theme';

export default function ReviewSentScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { content, load } = useSubmission(id);

  if (content.status === 'error') return <ConnectionError onRetry={load} aboveTabBar />;
  const noPrice =
    content.status === 'ready' && content.submission.reviewReason === 'noPrice';
  const description =
    content.status === 'loading'
      ? undefined
      : noPrice
        ? 'We could not work out a price. A person will check your device, and we will notify you when your offer is ready.'
        : 'A person will check your photos and identify the device. We will notify you when your offer is ready.';
  return (
    <View style={styles.screen}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.m }]}
        showsVerticalScrollIndicator={false}
      >
        <ScreenTitle
          title="Sent for manual review"
          description={description}
        />
        <PhotoStrip
          photos={content.status === 'ready' ? content.submission.photos : undefined}
        />
      </ScrollView>
      <View style={styles.footer}>
        <Button label="Back to home" onPress={goHome} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  scroll: { flex: 1 },
  content: { paddingHorizontal: spacing.screen, paddingBottom: spacing.l, gap: spacing.xl },
  footer: {
    paddingTop: spacing.s,
    paddingBottom: spacing.m,
    paddingHorizontal: spacing.screen,
  },
});
