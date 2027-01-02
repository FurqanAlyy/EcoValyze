import { useId, type Ref, type TextareaHTMLAttributes } from 'react';

import { classNames } from '@/utils/classNames';

import { describeField, Field, type FieldTexts } from './Field';
import styles from './Field.module.css';

type TextAreaFieldProps = FieldTexts &
  Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'className' | 'style' | 'id' | 'onChange'> & {
    value: string;
    onChange: (value: string) => void;
    ref?: Ref<HTMLTextAreaElement>;
  };

export function TextAreaField({
  label,
  hint,
  error,
  rows = 4,
  onChange,
  ...rest
}: TextAreaFieldProps) {
  const id = useId();
  return (
    <Field id={id} label={label} hint={hint} error={error}>
      <textarea
        {...rest}
        {...describeField(id, { label, hint, error })}
        rows={rows}
        onChange={(event) => onChange(event.target.value)}
        className={classNames(styles.control, styles.area)}
      />
    </Field>
  );
}
