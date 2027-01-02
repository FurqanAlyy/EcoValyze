import type { IsoDateTime } from './submission';

/** Every admin API can answer with these. */
export type AdminError = 'notAllowed' | 'network';

/**
 * Another person changed the record first, so nothing was done. `by` is the admin who did it, and
 * is missing when a customer or an agent changed it.
 */
export type Handled = { ok: false; error: 'handled'; by?: string };

/** What the last admin did to a record. */
export type LastAction = { by: string; isMe: boolean; at: IsoDateTime };
