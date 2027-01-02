import { useEffect, useEffectEvent, useId, useState } from 'react';

import { classNames } from '@/utils/classNames';

import { Field } from './Field';
import styles from './Field.module.css';
import { Icon } from './Icon';

/** Long enough to finish a word, short enough to feel immediate. */
const typingPause = 300;

type SearchFieldProps = {
  /** What is searched for now. */
  value: string;
  /** Called a moment after the last key. */
  onSearch: (value: string) => void;
  placeholder: string;
  label?: string;
};

export function SearchField({ value, onSearch, placeholder, label = 'Search' }: SearchFieldProps) {
  const id = useId();
  const [text, setText] = useState(value);
  const [shownValue, setShownValue] = useState(value);
  const [sent, setSent] = useState(value);

  // The search changed elsewhere, such as with Back. Our own search must not undo newer typing.
  if (value !== shownValue) {
    setShownValue(value);
    if (value !== sent) {
      setText(value);
      setSent(value);
    }
  }

  const search = useEffectEvent((next: string) => {
    setSent(next);
    onSearch(next);
  });
  const next = text.trim();
  useEffect(() => {
    if (next === sent) return;
    const timer = setTimeout(() => search(next), typingPause);
    return () => clearTimeout(timer);
  }, [next, sent]);

  return (
    <Field id={id} label={label}>
      <div className={styles.box}>
        <span className={styles.icon}>
          <Icon name="search" />
        </span>
        <input
          id={id}
          type="text"
          inputMode="search"
          autoComplete="off"
          value={text}
          placeholder={placeholder}
          onChange={(event) => setText(event.target.value)}
          className={classNames(styles.control, styles.withIcon)}
        />
      </div>
    </Field>
  );
}
