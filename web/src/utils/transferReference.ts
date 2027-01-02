/** Without spaces, dashes and capitals, so the same reference is found however it is typed. */
export function normalizeReference(value: string): string {
  return value.replace(/[^a-z0-9]/gi, '').toUpperCase();
}

/** Returns the message to show, or undefined when it is fine. */
export function checkTransferReference(value: string): string | undefined {
  return normalizeReference(value) ? undefined : 'Enter the reference from your bank receipt.';
}
