import { useRef, type KeyboardEvent } from 'react';

import styles from './Tabs.module.css';

export type Tab = { id: string; label: string; count?: number };

type TabsProps = {
  /** What the tabs divide, such as "Payment stage". */
  label: string;
  tabs: readonly Tab[];
  value: string;
  onChange: (id: string) => void;
  /** The ID of the element that the tabs change. */
  controls: string;
};

/** Tab reaches the chosen tab. The arrow keys, Home and End move between them. */
export function Tabs({ label, tabs, value, onChange, controls }: TabsProps) {
  const buttons = useRef(new Map<string, HTMLButtonElement>());

  function onKeyDown(event: KeyboardEvent, index: number) {
    const last = tabs.length - 1;
    const targets: Record<string, number> = {
      ArrowRight: index === last ? 0 : index + 1,
      ArrowLeft: index === 0 ? last : index - 1,
      Home: 0,
      End: last,
    };
    const target = tabs[targets[event.key] ?? -1];
    if (!target) return;
    event.preventDefault();
    buttons.current.get(target.id)?.focus();
    onChange(target.id);
  }

  return (
    <div role="tablist" aria-label={label} className={styles.tabs}>
      {tabs.map(({ id, label: text, count }, index) => (
        <button
          key={id}
          ref={(button) => {
            if (button) buttons.current.set(id, button);
            else buttons.current.delete(id);
          }}
          type="button"
          role="tab"
          aria-selected={id === value}
          aria-controls={controls}
          tabIndex={id === value ? 0 : -1}
          onClick={() => onChange(id)}
          onKeyDown={(event) => onKeyDown(event, index)}
          className={styles.tab}
        >
          {count === undefined ? text : `${text} (${count})`}
        </button>
      ))}
    </div>
  );
}
