import { useId, type Ref } from 'react';

import { classNames } from '@/utils/classNames';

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
  /** The question is a title of the page, as on an invoice. */
  large?: boolean;
  /** The first option, to give the group the focus. */
  ref?: Ref<HTMLInputElement>;
};

/** One choice. The arrow keys move between the options. */
export function RadioGroup<Value extends string>({
  label,
  options,
  value,
  onChange,
  error,
  large = false,
  ref,
}: RadioGroupProps<Value>) {
  const name = useId();
  const errorId = `${name}-error`;
  return (
    <fieldset className={classNames(styles.group, large && styles.large)} aria-describedby={error ? errorId : undefined}>
      <legend className={large ? styles.groupTitle : styles.legend}>{label}</legend>
      <div className={styles.rows}>
        {options.map((option, index) => (
          <label key={option.value} className={styles.row}>
            <input
              ref={index === 0 ? ref : undefined}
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
