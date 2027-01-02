import { Redirect, router, usePreventRemove } from 'expo-router';
import { useRef, useState } from 'react';
import { Image, Linking, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { BottomSheet } from '@/components/BottomSheet';
import { Button } from '@/components/Button';
import { FieldMessage } from '@/components/FieldMessage';
import { FormScreen } from '@/components/FormScreen';
import { PhotoSlotTile } from '@/components/PhotoSlotTile';
import { ScreenTitle } from '@/components/ScreenTitle';
import { SellHeader } from '@/components/SellHeader';
import { getNextSlot, photoTypes, type PhotoSlot } from '@/sell/draft';
import { choosePhoto, takePhoto } from '@/sell/photos';
import { useSell } from '@/sell/SellProvider';
import { colors, radius, spacing } from '@/theme';
import type { PhotoType } from '@/types/submission';

const labels: Record<PhotoType, string> = {
  front: 'Front',
  back: 'Back',
  sides: 'Sides',
  damage: 'Damage',
};
const rows = [photoTypes.slice(0, 2), photoTypes.slice(2)];

type Source = 'camera' | 'gallery';

/** One sheet with changing content, because iOS cannot open one while another is closing. */
type Sheet =
  | { kind: 'source'; type: PhotoType }
  | { kind: 'denied'; type: PhotoType }
  | { kind: 'replace' };

/** Used for a new device and for retaking the photos of a submission. */
export function PhotosStep() {
  const { draft, updateDraft, close, canSubmit, submitLabel, submitting, uploadError, submit } =
    useSell();
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [picking, setPicking] = useState<{ type: PhotoType; source: Source } | null>(null);
  const isPicking = useRef(false);
  usePreventRemove(submitting);

  if (draft.category === null || draft.powersOn === null) return <Redirect href="/sell" />;

  const nextSlot = getNextSlot(draft);
  const busy = submitting || picking !== null;

  function setSlot(type: PhotoType, change: (slot: PhotoSlot) => PhotoSlot) {
    updateDraft((current) => ({
      ...current,
      photos: { ...current.photos, [type]: change(current.photos[type]) },
    }));
  }

  /** Any open sheet stays until the phone's camera or gallery closes, so both can show on iOS. */
  async function pick(type: PhotoType, source: Source) {
    if (isPicking.current) return;
    isPicking.current = true;
    setPicking({ type, source });
    const result = await (source === 'camera' ? takePhoto() : choosePhoto());
    isPicking.current = false;
    setPicking(null);
    setSheet(result.status === 'denied' ? { kind: 'denied', type } : null);
    if (result.status === 'ready') {
      setSlot(type, () => ({ image: { uri: result.uri } }));
      if (type === 'damage') updateDraft((current) => ({ ...current, noVisibleDamage: false }));
    } else if (result.status === 'rejected') {
      setSlot(type, (slot) => ({ ...slot, rejection: result.message }));
    }
  }

  function chooseNoVisibleDamage() {
    setSlot('damage', () => ({}));
    updateDraft((current) => ({ ...current, noVisibleDamage: true }));
    setSheet(null);
  }

  function closeSheet() {
    if (!isPicking.current) setSheet(null);
  }

  function renderSlot(type: PhotoType) {
    return (
      <PhotoSlotTile
        key={type}
        label={labels[type]}
        slot={draft.photos[type]}
        noVisibleDamage={type === 'damage' && draft.noVisibleDamage}
        onNoVisibleDamage={type === 'damage' ? chooseNoVisibleDamage : undefined}
        loading={picking?.type === type}
        disabled={busy}
        onPress={() => setSheet({ kind: 'source', type })}
      />
    );
  }

  return (
    <>
      <FormScreen
        header={
          <SellHeader step={2} onBack={() => router.back()} onClose={close} />
        }
        topSpacing={20}
        gap={20}
        footer={
          <>
            {uploadError ? (
              <View style={styles.uploadError}>
                <FieldMessage tone="error" text={uploadError} />
              </View>
            ) : null}
            {nextSlot ? (
              <Button
                label={`${draft.photos[nextSlot].blurry ? 'Retake' : 'Take'} ${nextSlot} photo`}
                onPress={() => pick(nextSlot, 'camera')}
                disabled={busy}
              />
            ) : (
              <Button
                label={uploadError ? 'Try again' : submitLabel}
                onPress={submit}
                loading={submitting}
                disabled={picking !== null || !canSubmit}
              />
            )}
            <Button
              label="Upload from gallery"
              icon="gallery"
              variant="text"
              onPress={() => (nextSlot ? pick(nextSlot, 'gallery') : setSheet({ kind: 'replace' }))}
              disabled={busy}
            />
          </>
        }
      >
        <ScreenTitle title="Add four photos" />
        <FramingExample />
        <View style={styles.grid}>
          {rows.map((row) => (
            <View key={row[0]} style={styles.row}>
              {row.map(renderSlot)}
            </View>
          ))}
        </View>
      </FormScreen>
      <PhotoSheet
        sheet={sheet}
        loadingSource={picking?.source}
        onClose={closeSheet}
        onPick={pick}
        onNoVisibleDamage={draft.noVisibleDamage ? undefined : chooseNoVisibleDamage}
      />
    </>
  );
}

function FramingExample() {
  return (
    <View style={styles.example}>
      <View style={styles.exampleFrame}>
        <Image
          source={require('../../assets/images/photo-example.jpg')}
          accessibilityLabel="Example photo: the whole phone centred in the frame on a plain surface"
          style={styles.exampleImage}
        />
        <View style={[styles.corner, styles.topLeft]} />
        <View style={[styles.corner, styles.topRight]} />
        <View style={[styles.corner, styles.bottomLeft]} />
        <View style={[styles.corner, styles.bottomRight]} />
      </View>
      <View style={styles.exampleText}>
        <AppText variant="section" weight="semibold" accessibilityRole="header">
          Good framing
        </AppText>
        <AppText variant="caption" color="textSecondary">
          Whole device in the frame, plain surface, daylight and no glare.
        </AppText>
      </View>
    </View>
  );
}

type PhotoSheetProps = {
  sheet: Sheet | null;
  loadingSource?: Source;
  onClose: () => void;
  onPick: (type: PhotoType, source: Source) => void;
  onNoVisibleDamage?: () => void;
};

function PhotoSheet({
  sheet,
  loadingSource,
  onClose,
  onPick,
  onNoVisibleDamage,
}: PhotoSheetProps) {
  const busy = loadingSource !== undefined;
  const galleryButton = (type: PhotoType) => (
    <Button
      label="Choose from gallery"
      icon="gallery"
      variant="text"
      onPress={() => onPick(type, 'gallery')}
      loading={loadingSource === 'gallery'}
      disabled={busy}
    />
  );

  if (sheet?.kind === 'denied') {
    return (
      <BottomSheet
        visible
        title="Allow camera access"
        onClose={onClose}
        closeLabel="Close"
        actions={
          <>
            <Button
              label="Open settings"
              onPress={() => {
                onClose();
                Linking.openSettings();
              }}
              disabled={busy}
            />
            {galleryButton(sheet.type)}
          </>
        }
      >
        <AppText color="textSecondary">
          EcoValyze needs the camera to take photos of your device. Turn it on in settings, or
          choose photos from your gallery.
        </AppText>
      </BottomSheet>
    );
  }
  if (sheet?.kind === 'replace') {
    return (
      <BottomSheet
        visible
        title="Which photo?"
        onClose={onClose}
        closeLabel="Close"
        actions={photoTypes.map((type) => (
          <Button
            key={type}
            label={labels[type]}
            accessibilityLabel={`Replace ${type} photo`}
            variant="outline"
            onPress={() => onPick(type, 'gallery')}
            disabled={busy}
          />
        ))}
      >
        <AppText color="textSecondary">Choose the photo you want to replace.</AppText>
      </BottomSheet>
    );
  }
  return (
    <BottomSheet
      visible={sheet !== null}
      title={sheet ? `${labels[sheet.type]} photo` : ''}
      onClose={onClose}
      closeLabel="Close"
      actions={
        sheet ? (
          <>
            <Button
              label="Take photo"
              onPress={() => onPick(sheet.type, 'camera')}
              loading={loadingSource === 'camera'}
              disabled={busy}
            />
            {galleryButton(sheet.type)}
            {sheet.type === 'damage' && onNoVisibleDamage ? (
              <Button
                label="No visible damage"
                variant="text"
                onPress={onNoVisibleDamage}
                disabled={busy}
              />
            ) : null}
          </>
        ) : null
      }
    />
  );
}

const styles = StyleSheet.create({
  uploadError: { paddingBottom: spacing.s },
  grid: { gap: spacing.s },
  row: { flexDirection: 'row', gap: spacing.m },
  example: { flexDirection: 'row', alignItems: 'center', gap: spacing.l },
  exampleFrame: { width: 120, height: 92, borderRadius: radius.photo, overflow: 'hidden' },
  exampleImage: { width: '100%', height: '100%' },
  exampleText: { flex: 1, gap: spacing.xxs },
  corner: { position: 'absolute', width: 12, height: 12, borderColor: colors.background },
  topLeft: { left: 8, top: 12, borderLeftWidth: 2, borderTopWidth: 2 },
  topRight: { right: 8, top: 12, borderRightWidth: 2, borderTopWidth: 2 },
  bottomLeft: { left: 8, bottom: 12, borderLeftWidth: 2, borderBottomWidth: 2 },
  bottomRight: { right: 8, bottom: 12, borderRightWidth: 2, borderBottomWidth: 2 },
});
