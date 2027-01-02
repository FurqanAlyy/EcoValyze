import { useEffect } from 'react';

import { subscribeToUpdates } from '@/api/updates';

import { useApiData } from './useApiData';

/** Like `useApiData`, and loads again when something changed, such as in another tab. */
export function useLiveData<Data, Failure extends string>(
  request: Parameters<typeof useApiData<Data, Failure>>[0],
) {
  const response = useApiData<Data, Failure>(request);
  const { reload } = response;
  useEffect(() => subscribeToUpdates(reload), [reload]);
  return response;
}
