import { useState } from 'react';
import { Linking, Platform } from 'react-native';

import type { AgentStop } from '@/types/agent';

/** Opens the phone's maps app. Only the coordinates are sent, never the name, phone or address. */
export function useNavigateTo() {
  const [error, setError] = useState<string>();

  async function navigateTo({ location, address, area }: AgentStop) {
    if (!location) return;
    setError(undefined);
    const point = `${location.latitude},${location.longitude}`;
    const inApp =
      Platform.OS === 'ios'
        ? `https://maps.apple.com/?daddr=${point}`
        : `geo:${point}?q=${encodeURIComponent(point)}`;
    const inBrowser = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(point)}`;
    for (const url of [inApp, inBrowser]) {
      try {
        await Linking.openURL(url);
        return;
      } catch {
        // No app for this address. Try the next one.
      }
    }
    setError(`We could not open a maps app. Go to ${address ?? area}, ${area}.`);
  }
  return { navigateTo, error };
}
