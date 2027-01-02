import type { Ref } from 'react';

import type { UploadState } from '@/hooks/useUploads';
import { formatFileSize } from '@/utils/files';

import { Button } from './Button';
import { FileButton } from './FileButton';
import styles from './FileUpload.module.css';
import { Notice } from './Notice';
import { ProgressBar } from './ProgressBar';
import { StatusLabel } from './StatusLabel';

type FileUploadProps = {
  /** Such as "Company registration". */
  label: string;
  state: UploadState;
  /** From the form, such as when the document is missing. */
  error?: string;
  onChoose: (file: File) => void;
  onCancel: () => void;
  ref?: Ref<HTMLInputElement>;
};

/** One document with its progress. `useUploads` checks and sends the file. */
export function FileUpload({ label, state, error, onChoose, onCancel, ref }: FileUploadProps) {
  const { status, problem } = state;
  const file = status === 'empty' ? problem : state;
  return (
    <section aria-label={label} className={styles.upload}>
      <div className={styles.top}>
        <div className={styles.texts}>
          <h2 className={styles.title}>{label}</h2>
          <p className={styles.file}>
            {file ? `${file.name}, ${formatFileSize(file.size)}` : 'No file chosen'}
          </p>
        </div>
        {status === 'uploading' ? (
          <Button variant="secondary" aria-label={`Cancel upload, ${label}`} onClick={onCancel}>
            Cancel upload
          </Button>
        ) : (
          <FileButton
            ref={ref}
            label={
              status === 'uploaded'
                ? 'Replace file'
                : problem
                  ? 'Choose another file'
                  : 'Choose file'
            }
            document={label}
            onChoose={onChoose}
          />
        )}
      </div>
      {status === 'uploading' ? (
        <UploadProgress label={label} percent={state.percent} />
      ) : status === 'uploaded' ? (
        <StatusLabel label="Uploaded" tone="success" icon="check" />
      ) : null}
      {problem ? (
        <Notice tone="error" title="Not uploaded.">
          {status === 'uploaded' ? `${problem.name}: ${problem.message}` : problem.message}
        </Notice>
      ) : error ? (
        <Notice tone="error">{error}</Notice>
      ) : null}
    </section>
  );
}

export function UploadProgress({ label, percent }: { label: string; percent: number }) {
  return (
    <div className={styles.progress}>
      <ProgressBar label={`Uploading ${label}`} value={percent} />
      <span>Uploading, {percent}%</span>
    </div>
  );
}
