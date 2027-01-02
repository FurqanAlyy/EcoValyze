import { useState } from 'react';

import { releaseLot, reportBrokenSeal } from '@/api/releases';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { FileField } from '@/components/FileField';
import { RadioGroup } from '@/components/RadioGroup';
import { SelectField } from '@/components/SelectField';
import { SignaturePad } from '@/components/SignaturePad';
import { TextAreaField } from '@/components/TextAreaField';
import { TextField } from '@/components/TextField';
import { useForm } from '@/hooks/useForm';
import { useRequest } from '@/hooks/useRequest';
import { useUploads } from '@/hooks/useUploads';
import type { PaymentRecord } from '@/types/recyclerPayment';
import { describeLot } from '@/utils/categories';
import { describeHandled, messages } from '@/utils/messages';
import { formatWeekday } from '@/utils/pakistanTime';
import { isSignature } from '@/utils/signature';
import { isVehicleNumber } from '@/utils/vehicleNumber';

import styles from './RecyclerPaymentsPage.module.css';

export type SealCheck = 'intact' | 'broken';
type ReleaseFormProps = {
  /** The button in the footer of the panel belongs to it. */
  id: string;
  payment: PaymentRecord;
  /** The footer needs it too, because a broken seal has another button. */
  sealCheck: SealCheck | null;
  onSealCheck: (value: SealCheck) => void;
  onDone: (text: string) => void;
  onRefused: (text: string) => void;
};

/** The API has the same rule. */
const shortestNote = 10;
const locked = 'This lot cannot be released now. Check the payment and the seal.';

/** Nothing is filled in for the admin. The API checks every rule again. */
export function ReleaseForm({
  id,
  payment,
  sealCheck,
  onSealCheck,
  onDone,
  onRefused,
}: ReleaseFormProps) {
  const { version, lot, companyName, seal = '', releaseDays } = payment;
  const isBroken = sealCheck === 'broken';
  const [isConfirming, setIsConfirming] = useState(false);
  const [error, setError] = useState<string>();
  const request = useRequest();
  const uploads = useUploads<'photo'>('photo');
  const photo = uploads.get('photo');
  const { values, field, submit, setFieldErrors } = useForm({
    initialValues: {
      collectedBy: '',
      vehicle: '',
      date: '',
      isSealIntact: '',
      note: '',
      photo: '',
      signature: '',
    },
    validate: (current) =>
      // A lot with a broken seal stays here, so the collection is not asked for.
      current.isSealIntact === 'broken'
        ? {
            note:
              current.note.trim().length < shortestNote
                ? `Write at least ${shortestNote} characters about the seal.`
                : undefined,
            photo: current.photo ? undefined : 'Add a photo of the broken seal.',
          }
        : {
            collectedBy: current.collectedBy.trim()
              ? undefined
              : 'Enter the name of the person collecting.',
            vehicle: isVehicleNumber(current.vehicle)
              ? undefined
              : 'Enter the vehicle number, like LEB-4827.',
            date: current.date ? undefined : 'Choose the day.',
            isSealIntact: current.isSealIntact ? undefined : 'Check the seal.',
            signature: isSignature(current.signature) ? undefined : 'Ask the collector to sign.',
          },
  });
  const { ref: nameRef, ...collectedBy } = field('collectedBy');
  const { ref: vehicleRef, ...vehicle } = field('vehicle');
  const { ref: dateRef, ...date } = field('date');
  const { ref: sealRef, error: sealError, onChange: setSealValue } = field('isSealIntact');
  const { ref: noteRef, ...note } = field('note');
  const { ref: photoRef, error: photoError, onChange: setPhoto } = field('photo');
  const { ref: signatureRef, ...signature } = field('signature');

  function ask() {
    setError(undefined);
    void submit(
      () => Promise.resolve(),
      () => setIsConfirming(true),
    );
  }
  function refuse(answer: { error: string; by?: string }) {
    if (answer.error === 'network') return setError(messages.noConnection);
    setIsConfirming(false);
    onRefused(
      answer.error === 'handled'
        ? describeHandled(answer.by, 'The recycler')
        : answer.error === 'locked'
          ? locked
          : messages.tryAgain,
    );
  }
  function release() {
    setError(undefined);
    void request.run(
      () =>
        releaseLot(payment.id, {
          version,
          collectedBy: values.collectedBy,
          vehicle: values.vehicle,
          date: values.date,
          isSealIntact: values.isSealIntact === 'intact',
          signature: values.signature,
        }),
      (answer) => {
        if (answer.ok) {
          setIsConfirming(false);
          return onDone(`${lot} released to ${values.collectedBy.trim()}, ${companyName}.`);
        }
        if (answer.error === 'invalid') {
          setIsConfirming(false);
          return setFieldErrors(answer.fields);
        }
        refuse(answer);
      },
    );
  }
  function report() {
    setError(undefined);
    void request.run(
      () => reportBrokenSeal(payment.id, { version, note: values.note, uploadId: values.photo }),
      (answer) => {
        if (answer.ok) {
          setIsConfirming(false);
          return onDone(`The broken seal ${seal} is recorded. Weigh and seal ${lot} again.`);
        }
        refuse(answer);
      },
    );
  }

  return (
    <form
      id={id}
      noValidate
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        ask();
      }}
    >
      {isBroken ? null : (
        <>
          <TextField
            {...collectedBy}
            ref={nameRef}
            label="Collected by"
            placeholder="Full name"
            autoComplete="off"
          />
          <div className={styles.pair}>
            <TextField
              {...vehicle}
              ref={vehicleRef}
              label="Vehicle number"
              placeholder="LEB-0000"
              autoComplete="off"
            />
            <SelectField
              {...date}
              ref={dateRef}
              label="Date"
              placeholder="Choose the day"
              options={releaseDays.map((day, index) => ({
                value: day,
                label: index === 0 ? `Today, ${formatWeekday(day)}` : formatWeekday(day),
              }))}
            />
          </div>
        </>
      )}
      <RadioGroup
        ref={sealRef}
        label={`Seal ${seal}`}
        value={sealCheck}
        error={sealError}
        options={[
          { value: 'intact', label: 'Intact' },
          { value: 'broken', label: 'Broken', caption: 'The lot stays here until it is sealed again' },
        ]}
        onChange={(value) => {
          onSealCheck(value);
          setSealValue(value);
        }}
      />
      {isBroken ? (
        <>
          <TextAreaField {...note} ref={noteRef} label="What is wrong with the seal" rows={3} />
          <FileField
            ref={photoRef}
            label="Photo of the broken seal"
            kind="photo"
            state={photo}
            error={photoError}
            onChoose={(file) => {
              void uploads.choose('photo', file).then((uploadId) => {
                if (uploadId) setPhoto(uploadId);
              });
            }}
            onCancel={() => uploads.cancel('photo')}
          />
        </>
      ) : (
        <SignaturePad
          {...signature}
          ref={signatureRef}
          label="Signature of the person collecting"
        />
      )}
      {isConfirming ? (
        isBroken ? (
          <ConfirmDialog
            title="Report this broken seal?"
            text="The lot stays locked until you weigh it and seal it again. You cannot undo this."
            details={[
              { label: 'Lot', value: lot },
              { label: 'Seal', value: seal },
              { label: 'Note', value: values.note.trim() },
            ]}
            confirmLabel="Report broken seal"
            error={error}
            loading={request.loading}
            onConfirm={report}
            onClose={() => setIsConfirming(false)}
          />
        ) : (
          <ConfirmDialog
            title="Release this lot?"
            text="Custody moves to the recycler. You cannot undo this."
            details={[
              { label: 'Lot', value: `${lot}, ${describeLot(payment)}` },
              { label: 'Recycler', value: companyName },
              { label: 'Collected by', value: values.collectedBy.trim() },
              { label: 'Vehicle number', value: values.vehicle.trim().toUpperCase() },
              { label: 'Date', value: formatWeekday(values.date) },
              { label: 'Seal', value: `${seal}, intact` },
            ]}
            confirmLabel="Release lot"
            error={error}
            loading={request.loading}
            onConfirm={release}
            onClose={() => setIsConfirming(false)}
          />
        )
      ) : null}
    </form>
  );
}
