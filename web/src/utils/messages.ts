/** Messages used on more than one page. The first two are the same as in the mobile app. */
export const messages = {
  noConnection: 'We could not connect. Check your internet and try again.',
  emailInUse: 'This email already has an account. Log in or use another email.',
  uploadFailed: 'The connection was lost. Choose the file again.',
  tryAgain: 'Something changed while you were working. Check the page and try again.',
  lotChanged: 'This lot changed in the meantime. Check it again.',
  priceChanged: 'The rates or the choices changed, so the price is different now. Check it again.',
} as const;

/** Another person was first, so nothing was done. Without a name it was not an admin. */
export function describeHandled(
  by: string | undefined,
  others = 'The customer or the agent',
): string {
  return by
    ? `This was already handled by ${by}.`
    : `${others} changed this in the meantime. Check it again.`;
}
