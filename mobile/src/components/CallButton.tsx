import { useCall } from '@/hooks/useCall';
import type { ControlSize } from '@/theme';

import { Button, type ButtonVariant } from './Button';
import { FieldMessage } from './FieldMessage';
import type { IconName } from './Icon';

type CallButtonProps = {
  label: string;
  phone: string;
  variant?: ButtonVariant;
  size?: ControlSize;
  icon?: IconName;
};

export function CallButton({ label, phone, variant, size, icon }: CallButtonProps) {
  const { call, error } = useCall();
  return (
    <>
      {error ? <FieldMessage tone="error" text={error} size={size} /> : null}
      <Button
        label={label}
        variant={variant}
        size={size}
        icon={icon}
        onPress={() => call(phone)}
      />
    </>
  );
}
