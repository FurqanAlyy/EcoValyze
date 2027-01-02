import { useState } from 'react';

import { ConfirmDialog } from './ConfirmDialog';
import type { Detail } from './DetailList';
import { TextAreaField } from './TextAreaField';

/** The API has the same rule. */
const shortestReason = 10;

type ReasonDialogProps = {
  title: string;
  text: string;
  placeholder?: string;
  /** The question after the reason was written. */
  confirm: { title: string; text: string; details: readonly Detail[]; label: string };
  error?: string;
  loading: boolean;
  onConfirm: (reason: string) => void;
  onClose: () => void;
};

/** Asks why, and then once more with everything that will happen. The reason is the last detail. */
export function ReasonDialog({
  title,
  text,
  placeholder,
  confirm,
  error,
  loading,
  onConfirm,
  onClose,
}: ReasonDialogProps) {
  const [reason, setReason] = useState('');
  const [wasTried, setWasTried] = useState(false);
  const [isSure, setIsSure] = useState(false);
  const written = reason.trim();
  const isShort = written.length < shortestReason;
  if (isSure) {
    return (
      <ConfirmDialog
        key="confirm"
        title={confirm.title}
        text={confirm.text}
        details={[...confirm.details, { label: 'Reason', value: written }]}
        confirmLabel={confirm.label}
        error={error}
        loading={loading}
        onConfirm={() => onConfirm(written)}
        onClose={onClose}
      />
    );
  }
  return (
    <ConfirmDialog
      key="reason"
      title={title}
      text={text}
      confirmLabel="Continue"
      onConfirm={() => {
        setWasTried(true);
        setIsSure(!isShort);
      }}
      onClose={onClose}
    >
      <TextAreaField
        label="Reason, required"
        placeholder={placeholder}
        rows={3}
        value={reason}
        error={
          wasTried && isShort
            ? `Write a reason of at least ${shortestReason} characters.`
            : undefined
        }
        onChange={setReason}
      />
    </ConfirmDialog>
  );
}
