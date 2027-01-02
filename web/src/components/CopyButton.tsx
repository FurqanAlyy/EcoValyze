import { useEffect, useState } from 'react';

import { TextButton } from './TextLink';

/** Copies a value, such as an IBAN. */
export function CopyButton({ label, text }: { label: string; text: string }) {
  const [note, setNote] = useState<'Copied' | 'Not copied'>();
  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => setNote(undefined), 3000);
    return () => clearTimeout(timer);
  }, [note]);
  return (
    <>
      <TextButton
        aria-label={`Copy ${label}`}
        onClick={() => {
          // The browser can refuse it, such as without a secure connection.
          Promise.resolve()
            .then(() => navigator.clipboard.writeText(text))
            .then(
              () => setNote('Copied'),
              () => setNote('Not copied'),
            );
        }}
      >
        {note ?? 'Copy'}
      </TextButton>
      <span role="status" className="visually-hidden">
        {note ? `${label}: ${note.toLowerCase()}` : ''}
      </span>
    </>
  );
}
