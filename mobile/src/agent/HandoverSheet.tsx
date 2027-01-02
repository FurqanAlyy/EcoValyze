import { useState } from 'react';
import { View } from 'react-native';

import type { HandoverConfirmation } from '@/api/verification';
import { AppText } from '@/components/AppText';
import { BottomSheet } from '@/components/BottomSheet';
import { Button } from '@/components/Button';
import { FieldMessage } from '@/components/FieldMessage';
import { RowGroup } from '@/components/ListRow';
import { SwitchRow } from '@/components/SwitchRow';
import { formatPkr } from '@/utils/formatPkr';

type HandoverSheetProps = {
  customerName: string;
  price: number;
  error?: string;
  loading: boolean;
  onConfirm: (confirmation: HandoverConfirmation) => void;
  onClose: () => void;
};

/** The last step before the agent takes the device. Both answers start as No. */
export function HandoverSheet({
  customerName,
  price,
  error,
  loading,
  onConfirm,
  onClose,
}: HandoverSheetProps) {
  const [accountsSignedOut, setAccountsSignedOut] = useState(false);
  const [cardsRemoved, setCardsRemoved] = useState(false);
  return (
    <BottomSheet
      visible
      title="Before you take the device"
      onClose={() => {
        if (!loading) onClose();
      }}
      actions={
        <>
          {error ? <FieldMessage tone="error" text={error} size="agent" /> : null}
          <Button
            label="Take the device"
            size="agent"
            onPress={() => onConfirm({ accountsSignedOut, cardsRemoved })}
            disabled={!accountsSignedOut || !cardsRemoved}
            loading={loading}
          />
          <Button label="Go back" variant="text" size="agent" onPress={onClose} disabled={loading} />
        </>
      }
    >
      <AppText>
        Check both with {customerName}. {formatPkr(price)} will be sent after the handover.
      </AppText>
      <View>
        <RowGroup borderTop borderBottom>
          <SwitchRow
            title="Signed out of their accounts"
            caption="If the device does not power on, they can do this from another one."
            value={accountsSignedOut}
            onChange={setAccountsSignedOut}
            disabled={loading}
          />
          <SwitchRow
            title="Any SIM or memory card removed"
            value={cardsRemoved}
            onChange={setCardsRemoved}
            disabled={loading}
          />
        </RowGroup>
      </View>
    </BottomSheet>
  );
}
