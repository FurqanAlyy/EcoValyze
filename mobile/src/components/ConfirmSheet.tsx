import type { ControlSize } from '@/theme';

import { AppText } from './AppText';
import { BottomSheet } from './BottomSheet';
import { Button } from './Button';
import { FieldMessage } from './FieldMessage';

type ConfirmSheetProps = {
  title: string;
  text: string;
  confirmLabel: string;
  cancelLabel: string;
  error?: string;
  loading: boolean;
  size?: ControlSize;
  onConfirm: () => void;
  onClose: () => void;
};

/** Asks before something that cannot be undone. */
export function ConfirmSheet({
  title,
  text,
  confirmLabel,
  cancelLabel,
  error,
  loading,
  size,
  onConfirm,
  onClose,
}: ConfirmSheetProps) {
  return (
    <BottomSheet
      visible
      title={title}
      onClose={() => {
        if (!loading) onClose();
      }}
      actions={
        <>
          {error ? <FieldMessage tone="error" text={error} size={size} /> : null}
          <Button label={confirmLabel} size={size} onPress={onConfirm} loading={loading} />
          <Button
            label={cancelLabel}
            variant="text"
            size={size}
            onPress={onClose}
            disabled={loading}
          />
        </>
      }
    >
      <AppText color={size === 'agent' ? 'text' : 'textSecondary'}>{text}</AppText>
    </BottomSheet>
  );
}
