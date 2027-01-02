import { useId, type ReactNode, type Ref } from 'react';

import { Button } from '@/components/Button';
import { TextAreaField } from '@/components/TextAreaField';
import { TextField } from '@/components/TextField';
import type { Decision } from '@/types/recycler';
import { formatDate } from '@/utils/pakistanTime';

import styles from './RecyclerPage.module.css';

/** The API has the same rule. */
export const shortestReason = 10;

type DecisionRowProps = {
  name: string;
  value: Decision | undefined;
  /** Such as "Expired on 30 Nov 2026". */
  warning?: string;
  onChange: (value: Decision) => void;
  ref?: Ref<HTMLInputElement>;
  /** More about this document, below the choice. */
  children?: ReactNode;
};

/** Accept or reject one document. Nothing is chosen for the admin. */
export function DecisionRow({ name, value, warning, onChange, ref, children }: DecisionRowProps) {
  const group = useId();
  return (
    <div role="radiogroup" aria-label={name} className={styles.decision}>
      <span className={styles.decisionName}>
        {name}
        {warning ? (
          <span role="alert" className={styles.warning}>
            {warning}
          </span>
        ) : null}
      </span>
      {(['accept', 'reject'] as const).map((decision, index) => {
        const label = decision === 'accept' ? 'Accept' : 'Reject';
        return (
          <label key={decision} className={styles.choice}>
            <input
              ref={index === 0 ? ref : undefined}
              type="radio"
              name={group}
              checked={value === decision}
              aria-label={`${label} ${name}`}
              onChange={() => onChange(decision)}
            />
            {label}
          </label>
        );
      })}
      {children}
    </div>
  );
}

type ValidUntilProps = {
  value: string;
  onChange: (value: string) => void;
  error?: string;
  ref?: Ref<HTMLInputElement>;
};

/** The company does not enter this date, so an admin reads it from the document. */
export function ValidUntilField(props: ValidUntilProps) {
  return (
    <div className={styles.date}>
      <TextField
        {...props}
        label="Valid until"
        type="date"
        hint="Copy the last day from the document."
      />
    </div>
  );
}

export function describeExpired(validUntil: string): string {
  return `Expired on ${formatDate(validUntil)}`;
}

type RejectReasonProps = {
  /** The documents that it is about. */
  label: string;
  companyName: string;
  value: string;
  error?: string;
  /** When the date was filled in first. */
  validUntil?: string;
  onChange: (value: string) => void;
  ref?: Ref<HTMLTextAreaElement>;
};

/** One reason for everything that is rejected, as in the design. */
export function RejectReason({
  label,
  companyName,
  value,
  error,
  validUntil,
  onChange,
  ref,
}: RejectReasonProps) {
  const presets = [
    [
      'Expired',
      `${validUntil ? `It expired on ${formatDate(validUntil)}.` : 'This document has expired.'} Upload the approval that is valid today.`,
    ],
    [
      'Name differs',
      `The company name does not match your registration. Upload a document in the name of ${companyName}.`,
    ],
    [
      'Not readable',
      'We cannot read this document. Upload a clear copy that shows every page.',
    ],
  ] as const;
  return (
    <section className={styles.section}>
      <h3 className={styles.title}>Reason the recycler will see</h3>
      <div className={styles.presets}>
        {presets.map(([name, text]) => (
          <Button key={name} variant="secondary" size="small" onClick={() => onChange(text)}>
            {name}
          </Button>
        ))}
      </div>
      <TextAreaField
        ref={ref}
        label={label}
        placeholder="Say what is wrong and what to upload"
        rows={3}
        value={value}
        error={error}
        onChange={onChange}
      />
    </section>
  );
}

export function checkReason(reason: string): string | undefined {
  return reason.trim().length < shortestReason
    ? `Write a reason of at least ${shortestReason} characters. The recycler needs to know what to fix.`
    : undefined;
}
