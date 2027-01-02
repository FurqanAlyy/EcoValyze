import { useCallback, useEffect, useId, useRef, useState } from 'react';

import { findReceivable, receiveDevice } from '@/api/inventory';
import { Button } from '@/components/Button';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { DetailList } from '@/components/DetailList';
import { FileField } from '@/components/FileField';
import { Notice } from '@/components/Notice';
import { RadioGroup } from '@/components/RadioGroup';
import { SidePanel } from '@/components/SidePanel';
import { ErrorState, LoadingState } from '@/components/States';
import { TextAreaField } from '@/components/TextAreaField';
import { TextField } from '@/components/TextField';
import { useForm } from '@/hooks/useForm';
import { useLiveData } from '@/hooks/useLiveData';
import { useRequest } from '@/hooks/useRequest';
import { useUploads } from '@/hooks/useUploads';
import {
  deviceConditionLabels,
  deviceConditions,
  type DeviceCondition,
} from '@/types/auction';
import {
  erasureLabels,
  erasures,
  type Erasure,
  type ReceivableDevice,
  type ReceiveRefusal,
} from '@/types/inventory';
import { submissionStatusLabels } from '@/types/submission';
import { categoryLabels, categoryNouns } from '@/utils/categories';
import { formatPkr } from '@/utils/formatPkr';
import { messages } from '@/utils/messages';
import { formatMoment } from '@/utils/moments';
import { normalizeReference } from '@/utils/transferReference';
import { formatDeviceWeight, parseKilograms } from '@/utils/weights';

import styles from './InventoryPage.module.css';

type ReceivePanelProps = {
  recordId: string;
  /** Already known when it was chosen from the list. */
  reference: string;
  /** Undefined while the list loads. */
  nextTag?: string;
  onClose: () => void;
  onDone: (text: string) => void;
};

/** What is on a label: EV-20417, or the tag of a device that is already here. */
const isWhole = (code: string) => /^(EV|WH)\d{5}$/.test(normalizeReference(code));

/** The device is looked up when the code is whole, or with Enter, which a scanner sends too. */
export function ReceivePanel({
  recordId,
  reference,
  nextTag,
  onClose,
  onDone,
}: ReceivePanelProps) {
  const [code, setCode] = useState(reference);
  const [wanted, setWanted] = useState(reference);
  /** Undefined until there is a device that can be received. */
  const [foundTag, setFoundTag] = useState<string>();
  const [error, setError] = useState<string>();
  const input = useRef<HTMLInputElement>(null);
  // A scanner types wherever the focus is. This runs after the panel took it.
  useEffect(() => input.current?.focus(), []);
  /** The button is in the footer, and the form in the content. */
  const formId = useId();

  function change(next: string) {
    setCode(next);
    setError(undefined);
    setFoundTag(undefined);
    setWanted(isWhole(next) ? next : '');
  }
  return (
    <SidePanel
      recordId={recordId}
      title="Receive device"
      subtitle={(foundTag ?? nextTag) ? `Next free tag ${foundTag ?? nextTag}` : undefined}
      onClose={onClose}
      footer={
        foundTag ? (
          <Button type="submit" form={formId}>
            Assign {foundTag}
          </Button>
        ) : null
      }
    >
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          setError(code.trim() ? undefined : 'Scan or enter a reference, such as EV-20417.');
          setWanted(code.trim());
          // So the next scan replaces this one.
          input.current?.select();
        }}
      >
        <TextField
          ref={input}
          label="Scan or enter a reference"
          placeholder="EV-00000"
          hint="The reference is on the label the agent put on the bag."
          error={error}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          value={code}
          onChange={change}
        />
      </form>
      {wanted ? (
        <FoundDevice
          key={normalizeReference(wanted)}
          code={wanted}
          formId={formId}
          onFound={setFoundTag}
          onDone={onDone}
        />
      ) : null}
    </SidePanel>
  );
}

type FoundDeviceProps = {
  code: string;
  formId: string;
  onFound: (nextTag: string | undefined) => void;
  onDone: (text: string) => void;
};

function FoundDevice({ code, formId, onFound, onDone }: FoundDeviceProps) {
  const { result, lastResult, refreshing, reload } = useLiveData<
    ReceivableDevice,
    'notAllowed' | 'network' | ReceiveRefusal['error']
  >(useCallback(() => findReceivable(code), [code]));
  // The form stays while it loads again, and when the connection is lost, so nothing in it is lost.
  const [found, setFound] = useState<ReceivableDevice>();
  if (result?.ok && result.data !== found) setFound(result.data);
  const isLost = result?.ok === false && result.error === 'network';
  const shown =
    found && (isLost || refreshing)
      ? { ok: true as const, data: found }
      : (result ?? (refreshing ? lastResult : undefined));
  const nextTag = shown?.ok ? shown.data.nextTag : undefined;
  useEffect(() => onFound(nextTag), [nextTag, onFound]);
  if (!shown) return <LoadingState label="Looking for the device" />;
  if (shown.ok) {
    return <ReceiveForm device={shown.data} formId={formId} onDone={onDone} onChanged={reload} />;
  }
  // The hook only knows the name of the error. The API sends the details with it.
  const refusal = shown as
    | ReceiveRefusal
    | { ok: false; error: 'notAllowed' }
    | { ok: false; error: 'network' };
  if (refusal.error === 'network' || refusal.error === 'notAllowed') {
    return <ErrorState onRetry={reload} />;
  }
  return <Notice tone="error">{describeRefusal(refusal, code)}</Notice>;
}

function describeRefusal(refusal: ReceiveRefusal, code: string): string {
  const written = code.trim().toUpperCase();
  switch (refusal.error) {
    case 'unknown':
      return `There is no device with ${written}. Check the label.`;
    case 'notVerified':
      return `${written} is not verified yet. Its status is ${submissionStatusLabels[refusal.status]}. An agent must check it at the customer first.`;
    case 'ended':
      return `${written} was ${refusal.status}, so it cannot be received. Give the bag back to the agent.`;
    case 'received':
      return `${refusal.reference} already has the tag ${refusal.tag}, received ${formatMoment(refusal.at)} by ${refusal.by}.`;
  }
}

type ReceiveFormProps = {
  device: ReceivableDevice;
  formId: string;
  onDone: (text: string) => void;
  /** Something changed, so the device is looked up again. */
  onChanged: () => void;
};

const conditionOptions = deviceConditions.map((value) => ({
  value,
  label: deviceConditionLabels[value],
}));
const erasureOptions = erasures.map((value) => ({ value, label: erasureLabels[value] }));
const formatLimit = (grams: number) => String(grams / 1000);

function ReceiveForm({ device, formId, onDone, onChanged }: ReceiveFormProps) {
  const { reference, deviceName, category, agentCondition, nextTag, lot } = device;
  const { min, max } = device.weightLimits;
  /** The same for every try of this form, so a lost answer never receives the device twice. */
  const [requestId] = useState(() => crypto.randomUUID());
  const [isConfirming, setIsConfirming] = useState(false);
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const uploads = useUploads<'condition'>('photo');
  const receiving = useRequest();
  const isDifferent = (condition: string) => condition !== '' && condition !== agentCondition;
  const range = `${formatLimit(min)} to ${formatLimit(max)} kg`;
  const { values, field, submit } = useForm({
    initialValues: { condition: '', note: '', photo: '', erasure: '', weight: '' },
    validate: ({ condition, note, photo, erasure, weight }) => {
      const grams = parseKilograms(weight);
      return {
        condition: condition ? undefined : 'Choose the condition you see.',
        note: isDifferent(condition) && !note.trim() ? 'Describe what is different.' : undefined,
        photo: isDifferent(condition) && !photo ? 'Add a photo of the difference.' : undefined,
        erasure: erasure ? undefined : 'Choose what happened to the data.',
        weight:
          grams !== undefined && grams >= min && grams <= max
            ? undefined
            : weight.trim()
              ? `A ${categoryNouns[category]} weighs ${range}. Enter kilograms, not grams.`
              : 'Enter the weight in kilograms.',
      };
    },
  });
  const { ref: conditionRef, ...condition } = field('condition');
  const { ref: noteRef, ...note } = field('note');
  const { ref: photoRef, error: photoError, onChange: setPhoto } = field('photo');
  const { ref: erasureRef, ...erasure } = field('erasure');
  const { ref: weightRef, ...weight } = field('weight');
  const grams = parseKilograms(values.weight) ?? 0;
  const differs = isDifferent(values.condition);

  function ask() {
    setError(undefined);
    setNotice(undefined);
    void submit(
      () => Promise.resolve(),
      () => setIsConfirming(true),
    );
  }
  function receive() {
    setError(undefined);
    void receiving.run(
      () =>
        receiveDevice(reference, {
          requestId,
          condition: values.condition as DeviceCondition,
          weightGrams: grams,
          erasure: values.erasure as Erasure,
          ...(differs && { note: values.note, uploadId: values.photo }),
        }),
      (answer) => {
        if (answer.ok) {
          const { tag } = answer.data;
          const received = `${deviceName} received as ${tag} and added to ${answer.data.lot}.`;
          return onDone(
            tag === nextTag
              ? received
              : `${received} ${nextTag} was used for another device, so write ${tag} on the label.`,
          );
        }
        if (answer.error === 'network') return setError(messages.noConnection);
        setIsConfirming(false);
        setNotice(messages.tryAgain);
        onChanged();
      },
    );
  }

  return (
    <form
      id={formId}
      noValidate
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        ask();
      }}
    >
      {notice ? <Notice tone="warning">{notice}</Notice> : null}
      <section className={styles.section}>
        <h3 className={styles.title}>{deviceName}</h3>
        <DetailList
          items={[
            { label: 'Reference', value: reference },
            { label: 'Collected by', value: device.agentName },
            { label: 'Verified', value: formatMoment(device.verifiedAt) },
            { label: 'Condition, by the agent', value: deviceConditionLabels[agentCondition] },
            {
              label: device.isPaid ? 'Paid to the customer' : 'Agreed price',
              value: formatPkr(device.price),
            },
          ]}
        />
      </section>
      <RadioGroup
        {...condition}
        ref={conditionRef}
        value={values.condition || null}
        label="Condition you see"
        options={conditionOptions}
      />
      {differs ? (
        <>
          <Notice tone="warning">
            The agent recorded something else. The customer still gets the agreed price.
          </Notice>
          <TextAreaField {...note} ref={noteRef} label="What is different" rows={3} />
          <FileField
            ref={photoRef}
            label="Photo of the difference"
            kind="photo"
            state={uploads.get('condition')}
            error={photoError}
            onChoose={(file) => {
              void uploads.choose('condition', file).then((uploadId) => {
                if (uploadId) setPhoto(uploadId);
              });
            }}
            onCancel={() => uploads.cancel('condition')}
          />
        </>
      ) : null}
      <RadioGroup
        {...erasure}
        ref={erasureRef}
        value={values.erasure || null}
        label="Data on the device"
        options={erasureOptions}
      />
      <TextField
        {...weight}
        ref={weightRef}
        label="Weight in kg"
        hint={`A ${categoryNouns[category]} weighs ${range}`}
        inputMode="decimal"
        autoComplete="off"
      />
      <section className={styles.section}>
        <h3 className={styles.title}>What happens next</h3>
        <DetailList
          items={[
            { label: 'Tag for this device', value: nextTag, strong: true },
            {
              label: 'Goes into',
              value: `${lot.lot}, ${lot.isNew ? 'a new lot for ' : ''}${lot.isNew ? categoryLabels[category].toLowerCase() : categoryLabels[category]}`,
            },
            { label: 'Custody', value: 'In warehouse' },
          ]}
        />
      </section>
      {isConfirming ? (
        <ConfirmDialog
          title="Receive this device?"
          text="Custody moves from the agent to the warehouse. The tag cannot be used again."
          details={[
            { label: 'Reference', value: reference },
            { label: 'Device', value: deviceName },
            { label: 'From', value: device.agentName },
            { label: 'Recipient', value: 'Lahore warehouse' },
            { label: 'Tag', value: nextTag, strong: true },
            {
              label: 'Condition',
              value: `${deviceConditionLabels[values.condition as DeviceCondition]}${differs ? ', differs' : ''}`,
            },
            { label: 'Data', value: erasureLabels[values.erasure as Erasure] },
            { label: 'Weight', value: formatDeviceWeight(grams) },
            { label: 'Amount agreed', value: formatPkr(device.price) },
          ]}
          confirmLabel="Receive device"
          loading={receiving.loading}
          error={error}
          onClose={() => setIsConfirming(false)}
          onConfirm={receive}
        />
      ) : null}
    </form>
  );
}
