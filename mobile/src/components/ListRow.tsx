import { Children, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  View,
  type ImageSourcePropType,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import {
  colors,
  controlSizes,
  minTouchTarget,
  pressedOpacity,
  radius,
  spacing,
  type ControlSize,
} from '@/theme';
import { formatPkr } from '@/utils/formatPkr';

import { AppText } from './AppText';
import { Icon } from './Icon';

type RowGroupProps = {
  children: ReactNode;
  borderTop?: boolean;
  borderBottom?: boolean;
};

/** Stacks rows with a divider between each one. */
export function RowGroup({ children, borderTop = false, borderBottom = false }: RowGroupProps) {
  return (
    <View style={[borderTop && styles.dividerTop, borderBottom && styles.dividerBottom]}>
      {Children.toArray(children).map((child, index) => (
        <View key={index} style={index > 0 && styles.dividerTop}>
          {child}
        </View>
      ))}
    </View>
  );
}

type ValueRowProps = { label: string; value: string; size?: ControlSize };

export function ValueRow({ label, value, size = 'consumer' }: ValueRowProps) {
  const isAgent = size === 'agent';
  return (
    <View accessible style={[styles.valueRow, isAgent && styles.valueRowAgent]}>
      <AppText color={isAgent ? 'text' : 'textSecondary'} style={styles.shrink}>
        {label}
      </AppText>
      <AppText weight={isAgent ? 'semibold' : 'regular'} tabular style={styles.value}>
        {value}
      </AppText>
    </View>
  );
}

type NavigationRowProps = {
  title: string;
  caption?: string;
  onPress: () => void;
  size?: ControlSize;
  minHeight?: 64;
  /** Shows a spinner in place of the arrow and blocks presses. */
  loading?: boolean;
};

export function NavigationRow({
  title,
  caption,
  onPress,
  size = 'consumer',
  minHeight,
  loading = false,
}: NavigationRowProps) {
  const isAgent = size === 'agent';
  return (
    <PressableRow
      onPress={onPress}
      loading={loading}
      style={[styles.navigation, isAgent && styles.navigationAgent, minHeight && { minHeight }]}
    >
      <View style={styles.main}>
        <AppText variant={isAgent ? 'section' : 'body'} weight={isAgent ? 'semibold' : 'regular'}>
          {title}
        </AppText>
        {caption ? (
          <AppText
            variant={isAgent ? 'body' : 'caption'}
            color={isAgent ? 'text' : 'textSecondary'}
            tabular
          >
            {caption}
          </AppText>
        ) : null}
      </View>
      {loading ? (
        <ActivityIndicator color={colors.text} />
      ) : (
        <Icon
          name="chevronRight"
          size={controlSizes[size].icon}
          color={isAgent ? 'text' : 'textSecondary'}
        />
      )}
    </PressableRow>
  );
}

type DeviceRowProps = {
  image?: ImageSourcePropType;
  name: string;
  /** Text, with nested text for a coloured status. */
  caption: ReactNode;
  amount?: number;
  /** A status label shown under the amount. */
  status?: ReactNode;
  imageSize?: 44 | 56;
  onPress: () => void;
};

export function DeviceRow({
  image,
  name,
  caption,
  amount,
  status,
  imageSize = 56,
  onPress,
}: DeviceRowProps) {
  return (
    <PressableRow onPress={onPress} style={styles.device}>
      <Image
        source={image}
        accessible={false}
        style={[styles.image, { width: imageSize, height: imageSize }]}
      />
      <View style={styles.main}>
        <AppText numberOfLines={1}>{name}</AppText>
        <AppText variant="caption" color="textSecondary">
          {caption}
        </AppText>
      </View>
      <View style={styles.trailing}>
        {amount === undefined ? null : <AppText tabular>{formatPkr(amount)}</AppText>}
        {status}
      </View>
    </PressableRow>
  );
}

type NumberedRowProps = {
  /** Null shows a dash, for a stop that is no longer in the order. */
  number: number | null;
  title: string;
  caption: string;
  detail: string;
  /** A status label shown under the detail. */
  status: ReactNode;
  /** Greys out the text, for stops already collected. */
  muted?: boolean;
  onPress: () => void;
};

export function NumberedRow({
  number,
  title,
  caption,
  detail,
  status,
  muted = false,
  onPress,
}: NumberedRowProps) {
  const color = muted ? 'textSecondary' : 'text';
  return (
    <PressableRow onPress={onPress} style={styles.numbered}>
      <AppText variant="title" weight="semibold" color={color} tabular style={styles.number}>
        {number ?? '–'}
      </AppText>
      <View style={styles.main}>
        <AppText variant="section" weight="semibold" color={color}>
          {title}
        </AppText>
        <AppText color={color}>{caption}</AppText>
      </View>
      <View style={styles.trailing}>
        <AppText color={color} tabular>
          {detail}
        </AppText>
        {status}
      </View>
    </PressableRow>
  );
}

type SelectRowProps = {
  label: string;
  selected: boolean;
  onPress: () => void;
  minHeight?: 44 | 52;
};

export function SelectRow({
  label,
  selected,
  onPress,
  minHeight = minTouchTarget,
}: SelectRowProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      style={({ pressed }) => [styles.row, { minHeight }, pressed && styles.pressed]}
    >
      <AppText weight={selected ? 'semibold' : 'regular'} style={styles.main}>
        {label}
      </AppText>
      {selected ? <Icon name="check" size={20} /> : null}
    </Pressable>
  );
}

type PressableRowProps = {
  onPress: () => void;
  style: StyleProp<ViewStyle>;
  children: ReactNode;
  loading?: boolean;
};

function PressableRow({ onPress, style, children, loading = false }: PressableRowProps) {
  return (
    <Pressable
      // Async handlers report through `loading`, so their promise is not passed on.
      onPress={() => {
        onPress();
      }}
      disabled={loading}
      accessibilityRole="button"
      accessibilityState={{ disabled: loading, busy: loading }}
      style={({ pressed }) => [styles.row, style, pressed && styles.pressed]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  dividerTop: { borderTopWidth: 1, borderTopColor: colors.border },
  dividerBottom: { borderBottomWidth: 1, borderBottomColor: colors.border },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.m },
  pressed: { opacity: pressedOpacity },
  main: { flex: 1, minWidth: 0 },
  trailing: { flexShrink: 0, maxWidth: '50%', alignItems: 'flex-end' },
  shrink: { flexShrink: 1 },
  valueRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.l,
    paddingVertical: 8,
  },
  valueRowAgent: { paddingVertical: 7 },
  value: { flexShrink: 1, textAlign: 'right' },
  navigation: { minHeight: 60, paddingVertical: 8 },
  navigationAgent: { minHeight: 72 },
  device: { paddingVertical: 10 },
  image: { borderRadius: radius.control, backgroundColor: colors.surface },
  numbered: { minHeight: 72, paddingVertical: 11 },
  number: { minWidth: 28 },
});
