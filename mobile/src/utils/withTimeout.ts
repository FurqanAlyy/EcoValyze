/** Treats a request that fails or takes too long as a connection error. */
export async function withTimeout<T>(
  request: () => Promise<T>,
  milliseconds: number,
): Promise<T | { ok: false; error: 'network' }> {
  const networkError = { ok: false, error: 'network' } as const;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<typeof networkError>((resolve) => {
    timer = setTimeout(() => resolve(networkError), milliseconds);
  });
  try {
    return await Promise.race([request(), timeout]);
  } catch {
    return networkError;
  } finally {
    clearTimeout(timer);
  }
}
