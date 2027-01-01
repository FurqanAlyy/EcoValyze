import { StyleSheet, View } from 'react-native';

import { spacing } from '@/theme';

import { ProgressSteps } from './ProgressSteps';
import { ScreenHeader } from './ScreenHeader';

const stepCount = 5;

type SellHeaderProps = { step: number; onBack: () => void; onClose: () => void };

export function SellHeader({ step, onBack, onClose }: SellHeaderProps) {
  return (
    <View>
      <ScreenHeader onBack={onBack} stepText={`Step ${step} of ${stepCount}`} onClose={onClose} />
      <View style={styles.progress}>
        <ProgressSteps total={stepCount} completed={step} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({ progress: { paddingHorizontal: spacing.screen } });
