import type { RateId } from '@/types/rates';
import { classNames } from '@/utils/classNames';
import { getRateName } from '@/utils/rates';

import styles from './RatesPage.module.css';

/** What is typed while the rates are edited. */
export type RatesForm = {
  drafts: Partial<Record<RateId, string>>;
  /** Only after the first try to publish. */
  invalid: readonly RateId[];
  changed: readonly RateId[];
  setDraft: (id: RateId, text: string) => void;
};

/** The message for all wrong amounts is in one place, because a table row has no room for it. */
export const errorId = 'rates-error';

/** To focus the first wrong amount, which can be on another tab. */
export const getInputId = (id: RateId) => `rate-${id}`;

type RateInputProps = { id: RateId; value: number; form: RatesForm | undefined; isWide?: boolean };

/** The amount, or the field to change it. */
export function RateInput({ id, value, form, isWide = false }: RateInputProps) {
  const written = value.toLocaleString('en-US');
  if (!form) return written;
  const isInvalid = form.invalid.includes(id);
  const isChanged = form.changed.includes(id);
  return (
    <span className={styles.amount}>
      {isWide && isChanged ? <span className={styles.was}>Was {written}</span> : null}
      <input
        id={getInputId(id)}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={form.drafts[id] ?? written}
        aria-label={getRateName(id)}
        aria-invalid={isInvalid || undefined}
        aria-describedby={isInvalid ? errorId : undefined}
        onChange={(event) => form.setDraft(id, event.target.value)}
        className={classNames(
          styles.input,
          isWide && styles.wide,
          isChanged && styles.changed,
          isInvalid && styles.invalid,
        )}
      />
    </span>
  );
}
