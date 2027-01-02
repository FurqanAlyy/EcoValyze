import { useId } from 'react';

import styles from './Choice.module.css';

export type RadioOption<Value extends string> = {
  value: Value;
  label: string;
  caption?: string;
  disabled?: boolean;
};

type RadioGroupProps<Value extends string> = {
  label: string;
  options: readonly RadioOption<Value>[];
  /** Null until something is chosen. Nothing is chosen for the user. */
  value: Value | null;
  onChange: (value: Value) => void;
  error?: string;
};

/** One choice. The arrow keys move between the options. */
export function RadioGroup<Value extends string>({
  label,
  options,
  value,
  onChange,
  error,
}: RadioGroupProps<Value>) {
  const name = useId();
  const errorId = `${name}-error`;
  return (
    <fieldset className={styles.group} aria-describedby={error ? errorId : undefined}>
      <legend className={styles.legend}>{label}</legend>
      <div className={styles.rows}>
        {options.map((option) => (
          <label key={option.value} className={styles.row}>
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={option.value === value}
              disabled={option.disabled}
              onChange={() => onChange(option.value)}
              className={styles.input}
            />
            <span className={styles.text}>
              <span className={styles.main}>{option.label}</span>
              {option.caption ? <span className={styles.caption}>{option.caption}</span> : null}
            </span>
          </label>
        ))}
      </div>
      {error ? (
        <p id={errorId} role="alert" className={styles.error}>
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}
