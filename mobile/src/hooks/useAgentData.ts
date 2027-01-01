import { useIsFocused } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import type { Result } from '@/types/result';

import { useScreenData } from './useScreenData';

/**
 * Like useScreenData, and loads again when the agent comes back from the phone's maps or dialler,
 * because a customer may have cancelled meanwhile.
 */
export function useAgentData<Data>(
  request: () => Promise<Result<Data, 'invalidSession' | 'network' | 'notFound'>>,
  onNotFound?: () => void,
) {
  const screenData = useScreenData(request, onNotFound);
  const { load } = screenData;
  const isFocused = useIsFocused();
  useEffect(() => {
    if (!isFocused) return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') load();
    });
    return () => subscription.remove();
  }, [isFocused, load]);
  return screenData;
}
