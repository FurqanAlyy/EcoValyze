/** Messages used on more than one screen. */
export const messages = {
  noConnection: 'We could not connect. Check your internet and try again.',
  noReplyCheck: 'We could not check for a reply. We keep trying.',
  emailInUse: 'This email already has an account. Log in or use another email.',
  cannotChange: 'This device can no longer be changed. Go to Home to see its status.',
  timeUnavailable: 'That time is no longer available. Choose another one.',
  alreadyStarted:
    'The agent has started checking your device, so this pickup can no longer be changed or cancelled.',
  wrongPassword: 'This password is not correct.',
  sensitiveText:
    'This looks like a bank, card or password detail. Remove it before you send.',
  checkDetails: 'We could not accept these details. Check them and try again.',
} as const;
