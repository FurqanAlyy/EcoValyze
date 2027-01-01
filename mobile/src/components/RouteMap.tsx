import { Component, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';

import { colors, pressedOpacity, spacing } from '@/theme';
import type { AgentStop } from '@/types/agent';
import { placeStops } from '@/utils/routeMap';
import { stopStatuses } from '@/utils/agentStops';

import { AppText } from './AppText';

type RouteMapProps = {
  /** In route order. */
  stops: AgentStop[];
  selectedId?: string;
  onSelect: (id: string) => void;
  /** Shown in place of the map when it cannot be drawn. */
  fallback: ReactNode;
};

/**
 * Draws the stops where they are in relation to each other, without streets. It needs no API key
 * and works offline. A map from a library can replace it with the same props.
 */
export function RouteMap(props: RouteMapProps) {
  // New data gets a new chance to be drawn.
  const key = props.stops.map(({ id, location }) => `${id}${location?.latitude}`).join();
  return (
    <MapBoundary key={key} fallback={props.fallback}>
      <DrawnMap {...props} />
    </MapBoundary>
  );
}

type MapBoundaryProps = { fallback: ReactNode; children: ReactNode };

/** An error in the map must never stop the agent from working. */
class MapBoundary extends Component<MapBoundaryProps, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function DrawnMap({ stops, selectedId, onSelect, fallback }: RouteMapProps) {
  const window = useWindowDimensions();
  const [size, setSize] = useState({ width: window.width, height: 300 });
  const points = placeStops(stops, size);
  if (!points) return fallback;
  const route = points.filter(({ stop }) => stop.location);
  return (
    <View
      accessibilityLabel="Map of today’s route"
      onLayout={({ nativeEvent: { layout } }) =>
        setSize({ width: layout.width, height: layout.height })
      }
      style={styles.map}
    >
      <Svg width={size.width} height={size.height} style={StyleSheet.absoluteFill}>
        {route.slice(1).map((point, index) => {
          const from = route[index];
          return (
            <Line
              key={point.stop.id}
              x1={from.x}
              y1={from.y}
              x2={point.x}
              y2={point.y}
              stroke={from.stop.status === 'collected' ? colors.stepUpcoming : colors.text}
              strokeWidth={4}
              strokeLinecap="round"
            />
          );
        })}
        {points
          .filter(({ stop }) => !stop.location)
          .map(({ stop, x, y }) => (
            <Circle
              key={stop.id}
              cx={x}
              cy={y}
              r={26}
              fill={colors.background}
              fillOpacity={0.7}
              stroke={colors.warning}
              strokeWidth={2}
              strokeDasharray="5 5"
            />
          ))}
      </Svg>
      {points.map(({ stop, x, y }) => (
        <View key={stop.id} pointerEvents="none" style={[styles.label, { left: x - 60, top: y + 24 }]}>
          <AppText
            variant="caption"
            weight="semibold"
            numberOfLines={1}
            maxFontSizeMultiplier={1.2}
            // The marker says the same.
            accessibilityElementsHidden
            importantForAccessibility="no"
            style={styles.labelText}
          >
            {stop.area}
          </AppText>
        </View>
      ))}
      {points.map(({ stop, number, x, y }) => (
        <Marker
          key={stop.id}
          stop={stop}
          number={number}
          x={x}
          y={y}
          selected={stop.id === selectedId}
          onPress={() => onSelect(stop.id)}
        />
      ))}
    </View>
  );
}

type MarkerProps = {
  stop: AgentStop;
  number: number;
  x: number;
  y: number;
  selected: boolean;
  onPress: () => void;
};

function Marker({ stop, number, x, y, selected, onPress }: MarkerProps) {
  const large = stop.isNext || !stop.location;
  const touch = large ? 56 : 48;
  const isCollected = stop.status === 'collected';
  const face = !stop.location
    ? null
    : stop.isNext
      ? styles.next
      : isCollected
        ? styles.collected
        : styles.later;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Stop ${number}, ${stop.area}, ${stopStatuses[stop.status].label.toLowerCase()}`}
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        styles.marker,
        { width: touch, height: touch, left: x - touch / 2, top: y - touch / 2 },
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.face, face]}>
        <AppText
          variant="section"
          weight="semibold"
          color={!stop.location ? 'warning' : isCollected && !stop.isNext ? 'text' : 'onPrimary'}
          tabular
          maxFontSizeMultiplier={1.2}
        >
          {stop.location ? number : `${number}?`}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  map: { flex: 1, minHeight: 160, overflow: 'hidden', backgroundColor: colors.surface },
  label: { position: 'absolute', width: 120, alignItems: 'center' },
  labelText: {
    paddingHorizontal: spacing.xs,
    borderRadius: 4,
    backgroundColor: colors.surface,
  },
  marker: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: pressedOpacity },
  face: { alignItems: 'center', justifyContent: 'center' },
  next: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 3,
    borderColor: colors.background,
    backgroundColor: colors.accent,
  },
  later: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2,
    borderColor: colors.background,
    backgroundColor: colors.primary,
  },
  collected: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2,
    borderColor: colors.textSecondary,
    backgroundColor: colors.background,
  },
});
