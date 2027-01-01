import { useState } from 'react';
import { Linking } from 'react-native';

import { formatPhone } from '@/utils/formatPhone';

/** Opens the phone's dialler with the number filled in. The user starts the call. */
export function useCall() {
  const [error, setError] = useState<string>();

  async function call(phone: string) {
    setError(undefined);
    try {
      await Linking.openURL(`tel:${phone}`);
    } catch {
      setError(`We could not open the phone app. Call ${formatPhone(phone)}.`);
    }
  }
  return { call, error };
}
