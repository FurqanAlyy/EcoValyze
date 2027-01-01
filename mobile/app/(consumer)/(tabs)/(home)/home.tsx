import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/AuthProvider';
import { ActiveSubmission, RevisedOfferAlert } from '@/components/ActiveSubmission';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { ConnectionError } from '@/components/ConnectionError';
import { FieldMessage } from '@/components/FieldMessage';
import { DeviceRow, RowGroup } from '@/components/ListRow';
import { NotificationBell } from '@/components/NotificationBell';
import { useHome } from '@/hooks/useHome';
import { colors, spacing } from '@/theme';
import type { ListedSubmission, Submission } from '@/types/submission';
import { messages } from '@/utils/messages';
import { formatDay, getGreeting } from '@/utils/pakistanTime';
import {
  getAgreedPrice,
  getFinishedAt,
  getNextScreen,
  getSubmissionName,
  sortActiveSubmissions,
  sortPastSubmissions,
} from '@/utils/submissions';

const recentCount = 3;

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { state } = useAuth();
  const { content, unreadCount, now, refreshing, load, refresh } = useHome();

  if (content.status === 'error') return <ConnectionError onRetry={load} aboveTabBar />;

  const firstName = state.status === 'loggedIn' ? state.user.fullName.trim().split(/\s+/)[0] : '';
  return (
    <View style={styles.screen}>
      <ScrollView
        testID="home-scroll"
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.m }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            colors={[colors.text]}
            tintColor={colors.text}
            progressViewOffset={insets.top}
          />
        }
      >
        <View style={styles.greeting}>
          <AppText
            variant="title"
            weight="semibold"
            accessibilityRole="header"
            style={styles.greetingText}
          >
            {getGreeting(now)}, {firstName}
          </AppText>
          <View style={styles.bell}>
            <NotificationBell
              unreadCount={unreadCount}
              onPress={() => router.push('/notifications')}
            />
          </View>
        </View>
        {content.status === 'loading' ? (
          <View style={styles.centered}>
            <ActivityIndicator color={colors.text} accessibilityLabel="Loading your submissions" />
          </View>
        ) : (
          <>
            {content.refreshFailed ? (
              <FieldMessage tone="error" text={messages.noConnection} />
            ) : null}
            <Submissions submissions={content.submissions} />
          </>
        )}
      </ScrollView>
      <View style={styles.footer}>
        <Button label="Value a device" onPress={() => router.push('/sell')} />
      </View>
    </View>
  );
}

function Submissions({ submissions }: { submissions: ListedSubmission[] }) {
  if (submissions.length === 0) {
    return (
      <View style={[styles.centered, styles.empty]}>
        <AppText
          variant="section"
          weight="semibold"
          accessibilityRole="header"
          style={styles.centeredText}
        >
          No submissions yet
        </AppText>
        <AppText color="textSecondary" style={styles.centeredText}>
          Value a device and it will appear here with its offer and pickup status.
        </AppText>
      </View>
    );
  }

  const active = sortActiveSubmissions(submissions);
  const recent = sortPastSubmissions(submissions).slice(0, recentCount);
  return (
    <>
      {active.length > 0 ? (
        <ActiveSection submission={active[0]} hasMore={active.length > 1} />
      ) : null}
      {recent.length > 0 ? (
        <View style={styles.recent}>
          <SectionHeading title="Recent submissions" />
          <RowGroup>
            {recent.map((submission) => (
              <RecentRow key={submission.id} submission={submission} />
            ))}
          </RowGroup>
        </View>
      ) : null}
    </>
  );
}

type ActiveSectionProps = { submission: ListedSubmission; hasMore: boolean };

function ActiveSection({ submission, hasMore }: ActiveSectionProps) {
  const { revisedOffer } = submission;
  const needsApproval =
    submission.status === 'pickupScheduled' && revisedOffer?.decision === 'pending';
  const openRevisedOffer = () =>
    router.push({
      pathname: '/(consumer)/(tabs)/(home)/submissions/[id]/revised-offer',
      params: { id: submission.id },
    });
  return (
    <View style={styles.active}>
      <SectionHeading
        title="Active submission"
        action={
          hasMore ? (
            <Button
              label="See all"
              accessibilityLabel="See all submissions"
              onPress={() => router.navigate('/(consumer)/(tabs)/(submissions)/submissions')}
              variant="link"
            />
          ) : null
        }
      />
      {needsApproval ? (
        <RevisedOfferAlert amount={revisedOffer.amount} onPress={openRevisedOffer} />
      ) : null}
      <ActiveSubmission
        submission={submission}
        onPress={needsApproval ? openRevisedOffer : () => openActive(submission)}
      />
    </View>
  );
}

function SectionHeading({ title, action }: { title: string; action?: ReactNode }) {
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
      {action ? <View style={styles.headingAction}>{action}</View> : null}
    </View>
  );
}

function RecentRow({ submission }: { submission: Submission }) {
  const day = formatDay(getFinishedAt(submission));
  const photo = submission.photos.find(({ type }) => type === 'front') ?? submission.photos[0];
  return (
    <DeviceRow
      image={photo?.image}
      name={getSubmissionName(submission)}
      caption={
        submission.status === 'paid' ? (
          <>
            <AppText variant="caption" weight="medium" color="success">
              Paid
            </AppText>{' '}
            on {day}
          </>
        ) : (
          `Offer declined on ${day}`
        )
      }
      amount={getAgreedPrice(submission)}
      imageSize={44}
      onPress={() => openDetails(submission)}
    />
  );
}

/** An unfinished valuation continues where the customer left it. */
function openActive(submission: Submission) {
  const { id } = submission;
  const screen = getNextScreen(submission);
  if (screen === 'checking') router.push({ pathname: '/checking/[id]', params: { id } });
  else if (screen === 'result') router.push({ pathname: '/assessment/[id]', params: { id } });
  else if (screen === 'offer') router.push({ pathname: '/offer/[id]', params: { id } });
  else if (screen === 'schedule') router.push({ pathname: '/schedule/[id]', params: { id } });
  else openDetails(submission);
}

/** Opens inside the Home tab, so back returns to Home. */
function openDetails({ id }: Submission) {
  router.push({ pathname: '/(consumer)/(tabs)/(home)/submissions/[id]', params: { id } });
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  scroll: { flex: 1 },
  content: {
    flexGrow: 1,
    paddingHorizontal: spacing.screen,
    paddingBottom: spacing.l,
    gap: spacing.xl,
  },
  greeting: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  greetingText: { flex: 1 },
  // The 44px touch area reaches past the 32px row and the screen margin.
  bell: { marginVertical: -6, marginRight: -10 },
  active: { gap: spacing.m },
  recent: { gap: spacing.xs },
  heading: { flexDirection: 'row', alignItems: 'center', gap: spacing.m },
  headingText: { flex: 1 },
  headingAction: { marginVertical: -10 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  empty: { paddingHorizontal: spacing.xl, paddingBottom: 48, gap: spacing.xs },
  centeredText: { textAlign: 'center' },
  footer: {
    paddingTop: spacing.s,
    paddingBottom: spacing.m,
    paddingHorizontal: spacing.screen,
  },
});
