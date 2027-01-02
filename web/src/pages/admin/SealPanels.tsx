import { useState } from 'react';
import { flushSync } from 'react-dom';

import { openSeal, sealLot } from '@/api/lots';
import { Button } from '@/components/Button';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { DetailList } from '@/components/DetailList';
import { FileField } from '@/components/FileField';
import { Notice } from '@/components/Notice';
import { SidePanel } from '@/components/SidePanel';
import { TextAreaField } from '@/components/TextAreaField';
import { TextField } from '@/components/TextField';
import { TextButton } from '@/components/TextLink';
import { useForm } from '@/hooks/useForm';
import { useRequest } from '@/hooks/useRequest';
import { useUploads } from '@/hooks/useUploads';
import type { LotRecord, LotSeal, SealInput } from '@/types/lot';
import { categoryLabels } from '@/utils/categories';
import { describeHandled, messages } from '@/utils/messages';
import { formatMoment } from '@/utils/moments';
import { normalizeReference } from '@/utils/transferReference';
import { formatDeviceWeight, formatLotWeight, parseKilograms } from '@/utils/weights';

import styles from './LotPage.module.css';
import { countDevices } from './lotTexts';

type PanelProps = {
  lot: LotRecord;
  onClose: () => void;
  onDone: (text: string) => void;
  /** Nothing was done, because the lot changed. */
  onRefused: (text: string) => void;
};

/** The API has the same limit. */
const maxPhotos = 4;

type SealPanelProps = Omit<PanelProps, 'lot'> & {
  lot: Pick<
    LotRecord,
    'lot' | 'version' | 'deviceCount' | 'category' | 'maxDifferencePercent' | 'weightGrams'
  >;
  /** Another way to send it, such as for a sold lot with a broken seal. */
  send?: (input: SealInput) => ReturnType<typeof sealLot>;
  /** What is possible after it. */
  next?: string;
};

export function SealPanel({
  lot,
  onClose,
  onDone,
  onRefused,
  send = (input) => sealLot(lot.lot, input),
  next = 'You can auction it now.',
}: SealPanelProps) {
  const { version, deviceCount, category, maxDifferencePercent } = lot;
  const expected = lot.weightGrams;
  const getDifference = (text: string) => {
    const grams = parseKilograms(text);
    return grams === undefined ? undefined : grams - expected;
  };
  const isLarge = (text: string) =>
    Math.abs(getDifference(text) ?? 0) * 100 > expected * maxDifferencePercent;

  /** One field for each photo. There is one more than was added. */
  const [photoIds, setPhotoIds] = useState(['1']);
  const uploads = useUploads<string>('photo');
  const [isConfirming, setIsConfirming] = useState(false);
  /** The warning waits until the whole weight was typed. */
  const [checkedWeight, setCheckedWeight] = useState('');
  const [error, setError] = useState<string>();
  const sealing = useRequest();
  const { values, field, submit, setFieldErrors } = useForm({
    initialValues: { weight: '', note: '', sealNumber: '', photo: '' },
    validate: ({ weight, note, sealNumber, photo }) => ({
      weight: parseKilograms(weight)
        ? undefined
        : weight.trim()
          ? 'Enter kilograms, such as 9.9.'
          : 'Enter the weight that you measured.',
      note: isLarge(weight) && !note.trim() ? 'Explain the difference in weight.' : undefined,
      sealNumber: normalizeReference(sealNumber) ? undefined : 'Enter the number on the seal.',
      photo: photo ? undefined : 'Add at least one photo of the sealed lot.',
    }),
  });
  const { ref: weightRef, ...weight } = field('weight');
  const { ref: noteRef, ...note } = field('note');
  const { ref: sealRef, ...sealNumber } = field('sealNumber');
  const { ref: photoRef, error: photoError, onChange: setPhoto } = field('photo');
  const number = values.sealNumber.trim().toUpperCase();
  const grams = parseKilograms(values.weight) ?? 0;
  const difference = getDifference(values.weight) ?? 0;
  const warns = checkedWeight === values.weight && isLarge(values.weight);

  function ask() {
    setError(undefined);
    // First, so the note is on the page when it needs the focus.
    flushSync(() => setCheckedWeight(values.weight));
    void submit(
      () => Promise.resolve(),
      () => setIsConfirming(true),
    );
  }
  function seal() {
    setError(undefined);
    const uploadIds = photoIds.flatMap((id) => {
      const state = uploads.get(id);
      return state.status === 'uploaded' ? [state.uploadId] : [];
    });
    void sealing.run(
      () =>
        send({
          version,
          weightGrams: grams,
          sealNumber: number,
          uploadIds,
          note: isLarge(values.weight) ? values.note : undefined,
        }),
      (answer) => {
        if (answer.ok) return onDone(`${lot.lot} is sealed with ${number}. ${next}`);
        if (answer.error === 'network') return setError(messages.noConnection);
        // First the dialog closes, so the field can get the focus.
        flushSync(() => setIsConfirming(false));
        if (answer.error === 'sealUsed') {
          return setFieldErrors({
            sealNumber: `${number} was already used for ${answer.lot}. Use a new seal.`,
          });
        }
        onRefused(answer.error === 'handled' ? describeHandled(answer.by) : messages.lotChanged);
      },
    );
  }

  return (
    <SidePanel
      recordId={`seal-${lot.lot}`}
      title="Weigh and seal"
      subtitle={`${lot.lot}, ${countDevices(deviceCount)}`}
      alwaysCovers
      onClose={onClose}
      footer={<Button onClick={ask}>Seal lot</Button>}
    >
      <DetailList
        items={[
          { label: 'Category', value: categoryLabels[category] },
          { label: 'Devices', value: deviceCount },
          { label: 'Weight of the devices', value: formatLotWeight(expected), strong: true },
        ]}
      />
      <form
        noValidate
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          ask();
        }}
      >
        <TextField
          {...weight}
          ref={weightRef}
          label="Measured weight in kg"
          hint="Without the carton and the pallet"
          inputMode="decimal"
          autoComplete="off"
          onBlur={() => setCheckedWeight(values.weight)}
        />
        {warns || (isLarge(values.weight) && values.note) ? (
          <>
            <Notice tone="warning" title="The weight differs.">
              This is {formatDeviceWeight(Math.abs(difference))}{' '}
              {difference > 0 ? 'more' : 'less'} than the devices together, which is over{' '}
              {maxDifferencePercent}%. Weigh it again and check that no device is missing.
            </Notice>
            <TextAreaField
              {...note}
              ref={noteRef}
              label="Why the weight differs"
              rows={3}
            />
          </>
        ) : null}
        <TextField
          {...sealNumber}
          ref={sealRef}
          label="Seal number"
          placeholder="S-0000"
          autoComplete="off"
        />
        {photoIds.map((id, index) => (
          <FileField
            key={id}
            ref={index === 0 ? photoRef : undefined}
            label={index === 0 ? 'Photo of the sealed lot' : `Photo ${index + 1}`}
            kind="photo"
            state={uploads.get(id)}
            error={index === 0 ? photoError : undefined}
            onChoose={(file) => {
              void uploads.choose(id, file).then((uploadId) => {
                if (uploadId) setPhoto(uploadId);
              });
            }}
            onCancel={() => uploads.cancel(id)}
          />
        ))}
        {values.photo &&
        photoIds.length < maxPhotos &&
        photoIds.every((id) => uploads.get(id).status === 'uploaded') ? (
          <div>
            <TextButton onClick={() => setPhotoIds([...photoIds, String(photoIds.length + 1)])}>
              Add another photo
            </TextButton>
          </div>
        ) : null}
      </form>
      {isConfirming ? (
        <ConfirmDialog
          title="Seal this lot?"
          text="After this, devices cannot be added or removed."
          details={[
            { label: 'Lot', value: lot.lot },
            { label: 'Devices', value: deviceCount },
            { label: 'Measured weight', value: formatLotWeight(grams), strong: true },
            { label: 'Seal', value: number },
          ]}
          confirmLabel="Seal lot"
          loading={sealing.loading}
          error={error}
          onClose={() => setIsConfirming(false)}
          onConfirm={seal}
        />
      ) : null}
    </SidePanel>
  );
}

/** The API has the same rule. */
const shortestReason = 10;

export function OpenSealPanel({ lot, seal, onClose, onDone, onRefused }: PanelProps & { seal: LotSeal }) {
  const [isConfirming, setIsConfirming] = useState(false);
  const [error, setError] = useState<string>();
  const opening = useRequest();
  const { values, field, submit } = useForm({
    initialValues: { reason: '' },
    validate: ({ reason }) => ({
      reason:
        reason.trim().length >= shortestReason
          ? undefined
          : reason.trim()
            ? `Write at least ${shortestReason} characters.`
            : 'Write why you open the seal.',
    }),
  });
  const { ref, ...reason } = field('reason');

  function ask() {
    setError(undefined);
    void submit(
      () => Promise.resolve(),
      () => setIsConfirming(true),
    );
  }
  function open() {
    setError(undefined);
    void opening.run(
      () => openSeal(lot.lot, { version: lot.version, reason: values.reason }),
      (answer) => {
        if (answer.ok) {
          return onDone(`Seal ${seal.number} is open. Weigh and seal ${lot.lot} again to sell it.`);
        }
        if (answer.error === 'network') return setError(messages.noConnection);
        onRefused(answer.error === 'handled' ? describeHandled(answer.by) : messages.lotChanged);
      },
    );
  }
  return (
    <SidePanel
      recordId={`open-${lot.lot}`}
      title="Open seal"
      subtitle={`${lot.lot}, ${seal.number}`}
      alwaysCovers
      onClose={onClose}
      footer={<Button onClick={ask}>Open seal</Button>}
    >
      <DetailList
        items={[
          { label: 'Sealed by', value: seal.by },
          { label: 'Sealed', value: formatMoment(seal.at) },
          { label: 'Measured weight', value: formatLotWeight(seal.weightGrams) },
        ]}
      />
      <p>
        The lot must then be weighed and sealed again with a new seal. {seal.number} cannot be used
        again.
      </p>
      <TextAreaField {...reason} ref={ref} label="Reason" />
      {isConfirming ? (
        <ConfirmDialog
          title="Open this seal?"
          text="The lot cannot be auctioned until it is sealed again."
          details={[
            { label: 'Lot', value: lot.lot },
            { label: 'Seal', value: seal.number },
            { label: 'Reason', value: values.reason.trim() },
          ]}
          confirmLabel="Open seal"
          loading={opening.loading}
          error={error}
          onClose={() => setIsConfirming(false)}
          onConfirm={open}
        />
      ) : null}
    </SidePanel>
  );
}
