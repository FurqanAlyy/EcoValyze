import { useId, useState, type InputHTMLAttributes, type Ref } from 'react';

import { classNames } from '@/utils/classNames';

import { describeField, Field, type FieldTexts } from './Field';
import styles from './Field.module.css';

type TextFieldProps = FieldTexts &
  Omit<InputHTMLAttributes<HTMLInputElement>, 'className' | 'style' | 'id' | 'onChange' | 'prefix'> & {
    value: string;
    onChange: (value: string) => void;
    /** Before the text, such as "PKR". */
    prefix?: string;
    ref?: Ref<HTMLInputElement>;
    /** To show two passwords with one button. Otherwise the field keeps this itself. */
    revealed?: boolean;
    onRevealedChange?: (revealed: boolean) => void;
  };

/** One line of text. With `type="password"` it has a Show button. */
export function TextField({
  label,
  hint,
  error,
  prefix,
  type = 'text',
  onChange,
  revealed,
  onRevealedChange,
  ...rest
}: TextFieldProps) {
  const id = useId();
  const [ownShown, setOwnShown] = useState(false);
  const shown = revealed ?? ownShown;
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
            onClick={() => (onRevealedChange ?? setOwnShown)(!shown)}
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
