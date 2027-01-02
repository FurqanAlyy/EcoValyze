import { watchDatabase } from './mock/database';

/**
 * Calls the listener when something may have changed on the server. The mock watches local storage.
 * The real one can ask the server every few seconds, without changing the pages.
 */
export function subscribeToUpdates(listener: () => void): () => void {
  return watchDatabase(listener);
}
