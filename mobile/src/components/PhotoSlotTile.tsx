import { ActivityIndicator, Image, Pressable, StyleSheet, View } from 'react-native';

import type { PhotoSlot } from '@/sell/draft';
import { colors, minTouchTarget, pressedOpacity, radius, spacing } from '@/theme';

import { AppText } from './AppText';
import { FieldMessage } from './FieldMessage';
import { Icon } from './Icon';

type PhotoSlotTileProps = {
  /** Such as "Front". */
  label: string;
  slot: PhotoSlot;
  /** Only the Damage slot has this option. */
  noVisibleDamage?: boolean;
  onNoVisibleDamage?: () => void;
  loading: boolean;
  disabled: boolean;
  onPress: () => void;
};

export function PhotoSlotTile({
  label,
  slot,
  noVisibleDamage = false,
  onNoVisibleDamage,
  loading,
  disabled,
  onPress,
}: PhotoSlotTileProps) {
  const { image, blurry = false, rejection } = slot;
  const name = label.toLowerCase();
  const isEmpty = image === undefined && !noVisibleDamage;
  const isEmptyDamage = isEmpty && onNoVisibleDamage !== undefined;
  const message = getMessage(slot);
  const linkLabel = noVisibleDamage ? 'Add photo' : 'Retake';
  const showLink = noVisibleDamage || (image !== undefined && !blurry);
  const accessibilityLabel = noVisibleDamage
    ? 'No visible damage. Add damage photo'
    : isEmpty
      ? `Add ${name} photo`
      : `Change ${name} photo`;

  return (
    <View style={styles.slot}>
      <Pressable
        onPress={onPress}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ disabled, busy: loading }}
        style={({ pressed }) => [
          styles.tile,
          (blurry || (rejection !== undefined && isEmpty)) && styles.tileError,
          pressed && styles.pressed,
        ]}
      >
        {image !== undefined ? (
          <Image testID={`${name}-photo`} source={image} style={styles.image} />
        ) : noVisibleDamage ? (
          <>
            <Icon name="check" color="success" />
            <AppText variant="caption" style={styles.tileText}>
              No visible damage
            </AppText>
          </>
        ) : loading ? null : (
          <Icon name="camera" color="textSecondary" />
        )}
        {loading ? (
          <View style={[styles.spinner, image !== undefined && styles.spinnerOnPhoto]}>
            <ActivityIndicator color={colors.text} />
          </View>
        ) : null}
      </Pressable>
      {showLink ? (
        <View style={styles.labelRow}>
          <AppText>{label}</AppText>
          <SmallLink
            label={linkLabel}
            accessibilityLabel={`${linkLabel === 'Retake' ? 'Retake' : 'Add'} ${name} photo`}
            onPress={onPress}
            disabled={disabled}
          />
        </View>
      ) : (
        <AppText style={[styles.label, !message && !isEmptyDamage && styles.labelAlone]}>{label}</AppText>
      )}
      {message ? <FieldMessage text={message} tone="error" /> : null}
      {isEmptyDamage ? (
        <View style={styles.noDamage}>
          <SmallLink
            label="No visible damage"
            accessibilityLabel="No visible damage"
            onPress={onNoVisibleDamage}
            disabled={disabled}
          />
        </View>
      ) : null}
    </View>
  );
}

function getMessage({ image, blurry, rejection }: PhotoSlot): string | undefined {
  if (rejection === undefined) {
    return blurry ? 'Too blurry. Hold still and tap to focus.' : undefined;
  }
  return image !== undefined && !blurry ? `${rejection} Your earlier photo is kept.` : rejection;
}

type SmallLinkProps = {
  label: string;
  accessibilityLabel: string;
  onPress: () => void;
  disabled: boolean;
};

function SmallLink({ label, accessibilityLabel, onPress, disabled }: SmallLinkProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [styles.link, pressed && styles.pressed]}
    >
      <AppText variant="caption" color="textSecondary" style={styles.linkText}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  slot: { flex: 1, minWidth: 0 },
  tile: {
    minHeight: 112,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    borderRadius: radius.photo,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  tileError: { borderWidth: 2, borderColor: colors.error },
  tileText: { paddingHorizontal: spacing.s, textAlign: 'center' },
  image: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  spinner: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  spinnerOnPhoto: { backgroundColor: colors.photoOverlay },
  labelRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: { paddingTop: 10 },
  // The same height as a label with a link, so the photos below do not move.
  labelAlone: { paddingBottom: 10 },
  link: {
    minHeight: minTouchTarget,
    minWidth: minTouchTarget,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  linkText: { textDecorationLine: 'underline' },
  noDamage: { alignSelf: 'flex-start' },
  pressed: { opacity: pressedOpacity },
});
