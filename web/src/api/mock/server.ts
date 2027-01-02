// Mock only. Shared by the mock versions of the API functions.

export function succeed<Data>(data: Data): { ok: true; data: Data } {
  return { ok: true, data };
}

export function fail<ErrorCode extends string>(error: ErrorCode): { ok: false; error: ErrorCode } {
  return { ok: false, error };
}

export function mockDelay(milliseconds = 400): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
