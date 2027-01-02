import { useId, type Ref, type SelectHTMLAttributes } from 'react';

import { classNames } from '@/utils/classNames';

import { describeField, Field, type FieldTexts } from './Field';
import styles from './Field.module.css';
import { Icon } from './Icon';

export type SelectOption = { value: string; label: string };

type SelectFieldProps = FieldTexts &
  Omit<SelectHTMLAttributes<HTMLSelectElement>, 'className' | 'style' | 'id' | 'onChange'> & {
    value: string;
    options: readonly SelectOption[];
    /** Shown until something is chosen. It cannot be chosen again. */
    placeholder?: string;
    onChange: (value: string) => void;
    ref?: Ref<HTMLSelectElement>;
  };

/** The browser's own list, so the keyboard works as users expect. */
export function SelectField({
  label,
  hint,
  error,
  options,
  placeholder,
  onChange,
  ...rest
}: SelectFieldProps) {
  const id = useId();
  return (
    <Field id={id} label={label} hint={hint} error={error}>
      <div className={styles.box}>
        <select
          {...rest}
          {...describeField(id, { label, hint, error })}
          onChange={(event) => onChange(event.target.value)}
          className={classNames(styles.control, styles.select)}
        >
          {placeholder ? (
            <option value="" disabled>
              {placeholder}
            </option>
          ) : null}
          {options.map(({ value, label: text }) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </select>
        <span className={styles.chevron}>
          <Icon name="chevronDown" />
        </span>
      </div>
    </Field>
  );
}
