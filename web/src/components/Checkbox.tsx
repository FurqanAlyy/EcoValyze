import { useId } from 'react';

import styles from './Choice.module.css';

type CheckboxProps = {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  error?: string;
  disabled?: boolean;
  /** In a table, where the headers say what it is. Screen readers still hear the label. */
  hideLabel?: boolean;
};

export function Checkbox({ label, checked, onChange, error, disabled, hideLabel }: CheckboxProps) {
  const errorId = useId();
  if (hideLabel) {
    return (
      <input
        type="checkbox"
        aria-label={label}
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className={styles.input}
      />
    );
  }
  return (
    <div>
      <label className={styles.choice}>
        <input
          type="checkbox"
          checked={checked}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          onChange={(event) => onChange(event.target.checked)}
          className={styles.input}
        />
        <span>{label}</span>
      </label>
      {error ? (
        <p id={errorId} role="alert" className={styles.error}>
          {error}
        </p>
      ) : null}
    </div>
  );
}
