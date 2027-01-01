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
          {error ? <FieldMessage tone="error" text={error} /> : null}
          <Button label={confirmLabel} onPress={onConfirm} loading={loading} />
          <Button label={cancelLabel} variant="text" onPress={onClose} disabled={loading} />
        </>
      }
    >
      <AppText color="textSecondary">{text}</AppText>
    </BottomSheet>
  );
}
