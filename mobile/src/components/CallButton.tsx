import { useCall } from '@/hooks/useCall';

import { Button, type ButtonVariant } from './Button';
import { FieldMessage } from './FieldMessage';

type CallButtonProps = { label: string; phone: string; variant?: ButtonVariant };

export function CallButton({ label, phone, variant }: CallButtonProps) {
  const { call, error } = useCall();
  return (
    <>
      {error ? <FieldMessage tone="error" text={error} /> : null}
      <Button label={label} variant={variant} onPress={() => call(phone)} />
    </>
  );
}
