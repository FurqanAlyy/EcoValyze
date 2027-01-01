import { useState } from 'react';
import { Linking } from 'react-native';

import { Button } from './Button';
import { FieldMessage } from './FieldMessage';

/** Opens the phone's dialler with the number filled in. The user starts the call. */
export function CallAgentButton({ phone }: { phone: string }) {
  const [failed, setFailed] = useState(false);

  async function call() {
    setFailed(false);
    try {
      await Linking.openURL(`tel:${phone}`);
    } catch {
      setFailed(true);
    }
  }

  return (
    <>
      {failed ? (
        <FieldMessage
          tone="error"
          text={`We could not open the phone app. Call ${phone.slice(0, 4)} ${phone.slice(4)}.`}
        />
      ) : null}
      <Button label="Call agent" onPress={call} />
    </>
  );
}
