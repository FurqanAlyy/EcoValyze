import { useEffect, useState } from 'react';

import { getSupportPhone } from '@/api/support';
import { useCall } from '@/hooks/useCall';
import { useRequest } from '@/hooks/useRequest';
import { formatPhone } from '@/utils/formatPhone';
import { messages } from '@/utils/messages';

import { BottomSheet } from './BottomSheet';
import { FieldMessage } from './FieldMessage';
import { NavigationRow, RowGroup } from './ListRow';

type HelpSheetProps = { onAsk: () => void; onClose: () => void };

export function HelpSheet({ onAsk, onClose }: HelpSheetProps) {
  const { call, error } = useCall();
  const { run, loading } = useRequest();
  const [phone, setPhone] = useState<string>();
  const [loadFailed, setLoadFailed] = useState(false);

  async function load(onLoaded?: (phone: string) => void) {
    await run(getSupportPhone, (result) => {
      setLoadFailed(!result.ok);
      if (!result.ok) return;
      setPhone(result.data);
      onLoaded?.(result.data);
    });
  }
  useEffect(() => {
    load();
    // Only when the sheet opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const message = error ?? (loadFailed ? messages.noConnection : undefined);
  return (
    <BottomSheet visible title="Help" closeLabel="Close help" onClose={onClose}>
      <RowGroup borderTop borderBottom>
        <NavigationRow
          title="Ask the assistant"
          caption="Automated answers on price, repair, pickup, recycling"
          onPress={onAsk}
        />
        <NavigationRow
          title="Call support"
          caption={phone && formatPhone(phone)}
          loading={loading}
          // Without the number, it is loaded again first.
          onPress={() => (phone ? call(phone) : load(call))}
        />
      </RowGroup>
      {message ? <FieldMessage tone="error" text={message} /> : null}
    </BottomSheet>
  );
}
