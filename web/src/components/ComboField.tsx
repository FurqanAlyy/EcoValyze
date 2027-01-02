import { useId, useState, type KeyboardEvent } from 'react';

import { classNames } from '@/utils/classNames';

import styles from './ComboField.module.css';
import { Field } from './Field';
import fieldStyles from './Field.module.css';
import { Icon } from './Icon';

type ComboFieldProps = {
  label: string;
  value: string;
  options: readonly { value: string; label: string }[];
  placeholder: string;
  /** When nothing matches what was typed. */
  noMatch: string;
  onChange: (value: string) => void;
};

/** Type to search, then choose. Only an option can be chosen, so other text goes away again. */
export function ComboField({
  label,
  value,
  options,
  placeholder,
  noMatch,
  onChange,
}: ComboFieldProps) {
  const id = useId();
  const chosen = options.find((option) => option.value === value);
  /** Undefined while the list is closed. An empty text shows every option. */
  const [typed, setTyped] = useState<string>();
  const [active, setActive] = useState(0);
  const isOpen = typed !== undefined;
  const words = (typed ?? '').trim().toLowerCase();
  const shown = options.filter((option) => option.label.toLowerCase().includes(words));
  const getOptionId = (index: number) => `${id}-option-${index}`;

  function open() {
    if (isOpen) return;
    setTyped('');
    setActive(Math.max(0, options.findIndex((option) => option.value === value)));
  }
  function choose(next: string) {
    onChange(next);
    setTyped(undefined);
  }
  function move(event: KeyboardEvent, step: number) {
    event.preventDefault();
    if (!isOpen) return open();
    const next = Math.min(shown.length - 1, Math.max(0, active + step));
    setActive(next);
    document.getElementById(getOptionId(next))?.scrollIntoView?.({ block: 'nearest' });
  }
  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'ArrowDown') return move(event, 1);
    if (event.key === 'ArrowUp') return move(event, -1);
    if (!isOpen) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      const option = shown[active];
      if (option) choose(option.value);
    }
    if (event.key === 'Escape') {
      // Only the list closes, not the panel around it.
      event.preventDefault();
      setTyped(undefined);
    }
  }

  return (
    <div>
      <Field id={id} label={label}>
        <div className={fieldStyles.box}>
          <span className={fieldStyles.icon}>
            <Icon name="search" />
          </span>
          <input
            id={id}
            type="text"
            role="combobox"
            aria-expanded={isOpen}
            aria-controls={`${id}-list`}
            aria-autocomplete="list"
            aria-activedescendant={isOpen && shown[active] ? getOptionId(active) : undefined}
            autoComplete="off"
            value={typed || (isOpen ? '' : (chosen?.label ?? ''))}
            placeholder={isOpen && chosen ? chosen.label : placeholder}
            onClick={open}
            onChange={(event) => {
              setTyped(event.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
            onBlur={() => setTyped(undefined)}
            className={classNames(fieldStyles.control, fieldStyles.withIcon)}
          />
        </div>
      </Field>
      <ul id={`${id}-list`} role="listbox" aria-label={label} hidden={!isOpen} className={styles.list}>
        {isOpen
          ? shown.map((option, index) => (
              // The keyboard works in the field above, which names the active option.
              // eslint-disable-next-line jsx-a11y/click-events-have-key-events
              <li
                key={option.value}
                id={getOptionId(index)}
                role="option"
                aria-selected={option.value === value}
                // Otherwise the field loses the focus, and the list closes before the click.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(option.value)}
                className={classNames(styles.option, index === active && styles.active)}
              >
                {option.label}
                {option.value === value ? <Icon name="check" /> : null}
              </li>
            ))
          : null}
      </ul>
      {isOpen && shown.length === 0 ? (
        <p role="status" className={styles.noMatch}>
          {noMatch}
        </p>
      ) : null}
    </div>
  );
}
