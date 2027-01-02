import { StyleSheet, View } from 'react-native';

import { colors, spacing, type ControlSize } from '@/theme';

import { AppText } from './AppText';
import { Icon } from './Icon';

export type TimelineState = 'done' | 'current' | 'upcoming';

export type TimelineItem = {
  title: string;
  caption?: string;
  state: TimelineState;
};

type TimelineProps = {
  items: readonly TimelineItem[];
  size?: ControlSize;
  /** One line per step with the caption on the right, for finished submissions. */
  compact?: boolean;
};

const stateLabels: Record<TimelineState, string> = {
  done: 'done',
  current: 'current step',
  upcoming: 'not started',
};

export function Timeline({ items, size = 'consumer', compact = false }: TimelineProps) {
  const isAgent = size === 'agent';
  return (
    <View>
      {items.map((item, index) => {
        const isLast = index === items.length - 1;
        return (
          <View
            // A device with a second pickup has the same title twice.
            key={`${index} ${item.title}`}
            accessible
            accessibilityLabel={[item.title, stateLabels[item.state], item.caption]
              .filter(Boolean)
              .join(', ')}
            style={[styles.item, { minHeight: getMinHeight(isLast, isAgent, compact) }]}
          >
            <View style={[styles.rail, isAgent && styles.railAgent]}>
              <TimelineMarker state={item.state} isAgent={isAgent} />
              {isLast ? null : (
                <View
                  style={[
                    styles.line,
                    {
                      width: isAgent ? 2 : 1.5,
                      backgroundColor: item.state === 'done' ? colors.text : colors.border,
                    },
                  ]}
                />
              )}
            </View>
            <View style={[compact ? styles.textCompact : styles.text, !isLast && styles.textGap]}>
              <AppText
                weight={isAgent || item.state === 'current' ? 'semibold' : 'regular'}
                color={item.state === 'upcoming' ? 'textSecondary' : 'text'}
                style={compact && styles.shrink}
              >
                {item.title}
              </AppText>
              {item.caption ? (
                <AppText
                  variant={isAgent ? 'body' : 'caption'}
                  color={isAgent ? 'text' : 'textSecondary'}
                  tabular
                  style={compact && styles.captionCompact}
                >
                  {item.caption}
                </AppText>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

function getMinHeight(isLast: boolean, isAgent: boolean, compact: boolean): number {
  if (compact) return isLast ? 26 : 40;
  if (isAgent) return isLast ? 48 : 72;
  return isLast ? 44 : 62;
}

type TimelineMarkerProps = { state: TimelineState; isAgent?: boolean };

export function TimelineMarker({ state, isAgent = false }: TimelineMarkerProps) {
  const diameter = isAgent ? 24 : 20;
  const shape = { width: diameter, height: diameter, borderRadius: diameter / 2 };
  if (state === 'done') {
    return (
      <View style={[shape, styles.markerDone]}>
        <Icon name="check" size={isAgent ? 16 : 14} color="onPrimary" />
      </View>
    );
  }
  return (
    <View
      style={[
        shape,
        state === 'current'
          ? { borderWidth: isAgent ? 7 : 6, borderColor: colors.accent }
          : styles.markerUpcoming,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  item: { flexDirection: 'row', gap: 14 },
  rail: { width: 20, paddingTop: 2, alignItems: 'center' },
  railAgent: { width: 24, paddingTop: 0 },
  line: { flex: 1, marginVertical: spacing.xs },
  markerDone: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.text,
  },
  markerUpcoming: { borderWidth: 1.5, borderColor: colors.stepUpcoming },
  text: { flex: 1 },
  // Only shows with larger text. At normal size the minimum height is taller.
  textGap: { paddingBottom: spacing.s },
  textCompact: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.m,
  },
  shrink: { flexShrink: 1 },
  captionCompact: { lineHeight: 24 },
});
