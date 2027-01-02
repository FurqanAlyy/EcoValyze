import { Redirect, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator } from 'react-native';

import { ConnectionError } from '@/components/ConnectionError';
import { FormScreen } from '@/components/FormScreen';
import { SellHeader } from '@/components/SellHeader';
import { useSubmission } from '@/hooks/useSubmission';
import { goHome } from '@/sell/navigation';
import { PhotosStep } from '@/sell/PhotosStep';
import { SellProvider } from '@/sell/SellProvider';
import { colors } from '@/theme';
import { canReplacePhotos } from '@/utils/submissions';

/** The Photos step for a submission that already exists. */
export default function RetakePhotosScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { content, load } = useSubmission(id);

  if (content.status === 'error') return <ConnectionError onRetry={load} />;
  if (content.status === 'loading') {
    return (
      <FormScreen
        header={<SellHeader step={2} onBack={goHome} onClose={goHome} />}
        topSpacing={20}
      >
        <ActivityIndicator color={colors.text} accessibilityLabel="Loading your photos" />
      </FormScreen>
    );
  }
  if (!canReplacePhotos(content.submission)) return <Redirect href="/home" />;
  return (
    <SellProvider replacing={content.submission}>
      <PhotosStep />
    </SellProvider>
  );
}
