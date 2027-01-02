import { useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { useOverlay } from '@/hooks/useOverlay';

import { Button } from './Button';
import styles from './ConfirmDialog.module.css';
import { DetailList, type Detail } from './DetailList';
import { Notice } from './Notice';

type ConfirmDialogProps = {
  title: string;
  text: string;
  /** What is confirmed, such as the amount and who gets it. */
  details?: readonly Detail[];
  /** Such as a reason to fill in. */
  children?: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  error?: string;
  /** While it is sent, the dialog stays open. */
  loading?: boolean;
  /** Such as while the connection is lost. */
  confirmDisabled?: boolean;
  onConfirm: () => void;
  onClose: () => void;
};

/** Asks before something important. The focus stays inside until it is closed. */
export function ConfirmDialog({
  title,
  text,
  details,
  children,
  confirmLabel,
  cancelLabel = 'Go back',
  error,
  loading = false,
  confirmDisabled = false,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  const dialog = useRef<HTMLDivElement>(null);
  const id = useId();
  useOverlay(dialog, { modal: true, onClose, locked: loading });
  return createPortal(
    <div className={styles.layer}>
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-text`}
        tabIndex={-1}
        className={styles.dialog}
      >
        <div className={styles.texts}>
          <h2 id={`${id}-title`} className={styles.title}>
            {title}
          </h2>
          <p id={`${id}-text`} className={styles.text}>
            {text}
          </p>
        </div>
        {details ? <DetailList items={details} roomy /> : null}
        {children}
        {error ? <Notice tone="error">{error}</Notice> : null}
        <div className={styles.actions}>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button onClick={onConfirm} loading={loading} aria-disabled={confirmDisabled}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
