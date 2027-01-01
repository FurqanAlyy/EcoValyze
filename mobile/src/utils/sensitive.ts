/** The longest question, for the app and the server. */
export const maxQuestionLength = 300;

/** Words that may follow "my password is" without being a password. */
const harmless = /^(not|wrong|incorrect|lost|forgotten|correct|safe|needed|required|the|my|a)\b/i;

/**
 * True for text that looks like an IBAN, a card or identity card number, or a password. It can be
 * wrong about unusual model names, which is better than sending a real password.
 */
export function looksSensitive(text: string): boolean {
  const compact = text.replace(/[\s.-]/g, '');
  if (/[a-z]{2}\d{2}[a-z0-9]{4}\d{6,}/i.test(compact)) return true;
  if (/\d(?:[\s.-]*\d){12,}/.test(text)) return true;

  const named = /\b(?:password|passcode|pass|pin|cvv|cvc|otp)\b(?:\s+is\s+|\s*[:=]\s*)(\S.*)/i.exec(text);
  if (named && !harmless.test(named[1])) return true;
  if (/\b(?:password|passcode|pin|cvv|cvc|otp)\s+\S*\d/i.test(text)) return true;

  return text
    .split(/\s+/)
    .some(
      (word) =>
        word.length >= 8 && /[a-z]/.test(word) && /[A-Z]/.test(word) && /\d/.test(word),
    );
}
