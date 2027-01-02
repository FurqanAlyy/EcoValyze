import { useState } from 'react';

import { checkDocument, documentTypes, formatFileSize } from '@/utils/files';

import { Button } from './Button';
import styles from './FileUpload.module.css';
import { Notice } from './Notice';
import { ProgressBar } from './ProgressBar';
import { StatusLabel } from './StatusLabel';

/** What the page knows about the file. A refused file never reaches the page. */
export type UploadState =
  | { status: 'empty' }
  | { status: 'uploading'; name: string; size: number; percent: number }
  | { status: 'uploaded'; name: string; size: number }
  | { status: 'failed'; name: string; size: number; message: string };

type FileUploadProps = {
  /** Such as "Company registration". */
  label: string;
  hint?: string;
  state: UploadState;
  onChoose: (file: File) => void;
  onCancel: () => void;
};

/** One document: a PDF, JPG or PNG up to 10 MB. The server must check it again. */
export function FileUpload({ label, hint, state, onChoose, onCancel }: FileUploadProps) {
  const [refused, setRefused] = useState<{ name: string; size: number; message: string }>();
  const problem = refused ?? (state.status === 'failed' ? state : undefined);
  const file = refused ?? (state.status === 'empty' ? undefined : state);
  const action = file ? 'Choose another file' : 'Choose file';
  return (
    <div className={styles.upload}>
      <div className={styles.top}>
        <div className={styles.texts}>
          <p className={styles.title}>{label}</p>
          <p className={styles.file}>
            {file ? `${file.name}, ${formatFileSize(file.size)}` : (hint ?? 'No file yet')}
          </p>
        </div>
        {state.status === 'uploading' ? (
          <Button variant="secondary" onClick={onCancel}>
            Cancel upload
          </Button>
        ) : (
          <label className={styles.choose}>
            {action}
            <input
              type="file"
              accept={documentTypes}
              aria-label={`${action}, ${label}`}
              onChange={(event) => {
                const chosen = event.target.files?.[0];
                // So that the same file can be chosen again.
                event.target.value = '';
                if (!chosen) return;
                const message = checkDocument(chosen);
                setRefused(message ? { name: chosen.name, size: chosen.size, message } : undefined);
                if (!message) onChoose(chosen);
              }}
              className={styles.input}
            />
          </label>
        )}
      </div>
      {state.status === 'uploading' ? (
        <div className={styles.progress}>
          <ProgressBar label={`Uploading ${label}`} value={state.percent} />
          <span>Uploading, {state.percent}%</span>
        </div>
      ) : problem ? (
        <Notice tone="error" title="Not uploaded.">
          {problem.message}
        </Notice>
      ) : state.status === 'uploaded' ? (
        <StatusLabel label="Uploaded" tone="success" icon="check" />
      ) : null}
    </div>
  );
}
