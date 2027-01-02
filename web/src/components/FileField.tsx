import { useId, type Ref } from 'react';

import type { UploadState } from '@/hooks/useUploads';

import styles from './Field.module.css';
import { FileButton } from './FileButton';
import fileStyles from './FileField.module.css';
import { TextButton } from './TextLink';

type FileFieldProps = {
  /** Such as "Receipt". */
  label: string;
  state: UploadState;
  /** From the form, such as when the file is missing. */
  error?: string;
  onChoose: (file: File) => void;
  onCancel: () => void;
  ref?: Ref<HTMLInputElement>;
};

/** One file between the other fields of a form. `useUploads` checks and sends it. */
export function FileField({ label, state, error, onChoose, onCancel, ref }: FileFieldProps) {
  const id = useId();
  const { status, problem } = state;
  const message = problem?.message ?? error;
  return (
    <div role="group" aria-labelledby={id} className={styles.field}>
      <span id={id} className={styles.label}>
        {label}
      </span>
      <div className={fileStyles.row}>
        {status === 'uploading' ? null : (
          <FileButton
            ref={ref}
            label={status === 'uploaded' ? 'Replace' : 'Choose file'}
            document={label}
            onChoose={onChoose}
          />
        )}
        {status === 'empty' ? null : <span className={fileStyles.name}>{state.name}</span>}
        {status === 'uploading' ? (
          <TextButton aria-label={`Cancel upload, ${label}`} onClick={onCancel}>
            Cancel
          </TextButton>
        ) : null}
      </div>
      {message ? (
        <span role="alert" className={styles.error}>
          {problem ? 'Not uploaded. ' : ''}
          {message}
        </span>
      ) : (
        <span className={styles.hint}>
          {status === 'uploading' ? `Uploading, ${state.percent}%` : 'PDF, JPG or PNG, up to 10 MB'}
        </span>
      )}
    </div>
  );
}
