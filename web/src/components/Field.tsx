import type { ReactNode } from 'react';

import styles from './Field.module.css';

export type FieldTexts = {
  label: string;
  hint?: string;
  /** Replaces the hint. */
  error?: string;
};

/** Connects the error or hint with the control, for screen readers. */
export function describeField(id: string, { hint, error }: FieldTexts) {
  return {
    id,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error ? `${id}-error` : hint ? `${id}-hint` : undefined,
  };
}

type FieldProps = FieldTexts & { id: string; children: ReactNode };

/** The label above a control, and the hint or error below it. */
export function Field({ id, label, hint, error, children }: FieldProps) {
  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      {children}
      {error ? (
        <span id={`${id}-error`} role="alert" className={styles.error}>
          {error}
        </span>
      ) : hint ? (
        <span id={`${id}-hint`} className={styles.hint}>
          {hint}
        </span>
      ) : null}
    </div>
  );
}
