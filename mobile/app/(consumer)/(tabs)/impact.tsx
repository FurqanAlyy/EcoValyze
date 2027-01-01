import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { getImpact } from '@/api/impact';
import { AppText } from '@/components/AppText';
import { BottomSheet } from '@/components/BottomSheet';
import { Button } from '@/components/Button';
import { CenteredMessage } from '@/components/CenteredMessage';
import { ConnectionError } from '@/components/ConnectionError';
import { FieldMessage } from '@/components/FieldMessage';
import { RowGroup, ValueRow } from '@/components/ListRow';
import { ScreenTitle } from '@/components/ScreenTitle';
import { TabScreen } from '@/components/TabScreen';
import { useScreenData } from '@/hooks/useScreenData';
import { colors, spacing } from '@/theme';
import type { ImpactReport } from '@/types/impact';
import { formatAmount } from '@/utils/formatPkr';
import { messages } from '@/utils/messages';

export default function ImpactScreen() {
  const { content, load } = useScreenData(getImpact);

  if (content.status === 'error') return <ConnectionError onRetry={load} aboveTabBar />;
  if (content.status === 'loading') {
    return (
      <TabScreen>
        <ScreenTitle title="Impact" />
        <ActivityIndicator color={colors.text} accessibilityLabel="Loading your impact" />
      </TabScreen>
    );
  }
  const report = content.data;
  const message = content.refreshFailed ? (
    <FieldMessage tone="error" text={messages.noConnection} />
  ) : null;
  if (report.deviceCount === 0) {
    return (
      <TabScreen>
        <ScreenTitle title="Impact" />
        {message}
        <CenteredMessage
          title="No impact yet"
          text="Your estimates will appear here after a device is paid."
        />
      </TabScreen>
    );
  }
  return (
    <TabScreen>
      <ScreenTitle
        title="Impact"
        description={`From the ${report.deviceCount === 1 ? '1 device' : `${report.deviceCount} devices`} you have sold. All figures are estimates.`}
      />
      {message}
      <Report report={report} />
    </TabScreen>
  );
}

function Report({ report }: { report: ImpactReport }) {
  const [explaining, setExplaining] = useState(false);
  const largest = Math.max(...report.devices.map(({ co2Kg }) => co2Kg), 1);
  return (
    <>
      <View accessible>
        <AppText color="textSecondary">CO2 saved, estimate</AppText>
        <AppText variant="price" weight="semibold" tabular>
          About {formatAmount(report.co2Kg)} kg
        </AppText>
      </View>
      <View style={styles.devices}>
        <AppText variant="section" weight="semibold" accessibilityRole="header">
          Estimated CO2 saved by device
        </AppText>
        {report.devices.map(({ submissionId, name, co2Kg }) => (
          <View key={submissionId} accessible style={styles.device}>
            <View style={styles.row}>
              <AppText style={styles.shrink}>{name}</AppText>
              <AppText tabular>{co2Kg} kg</AppText>
            </View>
            <View style={[styles.bar, { width: `${(co2Kg / largest) * 100}%` }]} />
          </View>
        ))}
      </View>
      <RowGroup borderTop borderBottom>
        <EstimateRow
          label="Water conserved"
          value={`About ${formatAmount(report.waterLitres)} litres`}
        />
        <EstimateRow
          label="Hazardous material diverted"
          value={`About ${report.hazardousKg} kg`}
        />
      </RowGroup>
      <View style={styles.explain}>
        <Button
          label="How we calculate this"
          variant="accentLink"
          onPress={() => setExplaining(true)}
        />
      </View>
      {explaining ? <Explanation report={report} onClose={() => setExplaining(false)} /> : null}
    </>
  );
}

function EstimateRow({ label, value }: { label: string; value: string }) {
  return (
    <View accessible style={[styles.row, styles.estimate]}>
      <View style={styles.shrink}>
        <AppText>{label}</AppText>
        <AppText variant="caption" color="textSecondary">
          Estimate
        </AppText>
      </View>
      <AppText variant="section" weight="semibold" tabular style={styles.value}>
        {value}
      </AppText>
    </View>
  );
}

/** The factors and where they come from are sent by the server. */
function Explanation({ report, onClose }: { report: ImpactReport; onClose: () => void }) {
  return (
    <BottomSheet
      visible
      title="How we calculate this"
      onClose={onClose}
      actions={<Button label="Close" onPress={onClose} />}
    >
      <AppText>
        We take the type and weight of each device you sold and multiply it by average figures for
        reusing or recycling that type of device.
      </AppText>
      <AppText>
        These are averages, not measurements of your own device. The real figures may be higher or
        lower.
      </AppText>
      <AppText color="textSecondary">
        Only paid submissions count. Declined and active ones are left out.
      </AppText>
      <View>
        <AppText variant="section" weight="semibold" accessibilityRole="header">
          Figures used
        </AppText>
        <RowGroup>
          {report.factors.map(({ label, value, unit, source }) => (
            <View key={label} accessible style={styles.factor}>
              <AppText>{label}</AppText>
              <AppText tabular>
                {formatFactor(value)} {unit}
              </AppText>
              <AppText variant="caption" color="textSecondary">
                {source}
              </AppText>
            </View>
          ))}
        </RowGroup>
      </View>
      <View>
        <AppText variant="section" weight="semibold" accessibilityRole="header">
          Weights used, estimate
        </AppText>
        <RowGroup>
          {report.devices.map(({ submissionId, name, weightKg }) => (
            <ValueRow key={submissionId} label={name} value={`${weightKg} kg`} />
          ))}
        </RowGroup>
      </View>
    </BottomSheet>
  );
}

function formatFactor(value: number): string {
  return Number.isInteger(value) ? formatAmount(value) : String(value);
}

const styles = StyleSheet.create({
  devices: { gap: spacing.l },
  device: { gap: 6 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.m },
  shrink: { flexShrink: 1 },
  bar: {
    height: 8,
    borderTopRightRadius: 4,
    borderBottomRightRadius: 4,
    backgroundColor: colors.text,
  },
  estimate: { alignItems: 'center', paddingVertical: spacing.m },
  value: { flexShrink: 1, textAlign: 'right' },
  explain: { marginTop: -spacing.l },
  factor: { paddingVertical: spacing.s },
});
