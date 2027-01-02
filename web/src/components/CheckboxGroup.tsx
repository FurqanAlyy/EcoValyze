import { useId, type Ref } from 'react';

import styles from './Choice.module.css';

type CheckboxGroupProps<Value extends string> = {
  label: string;
  options: readonly { value: Value; label: string }[];
  value: readonly Value[];
  onChange: (value: Value[]) => void;
  error?: string;
  /** The first checkbox, to give it the focus. */
  ref?: Ref<HTMLInputElement>;
};

/** Several choices beside each other. */
export function CheckboxGroup<Value extends string>({
  label,
  options,
  value,
  onChange,
  error,
  ref,
}: CheckboxGroupProps<Value>) {
  const errorId = useId();
  return (
    <fieldset aria-describedby={error ? errorId : undefined}>
      <legend className={styles.groupTitle}>{label}</legend>
      <div className={styles.inline}>
        {options.map((option, index) => (
          <label key={option.value} className={styles.choice}>
            <input
              ref={index === 0 ? ref : undefined}
              type="checkbox"
              checked={value.includes(option.value)}
              // Keeps the order of the options, whatever is chosen first.
              onChange={(event) =>
                onChange(
                  options
                    .map((item) => item.value)
                    .filter((item) =>
                      item === option.value ? event.target.checked : value.includes(item),
                    ),
                )
              }
              className={styles.input}
            />
            <span>{option.label}</span>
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
