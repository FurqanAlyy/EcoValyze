// Mock only. Shared by the mock versions of the API functions.
import { clockReady } from './clock';

export function succeed<Data>(data: Data): { ok: true; data: Data } {
  return { ok: true, data };
}

export function fail<ErrorCode extends string>(error: ErrorCode): { ok: false; error: ErrorCode } {
  return { ok: false, error };
}

export async function mockDelay(milliseconds = 400): Promise<void> {
  await clockReady;
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

/** So "Offline" in the browser's developer tools works, although the mock never uses the network. */
export function isOffline(): boolean {
  return !navigator.onLine;
}
