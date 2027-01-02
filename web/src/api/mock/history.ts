// Mock only. What admins did with a record. `logAction` writes it.
import type { RecordedAction } from '@/types/adminAuction';

import type { Database } from './database';

/** The oldest first. */
export function getHistory({ actions }: Database, reference: string): RecordedAction[] {
  return actions
    .filter((action) => action.reference === reference)
    .map(({ title, caption, adminName, at }) => ({ title, caption, by: adminName, at }));
}
