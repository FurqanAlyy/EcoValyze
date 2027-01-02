import { useId, useState, type InputHTMLAttributes } from 'react';

import { classNames } from '@/utils/classNames';

import { describeField, Field, type FieldTexts } from './Field';
import styles from './Field.module.css';

type TextFieldProps = FieldTexts &
  Omit<InputHTMLAttributes<HTMLInputElement>, 'className' | 'style' | 'id' | 'onChange' | 'prefix'> & {
    value: string;
    onChange: (value: string) => void;
    /** Before the text, such as "PKR". */
    prefix?: string;
  };

/** One line of text. With `type="password"` it has a Show button. */
export function TextField({
  label,
  hint,
  error,
  prefix,
  type = 'text',
  onChange,
  ...rest
}: TextFieldProps) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const isPassword = type === 'password';
  return (
    <Field id={id} label={label} hint={hint} error={error}>
      <div className={styles.box}>
        {prefix ? <span className={styles.prefix}>{prefix}</span> : null}
        <input
          {...rest}
          {...describeField(id, { label, hint, error })}
          type={isPassword && shown ? 'text' : type}
          onChange={(event) => onChange(event.target.value)}
          className={classNames(
            styles.control,
            prefix && styles.withPrefix,
            isPassword && styles.withAction,
          )}
        />
        {isPassword ? (
          <button
            type="button"
            onClick={() => setShown(!shown)}
            aria-label={shown ? 'Hide password' : 'Show password'}
            className={styles.action}
          >
            {shown ? 'Hide' : 'Show'}
          </button>
        ) : null}
      </div>
    </Field>
  );
}
