// The same as mobile/src/types/result.ts. Both must stay the same: change them together.
/** What an API call returns. Expected failures are values, not exceptions. */
export type Result<Data, ErrorCode extends string> =
  | { ok: true; data: Data }
  | { ok: false; error: ErrorCode };
