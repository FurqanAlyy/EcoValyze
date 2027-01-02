import type { Ref } from 'react';

import { classNames } from '@/utils/classNames';
import { acceptedFiles, acceptedPhotos, type FileKind } from '@/utils/files';

import styles from './FileButton.module.css';

type FileButtonProps = {
  label: string;
  /** Which document it is for. Screen readers hear it after the label. */
  document: string;
  primary?: boolean;
  kind?: FileKind;
  onChoose: (file: File) => void;
  ref?: Ref<HTMLInputElement>;
};

/** Opens the file list of the computer. The file still has to be checked. */
export function FileButton({ label, document, primary, kind, onChoose, ref }: FileButtonProps) {
  return (
    <label className={classNames(styles.choose, primary && styles.primary)}>
      {label}
      <input
        ref={ref}
        type="file"
        accept={kind === 'photo' ? acceptedPhotos : acceptedFiles}
        aria-label={`${label}, ${document}`}
        onChange={(event) => {
          const file = event.target.files?.[0];
          // So that the same file can be chosen again.
          event.target.value = '';
          if (file) onChoose(file);
        }}
        className={styles.input}
      />
    </label>
  );
}
