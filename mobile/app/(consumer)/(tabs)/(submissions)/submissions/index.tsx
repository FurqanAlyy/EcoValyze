import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, RefreshControl, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getSubmissions } from '@/api/submissions';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { NoSubmissions } from '@/components/CenteredMessage';
import { ConnectionError } from '@/components/ConnectionError';
import { FieldMessage } from '@/components/FieldMessage';
import { FilterTabs } from '@/components/FilterTabs';
import { DeviceRow, RowGroup } from '@/components/ListRow';
import { ScreenTitle } from '@/components/ScreenTitle';
import { SubmissionStatusLabel } from '@/components/StatusLabel';
import { TabScreen } from '@/components/TabScreen';
import { TextField } from '@/components/TextField';
import { useScreenData } from '@/hooks/useScreenData';
import { openSubmission } from '@/sell/navigation';
import { colors, spacing } from '@/theme';
import type { ListedSubmission } from '@/types/submission';
import { messages } from '@/utils/messages';
import { formatDate } from '@/utils/pakistanTime';
import {
  findInList,
  getAgreedPrice,
  getListDate,
  getListStatus,
  getMainPhoto,
  getSubmissionName,
  submissionFilters,
  type SubmissionFilter,
} from '@/utils/submissions';

export default function SubmissionsScreen() {
  const insets = useSafeAreaInsets();
  const { content, load, refresh, refreshing } = useScreenData(getSubmissions);

  if (content.status === 'error') return <ConnectionError onRetry={load} aboveTabBar />;
  return (
    <TabScreen
      gap={16}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={refresh}
          colors={[colors.text]}
          tintColor={colors.text}
          progressViewOffset={insets.top}
        />
      }
      footer={<Button label="Value a device" onPress={() => router.push('/sell')} />}
    >
      <ScreenTitle title="My submissions" />
      {content.status === 'loading' ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.text} accessibilityLabel="Loading your submissions" />
        </View>
      ) : (
        <>
          {content.refreshFailed ? <FieldMessage tone="error" text={messages.noConnection} /> : null}
          {content.data.length === 0 ? (
            <NoSubmissions />
          ) : (
            <SubmissionList submissions={content.data} />
          )}
        </>
      )}
    </TabScreen>
  );
}

function SubmissionList({ submissions }: { submissions: ListedSubmission[] }) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<SubmissionFilter>('All');
  const found = findInList(submissions, filter, search);
  return (
    <>
      <TextField
        label="Search by model"
        value={search}
        onChangeText={setSearch}
        placeholder="Galaxy A12"
        icon="search"
        autoCorrect={false}
        returnKeyType="search"
      />
      <View>
        <FilterTabs
          label="Filter by status"
          options={submissionFilters}
          value={filter}
          onChange={setFilter}
        />
        {found.length === 0 ? (
          <View style={styles.noMatches} accessibilityLiveRegion="polite">
            <AppText variant="section" weight="semibold">
              No matches
            </AppText>
            <AppText color="textSecondary">Check the spelling or choose another filter.</AppText>
          </View>
        ) : (
          <RowGroup borderBottom>
            {found.map((submission) => (
              <DeviceRow
                key={submission.id}
                image={getMainPhoto(submission)?.image}
                name={getSubmissionName(submission)}
                caption={formatDate(getListDate(submission))}
                amount={getAgreedPrice(submission)}
                status={
                  <SubmissionStatusLabel
                    status={submission.status}
                    label={getListStatus(submission)}
                  />
                }
                onPress={() => openSubmission(submission, 'submissions')}
              />
            ))}
          </RowGroup>
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, justifyContent: 'center' },
  noMatches: { paddingVertical: spacing.xxl, gap: spacing.xs },
});
